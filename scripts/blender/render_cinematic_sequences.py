"""
Camera choreography and sequence renderer for PENTAFEST'26 — THE HEIST.
Renders 720p preview or 1080p final transparent PNG sequences for desktop & mobile.
"""

import os
from typing import Tuple

import bpy
from mathutils import Vector

from config import CAMERA_PROFILES, RenderPreset


def setup_animated_camera(profile_name: str = "desktop_entrance") -> bpy.types.Object:
    """Create an animated camera with Track-To constraint for smooth cinema push."""
    profile = CAMERA_PROFILES.get(profile_name, CAMERA_PROFILES["desktop_entrance"])

    cam_data = bpy.data.cameras.new(f"HeistCam_{profile_name}")
    cam_data.lens = float(profile["focal_length_mm"])
    cam_data.dof.use_dof = True
    cam_data.dof.aperture_fstop = 2.8

    cam_obj = bpy.data.objects.new(cam_data.name, cam_data)
    bpy.context.collection.objects.link(cam_obj)

    target = bpy.data.objects.new(f"HeistCamTarget_{profile_name}", None)
    bpy.context.collection.objects.link(target)
    target.location = Vector(profile["target_loc"])
    cam_data.dof.focus_object = target

    track = cam_obj.constraints.new(type="TRACK_TO")
    track.target = target
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"

    total_frames = int(profile["frames"])
    cam_obj.location = Vector(profile["start_loc"])
    cam_obj.keyframe_insert(data_path="location", frame=1)

    cam_obj.location = Vector(profile["end_loc"])
    cam_obj.keyframe_insert(data_path="location", frame=total_frames)

    if cam_obj.animation_data and cam_obj.animation_data.action:
        for fcurve in cam_obj.animation_data.action.fcurves:
            for kp in fcurve.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"

    bpy.context.scene.camera = cam_obj
    return cam_obj


def render_sequence(
    output_dir: str,
    prefix: str,
    frame_range: Tuple[int, int],
    preset: RenderPreset,
) -> str:
    """Render an alpha PNG frame sequence ready for FFmpeg WebM/MP4 encoding."""
    os.makedirs(output_dir, exist_ok=True)
    scene = bpy.context.scene
    scene.frame_start = frame_range[0]
    scene.frame_end = frame_range[1]
    scene.render.resolution_x = preset.width
    scene.render.resolution_y = preset.height
    scene.render.filepath = os.path.join(output_dir, f"{prefix}_")
    bpy.ops.render.render(animation=True)
    return output_dir
