"""Phase 4B Character 01 Builder, Animator, Renderer & GLB Exporter.

Builds ONE temporary high-quality realistic adult human performer using free CC0
MPFB2 / MakeHuman assets rigged to a Mixamo-compatible humanoid skeleton, saves
the Blender scene, renders preview portrait/fullbody images + walking and
idle/breathing/head/turn animation sequences with Eevee Next, and exports an
animation-ready Draco GLB compatible with CharacterGlbViewer.tsx.

NOTE: This asset is explicitly a temporary CC0 technical performer for visual
verification — NOT an authorized original Money Heist actor likeness.
"""

from __future__ import annotations

import json
import math
import os
import sys
import time
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

from bl_ext.blender_org.mpfb.services.assetservice import AssetService
from bl_ext.blender_org.mpfb.services.humanservice import HumanService


REPO_ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = REPO_ROOT / "artifacts" / "phase-4b-char01"
MPFB_DATA = Path(r"P:\Tools\BlenderUser\extensions\.user\blender_org\mpfb\data")

ASSET_PATHS = {
    "skin": str(MPFB_DATA / "skins" / "young_caucasian_male" / "young_caucasian_male.mhmat"),
    "eyes": str(MPFB_DATA / "eyes" / "high-poly" / "high-poly.mhclo"),
    "eyebrows": str(MPFB_DATA / "eyebrows" / "eyebrow002" / "eyebrow002.mhclo"),
    "eyelashes": str(MPFB_DATA / "eyelashes" / "eyelashes01" / "eyelashes01.mhclo"),
    "teeth": str(MPFB_DATA / "teeth" / "teeth_base" / "teeth_base.mhclo"),
    "hair": str(MPFB_DATA / "hair" / "short04" / "short04.mhclo"),
    "suit": str(MPFB_DATA / "clothes" / "male_casualsuit01" / "male_casualsuit01.mhclo"),
    "boots": str(MPFB_DATA / "clothes" / "toigo_ankle_boots_male" / "toigo_ankle_boots_male.mhclo"),
}


def ensure_dirs() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "walk_frames").mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "idle_frames").mkdir(parents=True, exist_ok=True)


def clamp_textures_to_2k() -> list[dict[str, object]]:
    """Resize any loaded image larger than 2048px down to <=2048px to protect VRAM."""
    resized = []
    for img in bpy.data.images:
        if img.source != "FILE" or img.size[0] == 0 or img.size[1] == 0:
            continue
        w, h = img.size[0], img.size[1]
        if max(w, h) > 2048:
            scale = 2048.0 / float(max(w, h))
            nw = max(256, int(round(w * scale)))
            nh = max(256, int(round(h * scale)))
            img.scale(nw, nh)
            img.pack()
            resized.append({"name": img.name, "from": [w, h], "to": [nw, nh]})
    return resized


def apply_pose_ordered(
    rig: bpy.types.Object,
    bone_name: str,
    steps: list[tuple[str, float]],
) -> None:
    """Apply ordered extrinsic armature-space rotations right-to-left (first item applied first)."""
    pb = rig.pose.bones.get(bone_name)
    b = rig.data.bones.get(bone_name)
    if pb is None or b is None:
        return
    pb.rotation_mode = "XYZ"
    r_world = Matrix.Identity(3)
    for axis, deg in steps:
        if abs(deg) > 1e-5:
            r_world = Matrix.Rotation(math.radians(deg), 3, axis) @ r_world
    b_rest = b.matrix_local.to_3x3()
    r_local = b_rest.inverted() @ r_world @ b_rest
    pb.rotation_euler = r_local.to_euler("XYZ")


def apply_pose_rotation_armature(rig: bpy.types.Object, bone_name: str, rx_deg: float = 0.0, ry_deg: float = 0.0, rz_deg: float = 0.0) -> None:
    """Set pose bone rotation around armature axes X -> Y -> Z."""
    apply_pose_ordered(rig, bone_name, [("X", rx_deg), ("Y", ry_deg), ("Z", rz_deg)])


def curl_relaxed_fingers(rig: bpy.types.Object, flex_scale: float = 1.0) -> list[str]:
    """Curl left/right hand fingers gently inward toward palm for natural relaxed human hands."""
    touched: list[str] = []
    finger_specs = [
        ("Index", (16.0, 22.0, 14.0)),
        ("Middle", (18.0, 25.0, 16.0)),
        ("Ring", (20.0, 28.0, 18.0)),
        ("Pinky", (22.0, 30.0, 20.0)),
    ]
    for side, sign in [("Left", 1.0), ("Right", -1.0)]:
        for finger, degs in finger_specs:
            for idx, deg in enumerate(degs, start=1):
                bname = f"mixamorig:{side}Hand{finger}{idx}"
                if bname in rig.pose.bones:
                    apply_pose_ordered(rig, bname, [("Y", sign * deg * flex_scale)])
                    touched.append(bname)
        for idx, deg in [(1, 10.0), (2, 16.0), (3, 12.0)]:
            bname = f"mixamorig:{side}HandThumb{idx}"
            if bname in rig.pose.bones:
                apply_pose_ordered(rig, bname, [("Y", -sign * deg * 0.4 * flex_scale), ("Z", sign * deg * flex_scale)])
                touched.append(bname)
    return touched


def apply_hips_world_offset(rig: bpy.types.Object, dx: float = 0.0, dy: float = 0.0, dz: float = 0.0) -> None:
    """Set Hips bone location corresponding to an offset in armature space (meters)."""
    pb = rig.pose.bones.get("mixamorig:Hips")
    b = rig.data.bones.get("mixamorig:Hips")
    if pb is None or b is None:
        return
    b_rest = b.matrix_local.to_3x3()
    pb.location = b_rest.inverted() @ Vector((dx, dy, dz))


