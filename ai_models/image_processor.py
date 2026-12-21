"""Shared image validation and model-ready preprocessing for FloriCare."""

from __future__ import annotations

import hashlib
import io
from dataclasses import dataclass
from typing import Any

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
ALLOWED_PIL_FORMATS = {"JPEG", "PNG", "WEBP"}


class ImageValidationError(ValueError):
    """Raised when an uploaded file fails format or integrity checks."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass
class ProcessedImage:
    image: Image.Image
    filename: str
    original_format: str
    width: int
    height: int
    size_bytes: int
    sha256: str = ""

    def to_metadata(self) -> dict[str, Any]:
        return {
            "filename": self.filename,
            "format": self.original_format,
            "width": self.width,
            "height": self.height,
            "color_mode": self.image.mode,
            "size_bytes": self.size_bytes,
            "sha256_short": self.sha256[:8] if self.sha256 else "",
        }


def validate_and_load_rgb(file_storage) -> ProcessedImage:
    """Validate extension, magic bytes, and EXIF orientation, returning an RGB image."""
    filename = (getattr(file_storage, "filename", "") or "").strip()
    if not filename:
        raise ImageValidationError(
            "NO_IMAGE", "Please select a plant or leaf image to analyze."
        )

    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise ImageValidationError(
            "UNSUPPORTED_FORMAT",
            "Unsupported image format. Please upload a JPG, JPEG, PNG, or WEBP image.",
        )

    raw_bytes = file_storage.read()
    if not raw_bytes:
        raise ImageValidationError(
            "CORRUPTED_IMAGE",
            "The uploaded file is empty or corrupted. Please choose another image.",
        )

    try:
        probe = Image.open(io.BytesIO(raw_bytes))
        probe.verify()
        detected_format = (probe.format or "").upper()
        if detected_format not in ALLOWED_PIL_FORMATS:
            raise ImageValidationError(
                "UNSUPPORTED_FORMAT",
                "Unsupported image format. Please upload a JPG, JPEG, PNG, or WEBP image.",
            )

        opened = Image.open(io.BytesIO(raw_bytes))
        transposed = ImageOps.exif_transpose(opened)
        rgb_image = transposed.convert("RGB")
        width, height = rgb_image.size
        digest = hashlib.sha256(raw_bytes).hexdigest()
        return ProcessedImage(
            image=rgb_image,
            filename=filename,
            original_format=detected_format,
            width=width,
            height=height,
            size_bytes=len(raw_bytes),
            sha256=digest,
        )
    except ImageValidationError:
        raise
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise ImageValidationError(
            "CORRUPTED_IMAGE",
            "The uploaded image could not be read or appears corrupted. Please try another photo.",
        ) from exc


def preprocess_for_model(
    pil_image: Image.Image,
    input_size: tuple[int, int] = (224, 224),
    color_mode: str = "RGB",
    normalization: str = "rescale_0_1",
) -> np.ndarray:
    """Resize and normalize a PIL image into a float32 tensor ready for inference."""
    image = pil_image.convert(color_mode.upper())
    image = image.resize(input_size, Image.Resampling.BILINEAR)
    arr = np.asarray(image, dtype=np.float32)

    if normalization == "rescale_0_1":
        return arr / 255.0
    if normalization == "rescale_minus1_1":
        return (arr / 127.5) - 1.0
    if normalization == "imagenet":
        arr = arr / 255.0
        mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
        std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
        return (arr - mean) / std
    if normalization == "none":
        return arr

    raise ValueError(
        f"Unsupported normalization mode '{normalization}' in model_config.json."
    )
