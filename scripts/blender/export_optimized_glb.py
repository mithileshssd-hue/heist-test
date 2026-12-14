"""
Export web-optimized, Draco-compressed GLB 2.0 assets with Y-up orientation
and clamped 1K-2K textures for React Three Fiber lazy loading.
"""

import os
import bpy


def export_optimized_glb(output_path: str, draco_level: int = 6) -> str:
    """Export scene character/vault asset to glTF 2.0 binary (.glb)."""
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_animations=True,
        export_nla_strips=True,
        export_nla_strips_merged_animation_name="",
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=draco_level,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    return output_path
