import sys, json, time
from paths import WORK
from wear import *
import cables  # noqa: F401
import free  # noqa: F401
import gym  # noqa: F401
from moves import REGISTRY
import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector

WEAR = dict(tee=TEE, shorts=SHORT, shoes=SHOE, hair=HAIR, eyes=EYES, brow=BROW, lash=LASH)
# ---- which body vertices are drawn
inner = np.zeros(N, bool)
_l = islands(BODY[:, :4], N)
BIDX = np.unique(BODY[BODY_BARE])
REM = -np.ones(N, int)
REM[BIDX] = np.arange(len(BIDX))


class Layer:
    pass


def layer(f, fuv, uv, rem=None, n=None):
    """Triangles over split vertices (one per position and UV); g gives each its position."""
    l = Layer()
    t = np.concatenate([np.stack([f[:, a], f[:, b], f[:, c]], 1) for a, b, c in ((0, 1, 2), (0, 2, 3))])
    u = np.concatenate([np.stack([fuv[:, a], fuv[:, b], fuv[:, c]], 1) for a, b, c in ((0, 1, 2), (0, 2, 3))])
    ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])
    t, u = t[ok], u[ok]
    k = np.stack([t.ravel(), u.ravel()], 1)
    q, inv = np.unique(k, axis=0, return_inverse=True)
    g = q[:, 0]
    l.uv = uv[q[:, 1]].astype(np.float32)
    l.i = inv.reshape(-1, 3).astype(np.uint32)
    if rem is None:
        r, g = np.unique(g, return_inverse=True)
        l.src = r
    else:
        g = rem[g]
        l.src = None
    l.g = g.astype(np.uint32).ravel()
    l.t = l.g[l.i]
    return l


LAY = {"body": layer(BODY[BODY_BARE], BODYUV[BODY_BARE], UV, REM)}
fl = np.concatenate([BODY_TEE[BODY_BARE]] * 2)
LAY["body"].tee = LAY["body"].i[fl] if len(fl) == len(LAY["body"].i) else None
for n, p in WEAR.items():
    LAY[n] = layer(p["f"], p["fuv"], p["uv"])


# ---- muscles: masks 0..1 and a coordinate running across the fibres
def mag(n):
    m = np.linalg.norm(target(n), axis=1)
    return m / m[:13380].max()


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


NRM = normals(COORD, tri(BODY))
A_ = np.zeros((N, 4))
B_ = np.zeros((N, 4))
FA = np.zeros(N)
FB = np.zeros(N)
x, y, z = COORD.T
pec = ss(0.12, 0.34, mag("torso/torso-muscle-pectoral-incr"))
SH = J("upperarm01.L")
EL = J("lowerarm01.L")
HP = J("upperleg01.L")
KN = J("lowerleg01.L")
ax = np.abs(x)
ins = np.array([SH[0] + 0.02, SH[1] - 0.035])
ang = np.arctan2(y - ins[1], ins[0] - ax)
FA = ang * 9.0
sp = ss(
    -0.075, -0.045, ang * 0.0 + (y - (ins[1] - 0.02 - 0.20 * np.clip(ins[0] - ax, 0, 0.2) * 0.35))
)  # above this line: the collar-bone head
A_[:, 0] = pec * sp
A_[:, 1] = pec * (1 - sp)


def along(P, Q):
    d = (Q - P) / np.linalg.norm(Q - P)
    r = np.stack([ax, y, z], 1) - P
    t = r @ d
    o = r - t[:, None] * d
    return t / np.linalg.norm(Q - P), o, d