def lowest_boot_z(rig: bpy.types.Object, boots_obj: bpy.types.Object) -> float:
    """Evaluate deformed boots mesh and return minimum world Z coordinate."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = boots_obj.evaluated_get(depsgraph)
    mesh = eval_obj.to_mesh()
    mw = eval_obj.matrix_world
    min_z = 999.0
    for v in mesh.vertices:
        wz = (mw @ v.co).z
        if wz < min_z:
            min_z = wz
    eval_obj.to_mesh_clear()
    return min_z


def build_character() -> tuple[bpy.types.Object, bpy.types.Object, dict[str, bpy.types.Object]]:
    AssetService.update_all_asset_lists()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Natural adult proportions
    macros = {
        "gender": 1.0,
        "age": 0.48,
        "muscle": 0.58,
        "weight": 0.44,
        "proportions": 0.54,
        "height": 0.56,
        "cupsize": 0.50,
        "firmness": 0.50,
        "race": {"asian": 0.22, "caucasian": 0.66, "african": 0.12},
    }
    human = HumanService.create_human(
        mask_helpers=True,
        detailed_helpers=True,
        extra_vertex_groups=True,
        feet_on_ground=True,
        scale=0.1,
        macro_detail_dict=macros,
    )
    human.name = "TempPerformer01_Body"

    rig = HumanService.add_builtin_rig(human, "mixamo", import_weights=True)
    rig.name = "TempPerformer01_Rig"

    HumanService.set_character_skin(
        ASSET_PATHS["skin"],
        human,
        skin_type="ENHANCED_SSS",
        material_instances=True,
    )

    specs = [
        ("eyes", "Eyes", "TempPerformer01_Eyes"),
        ("eyebrows", "Eyebrows", "TempPerformer01_Eyebrows"),
        ("eyelashes", "Eyelashes", "TempPerformer01_Eyelashes"),
        ("teeth", "Teeth", "TempPerformer01_Teeth"),
        ("hair", "Hair", "TempPerformer01_Hair"),
        ("suit", "Clothes", "TempPerformer01_Jumpsuit"),
        ("boots", "Clothes", "TempPerformer01_Boots"),
    ]
    parts: dict[str, bpy.types.Object] = {"body": human}
    for key, asset_type, obj_name in specs:
        obj = HumanService.add_mhclo_asset(
            ASSET_PATHS[key],
            human,
            asset_type=asset_type,
            subdiv_levels=1,
            material_type="MAKESKIN",
            set_up_rigging=True,
            interpolate_weights=True,
            import_subrig=False,
            import_weights=True,
        )
        obj.name = obj_name
        parts[key] = obj

    # Slight outward clearances so trouser hem covers ankle boots and hair strands clear scalp cleanly
    disp = parts["suit"].modifiers.new(name="CuffClearance", type="DISPLACE")
    disp.strength = 0.0048
    disp.mid_level = 0.0

    disp_hair = parts["hair"].modifiers.new(name="ScalpClearance", type="DISPLACE")
    disp_hair.strength = 0.0028
    disp_hair.mid_level = 0.0

    clamp_textures_to_2k()
    enhance_materials(parts)
    snap_rig_to_ground(rig, parts["boots"])
    return rig, human, parts


def snap_rig_to_ground(rig: bpy.types.Object, boots_obj: bpy.types.Object) -> None:
    """Adjust rig object Z so boot soles rest cleanly at world Z=0."""
    bpy.context.view_layer.update()
    z_min = lowest_boot_z(rig, boots_obj)
    rig.location.z -= z_min
    bpy.context.view_layer.update()


def enhance_materials(parts: dict[str, bpy.types.Object]) -> None:
    """Configure realistic crimson fabric weave, leather boots, hair alpha, and wet eyes."""
    # 1. Uniform / Jumpsuit -> Deep Heist Crimson woven cotton twill (preserving belt/shadow luminance)
    suit_obj = parts["suit"]
    for mat in suit_obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        nodes = nt.nodes
        links = nt.links
        bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
        diff_tex = next((n for n in nodes if n.name == "diffuseTexture"), None)
        ao_tex = next((n for n in nodes if n.name == "aomapTexture"), None)
        bump = next((n for n in nodes if n.type == "BUMP"), None)
        if not bsdf:
            continue

        bw = nodes.new("ShaderNodeRGBToBW")
        bw.location = (-380, 260)
        if diff_tex:
            links.new(diff_tex.outputs["Color"], bw.inputs["Color"])

        ao_mult = nodes.new("ShaderNodeMix")
        ao_mult.data_type = "RGBA"
        ao_mult.blend_type = "MULTIPLY"
        ao_mult.inputs["Factor"].default_value = 0.85
        ao_mult.location = (-210, 260)
        links.new(bw.outputs["Val"], ao_mult.inputs[6])
        if ao_tex:
            links.new(ao_tex.outputs["Color"], ao_mult.inputs[7])
        else:
            ao_mult.inputs[7].default_value = (1, 1, 1, 1)

        # male_casualsuit01_diffuse.png is dark slate (lum ~0.12-0.25); lift luminance into rich heist crimson
        crimson_ramp = nodes.new("ShaderNodeValToRGB")
        crimson_ramp.location = (-40, 280)
        el0 = crimson_ramp.color_ramp.elements[0]
        el0.position = 0.03
        el0.color = (0.025, 0.003, 0.004, 1.0)
        el_mid = crimson_ramp.color_ramp.elements.new(0.11)
        el_mid.color = (0.36, 0.012, 0.016, 1.0)
        el1 = crimson_ramp.color_ramp.elements[2]
        el1.position = 0.24
        el1.color = (0.72, 0.024, 0.034, 1.0)
        links.new(ao_mult.outputs[2], crimson_ramp.inputs["Fac"])
        links.new(crimson_ramp.outputs["Color"], bsdf.inputs["Base Color"])

        # Ultra-fine cloth grain micro-bump + subtle fabric roughness variation (no coarse moire bands)
        tc = nodes.new("ShaderNodeTexCoord")
        tc.location = (-900, -180)
        weave_noise = nodes.new("ShaderNodeTexNoise")
        weave_noise.inputs["Scale"].default_value = 420.0
        weave_noise.inputs["Detail"].default_value = 8.0
        weave_noise.inputs["Roughness"].default_value = 0.65
        weave_noise.location = (-680, -180)
        links.new(tc.outputs["UV"], weave_noise.inputs["Vector"])

        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 28.0
        noise.inputs["Detail"].default_value = 5.0
        noise.location = (-680, -380)
        links.new(tc.outputs["UV"], noise.inputs["Vector"])

        rough_ramp = nodes.new("ShaderNodeValToRGB")
        rough_ramp.location = (-360, -320)
        rough_ramp.color_ramp.elements[0].position = 0.25
        rough_ramp.color_ramp.elements[0].color = (0.78, 0.78, 0.78, 1.0)
        rough_ramp.color_ramp.elements[1].position = 0.78
        rough_ramp.color_ramp.elements[1].color = (0.92, 0.92, 0.92, 1.0)
        links.new(noise.outputs["Fac"], rough_ramp.inputs["Fac"])
        if "Roughness" in bsdf.inputs:
            links.new(rough_ramp.outputs["Color"], bsdf.inputs["Roughness"])
        if "Sheen Weight" in bsdf.inputs:
            bsdf.inputs["Sheen Weight"].default_value = 0.30
        if "Sheen Roughness" in bsdf.inputs:
            bsdf.inputs["Sheen Roughness"].default_value = 0.65
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.26

        if bump:
            links.new(weave_noise.outputs["Fac"], bump.inputs["Height"])
            bump.inputs["Strength"].default_value = 0.045
            bump.inputs["Distance"].default_value = 0.0015

    # 2. Boots -> Deep matte tactical black-charcoal leather
    boots_obj = parts["boots"]
    for mat in boots_obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        nodes = nt.nodes
        links = nt.links
        bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
        diff_tex = next((n for n in nodes if n.name == "diffuseTexture"), None)
        if not bsdf:
            continue
        if diff_tex:
            tint = nodes.new("ShaderNodeMix")
            tint.data_type = "RGBA"
            tint.blend_type = "MULTIPLY"
            tint.inputs["Factor"].default_value = 1.0
            tint.inputs[7].default_value = (0.14, 0.14, 0.15, 1.0)
            links.new(diff_tex.outputs["Color"], tint.inputs[6])
            links.new(tint.outputs[2], bsdf.inputs["Base Color"])
        if "Roughness" in bsdf.inputs and not bsdf.inputs["Roughness"].is_linked:
            bsdf.inputs["Roughness"].default_value = 0.44
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 0.15

    # 3. Hair / Eyebrows / Eyelashes -> Dark natural matte hair + proper Eevee alpha cutout/dithered
    for key, tint_col, rough_val, spec_val in [
        ("hair", (0.14, 0.10, 0.08, 1.0), 0.74, 0.14),
        ("eyebrows", (0.12, 0.09, 0.07, 1.0), 0.65, 0.18),
        ("eyelashes", (0.04, 0.03, 0.03, 1.0), 0.55, 0.20),
    ]:
        obj = parts[key]
        for mat in obj.data.materials:
            if not mat or not mat.use_nodes:
                continue
            mat.surface_render_method = "DITHERED"
            nt = mat.node_tree
            nodes = nt.nodes
            links = nt.links
            bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
            diff_tex = next((n for n in nodes if n.name == "diffuseTexture"), None)
            if bsdf and diff_tex:
                dark = nodes.new("ShaderNodeMix")
                dark.data_type = "RGBA"
                dark.blend_type = "MULTIPLY"
                dark.inputs["Factor"].default_value = 1.0
                dark.inputs[7].default_value = tint_col
                links.new(diff_tex.outputs["Color"], dark.inputs[6])
                links.new(dark.outputs[2], bsdf.inputs["Base Color"])
                bsdf.inputs["Roughness"].default_value = rough_val
                if "Specular IOR Level" in bsdf.inputs:
                    bsdf.inputs["Specular IOR Level"].default_value = spec_val
                if "Alpha" in bsdf.inputs and "Alpha" in diff_tex.outputs:
                    links.new(diff_tex.outputs["Alpha"], bsdf.inputs["Alpha"])

    # 4. Eyes -> Crisp glossy cornea catchlights
    for mat in parts["eyes"].data.materials:
        if not mat or not mat.use_nodes:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf:
            bsdf.inputs["Roughness"].default_value = 0.08
            if "Coat Weight" in bsdf.inputs:
                bsdf.inputs["Coat Weight"].default_value = 0.65
                bsdf.inputs["Coat Roughness"].default_value = 0.02


def build_stage_and_lights(rig: bpy.types.Object) -> dict[str, bpy.types.Object]:
    """Create obsidian studio floor, dark gradient backdrop, and red-and-black cinematic lighting."""
    # Studio floor plane
    bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    floor.name = "Studio_Floor"
    floor_mat = bpy.data.materials.new("Obsidian_Studio_Floor")
    floor_mat.use_nodes = True
    nt = floor_mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.015, 0.014, 0.016, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.36
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.45
    # Subtle micro texture on floor so foot travel/contact is clearly readable
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 12.0
    noise.inputs["Detail"].default_value = 4.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.03
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.28, 0.28, 0.28, 1.0)
    ramp.color_ramp.elements[1].color = (0.48, 0.48, 0.48, 1.0)
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    floor.data.materials.append(floor_mat)

    # Dark curved studio backdrop behind performer (+Y)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=6.5, depth=7.0, location=(0.0, 2.2, 3.5))
    bg = bpy.context.active_object
    bg.name = "Studio_Backdrop"
    bg_mat = bpy.data.materials.new("Crimson_Obsidian_Backdrop")
    bg_mat.use_nodes = True
    bg_bsdf = bg_mat.node_tree.nodes["Principled BSDF"]
    bg_bsdf.inputs["Base Color"].default_value = (0.010, 0.008, 0.010, 1.0)
    bg_bsdf.inputs["Roughness"].default_value = 0.92
    bg.data.materials.append(bg_mat)
    # Remove front/top/bottom caps by deleting verts where y < 0.8 or z > 5.8
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for p in bg.data.polygons:
        c = bg.matrix_world @ p.center
        if c.y < 1.2 or c.z < 0.05 or c.z > 6.5:
            p.select = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.delete(type="FACE")
    bpy.ops.object.mode_set(mode="OBJECT")

    # World ambient: very deep #080808 studio Void
    world = bpy.data.worlds.new("HeistStudioWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    wnodes = world.node_tree.nodes
    wbg = wnodes.get("Background")
    if wbg:
        wbg.inputs["Color"].default_value = (0.012, 0.006, 0.007, 1.0)
        wbg.inputs["Strength"].default_value = 0.55

    def add_area_light(name: str, loc: tuple[float, float, float], target_z: float, color: tuple[float, float, float], energy: float, size: float) -> bpy.types.Object:
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.color = color
        ldata.energy = energy
        ldata.size = size
        lobj = bpy.data.objects.new(name, ldata)
        bpy.context.scene.collection.objects.link(lobj)
        lobj.location = loc
        direction = Vector((0.0, 0.0, target_z)) - Vector(loc)
        lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        return lobj

    # Three-point + crimson rim cinematic lighting (soft wrap for natural realistic skin tones)
    key = add_area_light("Key_Warm_Light", (-2.4, -3.0, 2.35), 1.25, (1.0, 0.93, 0.89), 165.0, 2.8)
    crimson_rim = add_area_light("Rim_Crimson_E50914", (1.9, 1.7, 2.05), 1.25, (0.90, 0.035, 0.08), 320.0, 1.5)
    maroon_fill = add_area_light("Fill_Maroon_800000", (2.4, -2.3, 1.35), 1.05, (0.50, 0.02, 0.03), 85.0, 2.4)
    hair_kicker = add_area_light("Kicker_Top_Hair", (-0.5, 1.5, 2.9), 1.58, (0.88, 0.92, 1.0), 75.0, 1.4)
    eye_catch = add_area_light("Catchlight_Face", (-0.25, -2.1, 1.85), 1.55, (1.0, 0.96, 0.92), 28.0, 1.6)
    floor_spot = add_area_light("Backdrop_Crimson_Glow", (0.0, 2.4, 1.3), 1.10, (0.90, 0.035, 0.08), 95.0, 2.4)

    # Camera
    cam_data = bpy.data.cameras.new("Cinematic_Camera")
    cam_data.lens = 50.0
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("Cinematic_Camera", cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    return {
        "floor": floor,
        "backdrop": bg,
        "key": key,
        "rim": crimson_rim,
        "fill": maroon_fill,
        "kicker": hair_kicker,
        "backdrop_glow": floor_spot,
        "camera": cam_obj,
    }


def aim_camera(cam: bpy.types.Object, loc: Vector, look_at: Vector, lens: float = 50.0) -> None:
    cam.location = loc
    cam.data.lens = lens
    cam.rotation_euler = (look_at - loc).to_track_quat("-Z", "Y").to_euler()


def set_keyframe_action(rig: bpy.types.Object, action_name: str, fps: int = 24) -> bpy.types.Action:
    if rig.animation_data is None:
        rig.animation_data_create()
    action = bpy.data.actions.new(name=action_name)
    rig.animation_data.action = action
    return action


def key_pose_bones(rig: bpy.types.Object, frame: int, bone_names: list[str], include_hips_loc: bool = True) -> None:
    for bname in bone_names:
        pb = rig.pose.bones.get(bname)
        if pb is None:
            continue
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        if include_hips_loc and bname == "mixamorig:Hips":
            pb.keyframe_insert(data_path="location", frame=frame)


def make_fcurves_smooth(action: bpy.types.Action, make_cyclic: bool = False) -> None:
    for fc in action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "BEZIER"
            kp.handle_left_type = "AUTO_CLAMPED"
            kp.handle_right_type = "AUTO_CLAMPED"
        if make_cyclic:
            mod = fc.modifiers.new(type="CYCLES")
            mod.mode_before = "REPEAT"
            mod.mode_after = "REPEAT"


def reset_pose(rig: bpy.types.Object) -> None:
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.location = (0.0, 0.0, 0.0)


def author_walk_action(rig: bpy.types.Object, boots_obj: bpy.types.Object, total_frames: int = 96) -> bpy.types.Action:
    """Author a grounded natural 96-frame (4.0s @ 24fps) walk cycle (4 loops of 24 frames) advancing slightly or grounded."""
    action = set_keyframe_action(rig, "walk")
    cycle_len = 24  # 1.0s per stride cycle (left step + right step)
    animated_bones = [
        "mixamorig:Hips",
        "mixamorig:Spine",
        "mixamorig:Spine1",
        "mixamorig:Spine2",
        "mixamorig:Neck",
        "mixamorig:Head",
        "mixamorig:LeftShoulder",
        "mixamorig:LeftArm",
        "mixamorig:LeftForeArm",
        "mixamorig:RightShoulder",
        "mixamorig:RightArm",
        "mixamorig:RightForeArm",
        "mixamorig:LeftUpLeg",
        "mixamorig:LeftLeg",
        "mixamorig:LeftFoot",
        "mixamorig:LeftToeBase",
        "mixamorig:RightUpLeg",
        "mixamorig:RightLeg",
        "mixamorig:RightFoot",
        "mixamorig:RightToeBase",
    ]

    # Walk parameters sampled cleanly across one stride cycle [0..24], repeated across 96 frames
    # Forward stride moves toward -Y. Negative rx swings leg/arm toward -Y (forward).
    # Positive rx bends knee backward (+Y). Negative rx dorsiflexes foot (toes up).
    # Walk moves gently forward on floor: speed ~1.10 m/s => 1.10 m per 24f cycle => 4.4 m over 96f,
    # centered around y = +1.8m -> y = -1.6m, keeping feet visually traveling with zero skating!
    # Wait: let's keyframe exact loop at 0, 3, 6, 9, 12, 15, 18, 21, ..., 96 so Hips moves smoothly forward at constant speed
    # while stance foot stays planted during contact!
    stride_len = 1.08  # meters per full 2-step cycle (0.54m per step)
    start_y = 1.75
    rig_base_z = rig.location.z

    for f in range(0, total_frames + 1, 3):
        t = (f % cycle_len) / float(cycle_len)  # 0.0 -> 1.0
        phase = t * 2.0 * math.pi  # 0 = Left heel strike, pi/2 = Left midstance, pi = Right heel strike, 3pi/2 = Right midstance

        reset_pose(rig)

        # Left leg phase pL = phase; Right leg phase pR = phase + pi
        def leg_angles(p: float) -> tuple[float, float, float, float]:
            # p=0: heel strike (thigh -24°, knee +6°, foot -14° toes up)
            # p=pi/2: midstance passing (thigh +2°, knee +8°, foot +0° flat)
            # p=pi: push-off / toe-off (thigh +20°, knee +28°, foot +18° toes down)
            # p=3pi/2: swing-through (thigh -12°, knee +52°, foot -6° clearance)
            thigh_rx = -23.0 * math.cos(p) + 2.0 * math.sin(p)
            # Knee bends strongly during swing (p around 3pi/2, where -sin(p) > 0) and lightly at heel cushion & pushoff
            knee_rx = 26.0 - 24.0 * math.sin(p) + 6.0 * math.cos(2.0 * p)
            knee_rx = max(4.0, knee_rx)
            # Foot compensates so sole stays near horizontal during stance and lifts toes on swing
            foot_rx = -11.0 * math.cos(p) + 12.0 * math.sin(p) * 0.4
            toe_rx = 8.0 * max(0.0, -math.cos(p))
            return thigh_rx, knee_rx, foot_rx, toe_rx

        l_thigh, l_knee, l_foot, l_toe = leg_angles(phase)
        r_thigh, r_knee, r_foot, r_toe = leg_angles(phase + math.pi)

        # Rest A-pose already has ~39deg elbow forward bend; small +/- X keeps arms swinging cleanly by outer hips
        l_arm_swing = 16.0 * math.cos(phase) + 4.0
        r_arm_swing = -16.0 * math.cos(phase) + 4.0
        l_forearm = 10.0 - 12.0 * max(0.0, -math.cos(phase))
        r_forearm = 10.0 - 12.0 * max(0.0, math.cos(phase))

        # Subtle natural pelvis twist, lateral sway, and torso counter-rotation
        hips_yaw = 5.5 * math.cos(phase)
        hips_sway_x = 0.022 * math.sin(phase)
        hips_fwd_y = start_y - (f / float(cycle_len)) * stride_len - rig.location.y

        spine_yaw = -3.0 * math.cos(phase)
        chest_yaw = -4.5 * math.cos(phase)
        chest_breath_rx = -1.2 * math.sin(2.0 * phase)
        head_stab_yaw = 2.0 * math.cos(phase)
        head_rx = 2.0  # Confident forward gaze

        apply_pose_rotation_armature(rig, "mixamorig:Hips", rx_deg=2.0, ry_deg=0.0, rz_deg=hips_yaw)
        apply_pose_rotation_armature(rig, "mixamorig:Spine", rx_deg=1.0, ry_deg=0.0, rz_deg=spine_yaw)
        apply_pose_rotation_armature(rig, "mixamorig:Spine1", rx_deg=1.0, ry_deg=0.0, rz_deg=spine_yaw * 0.5)
        apply_pose_rotation_armature(rig, "mixamorig:Spine2", rx_deg=chest_breath_rx, ry_deg=0.0, rz_deg=chest_yaw)
        apply_pose_rotation_armature(rig, "mixamorig:Neck", rx_deg=-1.0, ry_deg=0.0, rz_deg=head_stab_yaw * 0.4)
        apply_pose_rotation_armature(rig, "mixamorig:Head", rx_deg=head_rx, ry_deg=0.0, rz_deg=head_stab_yaw)

        apply_pose_rotation_armature(rig, "mixamorig:LeftShoulder", rx_deg=0.0, ry_deg=2.0, rz_deg=-1.5 * math.cos(phase))
        apply_pose_ordered(rig, "mixamorig:LeftArm", [("Y", 30.0), ("X", l_arm_swing)])
        apply_pose_ordered(rig, "mixamorig:LeftForeArm", [("Y", 2.0), ("X", l_forearm), ("Z", -2.0)])

        apply_pose_rotation_armature(rig, "mixamorig:RightShoulder", rx_deg=0.0, ry_deg=-2.0, rz_deg=1.5 * math.cos(phase))
        apply_pose_ordered(rig, "mixamorig:RightArm", [("Y", -30.0), ("X", r_arm_swing)])
        apply_pose_ordered(rig, "mixamorig:RightForeArm", [("Y", -2.0), ("X", r_forearm), ("Z", 2.0)])

        finger_bones = curl_relaxed_fingers(rig, flex_scale=0.55)

        apply_pose_rotation_armature(rig, "mixamorig:LeftUpLeg", rx_deg=l_thigh, ry_deg=3.5, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:LeftLeg", rx_deg=l_knee, ry_deg=0.0, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:LeftFoot", rx_deg=l_foot, ry_deg=0.0, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:LeftToeBase", rx_deg=l_toe, ry_deg=0.0, rz_deg=0.0)

        apply_pose_rotation_armature(rig, "mixamorig:RightUpLeg", rx_deg=r_thigh, ry_deg=-3.5, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:RightLeg", rx_deg=r_knee, ry_deg=0.0, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:RightFoot", rx_deg=r_foot, ry_deg=0.0, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:RightToeBase", rx_deg=r_toe, ry_deg=0.0, rz_deg=0.0)

        # Evaluate lowest boot sole so stance foot kisses z = 0 cleanly without sinking or floating
        apply_hips_world_offset(rig, dx=hips_sway_x, dy=hips_fwd_y, dz=0.0)
        bpy.context.view_layer.update()
        min_z = lowest_boot_z(rig, boots_obj)
        apply_hips_world_offset(rig, dx=hips_sway_x, dy=hips_fwd_y, dz=-min_z)
        bpy.context.view_layer.update()

        key_pose_bones(rig, f, animated_bones + finger_bones, include_hips_loc=True)

    make_fcurves_smooth(action, make_cyclic=False)
    return action


def author_idle_action(rig: bpy.types.Object, boots_obj: bpy.types.Object, total_frames: int = 96) -> bpy.types.Action:
    """Author 96-frame (4.0s @ 24fps) standing idle with natural breathing, weight shift, head glance, and subtle 28deg turn."""
    action = set_keyframe_action(rig, "idle")
    animated_bones = [
        "mixamorig:Hips",
        "mixamorig:Spine",
        "mixamorig:Spine1",
        "mixamorig:Spine2",
        "mixamorig:Neck",
        "mixamorig:Head",
        "mixamorig:LeftShoulder",
        "mixamorig:LeftArm",
        "mixamorig:LeftForeArm",
        "mixamorig:RightShoulder",
        "mixamorig:RightArm",
        "mixamorig:RightForeArm",
        "mixamorig:LeftUpLeg",
        "mixamorig:LeftLeg",
        "mixamorig:LeftFoot",
        "mixamorig:RightUpLeg",
        "mixamorig:RightLeg",
        "mixamorig:RightFoot",
    ]

    for f in range(0, total_frames + 1, 4):
        t = f / float(total_frames)  # 0..1
        p = t * 2.0 * math.pi

        reset_pose(rig)

        # 2 full breathing cycles in 4s (0.5 Hz -> deep calm breath)
        breath = 0.5 - 0.5 * math.cos(2.0 * p)  # 0..1 smooth inhale/exhale
        # Subtle weight shift left <-> right across 4s
        weight_sway = math.sin(p)
        # Smooth partial turn (0 -> +26 deg left-quarter glance around mid-clip, then calm return to front)
        turn_bell = 0.5 - 0.5 * math.cos(p)  # peaks cleanly at frame 48, 0 at start & end
        body_turn = 14.0 * turn_bell
        head_turn = 18.0 * turn_bell + 4.0 * math.sin(p * 2.0)
        head_tilt = -2.2 * breath + 1.5 * math.sin(p)

        # Hips + grounded stance
        apply_pose_rotation_armature(rig, "mixamorig:Hips", rx_deg=0.0, ry_deg=1.5 * weight_sway, rz_deg=body_turn * 0.45)
        apply_pose_rotation_armature(rig, "mixamorig:Spine", rx_deg=0.5 - 0.8 * breath, ry_deg=-1.2 * weight_sway, rz_deg=body_turn * 0.25)
        apply_pose_rotation_armature(rig, "mixamorig:Spine1", rx_deg=-1.4 * breath, ry_deg=0.0, rz_deg=body_turn * 0.15)
        apply_pose_rotation_armature(rig, "mixamorig:Spine2", rx_deg=-2.4 * breath, ry_deg=0.0, rz_deg=body_turn * 0.15)
        apply_pose_rotation_armature(rig, "mixamorig:Neck", rx_deg=0.8 * breath, ry_deg=0.0, rz_deg=head_turn * 0.35)
        apply_pose_rotation_armature(rig, "mixamorig:Head", rx_deg=head_tilt, ry_deg=2.2 * weight_sway, rz_deg=head_turn * 0.65)

        # Shoulders subtly rise on inhale; arms hang relaxed beside outer thighs/hips
        apply_pose_rotation_armature(rig, "mixamorig:LeftShoulder", rx_deg=-1.2 * breath, ry_deg=2.0 + 1.6 * breath, rz_deg=0.0)
        apply_pose_ordered(rig, "mixamorig:LeftArm", [("Y", 31.0), ("X", 5.0 + 1.5 * breath), ("Z", -body_turn * 0.1)])
        apply_pose_ordered(rig, "mixamorig:LeftForeArm", [("Y", 2.0), ("X", 14.0), ("Z", -2.0)])

        apply_pose_rotation_armature(rig, "mixamorig:RightShoulder", rx_deg=-1.2 * breath, ry_deg=-2.0 - 1.6 * breath, rz_deg=0.0)
        apply_pose_ordered(rig, "mixamorig:RightArm", [("Y", -31.0), ("X", 5.0 + 1.5 * breath), ("Z", -body_turn * 0.1)])
        apply_pose_ordered(rig, "mixamorig:RightForeArm", [("Y", -2.0), ("X", 14.0), ("Z", 2.0)])

        finger_bones = curl_relaxed_fingers(rig, flex_scale=0.52)

        # Subtle natural stance knees/feet anchored
        apply_pose_rotation_armature(rig, "mixamorig:LeftUpLeg", rx_deg=-2.0, ry_deg=2.0, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:LeftLeg", rx_deg=4.0, ry_deg=0.0, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:LeftFoot", rx_deg=-2.0, ry_deg=0.0, rz_deg=0.0)

        apply_pose_rotation_armature(rig, "mixamorig:RightUpLeg", rx_deg=-2.0, ry_deg=-2.0, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:RightLeg", rx_deg=4.0, ry_deg=0.0, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:RightFoot", rx_deg=-2.0, ry_deg=0.0, rz_deg=0.0)

        apply_hips_world_offset(rig, dx=0.015 * weight_sway, dy=0.0, dz=0.0)
        bpy.context.view_layer.update()
        min_z = lowest_boot_z(rig, boots_obj)
        apply_hips_world_offset(rig, dx=0.015 * weight_sway, dy=0.0, dz=-min_z)
        bpy.context.view_layer.update()

        key_pose_bones(rig, f, animated_bones + finger_bones, include_hips_loc=True)

    make_fcurves_smooth(action, make_cyclic=True)
    return action


def author_breathing_action(rig: bpy.types.Object, boots_obj: bpy.types.Object, total_frames: int = 72) -> bpy.types.Action:
    """Author calm 72-frame (3.0s @ 24fps) chest breathing + micro head-movement loop for GLB viewer."""
    action = set_keyframe_action(rig, "breathing")
    animated_bones = [
        "mixamorig:Hips",
        "mixamorig:Spine",
        "mixamorig:Spine1",
        "mixamorig:Spine2",
        "mixamorig:Neck",
        "mixamorig:Head",
        "mixamorig:LeftShoulder",
        "mixamorig:LeftArm",
        "mixamorig:LeftForeArm",
        "mixamorig:RightShoulder",
        "mixamorig:RightArm",
        "mixamorig:RightForeArm",
    ]
    for f in range(0, total_frames + 1, 6):
        p = (f / float(total_frames)) * 2.0 * math.pi
        breath = 0.5 - 0.5 * math.cos(p)
        reset_pose(rig)

        apply_pose_rotation_armature(rig, "mixamorig:Hips", rx_deg=0.0, ry_deg=0.0, rz_deg=0.0)
        apply_pose_rotation_armature(rig, "mixamorig:Spine", rx_deg=-1.0 * breath)
        apply_pose_rotation_armature(rig, "mixamorig:Spine1", rx_deg=-1.8 * breath)
        apply_pose_rotation_armature(rig, "mixamorig:Spine2", rx_deg=-2.8 * breath)
        apply_pose_rotation_armature(rig, "mixamorig:Neck", rx_deg=1.0 * breath, rz_deg=2.0 * math.sin(p))
        apply_pose_rotation_armature(rig, "mixamorig:Head", rx_deg=-1.5 * breath, rz_deg=3.5 * math.sin(p))
        apply_pose_rotation_armature(rig, "mixamorig:LeftShoulder", rx_deg=-1.5 * breath, ry_deg=2.0 * breath)
        apply_pose_ordered(rig, "mixamorig:LeftArm", [("Y", 31.0), ("X", 5.0)])
        apply_pose_ordered(rig, "mixamorig:LeftForeArm", [("Y", 2.0), ("X", 14.0), ("Z", -2.0)])
        apply_pose_rotation_armature(rig, "mixamorig:RightShoulder", rx_deg=-1.5 * breath, ry_deg=-2.0 * breath)
        apply_pose_ordered(rig, "mixamorig:RightArm", [("Y", -31.0), ("X", 5.0)])
        apply_pose_ordered(rig, "mixamorig:RightForeArm", [("Y", -2.0), ("X", 14.0), ("Z", 2.0)])
        finger_bones = curl_relaxed_fingers(rig, flex_scale=0.52)

        bpy.context.view_layer.update()
        min_z = lowest_boot_z(rig, boots_obj)
        apply_hips_world_offset(rig, dx=0.0, dy=0.0, dz=-min_z)
        bpy.context.view_layer.update()
        key_pose_bones(rig, f, animated_bones + finger_bones, include_hips_loc=True)

    make_fcurves_smooth(action, make_cyclic=True)
    return action


def configure_eevee_render(samples: int = 40) -> None:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.eevee.taa_render_samples = samples
    scene.eevee.use_raytracing = True
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.fps = 24
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = -0.05


def push_all_actions_to_nla(rig: bpy.types.Object, actions: list[bpy.types.Action]) -> None:
    if rig.animation_data is None:
        rig.animation_data_create()
    for tr in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(tr)
    for act in actions:
        tr = rig.animation_data.nla_tracks.new()
        tr.name = act.name
        strip = tr.strips.new(act.name, int(act.frame_range[0]), act)
        strip.name = act.name
        tr.mute = True


def _make_tinted_image(name: str, base_img: bpy.types.Image, transform_fn) -> bpy.types.Image:
    """Create an in-memory RGBA image by running a NumPy pixel transform on an existing Blender image."""
    import numpy as np

    w, h = base_img.size[0], base_img.size[1]
    pixels = np.empty(w * h * 4, dtype=np.float32)
    base_img.pixels.foreach_get(pixels)
    arr = pixels.reshape((h, w, 4))
    out_arr = transform_fn(arr)
    out_img = bpy.data.images.new(name=name, width=w, height=h, alpha=True)
    out_img.pixels.foreach_set(out_arr.astype(np.float32).ravel())
    out_img.pack()
    return out_img


def prepare_assets_for_glb(human: bpy.types.Object, parts: dict[str, bpy.types.Object]) -> None:
    """Apply mask/displace modifiers and bake shader tints to direct Principled textures for Three.js GLB."""
    import numpy as np

    # 1. Strip MPFB helper geometry & hidden torso/legs via MASK modifiers on Body
    if human.data.shape_keys:
        bpy.context.view_layer.objects.active = human
        bpy.ops.object.shape_key_remove(all=True)

    for m in list(human.modifiers):
        if m.type == "MASK":
            bpy.context.view_layer.objects.active = human
            try:
                bpy.ops.object.modifier_apply(modifier=m.name)
            except Exception:
                pass

    # Apply clearance DISPLACE modifiers; keep only ARMATURE for nimble browser WebGL
    for obj in parts.values():
        bpy.context.view_layer.objects.active = obj
        for m in list(obj.modifiers):
            if m.type == "DISPLACE":
                try:
                    bpy.ops.object.modifier_apply(modifier=m.name)
                except Exception:
                    pass
            elif m.type == "SUBSURF":
                obj.modifiers.remove(m)

    # 2. Unwrap Body ENHANCED_SSS group to direct Principled BSDF with DiffuseTexture
    for mat in human.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        grp = next((n for n in nt.nodes if n.type == "GROUP" and n.node_tree), None)
        if not grp:
            continue
        diff_node = next((n for n in grp.node_tree.nodes if n.type == "TEX_IMAGE" and n.name == "DiffuseTexture"), None)
        diff_img = diff_node.image if diff_node else None
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Roughness"].default_value = 0.50
        if diff_img:
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = diff_img
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        else:
            bsdf.inputs["Base Color"].default_value = (0.55, 0.36, 0.29, 1.0)
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # 3. Bake Suit crimson ramp + AO directly into a packed crimson diffuse image
    for mat in parts["suit"].data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        diff_node = next((n for n in nt.nodes if n.name == "diffuseTexture"), None)
        ao_node = next((n for n in nt.nodes if n.name == "aomapTexture"), None)
        norm_node = next((n for n in nt.nodes if n.name == "normalmapTexture"), None)
        diff_img = diff_node.image if diff_node else None
        ao_img = ao_node.image if ao_node else None
        norm_img = norm_node.image if norm_node else None

        crimson_img = None
        if diff_img:
            ao_arr = None
            if ao_img and ao_img.size[0] == diff_img.size[0] and ao_img.size[1] == diff_img.size[1]:
                raw_ao = np.empty(ao_img.size[0] * ao_img.size[1] * 4, dtype=np.float32)
                ao_img.pixels.foreach_get(raw_ao)
                ao_arr = raw_ao.reshape((ao_img.size[1], ao_img.size[0], 4))[:, :, :3].mean(axis=2)

            def _to_crimson(arr: np.ndarray) -> np.ndarray:
                # Luminance from diffuse (Blender image pixels are linear float)
                lum = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
                if ao_arr is not None:
                    lum = lum * (0.15 + 0.85 * ao_arr)
                # Piecewise match crimson_ramp stops: 0.03->dark, 0.11->deep crimson, 0.24->bright crimson
                r = np.interp(lum, [0.03, 0.11, 0.24], [0.025, 0.36, 0.72])
                g = np.interp(lum, [0.03, 0.11, 0.24], [0.003, 0.012, 0.024])
                b = np.interp(lum, [0.03, 0.11, 0.24], [0.004, 0.016, 0.034])
                out_c = np.stack([r, g, b, arr[:, :, 3]], axis=-1)
                return np.clip(out_c, 0.0, 1.0)

            crimson_img = _make_tinted_image("GLB_Suit_Crimson.png", diff_img, _to_crimson)

        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Roughness"].default_value = 0.84
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.26
        if crimson_img:
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = crimson_img
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if norm_img:
            ntex = nt.nodes.new("ShaderNodeTexImage")
            ntex.image = norm_img
            nmap = nt.nodes.new("ShaderNodeNormalMap")
            nt.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
            nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # 4. Bake Boots, Hair, Eyebrows, Eyelashes tints directly for GLTF 2.0 compatibility
    tint_specs = [
        ("boots", (0.14, 0.14, 0.15), 0.44, False),
        ("hair", (0.14, 0.10, 0.08), 0.74, True),
        ("eyebrows", (0.12, 0.09, 0.07), 0.65, True),
        ("eyelashes", (0.04, 0.03, 0.03), 0.55, True),
    ]
    for key, mult_rgb, rough, use_alpha in tint_specs:
        for mat in parts[key].data.materials:
            if not mat or not mat.use_nodes:
                continue
            nt = mat.node_tree
            diff_node = next((n for n in nt.nodes if n.name == "diffuseTexture"), None)
            norm_node = next((n for n in nt.nodes if n.name == "normalmapTexture"), None)
            diff_img = diff_node.image if diff_node else None
            norm_img = norm_node.image if norm_node else None
            baked = None
            if diff_img:
                mr, mg, mb = mult_rgb

                def _tint(arr: np.ndarray, r=mr, g=mg, b=mb) -> np.ndarray:
                    out_c = arr.copy()
                    out_c[:, :, 0] *= r
                    out_c[:, :, 1] *= g
                    out_c[:, :, 2] *= b
                    return np.clip(out_c, 0.0, 1.0)

                baked = _make_tinted_image(f"GLB_{key}_tinted.png", diff_img, _tint)

            nt.nodes.clear()
            out = nt.nodes.new("ShaderNodeOutputMaterial")
            bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
            bsdf.inputs["Roughness"].default_value = rough
            if key == "hair" and "Specular IOR Level" in bsdf.inputs:
                bsdf.inputs["Specular IOR Level"].default_value = 0.14
            if baked:
                tex = nt.nodes.new("ShaderNodeTexImage")
                tex.image = baked
                nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
                if use_alpha:
                    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
                    if hasattr(mat, "blend_method"):
                        mat.blend_method = "CLIP"
                        mat.alpha_threshold = 0.35
            if norm_img:
                ntex = nt.nodes.new("ShaderNodeTexImage")
                ntex.image = norm_img
                nmap = nt.nodes.new("ShaderNodeNormalMap")
                nt.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
                nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
            nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def export_character_glb(rig: bpy.types.Object, human: bpy.types.Object, parts: dict[str, bpy.types.Object], actions: list[bpy.types.Action]) -> Path:
    """Export rigged + animated character GLB (without studio floor/backdrop) with Draco compression."""
    glb_path = OUT_DIR / "realistic-character-test.glb"

    prepare_assets_for_glb(human, parts)
    push_all_actions_to_nla(rig, actions)
    # Default active action = idle, NLA tracks contain walk, idle, breathing
    idle_act = next(a for a in actions if a.name == "idle")
    rig.animation_data.action = idle_act

    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    for obj in parts.values():
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig

    bpy.ops.export_scene.gltf(
        filepath=str(glb_path),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_animations=True,
        export_nla_strips=True,
        export_nla_strips_merged_animation_name="",
        export_image_format="WEBP",
        export_image_quality=85,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_lights=False,
        export_cameras=False,
    )
    return glb_path


def main() -> None:
    stills_only = "--stills-only" in sys.argv
    glb_only = "--glb-only" in sys.argv
    t0 = time.perf_counter()
    ensure_dirs()

    if glb_only:
        blend_path = OUT_DIR / "realistic-character-test.blend"
        bpy.ops.wm.open_mainfile(filepath=str(blend_path))
        rig = bpy.data.objects["TempPerformer01_Rig"]
        human = bpy.data.objects["TempPerformer01_Body"]
        parts = {
            "body": human,
            "eyes": bpy.data.objects["TempPerformer01_Eyes"],
            "eyebrows": bpy.data.objects["TempPerformer01_Eyebrows"],
            "eyelashes": bpy.data.objects["TempPerformer01_Eyelashes"],
            "teeth": bpy.data.objects["TempPerformer01_Teeth"],
            "hair": bpy.data.objects["TempPerformer01_Hair"],
            "suit": bpy.data.objects["TempPerformer01_Jumpsuit"],
            "boots": bpy.data.objects["TempPerformer01_Boots"],
        }
        actions = [bpy.data.actions["walk"], bpy.data.actions["idle"], bpy.data.actions["breathing"]]
        glb_path = export_character_glb(rig, human, parts, actions)
        print("GLB_ONLY_EXPORTED:", str(glb_path), glb_path.stat().st_size, "elapsed_s=", round(time.perf_counter() - t0, 2))
        return

    rig, human, parts = build_character()
    scene_objs = build_stage_and_lights(rig)
    cam = scene_objs["camera"]
    configure_eevee_render(samples=40)

    # Author animations
    walk_act = author_walk_action(rig, parts["boots"], total_frames=96)
    idle_act = author_idle_action(rig, parts["boots"], total_frames=96)
    breath_act = author_breathing_action(rig, parts["boots"], total_frames=72)

    # Save main .blend BEFORE converting SSS skin shader for GLB export
    push_all_actions_to_nla(rig, [walk_act, idle_act, breath_act])
    rig.animation_data.action = idle_act
    bpy.context.scene.frame_set(0)

    blend_path = OUT_DIR / "realistic-character-test.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))

    metrics: dict[str, object] = {}

    def character_world_bounds() -> tuple[float, float, Vector]:
        depsgraph = bpy.context.evaluated_depsgraph_get()
        zs: list[float] = []
        for obj in [human, parts["hair"], parts["boots"]]:
            eo = obj.evaluated_get(depsgraph)
            m = eo.to_mesh()
            mw = eo.matrix_world
            for v in m.vertices:
                zs.append((mw @ v.co).z)
            eo.to_mesh_clear()
        head_bone_pos = rig.matrix_world @ rig.pose.bones["mixamorig:Head"].head
        return min(zs), max(zs), head_bone_pos

    # 1. Portrait render (idle frame 28: subtle natural head turn + catchlights)
    rig.animation_data.action = idle_act
    bpy.context.scene.frame_set(28)
    bpy.context.view_layer.update()
    z_min, z_max, head_pos = character_world_bounds()
    face_z = head_pos.z + 0.10  # nose bridge / eyes level
    metrics["world_bounds_idle_f28"] = {"z_min": round(z_min, 3), "z_max": round(z_max, 3), "face_z": round(face_z, 3)}
    aim_camera(cam, Vector((-0.30, -1.06, face_z + 0.02)), Vector((0.0, -0.02, face_z - 0.01)), lens=58.0)
    portrait_png = OUT_DIR / "character-portrait.png"
    bpy.context.scene.render.filepath = str(portrait_png)
    t_p = time.perf_counter()
    bpy.ops.render.render(write_still=True)
    metrics["portrait_render_s"] = round(time.perf_counter() - t_p, 2)

    # 2. Full-body hero still (frame 0 neutral hero stance)
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()
    z_min0, z_max0, _ = character_world_bounds()
    mid_z0 = 0.5 * (z_min0 + z_max0)
    aim_camera(cam, Vector((-0.82, -4.65, mid_z0 + 0.16)), Vector((0.0, 0.0, mid_z0 + 0.02)), lens=40.0)
    fullbody_png = OUT_DIR / "character-fullbody.png"
    bpy.context.scene.render.filepath = str(fullbody_png)
    t_fb = time.perf_counter()
    bpy.ops.render.render(write_still=True)
    metrics["fullbody_render_s"] = round(time.perf_counter() - t_fb, 2)

    # 3. Walk animation sequence (frames 0..95 -> 96 frames @ 24fps = 4.0s)
    rig.animation_data.action = walk_act
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = 95
    bpy.context.scene.frame_step = 1
    cam.animation_data_clear()
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()
    hips_y0 = (rig.matrix_world @ rig.pose.bones["mixamorig:Hips"].head).y
    aim_camera(cam, Vector((-1.75, hips_y0 - 4.05, 1.12)), Vector((0.0, hips_y0, mid_z0 + 0.02)), lens=38.0)
    cam.keyframe_insert(data_path="location", frame=0)
    cam.keyframe_insert(data_path="rotation_euler", frame=0)

    bpy.context.scene.frame_set(95)
    bpy.context.view_layer.update()
    hips_y95 = (rig.matrix_world @ rig.pose.bones["mixamorig:Hips"].head).y
    aim_camera(cam, Vector((-1.75, hips_y95 - 4.05, 1.12)), Vector((0.0, hips_y95, mid_z0 + 0.02)), lens=38.0)
    cam.keyframe_insert(data_path="location", frame=95)
    cam.keyframe_insert(data_path="rotation_euler", frame=95)

    if stills_only:
        # Render key mid-stride walk check frame 12 and mid-turn idle check frame 48
        bpy.context.scene.frame_set(12)
        bpy.context.view_layer.update()
        bpy.context.scene.render.filepath = str(OUT_DIR / "check-walk-f12.png")
        bpy.ops.render.render(write_still=True)

        cam.animation_data_clear()
        rig.animation_data.action = idle_act
        aim_camera(cam, Vector((-0.52, -2.25, 1.38)), Vector((0.0, 0.0, 1.28)), lens=45.0)
        bpy.context.scene.frame_set(48)
        bpy.context.view_layer.update()
        bpy.context.scene.render.filepath = str(OUT_DIR / "check-idle-f48.png")
        bpy.ops.render.render(write_still=True)
    else:
        bpy.context.scene.render.filepath = str(OUT_DIR / "walk_frames" / "frame_")
        t_walk = time.perf_counter()
        bpy.ops.render.render(animation=True)
        metrics["walk_render_s"] = round(time.perf_counter() - t_walk, 2)

        # 4. Idle + breathing + head + turn sequence (frames 0..95 -> 96 frames @ 24fps = 4.0s)
        cam.animation_data_clear()
        rig.animation_data.action = idle_act
        aim_camera(cam, Vector((-0.58, -2.35, 1.38)), Vector((0.0, 0.0, 1.28)), lens=45.0)
        cam.keyframe_insert(data_path="location", frame=0)
        cam.keyframe_insert(data_path="rotation_euler", frame=0)
        aim_camera(cam, Vector((-0.48, -2.18, 1.40)), Vector((0.0, 0.0, 1.30)), lens=46.0)
        cam.keyframe_insert(data_path="location", frame=48)
        cam.keyframe_insert(data_path="rotation_euler", frame=48)
        aim_camera(cam, Vector((-0.58, -2.35, 1.38)), Vector((0.0, 0.0, 1.28)), lens=45.0)
        cam.keyframe_insert(data_path="location", frame=95)
        cam.keyframe_insert(data_path="rotation_euler", frame=95)

        bpy.context.scene.render.filepath = str(OUT_DIR / "idle_frames" / "frame_")
        t_idle = time.perf_counter()
        bpy.ops.render.render(animation=True)
        metrics["idle_render_s"] = round(time.perf_counter() - t_idle, 2)

    # 5. Export GLB (after Eevee renders so ENHANCED_SSS is preserved in .blend and renders)
    t_glb = time.perf_counter()
    glb_path = export_character_glb(rig, human, parts, [walk_act, idle_act, breath_act])
    metrics["glb_export_s"] = round(time.perf_counter() - t_glb, 2)
    metrics["glb_bytes"] = glb_path.stat().st_size
    metrics["blend_bytes"] = blend_path.stat().st_size
    metrics["total_s"] = round(time.perf_counter() - t0, 2)

    (OUT_DIR / "render-metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print("PHASE4B_CHAR01_METRICS:", json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
