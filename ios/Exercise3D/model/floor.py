"""How much light the floor loses under the machine and the person."""

import sys

from export import *
from PIL import Image
from scipy.ndimage import gaussian_filter

ALL = {"lp": (0.10,), "b": (30, 0.4)} | {name: (move.settings[move.home], 0.4) for name, move in REGISTRY.items()}
for ex, a in ALL.items():
    if len(sys.argv) > 1 and ex not in sys.argv[1:]:
        continue
    p, out = posed(ex, a)
    mv, mf = machine(ex, a)
    mf = mf[:-2]
    V = [mv]
    F = [mf]
    n = len(mv)
    for k in out:
        if k in ("eyes", "brow", "lash"):
            continue
        V.append(out[k])
        F.append(LAY[k].t + n)
        n += len(out[k])
    R = RayMeshIntersector(trimesh.Trimesh(np.concatenate(V), np.concatenate(F), process=False))
    S_ = 256
    H = 2.2
    g = (np.arange(S_) + 0.5) / S_ * 2 * H - H
    xx, zz = np.meshgrid(g, g)
    o = np.stack([xx.ravel(), np.full(S_ * S_, 0.001), zz.ravel()], 1)
    K = 64
    u = (np.arange(K) + 0.5) / K
    ph = np.arange(K) * 2.399963
    d = np.stack([np.sqrt(u) * np.cos(ph), np.sqrt(1 - u), np.sqrt(u) * np.sin(ph)], 1)
    rn = np.random.default_rng(0).random(len(o)) * 6.283
    dd = np.repeat(d[None], len(o), 0)
    c, s = np.cos(rn)[:, None], np.sin(rn)[:, None]
    dd = np.stack([dd[..., 0] * c - dd[..., 2] * s, dd[..., 1], dd[..., 0] * s + dd[..., 2] * c], -1).reshape(-1, 3)
    O = np.repeat(o, K, 0)
    loc, ray, _ = R.intersects_location(O, dd, multiple_hits=False)
    dist = np.full(len(O), 9.0)
    dist[ray] = np.linalg.norm(loc - O[ray], axis=1)
    h = (1 - np.clip(1 - dist / 1.3, 0, 1) ** 0.8).reshape(-1, K).mean(1).reshape(S_, S_)
    Image.fromarray((gaussian_filter(h, 1.0) * 255).astype(np.uint8)).save(f"{WORK}{ex}_floor.png")
    print(ex, h.min(), h.mean())
