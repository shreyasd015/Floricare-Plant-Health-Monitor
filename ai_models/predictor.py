"""Singleton model loader and inference adapter for FloriCare."""

from __future__ import annotations

import importlib.util
import json
import math
import os
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from ai_models.image_processor import preprocess_for_model


DEFAULT_MODEL_DIR = Path(__file__).resolve().parent
DEFAULT_CONFIDENCE_THRESHOLD = float(
    os.getenv("FLORICARE_CONFIDENCE_THRESHOLD", "0.60")
)


class ModelNotLoadedError(RuntimeError):
    """Raised when no trained model or custom predictor is configured."""


class ModelInferenceError(RuntimeError):
    """Raised when an error occurs while running model inference."""


@dataclass
class PredictionResult:
    disease: str
    confidence: float | None = None
    detected_flower: str | None = None
    supports_flower_identification: bool = False
    severity: str | None = None
    raw_label: str | None = None


def _softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - np.max(logits)
    exps = np.exp(shifted)
    total = np.sum(exps)
    if total == 0:
        return logits
    return exps / total


def _normalize_probabilities(scores: np.ndarray) -> np.ndarray:
    arr = np.asarray(scores, dtype=np.float64).reshape(-1)
    if arr.size == 0:
        return arr
    is_prob_dist = (
        np.all(arr >= 0.0)
        and np.all(arr <= 1.0)
        and math.isclose(float(np.sum(arr)), 1.0, abs_tol=1e-2)
    )
    return arr if is_prob_dist else _softmax(arr)


