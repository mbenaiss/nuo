"""The leg press, the bench and the dumbbell, modelled with bevels in Blender; one ambient-occlusion picture per machine.
Coordinates are the scene's (metres, Y up); here x,y,z -> Blender x,-z,y."""

import bpy, bmesh, sys, json, numpy as np
from mathutils import Vector, Matrix
from paths import WORK
from scenes import dirz, X, Y, Z, U, HIP0, RECL, PN, PUP, SEAT_Y

bl = lambda p: Vector((p[0], -p[2], p[1]))
AXES = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]])  # the scene's axes in Blender's
PARTS = []


def new(name, me, group, mat):
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    PARTS.append((o, group, mat))
    return o


def bevel(o, w, seg=3, ang=35):
    m = o.modifiers.new("b", "BEVEL")
    m.width = w
    m.segments = seg
    m.limit_method = "ANGLE"
    m.angle_limit = np.radians(ang)
    return o


def box(g, m, c, a, b, h, r=0.006, seg=3):
    """c centre; a,b,h: half-extent vectors along the three sides."""
    a, b, h = map(np.array, (a, b, h))
    c = np.array(c, float)
    bm = bmesh.new()
    vs = {}
    for i in (-1, 1):
        for j in (-1, 1):
            for k in (-1, 1):
                vs[i, j, k] = bm.verts.new(bl(c + a * i + b * j + h * k))
    for ax in range(3):
        for s in (-1, 1):
            q = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            f = []
            for u, v in q:
                t = [u, v]
                t.insert(ax, s)
                f.append(vs[tuple(t)])
            bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("b")
    bm.to_mesh(me)
    return bevel(new("box", me, g, m), r, seg)


