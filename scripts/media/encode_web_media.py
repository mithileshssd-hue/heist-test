"""
Free FFmpeg + cwebp encoder turning Blender transparent PNG sequences into
web-ready VP9 alpha WebM, H.264 MP4, and transparent WebP derivatives.
"""

import argparse
import os
import shutil
import subprocess


def run_cmd(cmd):
    print("+", " ".join(cmd))
    subprocess.run(cmd, check=True)


def main():
    parser = argparse.ArgumentParser(description="Encode Blender PNG sequence to WebM + MP4 + WebP")
    parser.add_argument("--input-pattern", required=True, help="e.g. ./renders/professor/walk/desktop/professor_walk_desktop_%04d.png")
    parser.add_argument("--out-stem", required=True, help="Output path without extension")
    parser.add_argument("--fps", type=int, default=25)
    parser.add_argument("--mobile", action="store_true")
    args = parser.parse_args()

    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg and os.path.isfile(r"P:\Tools\FFmpeg\bin\ffmpeg.exe"):
        ffmpeg = r"P:\Tools\FFmpeg\bin\ffmpeg.exe"
    if not ffmpeg:
        raise RuntimeError("FFmpeg not found on PATH or P:\\Tools\\FFmpeg\\bin\\ffmpeg.exe.")

    os.makedirs(os.path.dirname(os.path.abspath(args.out_stem)), exist_ok=True)
    vf_scale = "scale=1280:-2" if args.mobile else "scale=1920:-2"

    # 1. Transparent VP9 WebM (supports alpha channel for character compositing)
    run_cmd([
        ffmpeg, "-y",
        "-framerate", str(args.fps),
        "-i", args.input_pattern,
        "-vf", vf_scale,
        "-c:v", "libvpx-vp9",
        "-pix_fmt", "yuva420p",
        "-b:v", "1.4M" if args.mobile else "2.2M",
        "-crf", "30",
        "-auto-alt-ref", "0",
        f"{args.out_stem}.webm",
    ])

    # 2. H.264 MP4 (Safari/iOS fallback composited on #080808)
    run_cmd([
        ffmpeg, "-y",
        "-framerate", str(args.fps),
        "-i", args.input_pattern,
        "-vf", f"{vf_scale},format=yuv420p",
        "-c:v", "libx264",
        "-crf", "23",
        "-preset", "medium",
        "-movflags", "+faststart",
        f"{args.out_stem}.mp4",
    ])

    # 3. Still WebP poster from first frame (uses FFmpeg libwebp directly, or cwebp if present)
    first_frame = args.input_pattern.replace("%04d", "0001")
    if os.path.isfile(first_frame):
        cwebp = shutil.which("cwebp")
        if cwebp:
            run_cmd([cwebp, "-q", "84", "-alpha_q", "90", first_frame, "-o", f"{args.out_stem}_poster.webp"])
        else:
            run_cmd([ffmpeg, "-y", "-i", first_frame, "-c:v", "libwebp", "-quality", "86", f"{args.out_stem}_poster.webp"])


if __name__ == "__main__":
    main()