t, o, d = along(SH, EL)
near = ss(0.115, 0.085, np.linalg.norm(o, axis=1))
fw = np.cross(d, Z)
fw /= np.linalg.norm(fw)
a = np.arctan2(o @ fw, o @ Z)  # 0: front of the arm
arm = near * ss(-0.32, -0.2, t) * ss(0.62, 0.5, t) * (ax > SH[0] - 0.045)
A_[:, 2] = (
    ss(-0.34, -0.18, t)
    * ss(0.55, 0.36, t + 0.10 * np.abs(a))
    * near
    * ss(1.05, 0.75, np.abs(a + 0.15))
    * (ax > SH[0] - 0.05)
    * (1 - 0.9 * pec)
)
FA = np.where(A_[:, 2] > 0.05, a * 5, FA)
A_[:, 3] = ss(0.05, 0.2, t) * ss(0.93, 0.8, t) * near * ss(1.5, 1.85, np.abs(a))
FA = np.where(A_[:, 3] > 0.05, a * 5, FA)
t, o, d = along(HP, KN)
r = np.linalg.norm(o, axis=1)
lat = np.cross(Z, d) * -1
lat /= np.linalg.norm(lat)
a = np.arctan2(o @ lat * np.sign(lat[0]), o @ Z)
th = ss(0.16, 0.12, r) * (y < HP[1] + 0.06)
B_[:, 0] = th * ss(0.03, 0.14, t) * ss(0.99, 0.90, t + 0.05 * np.cos(2 * a)) * ss(1.9, 1.6, np.abs(a - 0.35)) * ss(-1.35, -1.05, a)
FB = a * 7
B_[:, 2] = (
    th
    * ss(0.18, 0.3, t)
    * ss(0.98, 0.85, t)
    * ss(2.0, 2.3, np.abs(np.where(a < -1.6, a + 6.283, a) - 3.1415 + 0) * -1 + 4.3)
    * (z < HP[2] + 0.03)
)
B_[:, 1] = ss(0.12, 0.4, mag("buttocks/buttocks-volume-incr")) * (z < 0.02)
B_[:, 2] *= 1 - B_[:, 1]
FB = np.where(B_[:, 1] > 0.1, (y * 1.0 + ax * 0.9) * 55, FB)
B_[:, 3] = ss(0.10, 0.35, np.maximum(mag("armslegs/l-lowerleg-muscle-incr"), mag("armslegs/r-lowerleg-muscle-incr"))) * (NRM[:, 2] < 0.25)

M_ = lap(BODY, N)
for m in (A_, B_):
    for _ in range(5):
        m[:] = 0.5 * m + 0.5 * (M_ @ m)


def back_and_arms():
    """Masks the first two exercises did not need, each with its fibres."""
    out = {}
    back = ss(0.25, 0.05, NRM[:, 2])
    trunk = ss(SH[0] + 0.02, SH[0] - 0.03, ax) * ss(0.06, 0.02, z)
    h = y - J("upperleg01.L")[1]
    # from the armpit down to the waist, wider towards the spine as it goes down
    reach = ss(0.02, 0.05, ax - np.interp(h, [0.10, 0.30, 0.42], [0.0, 0.03, 0.09]))
    out["lats"] = (trunk * np.maximum(back, ss(0.085, 0.12, ax) * ss(0.5, 0.2, NRM[:, 2])) * reach * ss(0.09, 0.20, h) * ss(0.43, 0.37, h), (y + 0.6 * ax) * 60)
    # between the shoulder blades, up to the neck
    out["upper back"] = (trunk * back * ss(0.24, 0.32, h) * ss(0.60, 0.54, h) * ss(0.15, 0.10, ax) * ss(0.16, 0.12, ax + (h - 0.40) * 0.5), (y - 0.9 * ax) * 60)
    t, o, d = along(SH, EL)
    near = ss(0.115, 0.085, np.linalg.norm(o, axis=1))
    side = np.cross(d, Z)
    side /= np.linalg.norm(side)
    if side[0] < 0:
        side = -side
    a = np.arctan2(o @ side, o @ Z)  # 0: front of the arm, 90 degrees: outside, 180: behind
    cap = ss(-0.34, -0.18, t) * ss(0.55, 0.36, t) * near * (ax > SH[0] - 0.06)
    out["side shoulder"] = (cap * ss(0.35, 0.8, a) * ss(2.5, 2.0, a), a * 5)
    out["rear shoulder"] = (cap * np.maximum(ss(1.7, 2.1, a), ss(-2.2, -2.6, a)), a * 5)
    out["biceps"] = (ss(0.22, 0.36, t) * ss(1.0, 0.86, t) * near * ss(1.25, 0.9, np.abs(a)), a * 5)
    WR = J("wrist.L")
    t2, o2, d2 = along(EL, WR)
    near2 = ss(0.10, 0.07, np.linalg.norm(o2, axis=1))
    out["forearm"] = (ss(-0.18, 0.0, t2) * ss(0.75, 0.5, t2) * near2 * ss(-0.3, 0.3, o2 @ unit_(np.cross(np.cross(d2, Y), d2)) * 30), np.arctan2(o2 @ Y, o2 @ Z) * 5)
    for mask, _ in out.values():
        for _ in range(4):
            mask[:] = 0.5 * mask + 0.5 * (M_ @ mask)
    return out


