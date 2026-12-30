"""Writes the page's data files from the computed poses: exercise-3d-body.js, then one file per exercise."""

import base64
import gzip
import io
import json
import sys

import bpy
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from export import A_, B_, BIDX, COORD, FA, FB, LAY, REGISTRY, WEAR, muscles, onto
from paths import GYM, MAKEHUMAN_ASSETS, RESOURCES, WORK

# Exercise of the app → its short name here, its dumbbell, the masks and fibres of the muscles it works.
EXERCISES = {
    "leg-press": ("lp", None, B_, FB),
    "incline-dumbbell-press": ("b", "db", A_, FA),
}


class Pack:
    def __init__(self):
        self.head, self.blocks, self.offset, self.pictures = {}, [], 0, {}

    def put(self, name, array):
        data = array.tobytes()
        data += b"\0" * (-len(data) % 4)
        self.head[name] = [self.offset, array.dtype.name, list(array.shape)]
        self.blocks.append(data)
        self.offset += len(data)

    def picture(self, name, image, kind, quality):
        out = io.BytesIO()
        image.save(out, kind, quality=quality)
        self.pictures[name] = f"data:image/{kind.lower()};base64,{base64.b64encode(out.getvalue()).decode()}"

    def write(self, name, meta):
        # No date in the gzip header: the same poses give the same file.
        block = gzip.compress(b"".join(self.blocks), 9, mtime=0)
        pack = {"head": self.head, "meta": meta, "bin": base64.b64encode(block).decode(), "pictures": self.pictures}
        path = RESOURCES / f"exercise-3d-{name}.js"
        path.write_text(f"(window.nuoPacks ??= {{}})[{json.dumps(name)}] = {json.dumps(pack, separators=(',', ':'))};\n")
        print(path.name, f"{path.stat().st_size / 1e6:.2f} MB")


def body():
    pack, layers, first = Pack(), [], 0
    for name, layer in LAY.items():
        count = len(BIDX) if name == "body" else len(layer.src)
        pack.put(f"{name}.uv", layer.uv.astype(np.float32))
        pack.put(f"{name}.i", layer.i.ravel().astype(np.uint16))
        pack.put(f"{name}.g", layer.g.astype(np.uint16))
        layers.append([name, first, count])
        first += count
    pack.put("body.tee", LAY["body"].tee.ravel().astype(np.uint16))
    pack.put("body.y", COORD[BIDX, 1].astype(np.float32))
    gym(pack)
    clothes_and_skin(pack)
    pack.write("body", {"layers": layers})


def differences(poses):
    """Each pose as what changes from the one before."""
    steps = poses.copy()
    steps[1:] -= poses[:-1]
    return steps


def exercise(app_name, name, dumbbell, masks, fibres, move=None):
    pack = Pack()
    computed = np.load(f"{WORK}{name}_poses.npz")
    # Tenths of a millimetre; the 16-bit differences may wrap, and wrap back when the page adds them up.
    steps = differences(np.round(computed["V"] * 1e4).astype(np.int32)).astype(np.int16).transpose(0, 2, 1)
    steps = np.ascontiguousarray(steps).view(np.uint16)
    pack.put("poses.low", (steps & 255).astype(np.uint8))
    pack.put("poses.high", (steps >> 8).astype(np.uint8))
    pack.put("shades", (differences(np.round(computed["A"] * 255).astype(np.int16)) & 255).astype(np.uint8))
    for layer in ("body", "tee", "shorts"):
        if layer == "body":
            mask, fibre = masks[BIDX], fibres[BIDX]
        else:
            source = LAY[layer].src
            mask, fibre = onto(WEAR[layer], masks)[source], onto(WEAR[layer], fibres[:, None])[source][:, 0]
        pack.put(f"{layer}.mask", (np.clip(mask, 0, 1) * 255).astype(np.uint8))
        pack.put(f"{layer}.fibre", fibre.astype(np.float32))

    parts = {}
    for role, part_name in (("machine", name), ("dumbbell", dumbbell)):
        if not part_name:
            continue
        geometry = np.load(f"{WORK}{part_name}.npz")
        parts[role] = [key[:-2] for key in geometry if key.endswith("|v")]
        for part in parts[role]:
            vertices = geometry[f"{part}|v"]
            pack.put(f"{role}|{part}|p", vertices[:, :3].astype(np.float32))
            pack.put(f"{role}|{part}|n", np.round(vertices[:, 3:6] * 127).astype(np.int8))
            pack.put(f"{role}|{part}|u", vertices[:, 6:8].astype(np.float32))
            pack.put(f"{role}|{part}|i", geometry[f"{part}|i"].astype(np.uint16))
        size = 1024 if role == "machine" else 256
        shade = Image.open(f"{WORK}{part_name}_ao.png").convert("L").resize((size, size), Image.LANCZOS)
        pack.picture(role, shade, "WEBP", 82)
    pack.picture("floor", Image.open(f"{WORK}{name}_floor.png"), "PNG", None)

    meta = {"joints": json.load(open(f"{WORK}{name}_joints.json"))["j"], "points": {}, "parts": parts}
    rounded = lambda points: {key: np.round(point, 5).tolist() for key, point in points.items()}  # noqa: E731
    if move:
        meta["points"] = rounded(move.points)
        meta["grid"] = {
            "settings": move.settings,
            "steps": move.steps,
            "still": move.still,
            "pivots": rounded(move.pivots),
            "links": move.links,
            "on": {point: group for point, group in move.on.items() if point in move.points},
        }
    else:
        points = json.load(open(f"{WORK}{name}_pts.json"))
        meta["points"] = rounded({key: point for key, point in points.items() if len(np.shape(point)) == 1})
    pack.write(app_name, meta)