class PlantDiseasePredictor:
    """Loads the user's AI model once and serves thread-safe predictions."""

    def __init__(self, model_dir: Path | str | None = None) -> None:
        self.model_dir = Path(model_dir) if model_dir else DEFAULT_MODEL_DIR
        self._lock = threading.Lock()
        self._loaded = False
        self._mode: str = "unconfigured"
        self._framework: str | None = None
        self._error: str | None = None
        self._config: dict[str, Any] = {}
        self._state: Any = None
        self._custom_module: Any = None

    @property
    def is_ready(self) -> bool:
        return self._loaded

    @property
    def confidence_threshold(self) -> float:
        configured = self._config.get("confidence_threshold")
        if isinstance(configured, (int, float)):
            return float(configured)
        return DEFAULT_CONFIDENCE_THRESHOLD

    def status(self) -> dict[str, Any]:
        return {
            "ready": self._loaded,
            "mode": self._mode,
            "framework": self._framework,
            "confidence_threshold": self.confidence_threshold,
            "supports_flower_identification": bool(
                self._config.get("supports_flower_identification", False)
            ),
            "error": self._error,
        }

    def load(self) -> None:
        """Load the model once at startup. Safe to call multiple times."""
        with self._lock:
            if self._loaded:
                return

            self._error = None
            custom_path = self.model_dir / "custom_predictor.py"
            config_path = self.model_dir / "model_config.json"

            if custom_path.exists():
                self._load_custom_predictor(custom_path)
                return

            if config_path.exists():
                self._load_configured_model(config_path)
                return

            self._mode = "not_configured"
            self._error = (
                "No trained model found in ai_models/. Place custom_predictor.py "
                "or model_config.json with your trained model weights to enable detection."
            )

    def _load_custom_predictor(self, custom_path: Path) -> None:
        try:
            spec = importlib.util.spec_from_file_location(
                "floricare_custom_predictor", custom_path
            )
            if spec is None or spec.loader is None:
                raise ImportError("Unable to load custom_predictor.py module spec.")
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)

            if not hasattr(module, "predict_image"):
                raise AttributeError(
                    "custom_predictor.py must define predict_image(pil_image, flower, state)."
                )

            state = (
                module.load_artifacts(self.model_dir)
                if hasattr(module, "load_artifacts")
                else None
            )
            self._custom_module = module
            self._state = state
            self._mode = "custom_predictor"
            self._framework = getattr(module, "FRAMEWORK_NAME", "custom")
            self._config = {
                "confidence_threshold": getattr(
                    module, "CONFIDENCE_THRESHOLD", DEFAULT_CONFIDENCE_THRESHOLD
                ),
                "supports_flower_identification": bool(
                    getattr(module, "SUPPORTS_FLOWER_IDENTIFICATION", False)
                ),
            }
            self._loaded = True
        except Exception as exc:
            self._loaded = False
            self._mode = "load_failed"
            self._error = f"Failed to load custom_predictor.py: {exc}"

    def _load_configured_model(self, config_path: Path) -> None:
        try:
            with config_path.open("r", encoding="utf-8") as fp:
                config = json.load(fp)

            model_file = config.get("model_file")
            if not model_file:
                raise ValueError("model_config.json must specify 'model_file'.")

            artifact_path = self.model_dir / model_file
            if not artifact_path.exists():
                raise FileNotFoundError(
                    f"Configured model file '{model_file}' does not exist in ai_models/."
                )

            framework = (config.get("framework") or "").strip().lower()
            if not framework:
                suffix = artifact_path.suffix.lower()
                if suffix in {".keras", ".h5"}:
                    framework = "keras"
                elif suffix in {".pt", ".pth"}:
                    framework = "pytorch"
                elif suffix == ".onnx":
                    framework = "onnx"

            if framework in {"keras", "tensorflow", "tf"}:
                import tensorflow as tf  # type: ignore

                self._state = tf.keras.models.load_model(artifact_path)
                self._framework = "tensorflow-keras"
            elif framework in {"pytorch", "torch"}:
                import torch  # type: ignore

                model = torch.jit.load(str(artifact_path), map_location="cpu")
                model.eval()
                self._state = model
                self._framework = "pytorch"
            elif framework == "onnx":
                import onnxruntime as ort  # type: ignore

                self._state = ort.InferenceSession(str(artifact_path))
                self._framework = "onnxruntime"
            else:
                raise ValueError(
                    f"Unsupported model framework '{framework}'. Use custom_predictor.py for custom runtimes."
                )

            self._config = config
            self._mode = "configured_model"
            self._loaded = True
        except Exception as exc:
            self._loaded = False
            self._mode = "load_failed"
            self._error = f"Failed to load configured AI model: {exc}"

    def predict(self, pil_image: Image.Image, flower: str | None = None) -> PredictionResult:
        if not self._loaded:
            self.load()

        if not self._loaded:
            raise ModelNotLoadedError(
                self._error or "The trained AI model is not currently loaded."
            )

        if self._mode == "custom_predictor":
            return self._predict_custom(pil_image, flower)
        return self._predict_configured(pil_image, flower)

    def _predict_custom(
        self, pil_image: Image.Image, flower: str | None
    ) -> PredictionResult:
        try:
            raw = self._custom_module.predict_image(pil_image, flower, self._state)
        except Exception as exc:
            raise ModelInferenceError(f"Model inference failed: {exc}") from exc

        if not isinstance(raw, dict) or not raw.get("disease"):
            raise ModelInferenceError(
                "Custom predictor must return a dictionary containing a 'disease' key."
            )

        confidence_val = raw.get("confidence")
        confidence = (
            float(confidence_val)
            if isinstance(confidence_val, (int, float))
            and not math.isnan(float(confidence_val))
            else None
        )
        return PredictionResult(
            disease=str(raw["disease"]).strip(),
            confidence=confidence,
            detected_flower=raw.get("detected_flower"),
            supports_flower_identification=bool(
                raw.get(
                    "supports_flower_identification",
                    self._config.get("supports_flower_identification", False),
                )
            ),
            severity=raw.get("severity"),
            raw_label=raw.get("raw_label", str(raw["disease"]).strip()),
        )

    def _predict_configured(
        self, pil_image: Image.Image, flower: str | None
    ) -> PredictionResult:
        input_size = tuple(self._config.get("input_size", [224, 224]))
        if len(input_size) != 2:
            raise ModelInferenceError("input_size in model_config.json must be [width, height].")

        color_mode = self._config.get("color_mode", "RGB")
        normalization = self._config.get("normalization", "rescale_0_1")
        labels = self._config.get("class_labels") or []
        if not labels:
            raise ModelInferenceError("model_config.json must define 'class_labels'.")

        try:
            tensor = preprocess_for_model(
                pil_image,
                input_size=(int(input_size[0]), int(input_size[1])),
                color_mode=color_mode,
                normalization=normalization,
            )
        except ValueError as exc:
            raise ModelInferenceError(str(exc)) from exc

        try:
            if self._framework == "tensorflow-keras":
                batch = np.expand_dims(tensor, axis=0)
                raw_out = self._state.predict(batch, verbose=0)[0]
            elif self._framework == "pytorch":
                import torch  # type: ignore

                chw = np.transpose(tensor, (2, 0, 1))
                batch_tensor = torch.from_numpy(np.expand_dims(chw, axis=0))
                with torch.no_grad():
                    raw_out = self._state(batch_tensor).cpu().numpy()[0]
            elif self._framework == "onnxruntime":
                input_name = self._state.get_inputs()[0].name
                channel_first = bool(self._config.get("channels_first", False))
                sample = np.transpose(tensor, (2, 0, 1)) if channel_first else tensor
                batch = np.expand_dims(sample.astype(np.float32), axis=0)
                raw_out = self._state.run(None, {input_name: batch})[0][0]
            else:
                raise ModelInferenceError("Unsupported active model runtime.")
        except ModelInferenceError:
            raise
        except Exception as exc:
            raise ModelInferenceError(f"Inference execution error: {exc}") from exc

        probs = _normalize_probabilities(np.asarray(raw_out))
        if probs.size != len(labels):
            raise ModelInferenceError(
                f"Model output size ({probs.size}) does not match class_labels length ({len(labels)})."
            )

        # If model covers both flowers but does NOT support cross-flower identification,
        # keep global argmax honest and let the backend report mismatch or matched class.
        top_idx = int(np.argmax(probs))
        top_conf = float(probs[top_idx])
        entry = labels[top_idx]

        if isinstance(entry, dict):
            disease_name = str(entry.get("disease", "")).strip()
            detected_flower = entry.get("flower")
            raw_label = entry.get("raw_label") or disease_name
        else:
            disease_name = str(entry).strip()
            detected_flower = None
            raw_label = disease_name

        supports_flower_id = bool(
            self._config.get("supports_flower_identification", False)
        )

        return PredictionResult(
            disease=disease_name,
            confidence=round(top_conf, 4),
            detected_flower=detected_flower if supports_flower_id else None,
            supports_flower_identification=supports_flower_id,
            severity=None,
            raw_label=raw_label,
        )