def unit_(v):
    return v / np.linalg.norm(v)


MASKS = {
    "upper chest": (A_[:, 0], FA),
    "chest": (A_[:, 1], FA),
    "front shoulder": (A_[:, 2], FA),
    "triceps": (A_[:, 3], FA),
    "quadriceps": (B_[:, 0], FB),
    "glutes": (B_[:, 1], FB),
    "hamstrings": (B_[:, 2], FB),
    "calves": (B_[:, 3], FB),
    **back_and_arms(),
}
MASKS["none"] = (np.zeros(N), np.zeros(N))
MASKS["whole chest"] = (np.maximum(A_[:, 0], A_[:, 1]), FA)


def muscles(names):
    """The four masks of an exercise, and the fibres of the strongest one at each point."""
    names = [*names, *["none"] * (4 - len(names))]
    masks = np.stack([MASKS[n][0] for n in names], 1)
    fibres = np.stack([MASKS[n][1] for n in names], 1)
    return masks, fibres[np.arange(N), masks.argmax(1)]


def onto(p, a):
    return (a[p["refs"]] * np.abs(p["ws"])[..., None]).sum(1) / np.abs(p["ws"]).sum(1)[:, None]


# ---- pads press the body flat
def press(v, pt, n, u, w, hu, hw, gap, soft=0.05):
    """Points sunk under the pad's face come back up to it, fading out past its edges."""
    r = v - pt
    d = gap - r @ n
    k = ss(hu + soft, hu, np.abs(r @ u)) * ss(hw + soft, hw, np.abs(r @ w)) * (d < 0.10)
    return v + np.clip(d, 0, None)[:, None] * k[:, None] * n


BULGE = {
    "lp": [(f"armslegs/{s}-upperleg-muscle-incr", 1.0) for s in "lr"],
    "b": [("torso/torso-muscle-pectoral-incr", 0.35)]
    + [(f"armslegs/{s}-upperarm-shoulder-muscle-incr", 0.6) for s in "lr"]
    + [(f"armslegs/{s}-upperarm-muscle-incr", 0.5) for s in "lr"],
}


def posed(ex, a):
    """All worn layers and the body for one pose, with the pads' planes applied."""
    if ex in REGISTRY:
        scene = REGISTRY[ex].scene(*a)
        return dressed(scene.person, scene.pads, REGISTRY[ex].bulge, scene.effort)
    if ex == "lp":
        s = a[0]
        p, _ = legpress(s)
        q = np.clip(1 - s / 0.33, 0, 1) * 0.6 + 0.4 * np.sin(np.pi * np.clip(s / 0.33, 0, 1))
        hip = HIP0 + U * s
        b = np.array([0, np.cos(np.radians(RECL)), -np.sin(np.radians(RECL))])
        c = np.array([0, -b[2], b[1]])
        PL = [
            (hip + c * -0.064 + b * 0.32, c, b, X, 0.36, 0.22),
            (hip + dirz(102) * -0.052 + dirz(12) * 0.045, dirz(102), dirz(12), X, 0.20, 0.23),
        ]
    else:
        th, t = a
        p, _ = bench(th, t)
        q = np.sin(np.pi * min(t * 1.0, 1)) * 0.7 + 0.3 * (1 - t)
        b = dirz(180 - th)
        c = dirz(90 - th)
        np.array([0, SEAT_Y, -0.115])
        R = rot(X, th)
        P0 = np.array([0, SEAT_Y - 0.035, -0.115])
        pt = P0 + R @ (np.array([0, 0.035 - 0.002, 0]) + np.array([0, 0, -0.485]))
        PL = [(pt, c, b, X, 0.45, 0.14), (np.array([0, SEAT_Y - 0.002, 0.055]), Y, Z, X, 0.15, 0.14)]
    return dressed(p, PL, BULGE[ex], q)


