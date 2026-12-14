"""
Headless Blender CLI pipeline entry point for PENTAFEST'26 — THE HEIST.

Example:
  blender -b -P scripts/blender/run_pipeline.py -- \
    --character professor \
    --model /path/to/authorized_professor.glb \
    --walk /path/to/walk.fbx \
    --idle /path/to/idle.fbx \
    --quality preview \
    --variant desktop \
    --out ./build_renders
"""

import argparse
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from config import CHARACTERS, RENDER_PRESETS
from export_optimized_glb import export_optimized_glb
from import_and_rig import activate_nla_clip, attach_animation_clips, clear_scene, import_character_model
from render_cinematic_sequences import render_sequence, setup_animated_camera
from setup_lighting_and_materials import (
    configure_eevee_render,
    create_shadow_catcher,
    optimize_materials,
    setup_heist_lighting,
)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description="PENTAFEST'26 Blender Character Pipeline")
    parser.add_argument("--character", required=True, choices=CHARACTERS)
    parser.add_argument("--model", required=True, help="Authorized rigged .glb/.fbx model path")
    parser.add_argument("--walk", default="", help="Optional Mixamo/FBX walk clip")
    parser.add_argument("--idle", default="", help="Optional Mixamo/FBX idle clip")
    parser.add_argument("--breathing", default="", help="Optional breathing/head idle clip")
    parser.add_argument("--academic", default="", help="Optional academic event clip")
    parser.add_argument("--quality", default="preview", choices=("preview", "final"))
    parser.add_argument("--variant", default="desktop", choices=("desktop", "mobile"))
    parser.add_argument("--clip", default="walk", help="Clip to render (walk|idle|breathing|academic_action)")
    parser.add_argument("--out", default="./renders", help="Output directory")
    parser.add_argument("--export-glb", action="store_true", help="Also export Draco-compressed GLB")
    return parser.parse_args(argv)


def main() -> None:
    args = parse_args()
    preset = RENDER_PRESETS[args.quality][args.variant]

    clear_scene()
    armature = import_character_model(args.model, args.character)
    attach_animation_clips(
        armature,
        {
            "walk": args.walk,
            "idle": args.idle,
            "breathing": args.breathing,
            "academic_action": args.academic,
        },
    )

    optimize_materials(preset.max_texture_size)
    configure_eevee_render(preset, transparent_bg=True)
    setup_heist_lighting()
    create_shadow_catcher()

    cam_profile = "mobile_entrance" if args.variant == "mobile" else "desktop_entrance"
    setup_animated_camera(cam_profile)

    if args.export_glb:
        glb_out = os.path.join(
            args.out,
            args.character,
            "models",
            f"{args.character}_models_neutral_front_v01.glb",
        )
        export_optimized_glb(glb_out)
        print(f"Exported optimized GLB: {glb_out}")

    frame_range = activate_nla_clip(armature, args.clip)
    seq_dir = os.path.join(args.out, args.character, args.clip, args.variant)
    render_sequence(seq_dir, f"{args.character}_{args.clip}_{args.variant}", frame_range, preset)
    print(f"Rendered sequence to: {seq_dir}")


if __name__ == "__main__":
    main()
