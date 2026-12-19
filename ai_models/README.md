
# FloriCare AI Models Directory

Place your trained plant disease detection model and image-processing implementation here. The Flask backend loads this directory **once at startup** via [`predictor.py`](./predictor.py).

## Integration Options

### Option 1: Drop in Your Existing Python Predictor (`custom_predictor.py`)
If you already have custom preprocessing and inference logic, create `ai_models/custom_predictor.py` exposing:

```python
from pathlib import Path
from PIL import Image


def load_artifacts(model_dir: Path):
    """Load your trained model and class labels once at startup."""
    ...


def predict_image(pil_image: Image.Image, flower: str | None, state) -> dict:
    """
    Run inference on an RGB PIL Image and return:
    {
        "disease": "Black Spot",
        "confidence": 0.94,                 # float in [0.0, 1.0], or None if unavailable
        "detected_flower": None,            # e.g. "Rose" only if your model predicts flower species
        "supports_flower_identification": False,
        "severity": None                    # only if your model directly outputs severity
    }
    """
    ...
```

### Option 2: Standard Model Artifact + `model_config.json`
Copy `model_config.example.json` to `model_config.json`, place your model file (`.keras`, `.h5`, `.pt`, `.pth`, or `.onnx`) inside `ai_models/`, and configure `class_labels`, `input_size`, and `normalization`.