def calm(light):
    """The gym's green carpet turned grey, and its colours a little quieter."""
    red, green, blue = light[..., 0], light[..., 1], light[..., 2]
    grey = light.mean(-1)
    greenness = np.clip((green - np.maximum(red, blue)) / np.maximum(green, 1e-3) * 3, 0, 1)[..., None]
    light = light * (1 - greenness) + np.minimum(grey, np.maximum(red, blue))[..., None] * greenness * 0.55
    grey = light.mean(-1, keepdims=True)
    return grey + (light - grey) * 0.72


def gym(pack):
    image = bpy.data.images.load(f"{GYM}gym_01_2k.hdr")
    width, height = image.size
    pixels = np.empty(width * height * 4, np.float32)
    image.pixels.foreach_get(pixels)
    light = calm(pixels.reshape(height, width, 4)[::-1, :, :3])
    light = np.minimum(light.reshape(128, height // 128, 256, width // 256, 3).mean((1, 3)), 60)
    pack.put("env", np.concatenate([light, np.ones((128, 256, 1))], -1).astype(np.float16))

    photo = Image.open(f"{GYM}gym_01.jpg").convert("RGB").resize((4096, 2048), Image.LANCZOS)
    back = calm((np.asarray(photo).astype(np.float32) / 255) ** 2.2)
    blurred = [gaussian_filter(back[..., c], (3.2, 3.2), mode=("nearest", "wrap")) for c in range(3)]
    # Kept down to a little under the horizon, where it melts into the page's background.
    back = np.stack(blurred, -1)[:1240]
    melt = np.clip((np.arange(1240) - 1030) / 205, 0, 1)[:, None, None]
    melt = melt * melt * (3 - 2 * melt)
    back = back * (1 - melt) + melt * np.array([0.05, 0.05, 0.052])
    back = (np.clip(back * 0.62, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
    pack.picture("back", Image.fromarray(back), "JPEG", 74)


def clothes_and_skin(pack):
    def asset(path, size, mode="RGB"):
        return Image.open(MAKEHUMAN_ASSETS + path).convert(mode).resize((size, size), Image.LANCZOS)

    pack.picture("skin", Image.open(f"{MAKEHUMAN_ASSETS}skins/textures/young_lightskinned_male_diffuse3.png").convert("RGB"), "JPEG", 84)
    pack.picture("cloth_n", asset("clothes/male_casualsuit06/male_casualsuit06_normal.png", 1024), "JPEG", 88)
    folds = np.asarray(asset("clothes/male_casualsuit06/male_casualsuit06_ao.png", 1024, "L")).astype(float)
    pack.picture("cloth_ao", Image.fromarray(np.clip(folds * 0.55 + 115, 0, 255).astype(np.uint8)), "JPEG", 80)
    pack.picture("hair", asset("hair/short01/short01_diffuse.png", 1024, "RGBA"), "WEBP", 80)
    pack.picture("eye", asset("eyes/materials/brown_eye.png", 512, "RGBA"), "WEBP", 85)
    pack.picture("brow", asset("eyebrows/eyebrow010/eyebrow010.png", 512, "RGBA"), "WEBP", 85)
    pack.picture("lash", asset("eyelashes/eyelashes01/eyelashes01.png", 512, "RGBA"), "WEBP", 85)
    pack.picture("shoe", plain_shoe(), "JPEG", 86)


def plain_shoe():
    """MakeHuman's shoe without the stripes and colours that recall a brand."""
    shoe = np.asarray(Image.open(f"{MAKEHUMAN_ASSETS}clothes/shoes05/shoes05_diffuse.png").convert("RGB")).astype(float) / 255
    light = shoe.mean(-1, keepdims=True)
    saturation = shoe.max(-1, keepdims=True) - shoe.min(-1, keepdims=True)
    shoe = light + (shoe - light) * 0.25
    scale = 1024 / 667

    def area(left, top, right, bottom):
        return slice(int(top * scale), int(bottom * scale)), slice(int(left * scale), int(right * scale))

    for side in (area(152, 358, 252, 482), area(388, 358, 510, 470)):
        shoe[side] = 0.70 + 0.09 * light[side]
    shoe[area(172, 108, 212, 142)] = 0.13
    grey = np.array([0.62, 0.63, 0.65]) * np.clip(light * 1.5, 0.1, 1)
    shoe = np.where((saturation > 0.12) & (light < 0.7), grey, shoe)
    sock = area(508, 565, 667, 667)
    shoe[sock] = light[sock] * 1.25
    return Image.fromarray((np.clip(shoe, 0, 1) * 255).astype(np.uint8))


if __name__ == "__main__":
    RESOURCES.mkdir(parents=True, exist_ok=True)
    wanted = sys.argv[1:]
    if not wanted or "body" in wanted:
        body()
    for app_name, settings in EXERCISES.items():
        if not wanted or app_name in wanted:
            exercise(app_name, *settings)
    for name, move in REGISTRY.items():
        if not wanted or name in wanted:
            exercise(name, name, None, *muscles(move.muscles), move)
