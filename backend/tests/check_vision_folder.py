"""Non-automatic CLI helper to inspect live Gemini Vision predictions on a folder of photos.

Usage:
    py backend/tests/check_vision_folder.py --flower rose path/to/rose_photos
    py backend/tests/check_vision_folder.py --flower gerbera path/to/gerbera_photos
"""

from __future__ import annotations

import argparse
import hashlib
import io
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from PIL import Image, ImageOps

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.services.ai_vision import GeminiVisionService  # noqa: E402
from backend.services.disease_catalog import DiseaseCatalog  # noqa: E402

SUPPORTED_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Run FloriCare Gemini Vision differential checks across a local folder of photos."
    )
    parser.add_argument(
        "--flower",
        required=True,
        choices=["rose", "gerbera"],
        help="Target FloriCare flower module ('rose' or 'gerbera').",
    )
    parser.add_argument(
        "folder",
        type=Path,
        help="Folder containing .jpg/.jpeg/.png/.webp test photos.",
    )
    args = parser.parse_args()

    env_path = PROJECT_ROOT / "backend" / ".env"
    if env_path.exists():
        load_dotenv(env_path, override=False)

    if not args.folder.exists() or not args.folder.is_dir():
        print(f"Error: folder not found -> {args.folder}", file=sys.stderr)
        return 2

    photos = sorted(
        p for p in args.folder.iterdir()
        if p.is_file() and p.suffix.lower() in SUPPORTED_EXTS
    )
    if not photos:
        print(f"No supported images found in {args.folder}", file=sys.stderr)
        return 1

    catalog = DiseaseCatalog()
    flower_meta = catalog.get_flower_metadata(args.flower)
    assert flower_meta is not None
    flower_name = flower_meta["flower_name"]
    entries = catalog.list_diseases(flower_name) or []
    disease_names = [str(entry.get("name") or "") for entry in entries if entry.get("name")]

    vision = GeminiVisionService()
    if not vision.is_configured:
        print(
            "Error: GEMINI_API_KEY is not configured in environment or backend/.env.",
            file=sys.stderr,
        )
        return 2

    print(f"Model: {vision.model_name} | Flower: {flower_name} | Files: {len(photos)}")
    header = (
        f"{'Filename':<28} | {'sha8':<8} | {'Subject':<11} | {'Part':<18} | "
        f"{'Fungal Growth':<22} | {'Predicted ID':<30} | {'Certainty':<12}"
    )
    print(header)
    print("-" * len(header))

    for photo in photos:
        raw_bytes = photo.read_bytes()
        sha8 = hashlib.sha256(raw_bytes).hexdigest()[:8]
        try:
            with Image.open(io.BytesIO(raw_bytes)) as img:
                img_rgb = ImageOps.exif_transpose(img).convert("RGB")
            result = vision.analyze_plant_image(
                img_rgb,
                selected_flower=flower_name,
                catalog_disease_names=disease_names,
                catalog_entries=entries,
            )
            print(
                f"{photo.name[:28]:<28} | {sha8:<8} | {result.detected_subject:<11} | "
                f"{result.primary_plant_part:<18} | {result.visible_fungal_growth:<22} | "
                f"{result.predicted_condition_id:<30} | {result.visual_certainty:<12}"
            )
        except Exception as exc:
            print(
                f"{photo.name[:28]:<28} | {sha8:<8} | {'ERROR':<11} | {'-':<18} | "
                f"{'-':<22} | {type(exc).__name__:<30} | {'error':<12}"
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
