"""Prepare the public Studio demo offline with the same renderers as project studies."""

import hashlib
import json
from pathlib import Path

import cv2
import numpy as np

from artloupe.agent.artifact_routes import draw_path, render_plate
from artloupe.image_tools import construct_head, detect_perspective

ROOT = Path(__file__).resolve().parents[1]
STUDIO = ROOT / "apps/studio"


def build(study):
    source = ROOT / "fixtures/demo-images" / study["source"]
    checksum = hashlib.sha256(source.read_bytes()).hexdigest()
    original = cv2.imread(str(source))
    scale = 1200 / max(original.shape[:2])
    image = cv2.resize(original, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    folder = STUDIO / "public/demo" / study["id"]
    folder.mkdir(parents=True, exist_ok=True)

    def save(name, pixels):
        if not cv2.imwrite(
            str(folder / f"{name}.webp"), pixels, [cv2.IMWRITE_WEBP_QUALITY, 92]
        ):
            raise RuntimeError(name)

    save("reference", image)
    canvas = image.copy()
    if study["tool"] == "head_construction":
        head = construct_head(image, source_checksum=checksum)
        if not head.construction:
            raise ValueError(f"No head construction for {source}")
        for element in head.construction.elements:
            color = (255, 220, 0) if element.claim == "measured" else (0, 220, 255)
            draw_path(canvas, element.points, closed=element.closed, color=color)
    elif study["tool"] == "perspective":
        result = detect_perspective(image, source_checksum=checksum)
        if not result.vanishing_points:
            raise ValueError(f"No perspective lines for {source}")
        for point in result.vanishing_points:
            for segment in point.segments:
                draw_path(canvas, [segment.start, segment.end], color=(255, 220, 0))
        if result.horizon:
            draw_path(
                canvas, [result.horizon.left, result.horizon.right], color=(0, 220, 255)
            )
    else:
        raise ValueError(study["tool"])
    save(study["tool"], canvas)

    def plate(tool, suffix="", **options):
        data, _ = render_plate(image, checksum, tool, **options)
        save(
            tool + suffix, cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
        )

    plate("grayscale")
    for levels in range(2, 11):
        for tool in ("value_map", "value_shapes"):
            plate(tool, f"-{levels}", levels=levels)
    for shadows in range(10, 101, 5):
        plate("outline", f"-{shadows}", shadows=shadows)


if __name__ == "__main__":
    for entry in json.loads((STUDIO / "src/demo.json").read_text()):
        print("Preparing", entry["id"], flush=True)
        build(entry)
