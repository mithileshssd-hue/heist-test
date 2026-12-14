"""
Configure PBR materials (clamped 1K-2K textures), dramatic red-and-black three-point
cinematic lighting, natural shadow catcher, and Eevee / Eevee Next render settings
for PENTAFEST'26 — THE HEIST.
"""

import bpy

from config import BRAND_COLORS, RenderPreset


def configure_eevee_render(preset: RenderPreset, transparent_bg: bool = True) -> None:
    """Configure Eevee (Next in Blender 4.2+, classic Eevee in 3.6-4.1) for RTX 4050."""
    scene = bpy.context.scene
    engine_ids = {item.identifier for item in scene.render.bl_rna.properties["engine"].enum_items}

    if "BLENDER_EEVEE_NEXT" in engine_ids:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
        scene.eevee.taa_render_samples = preset.samples
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = True
    else:
        scene.render.engine = "BLENDER_EEVEE"
        scene.eevee.taa_render_samples = preset.samples
        if hasattr(scene.eevee, "use_soft_shadows"):
            scene.eevee.use_soft_shadows = True
        if hasattr(scene.eevee, "use_gtao"):
            scene.eevee.use_gtao = True

    scene.render.resolution_x = preset.width
    scene.render.resolution_y = preset.height
    scene.render.resolution_percentage = 100
    scene.render.fps = preset.fps
    scene.render.film_transparent = transparent_bg
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent_bg else "RGB"
    scene.view_settings.view_transform = "AgX" if "AgX" in {
        item.identifier for item in scene.view_settings.bl_rna.properties["view_transform"].enum_items
    } else "Filmic"
    scene.view_settings.look = "Medium High Contrast" if transparent_bg else "None"


def optimize_materials(max_texture_size: int = 2048) -> None:
    """
    Ensure character materials use clean Principled BSDF settings and clamp oversized
    textures in viewport/render memory to keep RAM/VRAM within RTX 4050 limits.
    """
    for img in bpy.data.images:
        w, h = img.size[0], img.size[1]
        if w > max_texture_size or h > max_texture_size:
            scale = max_texture_size / max(w, h)
            img.scale(max(1, int(w * scale)), max(1, int(h * scale)))

    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                # Keep skin/cloth realistic (avoid overly glossy plastic look)
                roughness_input = node.inputs.get("Roughness")
                if roughness_input and not roughness_input.is_linked:
                    roughness_input.default_value = max(0.38, min(0.82, roughness_input.default_value))


def setup_heist_lighting() -> None:
    """Create dramatic red-and-black three-point cinema lighting + dark world background."""
    scene = bpy.context.scene

    # Obsidian dark world
    if scene.world is None:
        scene.world = bpy.data.worlds.new("HeistWorld")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (*BRAND_COLORS["background_obsidian"], 1.0)
        bg.inputs[1].default_value = 0.25

    def add_area_light(name: str, loc, rot_deg, energy: float, size: float, color):
        import math

        data = bpy.data.lights.new(name=name, type="AREA")
        data.energy = energy
        data.size = size
        data.color = color
        obj = bpy.data.objects.new(name=name, object_data=data)
        bpy.context.collection.objects.link(obj)
        obj.location = loc
        obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        return obj

    # 1. Warm-neutral sculpted Key Light (front-right 35 deg)
    add_area_light(
        "Heist_Key_Light",
        loc=(2.3, -2.4, 2.45),
        rot_deg=(58.0, 0.0, 42.0),
        energy=180.0,
        size=1.4,
        color=(1.0, 0.94, 0.92),
    )

    # 2. Primary Crimson Rim Light (#E50914) separating silhouette from dark ground
    add_area_light(
        "Heist_Crimson_Rim",
        loc=(-1.6, 2.1, 2.2),
        rot_deg=(-65.0, 0.0, -145.0),
        energy=280.0,
        size=1.1,
        color=BRAND_COLORS["primary_crimson"],
    )

    # 3. Deep Maroon Fill (#800000) on shadow side
    add_area_light(
        "Heist_Maroon_Fill",
        loc=(-2.6, -1.5, 1.4),
        rot_deg=(72.0, 0.0, -56.0),
        energy=75.0,
        size=2.2,
        color=BRAND_COLORS["secondary_maroon"],
    )


def create_shadow_catcher() -> bpy.types.Object:
    """Create a ground plane configured for natural contact shadows."""
    bpy.ops.mesh.primitive_plane_add(size=10.0, location=(0.0, 0.0, 0.0))
    plane = bpy.context.active_object
    plane.name = "Heist_Ground_ShadowCatcher"
    plane.is_shadow_catcher = True

    mat = bpy.data.materials.new("ShadowCatcherMat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.02, 0.02, 0.02, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.85
    plane.data.materials.append(mat)
    return plane
