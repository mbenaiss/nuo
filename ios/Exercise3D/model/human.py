"""Rest body (MakeHuman base mesh + targets), clothes, skeleton and skinning, all in numpy. Metres, Y up, facing +Z."""

import numpy as np, json
from scipy import sparse
from paths import MAKEHUMAN as C, MAKEHUMAN_ASSETS as D

S = 0.1


def _obj(path):
    v, t, fv, ft, gr = [], [], [], [], []
    names = []
    g = 0
    for l in open(path):
        w = l.split()
        if not w:
            continue
        if w[0] == "v":
            v.append(list(map(float, w[1:4])))
        elif w[0] == "vt":
            t.append(list(map(float, w[1:3])))
        elif w[0] == "g":
            if w[1] not in names:
                names.append(w[1])
            g = names.index(w[1])
        elif w[0] == "f":
            p = [q.split("/") for q in w[1:]]
            fv.append([int(q[0]) - 1 for q in p])
            ft.append([int(q[1]) - 1 for q in p])
            gr.append(g)
    return dict(coord=np.array(v), texco=np.array(t), fvert=np.array(fv), fuvs=np.array(ft), group=np.array(gr))


_b = _obj(C + "3dobjs/base.obj")


def target(n):
    o = np.zeros((len(_b["coord"]), 3), np.float32)
    for l in open(C + "targets/" + n + ".target"):
        if l.strip() and l[0] != "#":
            i, x, y, z = l.split()
            o[int(i)] = float(x), float(y), float(z)
    return o


def shape():
    c = _b["coord"].astype(np.float32).copy()
    mus = 0.93
    w = {"maxmuscle": (mus - 0.5) * 2, "averagemuscle": 1 - (mus - 0.5) * 2}
    for m, a in w.items():
        c += a * 0.62 * target(f"macrodetails/universal-male-young-{m}-averageweight")
        c += a * 0.38 * target(f"macrodetails/universal-male-young-{m}-minweight")
        c += a * 0.6 * target(f"macrodetails/proportions/male-young-{m}-averageweight-idealproportions")
        c += a * 0.12 * target(f"macrodetails/height/male-young-{m}-averageweight-maxheight")
    for e, a in (("caucasian", 0.55), ("african", 0.25), ("asian", 0.20)):
        c += a * target(f"macrodetails/{e}-male-young")
    for s in "lr":
        c += 0.25 * target(f"armslegs/{s}-upperarm-shoulder-muscle-incr")
        c += 0.2 * target(f"armslegs/{s}-upperleg-muscle-incr")
    c += 0.25 * target("torso/torso-muscle-pectoral-incr")
    return c


COORD = shape() * S
FV = _b["fvert"].astype(int)
FU = _b["fuvs"].astype(int)
UV = _b["texco"]
GR = _b["group"]
BODY = FV[GR == 0]
BODYUV = FU[GR == 0]
FLOOR = COORD[:13380, 1].min()


# ---- proxies (clothes, hair, eyes)
def proxy(path, name, offscale=1.0):
    d = D + path + "/" + name + "/" + name
    z = np.load(d + ".npz", allow_pickle=True)
    refs = []
    ws = []
    off = []
    sc = [1, 1, 1]
    mode = None
    dele = []
    for l in open(d + ".mhclo"):
        t = l.split()
        if not t or t[0].startswith("#"):
            continue
        if t[0] in ("x_scale", "y_scale", "z_scale"):
            a, b, dd = int(t[1]), int(t[2]), float(t[3])
            ax = "xyz".index(t[0][0])
            sc[ax] = abs(COORD[a, ax] - COORD[b, ax]) / S / dd
            continue
        if t[0] == "verts":
            mode = "v"
            continue
        if t[0] == "delete_verts":
            mode = "d"
            continue
        if mode == "d":
            i = 0
            while i < len(t):
                if i + 2 < len(t) and t[i + 1] == "-":
                    dele += range(int(t[i]), int(t[i + 2]) + 1)
                    i += 3
                else:
                    dele.append(int(t[i]))
                    i += 1
            continue
        if mode == "v":
            try:
                float(t[0])
            except ValueError:
                continue
            if len(t) == 1:
                refs.append([int(t[0])] * 3)
                ws.append([1, 0, 0])
                off.append([0, 0, 0])
            else:
                refs.append(list(map(int, t[:3])))
                ws.append(list(map(float, t[3:6])))
                off.append(list(map(float, t[6:9])) if len(t) >= 9 else [0, 0, 0])
    refs = np.array(refs)
    ws = np.array(ws)
    off = np.array(off) * np.array(sc) * S * offscale
    v = (COORD[refs] * ws[..., None]).sum(1) + off
    return dict(
        v=v, f=z["fvert"].astype(int), fuv=z["fuvs"].astype(int), uv=z["texco"], refs=refs, ws=ws, dele=np.array(sorted(set(dele)), int)
    )


# ---- skeleton
_sk = json.load(open(C + "rigs/default.mhskel"))
JO = {k: COORD[np.array(v)].mean(0) for k, v in _sk["joints"].items()}
BONES = _sk["bones"]
NAMES = []


def _add(n):
    if n in NAMES:
        return
    p = BONES[n]["parent"]
    if p:
        _add(p)
    NAMES.append(n)


for n in BONES:
    _add(n)
IDX = {n: i for i, n in enumerate(NAMES)}
PAR = [IDX[BONES[n]["parent"]] if BONES[n]["parent"] else -1 for n in NAMES]
HEAD = np.array([JO[BONES[n]["head"]] for n in NAMES])
TAIL = np.array([JO[BONES[n]["tail"]] for n in NAMES])
_w = json.load(open(C + "rigs/default_weights.mhw"))["weights"]
W = np.zeros((len(COORD), len(NAMES)))
for n, l in _w.items():
    if n in IDX:
        a = np.array(l)
        if len(a):
            W[a[:, 0].astype(int), IDX[n]] += a[:, 1]
W[W.sum(1) == 0, IDX["root"]] = 1
W /= W.sum(1, keepdims=True)


# ---- helpers
def tri(q):
    return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]) if q.shape[1] == 4 else q


def normals(v, t):
    n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    o = np.zeros_like(v)
    for k in range(3):
        np.add.at(o, t[:, k], n)
    return o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-12)


def lap(q, n):
    e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    e = np.unique(e, axis=0)
    A = sparse.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n))
    d = np.asarray(A.sum(1)).ravel()
    d[d == 0] = 1
    M = sparse.diags(1 / d) @ A
    iso = np.where(np.asarray(A.sum(1)).ravel() == 0)[0]
    if len(iso):
        M = M + sparse.csr_matrix((np.ones(len(iso)), (iso, iso)), shape=(n, n))
    return M.tocsr()


def rot(axis, a):
    a = np.radians(a)
    x = np.array(axis, float)
    x /= np.linalg.norm(x)
    K = np.array([[0, -x[2], x[1]], [x[2], 0, -x[0]], [-x[1], x[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def frame(d, up):
    d = d / np.linalg.norm(d)
    s = np.cross(up, d)
    s /= np.linalg.norm(s)
    return np.stack([s, np.cross(d, s), d], 1)


def align(d0, u0, d1, u1):
    return frame(d1, u1) @ frame(d0, u0).T
