"""
Shared configuration for PENTAFEST'26 — THE HEIST Blender Python pipeline.
Tuned for Intel Core i5 + 16 GB RAM + NVIDIA RTX 4050 (6 GB VRAM).

NOTE: These scripts automate staging, lighting, animation binding, rendering, and GLB export
for authorized character rigs and props. They do NOT generate authentic original Money Heist
character likenesses automatically.
"""

from dataclasses import dataclass
from typing import Dict, Tuple

BRAND_COLORS = {
    "primary_crimson": (0.898, 0.035, 0.078),   # #E50914
    "secondary_maroon": (0.502, 0.0, 0.0),      # #800000
    "background_obsidian": (0.031, 0.031, 0.031),  # #080808
    "text_ivory": (0.961, 0.961, 0.961),        # #F5F5F5
}

CHARACTERS: Tuple[str, ...] = ("professor", "tokyo", "berlin", "rio", "nairobi")

REQUIRED_CLIPS: Tuple[str, ...] = (
    "idle",
    "breathing",
    "walk",
    "academic_start",
    "academic_action",
    "academic_resolve",
)


@dataclass(frozen=True)
class RenderPreset:
    width: int
    height: int
    fps: int
    samples: int
    max_texture_size: int


RENDER_PRESETS: Dict[str, Dict[str, RenderPreset]] = {
    "preview": {
        "desktop": RenderPreset(width=1280, height=720, fps=25, samples=16, max_texture_size=1024),
        "mobile": RenderPreset(width=720, height=1280, fps=25, samples=16, max_texture_size=1024),
    },
    "final": {
        "desktop": RenderPreset(width=1920, height=1080, fps=25, samples=32, max_texture_size=2048),
        "mobile": RenderPreset(width=1080, height=1920, fps=25, samples=32, max_texture_size=1024),
    },
}

CAMERA_PROFILES: Dict[str, Dict[str, object]] = {
    "desktop_entrance": {
        "focal_length_mm": 42.0,
        "start_loc": (0.0, -4.6, 1.48),
        "end_loc": (0.0, -3.75, 1.44),
        "target_loc": (0.0, 0.0, 1.32),
        "frames": 150,  # 6.0s @ 25fps
    },
    "mobile_entrance": {
        "focal_length_mm": 35.0,
        "start_loc": (0.0, -4.2, 1.42),
        "end_loc": (0.0, -3.55, 1.40),
        "target_loc": (0.0, 0.0, 1.28),
        "frames": 125,  # 5.0s @ 25fps
    },
    "portrait_idle": {
        "focal_length_mm": 55.0,
        "start_loc": (0.0, -2.55, 1.45),
        "end_loc": (0.0, -2.48, 1.46),
        "target_loc": (0.0, 0.0, 1.38),
        "frames": 125,  # 5.0s seamless loop
    },
    "academic_3q": {
        "focal_length_mm": 45.0,
        "start_loc": (1.15, -3.4, 1.42),
        "end_loc": (0.95, -3.05, 1.40),
        "target_loc": (0.0, 0.0, 1.24),
        "frames": 150,
    },
}
