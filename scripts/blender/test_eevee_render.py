"""
Phase 4A Technical Rendering Test for Blender 4.5 LTS (Eevee Next) + RTX 4050.
Builds an obsidian-and-crimson architectural stage (reflective wet floor, brushed metallic
monolith ring, floating crimson light motes, and smooth Bezier camera dolly) and renders
a 48-frame 1280x720 24fps PNG sequence for FFmpeg MP4/WebM/WebP verification.

This is a technical rendering benchmark only — not a character animation or final intro.
"""

import math
import os
import sys
import time

import bpy
from mathutils import Vector

OUT_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "artifacts", "phase-4a-test")
)
FRAMES_DIR = os.path.join(OUT_DIR, "frames")
BLEND_PATH = os.path.join(OUT_DIR, "technical-test-scene.blend")


def main() -> None:
    t_start = time.perf_counter()
    os.makedirs(FRAMES_DIR, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    # Eevee Next configuration (720p @ 24fps, 48 frames = 2.0s)
    engine_ids = {item.identifier for item in scene.render.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engine_ids else "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 16
    if hasattr(scene.eevee, "use_raytracing"):
        scene.eevee.use_raytracing = True

    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 48
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    view_transforms = {
        item.identifier for item in scene.view_settings.bl_rna.properties["view_transform"].enum_items
    }
    if "AgX" in view_transforms:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"

    # Dark atmospheric world
    world = bpy.data.worlds.new("HeistTestWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.015, 0.006, 0.008, 1.0)
        bg.inputs[1].default_value = 0.35

    # Reflective obsidian ground plane
    bpy.ops.mesh.primitive_plane_add(size=24.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    floor.name = "ObsidianFloor"
    floor_mat = bpy.data.materials.new("ObsidianFloorMat")
    floor_mat.use_nodes = True
    bsdf = floor_mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.012, 0.012, 0.014, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.16
    bsdf.inputs["Metallic"].default_value = 0.25
    floor.data.materials.append(floor_mat)

    # Brushed steel ring & architectural pillars (technical test geometry)
    metal_mat = bpy.data.materials.new("BrushedSteelMat")
    metal_mat.use_nodes = True
    m_bsdf = metal_mat.node_tree.nodes.get("Principled BSDF")
    m_bsdf.inputs["Base Color"].default_value = (0.12, 0.12, 0.13, 1.0)
    m_bsdf.inputs["Metallic"].default_value = 0.92
    m_bsdf.inputs["Roughness"].default_value = 0.28

    crimson_emit = bpy.data.materials.new("CrimsonNeonMat")
    crimson_emit.use_nodes = True
    e_bsdf = crimson_emit.node_tree.nodes.get("Principled BSDF")
    e_bsdf.inputs["Base Color"].default_value = (0.898, 0.035, 0.078, 1.0)
    e_bsdf.inputs["Emission Color"].default_value = (0.898, 0.035, 0.078, 1.0)
    e_bsdf.inputs["Emission Strength"].default_value = 14.0

    # Central metallic ring with animated rotation
    bpy.ops.mesh.primitive_torus_add(
        major_radius=1.35, minor_radius=0.075, major_segments=64, minor_segments=24, location=(0.0, 0.0, 1.55)
    )
    ring = bpy.context.active_object
    ring.name = "VaultHaloRing"
    ring.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    ring.data.materials.append(metal_mat)
    ring.keyframe_insert(data_path="rotation_euler", frame=1)
    ring.rotation_euler = (math.radians(90.0), math.radians(35.0), math.radians(18.0))
    ring.keyframe_insert(data_path="rotation_euler", frame=48)

    # Inner glowing crimson core ring
    bpy.ops.mesh.primitive_torus_add(
        major_radius=1.18, minor_radius=0.018, major_segments=64, minor_segments=16, location=(0.0, 0.0, 1.55)
    )
    neon_ring = bpy.context.active_object
    neon_ring.name = "CrimsonCoreRing"
    neon_ring.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    neon_ring.data.materials.append(crimson_emit)

    # Flanking architectural pillars
    for idx, x_pos in enumerate((-2.8, -1.7, 1.7, 2.8)):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x_pos, 1.6 + abs(x_pos) * 0.35, 2.0))
        pillar = bpy.context.active_object
        pillar.name = f"Pillar_{idx}"
        pillar.scale = (0.32, 0.32, 4.0)
        pillar.data.materials.append(metal_mat)

    # Cinematic 3-point lighting
    def add_area(name, loc, rot_deg, energy, size, color):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = loc
        lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        return lobj

    add_area("KeyLight", (3.2, -3.4, 3.6), (56.0, 0.0, 42.0), 320.0, 1.8, (1.0, 0.93, 0.90))
    add_area("CrimsonRim", (-2.2, 2.8, 2.9), (-62.0, 0.0, -142.0), 520.0, 1.4, (0.898, 0.035, 0.078))
    add_area("MaroonFill", (-3.0, -2.0, 1.5), (74.0, 0.0, -52.0), 120.0, 2.4, (0.502, 0.0, 0.0))

    # Animated camera dolly push
    cam_data = bpy.data.cameras.new("TestCinemaCam")
    cam_data.lens = 38.0
    cam_data.dof.use_dof = True
    cam_data.dof.aperture_fstop = 2.8
    cam_obj = bpy.data.objects.new("TestCinemaCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)

    target = bpy.data.objects.new("CamTarget", None)
    bpy.context.collection.objects.link(target)
    target.location = Vector((0.0, 0.0, 1.48))
    cam_data.dof.focus_object = target

    track = cam_obj.constraints.new(type="TRACK_TO")
    track.target = target
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"

    cam_obj.location = Vector((-0.65, -5.8, 1.35))
    cam_obj.keyframe_insert(data_path="location", frame=1)
    cam_obj.location = Vector((0.25, -4.1, 1.52))
    cam_obj.keyframe_insert(data_path="location", frame=48)
    scene.camera = cam_obj

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print(f"SAVED_BLEND={BLEND_PATH}")

    scene.render.filepath = os.path.join(FRAMES_DIR, "frame_")
    bpy.ops.render.render(animation=True)
    elapsed = time.perf_counter() - t_start
    print(f"RENDER_COMPLETE_SECONDS={elapsed:.2f}")


if __name__ == "__main__":
    main()
