"""Where the inputs are (environment variables, README.md) and where the intermediate files go."""

import os
from pathlib import Path

MODEL = Path(__file__).parent
WORK = f"{MODEL / 'work'}/"
os.makedirs(WORK, exist_ok=True)
RESOURCES = MODEL.parent.parent / "Nuo" / "Resources" / "Exercise3D"

# Checkout of github.com/makehumancommunity/makehuman: base mesh, targets, skeleton.
MAKEHUMAN = os.environ.get("MAKEHUMAN", "") + "/makehuman/data/"
# MakeHuman's core assets (its `data` folder once downloaded): clothes, hair, eyes, skin.
MAKEHUMAN_ASSETS = os.environ.get("MAKEHUMAN_ASSETS", "") + "/"
# Folder with gym_01_2k.hdr and gym_01.jpg (8K) from polyhaven.com/a/gym_01.
GYM = os.environ.get("GYM", "") + "/"
