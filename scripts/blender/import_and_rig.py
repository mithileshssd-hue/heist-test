"""
Import authorized rigged character models (.glb/.gltf/.fbx) and Mixamo/FBX/GLB
animation clips, normalize scale/orientation, and bind clips as named NLA tracks.

Requires Blender 3.6+ or 4.x LTS (`bpy`).
"""

import os
from typing import Dict, Optional

import bpy


def clear_scene() -> None:
    """Reset the Blender scene cleanly before importing a character rig."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_character_model(filepath: str, character_name: str) -> bpy.types.Object:
    """Import an authorized rigged GLB/GLTF/FBX model and return its primary Armature."""
    if not os.path.isfile(filepath):
        raise FileNotFoundError(
            f"Authorized character model not found at '{filepath}'. "
            "Supply an authorized rig before running import."
        )

    ext = os.path.splitext(filepath)[1].lower()
    before_objs = set(bpy.data.objects)

    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=filepath)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=filepath, automatic_bone_orientation=True)
    else:
        raise ValueError(f"Unsupported model extension '{ext}'. Use .glb, .gltf, or .fbx.")

    imported = [obj for obj in bpy.data.objects if obj not in before_objs]
    armature: Optional[bpy.types.Object] = next(
        (obj for obj in imported if obj.type == "ARMATURE"), None
    )

    if armature is None:
        raise RuntimeError(
            f"No ARMATURE found in '{filepath}'. Static/non-rigged blocks are not permitted."
        )

    armature.name = f"{character_name}_rig"
    bpy.context.view_layer.objects.active = armature
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return armature


def attach_animation_clips(
    armature: bpy.types.Object,
    clip_paths: Dict[str, str],
) -> Dict[str, str]:
    """
    Import FBX/GLB animation clips (e.g. Mixamo walk, idle, breathing, academic actions)
    and assign them as named Actions + NLA tracks on the target Armature.
    """
    if armature.animation_data is None:
        armature.animation_data_create()

    attached: Dict[str, str] = {}

    for clip_name, clip_path in clip_paths.items():
        if not clip_path or not os.path.isfile(clip_path):
            continue

        ext = os.path.splitext(clip_path)[1].lower()
        before_objs = set(bpy.data.objects)
        before_actions = set(bpy.data.actions)

        if ext == ".fbx":
            bpy.ops.import_scene.fbx(filepath=clip_path, automatic_bone_orientation=True)
        elif ext in (".glb", ".gltf"):
            bpy.ops.import_scene.gltf(filepath=clip_path)
        else:
            continue

        new_actions = [act for act in bpy.data.actions if act not in before_actions]
        new_objs = [obj for obj in bpy.data.objects if obj not in before_objs]

        if new_actions:
            action = new_actions[0]
            action.name = clip_name
            action.use_fake_user = True
            track = armature.animation_data.nla_tracks.new()
            track.name = clip_name
            strip = track.strips.new(clip_name, int(action.frame_range[0]), action)
            strip.name = clip_name
            track.mute = True  # Keep tracks muted until explicitly activated for render
            attached[clip_name] = action.name

        # Remove temporary helper armature/meshes created by clip import
        for obj in new_objs:
            bpy.data.objects.remove(obj, do_unlink=True)

    return attached


def activate_nla_clip(armature: bpy.types.Object, clip_name: str) -> Tuple_Frames:
    """Unmute a single named NLA track for sequence rendering or inspection."""
    if armature.animation_data is None:
        return (1, 125)

    start_frame = 1
    end_frame = 125
    armature.animation_data.action = None

    for track in armature.animation_data.nla_tracks:
        is_target = track.name == clip_name
        track.mute = not is_target
        if is_target and track.strips:
            start_frame = int(track.strips[0].frame_start)
            end_frame = int(track.strips[0].frame_end)

    return (start_frame, end_frame)


Tuple_Frames = tuple[int, int]
