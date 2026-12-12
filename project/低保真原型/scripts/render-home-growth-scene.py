"""Bake the approved homepage art into a fixed-camera typing loop.

Requires NumPy, OpenCV, Pillow, and ffmpeg. Pass --ffmpeg to use a particular binary.
Run this only when updating the scene art or the motion. The website serves its outputs.
"""

import argparse
import math
from pathlib import Path
import shutil
import subprocess

import cv2
import numpy as np
from PIL import Image


PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / "public/illustrations/cheese-hero/desk-and-road-chee.webp"
OUTPUT = PROJECT / "public/home-growth"
CROP = (450, 70, 1670, 910)
SIZE = (976, 672)
FPS = 24
DURATION = 6


def ffmpeg_path():
    installed = shutil.which("ffmpeg")
    if installed:
        return installed
    try:
        from imageio_ffmpeg import get_ffmpeg_exe

        return get_ffmpeg_exe()
    except ImportError:
        return "ffmpeg"


def smoothstep(value):
    value = np.clip(value, 0, 1)
    return value * value * (3 - 2 * value)


class Scene:
    def __init__(self):
        self.base = np.asarray(Image.open(SOURCE).convert("RGB").crop(CROP))
        # These are source-art coordinates. The rest of the office stays pixel-stable.
        self.region = (1060, 278, 1540, 665)
        left, top, right, bottom = self.region
        self.x, self.y = np.meshgrid(
            np.arange(left, right, dtype=np.float32),
            np.arange(top, bottom, dtype=np.float32),
        )
        self.near_hand = self.influence(1246, 608, 82, 29)
        self.far_hand = self.influence(1138, 600, 41, 40)
        self.body = self.influence(1330, 436, 213, 177)
        self.tassel = self.influence(1488, 399, 52, 117) * smoothstep((self.y - 311) / 131)
        self.gaze = self.influence(1185, 448, 34, 32) + self.influence(1281, 471, 35, 32)
        self.eyes = [self.eye(1180, 447, 36, 43, -.14), self.eye(1285, 469, 38, 42, .18)]

    def influence(self, x, y, width, height):
        radius_squared = ((self.x - x) / width) ** 2 + ((self.y - y) / height) ** 2
        return smoothstep(1 - radius_squared)

    def eye(self, x, y, width, height, angle):
        horizontal = (self.x - x) * math.cos(angle) + (self.y - y) * math.sin(angle)
        vertical = -(self.x - x) * math.sin(angle) + (self.y - y) * math.cos(angle)
        radius = (horizontal / width) ** 2 + (vertical / height) ** 2
        aperture = smoothstep((1 - radius) * 11)
        # Follow the curvature of the outer lens when drawing the warm upper lid.
        arc = np.clip(1 - (horizontal / width) ** 2, 0, 1) ** .5
        shade = smoothstep((vertical + height) / (height * 1.85))
        gold = np.stack([253 - 13 * shade, 193 - 46 * shade, 60 - 27 * shade], axis=-1)
        return aperture, vertical, arc, gold, height

    def blink(self, pixels, amount):
        if amount <= 0:
            return pixels
        result = pixels.astype(np.float32)
        for aperture, vertical, arc, gold, height in self.eyes:
            upper = height * (1.24 * amount - .99) * arc
            lower = height * (.99 - .74 * amount) * arc
            cover = aperture * np.maximum(
                smoothstep((upper - vertical + 2.6) / 4),
                smoothstep((vertical - lower + 2.6) / 4),
            )
            crease = np.exp(-((upper - vertical) / 2.35) ** 2) * amount * arc
            color = gold - crease[:, :, None] * np.array([105, 119, 45])
            result += (color - result) * cover[:, :, None]
        return np.clip(result, 0, 255).astype(np.uint8)

    def frame(self, seconds):
        phase = math.tau * seconds / DURATION
        # Alternating keystrokes, with a gently varying cadence inside the exact six-second period.
        beat = phase * 12 + .24 * math.sin(phase * 3)
        near = ((1 - math.cos(beat)) * .5) ** 2 * (4.0 + .65 * math.sin(phase * 2))
        far = ((1 + math.cos(beat)) * .5) ** 2 * (3.5 + .5 * math.sin(phase * 2))
        breathing = 1.05 * math.sin(phase * 2)
        sway = 3.1 * math.sin(phase * 3 - .3) + .6 * math.sin(phase * 5)
        eye_close = max(0, 1 - abs(seconds - 2.79) / .146)
        map_x = self.x - CROP[0] - self.tassel * sway - self.body * breathing * .26 + self.gaze * 7.2
        map_y = self.y - CROP[1] - self.body * breathing + self.near_hand * near + self.far_hand * far - self.gaze * 3.2
        pixels = cv2.remap(self.base, map_x, map_y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        left, top, right, bottom = self.region
        result = self.base.copy()
        result[top - CROP[1]:bottom - CROP[1], left - CROP[0]:right - CROP[0]] = self.blink(
            pixels, float(smoothstep(eye_close))
        )
        return cv2.resize(result, SIZE, interpolation=cv2.INTER_AREA)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default=ffmpeg_path())
    args = parser.parse_args()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    scene = Scene()
    first_frame = scene.frame(0)
    Image.fromarray(first_frame).save(OUTPUT / "office.webp", quality=87, method=6)
    width, height = SIZE
    command = [
        args.ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-video_size", f"{width}x{height}",
        "-framerate", str(FPS), "-i", "pipe:0", "-an", "-c:v", "libx264",
        "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        "-g", str(FPS * DURATION), str(OUTPUT / "work.mp4"),
    ]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as video:
        for index in range(FPS * DURATION):
            frame = first_frame if index == 0 else scene.frame(index / FPS)
            video.stdin.write(frame.tobytes())
        video.stdin.close()
        if video.wait() != 0:
            raise SystemExit("ffmpeg could not encode the homepage scene.")


if __name__ == "__main__":
    main()