def dressed(p, PL, bulge, q):
    c0 = COORD.copy()
    for n, k in bulge:
        c0 += target(n) * S * k * q
    v = p.skin(c0)
    for P in PL:
        v = press(v, *P, 0.005)
    out = {"body": v[BIDX]}
    for n, w in WEAR.items():
        f = fit(w, v, p.Rv)
        if n in ("tee", "shorts"):
            for P in PL:
                f = press(f, *P, 0.0015)
        out[n] = f[LAY[n].src]
    return p, out


def machine(ex, a):
    z = np.load(f"{WORK}{ex}.npz")
    if ex in REGISTRY:
        moves = REGISTRY[ex].scene(*a).groups
        pivots = REGISTRY[ex].pivots
    V = []
    F = []
    n = 0
    for k in z:
        if not k.endswith("|v"):
            continue
        g = k.split("|")[0]
        v = z[k][:, :3].astype(float)
        i = z[k[:-1] + "i"].reshape(-1, 3)
        if ex in REGISTRY and g in moves:
            R, T = moves[g]
            P = np.array(pivots.get(g, (0, 0, 0)), float)
            v = (v - P) @ R.T + P + T
        if ex == "lp" and g in ("sled", "lever"):
            v = v + U * a[0]
        if ex == "b" and g == "back":
            P = np.array([0, SEAT_Y - 0.035, -0.115])
            v = (v - P) @ rot(X, a[0]).T + P
        V.append(v)
        F.append(i + n)
        n += len(v)
    V.append(np.array([[-4, 0, -4], [4, 0, -4], [4, 0, 4], [-4, 0, 4.0]]))
    F.append(np.array([[0, 1, 2], [0, 2, 3]]) + n)
    return np.concatenate(V), np.concatenate(F)


rng = np.random.default_rng(1)
_u = (np.arange(64) + 0.5) / 64
_p = np.arange(64) * 2.399963
RAYS = np.stack([np.sqrt(_u) * np.cos(_p), np.sqrt(_u) * np.sin(_p), np.sqrt(1 - _u)], 1)


def ao(out, mv, mf, bare=False):
    if bare:
        out = {k: v for k, v in out.items() if k not in ("tee", "shorts")}
    V = [mv]
    F = [mf]
    n = len(mv)
    for k in out:
        if k in ("eyes", "brow", "lash"):
            continue
        t = LAY[k].t
        if k == "body" and not bare:
            t = LAY[k].g[LAY[k].tee]
        V.append(out[k])
        F.append(t + n)
        n += len(out[k])
    R = RayMeshIntersector(trimesh.Trimesh(np.concatenate(V), np.concatenate(F), process=False))
    res = {}
    for k, v in out.items():
        if bare and k != "body":
            continue
        t = LAY[k].t
        nn = normals(v, t)
        a = np.abs(nn[:, 0]) < 0.9
        s = np.cross(nn, np.where(a[:, None], X, Y))
        s /= np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-9)
        q = np.cross(nn, s)
        d = RAYS[None, :, 0, None] * s[:, None] + RAYS[None, :, 1, None] * q[:, None] + RAYS[None, :, 2, None] * nn[:, None]
        o = np.repeat((v + nn * (0.007 if k == "body" else 0.004))[:, None], len(RAYS), 1).reshape(-1, 3)
        loc, ray, _ = R.intersects_location(o, d.reshape(-1, 3), multiple_hits=False)
        dist = np.full(len(o), 9.0)
        dist[ray] = np.linalg.norm(loc - o[ray], axis=1)
        h = 1 - np.clip(1 - dist / 0.45, 0, 1) ** 0.7
        h = h.reshape(-1, len(RAYS)).mean(1)
        res[k] = h
    return res


