# PENTAFEST'26 — Blender Python & FFmpeg Automation Pipeline

Reusable open-source scripts for staging, lighting, animating, rendering, and exporting **authorized** character rigs and props.

> **Important Scope Notice:** These scripts automate model import, Mixamo animation attachment, Eevee lighting, camera paths, Draco GLB export, and sequence rendering. They **do not** automatically generate authentic original *Money Heist* character likenesses or bypass copyright permissions.

## Hardware Target
Tuned for **Intel Core i5 + 16 GB RAM + NVIDIA RTX 4050 (6 GB VRAM)**:
- **Preview render:** `1280×720` (desktop) / `720×1280` (mobile), 16 Eevee samples, 1K max textures.
- **Final render:** `1920×1080` (desktop) / `1080×1920` (mobile), 32 Eevee samples, 1K–2K max textures.

## Scripts
- `config.py`: Palette (`#E50914`, `#800000`, `#080808`, `#F5F5F5`), render presets, and camera profiles.
- `import_and_rig.py`: Imports authorized rigged `.glb`/`.fbx` models and attaches Mixamo/FBX/GLB clips (`idle`, `breathing`, `walk`, `academic_start`, `academic_action`, `academic_resolve`).
- `setup_lighting_and_materials.py`: Configures Eevee/Eevee Next, clamps textures to 1K–2K, sets up crimson three-point rim lighting and a shadow-catcher floor.
- `render_cinematic_sequences.py`: Keyframes smooth Bezier camera push/dolly moves and renders transparent PNG sequences.
- `export_optimized_glb.py`: Exports Y-up meter-scale `.glb` with Draco compression and WebP textures.
- `run_pipeline.py`: Headless CLI entrypoint.
- `../media/encode_web_media.py`: Free FFmpeg + `cwebp` encoder producing VP9 alpha `.webm`, H.264 `.mp4`, and `_poster.webp`.

## Usage Example
```bash
blender -b -P scripts/blender/run_pipeline.py -- \
  --character professor \
  --model ./authorized_sources/professor_rigged.glb \
  --walk ./authorized_sources/mixamo_walk.fbx \
  --idle ./authorized_sources/mixamo_idle.fbx \
  --breathing ./authorized_sources/mixamo_breathing.fbx \
  --quality preview \
  --variant desktop \
  --export-glb \
  --out ./build_renders
```
