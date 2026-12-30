"""Quick grey pictures of a move, to judge a pose or a machine without the page: preview.py <move> [out.png] [bare]"""

import sys

import numpy as np
import trimesh
from PIL import Image
from trimesh.ray.ray_pyembree import RayMeshIntersector

from export import LAY, REGISTRY, machine, muscles, posed

WIDTH, HEIGHT = 380, 440
TINTS = {"body": (0.80, 0.60, 0.50), "tee": (0.75, 0.74, 0.72), "shorts": (0.25, 0.27, 0.32), "hair": (0.15, 0.1, 0.08), "shoes": (0.9, 0.9, 0.9)}


def picture(name, setting, amount, around, above, target, span, bare=False):
    move = REGISTRY[name]
    _, out = posed(name, (setting, amount))
    vertices, faces = machine(name, (setting, amount))
    tint = np.tile([0.42, 0.44, 0.48], (len(faces), 1))
    tint[-2:] = 0.55
    V, F, T, n = [vertices], [faces], [tint], len(vertices)
    for key in ("body", "tee", "shorts", "hair", "shoes"):
        if bare and key in ("tee", "shorts"):
            continue
        layer = LAY[key]
        t = layer.g[layer.tee] if key == "body" and not bare else layer.t
        V.append(out[key])
        F.append(t + n)
        colour = np.tile(TINTS[key], (len(t), 1))
        if key == "body" and bare:
            from export import BIDX

            masks = muscles(move.muscles)[0][BIDX][t].mean(1)
            for k, c in enumerate(((1, 0.25, 0.1), (1, 0.75, 0.1), (0.2, 0.8, 0.3), (0.2, 0.5, 1))):
                colour = colour * (1 - masks[:, k : k + 1]) + np.array(c) * masks[:, k : k + 1]
        T.append(colour)
        n += len(out[key])
    for a, b, radius, _ in move.links:
        points = REGISTRY[name].scene(setting, amount).points | move.points
        c = trimesh.creation.cylinder(radius, segment=[points[a], points[b]], sections=8)
        V.append(c.vertices)
        F.append(c.faces + n)
        T.append(np.tile([0.9, 0.4, 0.2], (len(c.faces), 1)))
        n += len(c.vertices)
    V, F, T = np.concatenate(V), np.concatenate(F), np.concatenate(T)
    a, e = np.radians(around), np.radians(above)
    back = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
    right = np.cross([0, 1, 0], back)
    right /= np.linalg.norm(right)
    up = np.cross(back, right)
    x, y = np.meshgrid((np.arange(WIDTH) + 0.5) / WIDTH - 0.5, 0.5 - (np.arange(HEIGHT) + 0.5) / HEIGHT)
    eye = np.array(target) + back * 4
    aim = np.array(target) + (x.ravel()[:, None] * right + y.ravel()[:, None] * HEIGHT / WIDTH * up) * span
    d = aim - eye
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    hit = RayMeshIntersector(trimesh.Trimesh(V, F, process=False)).intersects_first(np.tile(eye, (len(d), 1)), d)
    normal = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    light = np.array([0.45, 0.75, 0.45]) / np.linalg.norm([0.45, 0.75, 0.45])
    shade = 0.35 + 0.65 * np.abs(normal[hit] @ light)
    image = np.where((hit >= 0)[:, None], T[hit] * shade[:, None], 0.2)
    return (np.clip(image, 0, 1) * 255).astype(np.uint8).reshape(HEIGHT, WIDTH, 3)


if __name__ == "__main__":
    name = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else "preview.png"
    bare = "bare" in sys.argv
    move = REGISTRY[name]
    middle = move.settings[move.home]
    if "at" in sys.argv:  # at x,y,z,span,around,above,setting,amount  … : close-ups, side by side
        views = [[float(v) for v in w.split(",")] for w in sys.argv[sys.argv.index("at") + 1 :] if "," in w]
        rows = [picture(name, move.settings[int(v[6])], v[7], v[4], v[5], v[:3], v[3], bare) for v in views]
        Image.fromarray(np.concatenate([np.concatenate(rows[i : i + 4] + [rows[0] * 0] * max(0, 4 - len(rows[i : i + 4])), 1) for i in range(0, len(rows), 4)])).save(out)
        sys.exit()
    looks = [(90, 5), (40, 12), (0, 8), (140, 20)]
    rows = []
    for setting, amount in ((middle, 0), (middle, 0.5), (middle, 1), (move.settings[0], 0), (move.settings[-1], 0))[: 3 if "short" in sys.argv else 5]:
        rows.append(np.concatenate([picture(name, setting, amount, a, e, (0, 0.95, 0.1), 2.1, bare) for a, e in looks], 1))
    Image.fromarray(np.concatenate(rows)).save(out)