def outline(g, m, pts, c, a, b, h, r=0.006, seg=3):
    """A flat shape (points in the a,b plane) with thickness h on both sides."""
    a, b, h = map(np.array, (a, b, h))
    c = np.array(c, float)
    bm = bmesh.new()
    lo = [bm.verts.new(bl(c + a * x + b * y - h)) for x, y in pts]
    hi = [bm.verts.new(bl(c + a * x + b * y + h)) for x, y in pts]
    n = len(pts)
    bm.faces.new(lo)
    bm.faces.new(hi)
    for i in range(n):
        bm.faces.new([lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("o")
    bm.to_mesh(me)
    return bevel(new("out", me, g, m), r, seg, 50)


def rrect(w, h, r, n=6):
    p = []
    for cx, cy, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        for i in range(n + 1):
            a = np.radians(a0 + 90 * i / n)
            p.append((cx + r * np.cos(a), cy + r * np.sin(a)))
    return p


def pad(g, c, a, b, h, r=0.03, mat="vinyl", crown=0.006):
    """Upholstery: a rounded slab with a soft top edge."""
    A, B = np.linalg.norm(a), np.linalg.norm(b)
    o = outline(g, mat, rrect(A, B, r), c, np.array(a) / A, np.array(b) / B, h, min(0.022, np.linalg.norm(h) * 0.75), 6)
    return o


def tube(g, m, pts, r, flat=None, res=6, close=False, fillet=0.06):
    """A round tube, or a rectangular one with flat=(half width, half height), through points with rounded corners."""
    P = [np.array(p, float) for p in pts]
    Q = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]
        d1 = a - b
        d2 = c - b
        f = min(fillet, np.linalg.norm(d1) * 0.45, np.linalg.norm(d2) * 0.45)
        s = b + d1 / np.linalg.norm(d1) * f
        e = b + d2 / np.linalg.norm(d2) * f
        Q += [(1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e for t in np.linspace(0, 1, 8)]
    Q.append(P[-1])
    if flat:
        return sweep(g, m, Q, rrect(flat[0], flat[1], min(flat) * 0.28, 3))
    cu = bpy.data.curves.new("c", "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("POLY")
    sp.points.add(len(Q) - 1)
    for q, p in zip(sp.points, Q):
        q.co = (*bl(p), 1)
    cu.twist_mode = "Z_UP"
    cu.use_fill_caps = True
    cu.bevel_depth = r
    cu.bevel_resolution = res
    o = bpy.data.objects.new("t", cu)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    return new("tube", me, g, m)


def sweep(g, m, Q, section):
    """A section carried along a path without turning on itself: its first side stays level, whatever the path does."""
    Q = [q for i, q in enumerate(Q) if i == 0 or np.linalg.norm(q - Q[i - 1]) > 1e-6]
    steps = [(b - a) / np.linalg.norm(b - a) for a, b in zip(Q, Q[1:])]
    side = next((np.cross([0, 1, 0], d) for d in steps if abs(d[1]) < 0.98), np.array([1.0, 0, 0]))
    ways = [steps[0], *[(a + b) / np.linalg.norm(a + b) for a, b in zip(steps, steps[1:])], steps[-1]]
    bm = bmesh.new()
    rings = []
    for q, d in zip(Q, ways):
        side = side - d * (side @ d)
        side = side / np.linalg.norm(side)
        up = np.cross(d, side)
        rings.append([bm.verts.new(bl(q + side * u + up * v)) for u, v in section])
    n = len(section)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("s")
    bm.to_mesh(me)
    return new("tube", me, g, m)


def cyl(g, m, a, b, r, seg=40, r2=None, bev=0.003):
    a, b = np.array(a, float), np.array(b, float)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=np.linalg.norm(b - a))
    d = bl(b) - bl(a)
    bm.transform(Matrix.Translation((bl(a) + bl(b)) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4())
    me = bpy.data.meshes.new("c")
    bm.to_mesh(me)
    return bevel(new("cyl", me, g, m), bev, 2, 40)


# ---------------------------------------------------------------- leg press (after the Matrix Ultra G7-S70)
def legpress():
    F = "frame"
    hip = HIP0
    b = np.array([0, np.cos(np.radians(RECL)), -np.sin(np.radians(RECL))])
    c = np.array([0, -b[2], b[1]])
    st = dirz(12)
    sn = dirz(102)
    # sled: seat, back, headrest, handles
    pad("sled", hip + sn * (-0.052 - 0.038) + st * 0.045, X * 0.235, st * 0.205, sn * 0.038, 0.05)
    pad("sled", hip + c * (-0.064 - 0.036) + b * 0.30, X * 0.225, b * 0.235, c * 0.036, 0.05)
    pad("sled", hip + c * (-0.060 - 0.032) + b * 0.655, X * 0.165, b * 0.095, c * 0.034, 0.04)
    box("sled", "shell", hip + c * (-0.064 - 0.082) + b * 0.34, X * 0.165, b * 0.33, c * 0.011, 0.01)
    box("sled", "shell", hip + sn * (-0.052 - 0.086) + st * 0.02, X * 0.17, st * 0.17, sn * 0.011, 0.01)
    tube(
        "sled",
        F,
        [hip + c * -0.165 + b * 0.62, hip + c * -0.165 + b * 0.02, hip + sn * -0.165 + st * 0.16],
        0.03,
        (0.03, 0.045),
        fillet=0.12,
    )
    rail0 = lambda x, t: np.array([x, 0.315, 0.10]) + U * t  # a point of the rail
    box("sled", F, rail0(0, 0.06) + np.array([0, 0.055, 0]), X * 0.26, U * 0.17, np.cross(X, U) * 0.022, 0.012)
    for m in (1, -1):
        for t in (-0.06, 0.18):
            box("sled", "dark", rail0(0.215 * m, t), X * 0.034, U * 0.045, np.cross(X, U) * 0.034, 0.01)
        tube(
            "sled",
            F,
            [
                rail0(0.24 * m, 0.0) + [0, 0.06, 0],
                hip + [0.335 * m, -0.12, -0.03],
                hip + [0.335 * m, 0.015, 0.0],
                hip + [0.335 * m, 0.075, 0.10],
            ],
            0.017,
            fillet=0.07,
        )
        tube("sled", "rubber", [hip + [0.335 * m, 0.012, 0.0], hip + [0.335 * m, 0.078, 0.105]], 0.0205)
    # start position lever, orange as everything one can set
    L = hip + np.array([0.275, -0.10, 0.10])
    tube("lever", "steel", [rail0(0.2, 0.02) + [0, 0.05, 0], L, L + [0, 0.03, 0.16]], 0.009, fillet=0.04)
    tube("lever", "accent", [L + [0, 0.012, 0.06], L + [0, 0.035, 0.185]], 0.0165)
    # rails and their beams
    for m in (1, -1):
        cyl("static", "chrome", rail0(0.215 * m, -0.42), rail0(0.215 * m, 0.92), 0.0165, bev=0.001)
        tube("static", F, [rail0(0.13 * m, -0.46) + [0, -0.035, 0], rail0(0.13 * m, 0.95) + [0, -0.035, 0]], 0.03, (0.028, 0.045))
    for t in (-0.44, 0.93):
        box("static", F, rail0(0, t) + np.array([0, -0.01, 0]), X * 0.255, U * 0.022, np.cross(X, U) * 0.04, 0.008)
    # eight notches beside the right rail
    for i in range(8):
        cyl(
            "static",
            "steel",
            rail0(-0.155, -0.115 + 0.03 * i) + [0, 0.012, 0],
            rail0(-0.155, -0.115 + 0.03 * i) + [0, 0.016, 0],
            0.0085,
            24,
            bev=0.0008,
        )
    # rear leg, a wide curved beam; runners on the floor; step
    r = rail0(0, 0.86)
    tube(
        "static",
        F,
        [r + [0, -0.03, 0], [0, r[1] - 0.10, r[2] - 0.17], [0, 0.17, r[2] - 0.13], [0, 0.045, r[2] + 0.10], [0, 0.045, 0.50]],
        0.05,
        (0.055, 0.04),
        fillet=0.17,
    )
    box("static", F, [0, 0.03, r[2] + 0.02], X * 0.33, Z * 0.04, Y * 0.03, 0.012)
    box("static", "rubber", [0, 0.004, r[2] + 0.02], X * 0.335, Z * 0.045, Y * 0.006, 0.002)
    box("static", F, [0, 0.03, 0.62], X * 0.33, Z * 0.035, Y * 0.03, 0.012)
    outline("static", "grip", rrect(0.27, 0.13, 0.03), [0, 0.115, 0.47], X, Z, Y * 0.012, 0.006)
    box("static", F, [0, 0.075, 0.50], X * 0.10, Z * 0.10, Y * 0.03, 0.01)
    # foot platform
    pc = np.array([0, 0.775, 0.60]) - PN * 0.106
    outline("static", "grip", rrect(0.33, 0.285, 0.04), pc + PUP * 0.045, X, PUP, PN * 0.012, 0.006)
    outline("static", F, rrect(0.315, 0.27, 0.04), pc + PUP * 0.045 - PN * 0.028, X, PUP, PN * 0.016, 0.008)
    for m in (1, -1):
        tube("static", F, [pc - PN * 0.03 + X * 0.2 * m + PUP * 0.2, [0.2 * m, 0.95, 0.98]], 0.02, (0.02, 0.035))
        tube("static", F, [pc - PN * 0.03 + X * 0.2 * m - PUP * 0.16, [0.2 * m, 0.55, 0.98]], 0.02, (0.02, 0.035))
    # weight stack tower: front and rear shields, open sides
    zt = 1.13
    for z, n in ((zt - 0.155, -1), (zt + 0.155, 1)):
        outline(
            "static",
            "shell",
            [(-0.29, 0.10), (0.29, 0.10), (0.31, 0.16), (0.31, 1.36), (0.26, 1.42), (-0.26, 1.42), (-0.31, 1.36), (-0.31, 0.16)],
            [0, 0, z],
            X,
            Y,
            Z * 0.012,
            0.009,
        )
        outline("static", "dark", rrect(0.20, 0.50, 0.03), [0, 0.80, z + n * 0.013], X, Y, Z * 0.004, 0.003)
    box("static", F, [0, 0.045, zt], X * 0.34, Z * 0.21, Y * 0.045, 0.014)
    box("static", F, [0, 1.415, zt], X * 0.29, Z * 0.15, Y * 0.028, 0.014)
    for m in (1, -1):
        cyl("static", "chrome", [0.13 * m, 0.08, zt], [0.13 * m, 1.40, zt], 0.0125, 24, bev=0.001)
        tube("static", F, [[0.27 * m, 0.08, zt + 0.10], [0.27 * m, 1.40, zt + 0.10]], 0.02, (0.022, 0.03))
    cyl("static", "dark", [-0.035, 1.33, zt], [0.035, 1.33, zt], 0.065)
    cyl("static", "steel", [-0.05, 1.33, zt], [0.05, 1.33, zt], 0.014)
    # the beam and entry handle above the feet
    tube("static", "silver", [[0.0, 1.40, zt - 0.05], [0, 1.43, 0.80], [0, 1.33, 0.50]], 0.04, (0.05, 0.028), fillet=0.2)
    tube("static", F, [[-0.24, 1.33, 0.44], [-0.24, 1.33, 0.50], [0.24, 1.33, 0.50], [0.24, 1.33, 0.44]], 0.016, fillet=0.04)
    for m in (1, -1):
        tube("static", "rubber", [[0.10 * m, 1.33, 0.50], [0.20 * m, 1.33, 0.50]], 0.0195)
    n = 16
    h = 0.0245
    y0 = 0.10
    k = 8
    for i in range(n):
        g = "stack" if i >= n - k else "static"
        y = y0 + (i + 0.5) * (h + 0.0022)
        box(g, "plate", [0, y, zt], X * 0.205, Z * 0.072, Y * h / 2, 0.0022, 2)
    top = y0 + n * (h + 0.0022)
    box("stack", "silver", [0, top + 0.018, zt], X * 0.17, Z * 0.065, Y * 0.018, 0.006)
    cyl("stack", "chrome", [0, top + 0.03, zt], [0, top + 0.42, zt], 0.0062, 16, bev=0.0008)
    ys = y0 + (n - k + 0.5) * (h + 0.0022)
    cyl("stack", "steel", [-0.17, ys, zt], [-0.245, ys, zt], 0.006, 16, bev=0.0008)
    cyl("stack", "accent", [-0.235, ys, zt], [-0.285, ys, zt], 0.017, 24, bev=0.004)
    json.dump(dict(U=U.tolist(), lever=L.tolist(), pin=[-0.285, ys, zt], hip=hip.tolist()), open(WORK + "lp_pts.json", "w"))


# ---------------------------------------------------------------- adjustable bench
PIV = np.array([0, SEAT_Y - 0.035, -0.115])


def benchm():
    F = "frame"
    b = -Z
    c = Y
    o = np.array([0, SEAT_Y, -0.115])  # built flat: the back turns about PIV by th
    pad("back", o + c * (-0.002 - 0.032) + b * 0.485, X * 0.145, b * 0.455, c * 0.032, 0.045)
    box("back", "shell", o + c * (-0.076) + b * 0.47, X * 0.075, b * 0.40, c * 0.008, 0.006)
    for m in (1, -1):
        tube("back", F, [o + c * -0.10 + X * 0.05 * m + b * 0.02, o + c * -0.10 + X * 0.05 * m + b * 0.80], 0.02, (0.016, 0.022))
    R1, R2 = 0.265, 0.325
    a = np.radians(np.linspace(-52, -128, 30))
    pts = [(R2 * np.cos(t), R2 * np.sin(t)) for t in a] + [(R1 * np.cos(t), R1 * np.sin(t)) for t in a[::-1]]
    outline("back", "steel", pts, PIV, b, c, X * 0.005, 0.0015, 2)
    for th in (0, 15, 30, 45, 60):
        t = np.radians(-60 - th)
        q = PIV + b * 0.297 * np.cos(t) + c * 0.297 * np.sin(t)
        cyl("back", "hole", q - X * 0.0058, q + X * 0.0058, 0.0105, 24, bev=0.0004)
    for t0, l in ((-54, 0.09), (-100, 0.0)):
        if l:
            t = np.radians(t0)
            q = PIV + b * 0.29 * np.cos(t) + c * 0.29 * np.sin(t)
            tube("back", F, [q, o + c * -0.10 + b * 0.30], 0.012, (0.012, 0.018))
    # seat, tilts a little when the back is raised
    pad("seat", np.array([0, SEAT_Y - 0.034, 0.055]), X * 0.145, Z * 0.155, Y * 0.032, 0.045)
    box("seat", "shell", [0, SEAT_Y - 0.076, 0.05], X * 0.07, Z * 0.12, Y * 0.008, 0.006)
    # base
    tube("static", F, [[0, 0.075, 0.42], [0, 0.075, -0.98]], 0.04, (0.034, 0.045))
    for z, w in ((0.42, 0.20), (-0.98, 0.29)):
        tube("static", F, [[-w, 0.05, z], [w, 0.05, z]], 0.03, (0.03, 0.034))
        [box("static", "rubber", [w * m, 0.02, z], X * 0.035, Z * 0.04, Y * 0.02, 0.008) for m in (1, -1)]
    tube("static", F, [[0, 0.08, 0.06], [0, SEAT_Y - 0.09, -0.02]], 0.03, (0.028, 0.04))
    for m in (1, -1):
        box("static", F, [0.030 * m, (SEAT_Y - 0.09 + 0.10) / 2 + 0.03, -0.115], X * 0.007, Z * 0.032, Y * 0.15, 0.006)
    cyl("static", "steel", PIV - X * 0.055, PIV + X * 0.055, 0.013)
    cyl("static", "dark", PIV - X * 0.06, PIV - X * 0.048, 0.022)
    cyl("static", "dark", PIV + X * 0.048, PIV + X * 0.06, 0.022)
    t = np.radians(-60)
    q = PIV + b * 0.297 * np.cos(t) + c * 0.297 * np.sin(t)
    for m in (1, -1):
        outline("static", F, [(-0.035, -0.06), (0.035, -0.06), (0.03, 0.035), (-0.03, 0.035)], q + X * 0.0165 * m, Z, Y, X * 0.007, 0.004)
    cyl("static", "steel", q - X * 0.024, q - X * 0.058, 0.0135)
    cyl("pin", "steel", q - X * 0.055, q - X * 0.085, 0.007, 24)
    cyl("pin", "accent", q - X * 0.082, q - X * 0.108, 0.021, 32, bev=0.006)
    for m in (1, -1):
        cyl("static", "rubber", [0.31 * m - 0.016, 0.045, -1.03], [0.31 * m + 0.016, 0.045, -1.03], 0.045)
    tube("static", F, [[-0.07, 0.10, 0.44], [-0.07, 0.17, 0.50], [0.07, 0.17, 0.50], [0.07, 0.10, 0.44]], 0.011, fillet=0.04)
    json.dump(dict(piv=PIV.tolist(), pin=(q - X * 0.1).tolist()), open(WORK + "b_pts.json", "w"))


def dumbbell():
    """Along X, centred."""
    for m in (1, -1):
        cyl("db", "urethane", X * 0.072 * m, X * 0.158 * m, 0.066, 64, bev=0.010)
        cyl("db", "steel", X * 0.156 * m, X * 0.1605 * m, 0.036, 48, bev=0.0015)
        cyl("db", "steel", X * 0.0605 * m, X * 0.074 * m, 0.026, 40, bev=0.002)
    cyl("db", "knurl", -X * 0.066, X * 0.066, 0.0155, 32, bev=0.0005)


def run(name, fn, size, pre=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    PARTS.clear()
    fn()
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for o, g, m in PARTS:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        me.transform(o.matrix_world)
        o2 = bpy.data.objects.new("x_%d" % len(out), me)
        out.append((o2, g, m))
    keep = {o.name for o, _, _ in out}
    for o in list(bpy.data.objects):
        if o.name not in keep:
            bpy.data.objects.remove(o)
    for o, g, m in out:
        bpy.context.collection.objects.link(o)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        o.data.shade_smooth()
        o.data.set_sharp_from_angle(angle=np.radians(38))
        o.data.uv_layers.new(name="ao")
        o["g"] = g
        o["m"] = m
    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active = out[0][0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=np.radians(60), island_margin=0.002, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    # export: loops with their own normals and UVs, merged by (group, material)
    B = {}
    for o, g, mt in out:
        me = o.data
        n = len(me.loops)
        vi = np.empty(n, int)
        me.loops.foreach_get("vertex_index", vi)
        co = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)[vi]
        no = np.empty(n * 3)
        me.corner_normals.foreach_get("vector", no)
        no = no.reshape(-1, 3)
        uv = np.empty(n * 2)
        me.uv_layers["ao"].data.foreach_get("uv", uv)
        uv = uv.reshape(-1, 2)
        sw = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
        B.setdefault((g, mt), []).append(np.c_[sw(co), sw(no), uv])
    R = {}
    for (g, mt), l in B.items():
        a = np.concatenate(l)
        k = np.round(a * [1e5] * 8 if False else a * np.array([2e4] * 3 + [200] * 3 + [8e3] * 2)).astype(np.int64)
        _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
        R[f"{g}|{mt}|v"] = a[i].astype(np.float32)
        R[f"{g}|{mt}|i"] = inv.ravel().astype(np.uint32)
    np.savez(f"{WORK}{name}.npz", **R)
    print(name, {k: v.shape for k, v in R.items() if k.endswith("v")}, sum(len(v) // 3 for k, v in R.items() if k.endswith("i")))
    if "nobake" in sys.argv:
        return
    im = bpy.data.images.new("ao", size, size, float_buffer=False)
    im.colorspace_settings.name = "Non-Color"
    if pre:
        pre({(o["g"]): None for o, _, _ in out}, [o for o, _, _ in out])
    if name != "db":
        bpy.ops.mesh.primitive_plane_add(size=8)
    m = bpy.data.materials.new("b")
    m.use_nodes = True
    t = m.node_tree.nodes.new("ShaderNodeTexImage")
    t.image = im
    m.node_tree.nodes.active = t
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = 40
    w = bpy.data.worlds.new("w")
    s.world = w
    w.light_settings.distance = 0.7
    bpy.ops.object.select_all(action="DESELECT")
    J = []
    for o, _, _ in out:
        c = o.copy()
        c.data = o.data.copy()
        c.data.materials.clear()
        c.data.materials.append(m)
        bpy.context.collection.objects.link(c)
        o.hide_render = True
        J.append(c)
        c.select_set(True)
    bpy.context.view_layer.objects.active = J[0]
    bpy.ops.object.join()
    bpy.ops.object.bake(type="AO", margin=5, margin_type="EXTEND")
    im.filepath_raw = f"{WORK}{name}_ao.png"
    im.file_format = "PNG"
    im.save()


def main():
    w = sys.argv[1]
    from moves import REGISTRY
    import cables  # noqa: F401  fills REGISTRY, with gym.py
    import free  # noqa: F401

    if w in REGISTRY:
        move = REGISTRY[w]
        # baked as it stands at the start of the movement, on its first setting
        at = move.scene(move.settings[move.home], 0).groups

        def place(_, objects):
            for o in objects:
                if o["g"] in at:
                    R, T = at[o["g"]]
                    P = np.array(move.pivots.get(o["g"], (0, 0, 0)), float)
                    M = np.eye(4)
                    M[:3, :3] = AXES @ R @ AXES.T
                    M[:3, 3] = AXES @ (P + T - R @ P)
                    o.data.transform(Matrix(M.tolist()))

        run(w, move.build, 2048, place)
    if w == "lp":
        run("lp", legpress, 2048)
    if w == "b":

        def pre(_, obs):  # baked with the back raised to 30 degrees
            M = Matrix.Translation(bl(PIV)) @ Matrix.Rotation(np.radians(-30), 4, "X") @ Matrix.Translation(-bl(PIV))
            for o in obs:
                if o["g"] == "back":
                    o.data.transform(M)

        run("b", benchm, 2048, pre)
    if w == "db":
        run("db", dumbbell, 512)


if __name__ == "__main__":
    # the machines of gym.py import this file: one copy of it, hence one list of parts
    import machines

    machines.main()