EX = {
    "lp": [(round(s, 4),) for s in np.linspace(-0.12, 0.33, 16)],
    "b": [(th, t) for th in (0, 15, 30, 45, 60) for t in np.linspace(0, 1, 8).round(4)],
}


EX.update({name: [(s, round(t, 4)) for s in move.settings for t in np.linspace(0, 1, move.steps)] for name, move in REGISTRY.items()})


def quaternion(R):
    w = np.sqrt(max(0, 1 + np.trace(R))) / 2
    if w > 1e-3:
        return [(R[2, 1] - R[1, 2]) / (4 * w), (R[0, 2] - R[2, 0]) / (4 * w), (R[1, 0] - R[0, 1]) / (4 * w), w]
    axis = np.linalg.eigh((R + R.T) / 2)[1][:, -1]
    return [*axis, 0]


def joints(ex, a, p):
    j = {
        n: p.pos(b).round(4).tolist()
        for n, b in dict(
            hipL="upperleg01.L",
            kneeL="lowerleg01.L",
            ankL="foot.L",
            hipR="upperleg01.R",
            kneeR="lowerleg01.R",
            ankR="foot.R",
            shL="upperarm01.L",
            elL="lowerarm01.L",
            wrL="wrist.L",
            shR="upperarm01.R",
            elR="lowerarm01.R",
            wrR="wrist.R",
            spine="spine05",
            neck="neck01",
        ).items()
    }
    if ex in REGISTRY:
        scene = REGISTRY[ex].scene(*a)
        for name, point in scene.points.items():
            j[name] = np.round(point, 4).tolist()
        for name, (R, T) in scene.groups.items():
            j["group " + name] = np.round([*T, *quaternion(R)], 5).tolist()
    if ex == "b":
        for sd in "LR":
            o, d = grip_center(p, sd)
            j["db" + sd] = [*o.round(4).tolist(), *d.round(4).tolist()]
    return j


def one(job):
    ex, a = job
    if ex in REGISTRY and REGISTRY[ex].still and a[0] != REGISTRY[ex].settings[REGISTRY[ex].home]:
        return None, None, joints(ex, a, REGISTRY[ex].scene(*a).person)
    p, out = posed(ex, a)
    mv, mf = machine(ex, a)
    if ex == "b":
        z = np.load(WORK + "db.npz")
        for sd in "LR":
            o, d = grip_center(p, sd)
            B = frame(d, Y)
            B = np.stack([d, np.cross(np.cross(d, Y), d), np.cross(d, Y)], 1)
            B /= np.linalg.norm(B, axis=0)
            for k in z:
                if k.endswith("|v"):
                    v = z[k][:, :3] @ B.T + o
                    mf = np.concatenate([mf, z[k[:-1] + "i"].reshape(-1, 3) + len(mv)])
                    mv = np.concatenate([mv, v])
    A = ao(out, mv, mf)
    A["body2"] = ao(out, mv, mf, True)["body"]
    return np.concatenate([out[k] for k in LAY]), np.concatenate([A[k] for k in [*LAY, "body2"]]), joints(ex, a, p)


if __name__ == "__main__":
    from multiprocessing import Pool

    ex = sys.argv[1]
    t0 = time.time()
    with Pool(4) as P:
        R = P.map(one, [(ex, a) for a in EX[ex]], chunksize=1)
    V = np.stack([r[0] for r in R if r[0] is not None])
    A = np.stack([r[1] for r in R if r[1] is not None])
    np.savez(f"{WORK}{ex}_poses.npz", V=V.astype(np.float32), A=A.astype(np.float32))
    json.dump(dict(par=EX[ex], j=[r[2] for r in R]), open(f"{WORK}{ex}_joints.json", "w"))
    print(ex, V.shape, A.min(), A.mean(), time.time() - t0)
