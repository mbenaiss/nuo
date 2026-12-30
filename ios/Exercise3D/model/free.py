"""What is left of the programme: the dumbbell shoulder press and the hack squat."""

import numpy as np

from gym import ARMS, F, foot, shapes, shoulder_at
from moves import SIDES, SOLE, X, Y, Z, Move, Scene, back_pad, feet, hold, mirror, person, register, seat_pad, shoulder, straight
from scenes import rot


def dumbbell_press():
    hip = np.array([0, 0.555, 0.03])
    middle = 10

    def ends(lean):
        S = shoulder_at(hip, lean)
        return S + [0.165, 0.085, 0.075], S + [-0.03, 0.63, 0.045 + 0.10 * np.sin(np.radians(max(0, lean - 10)))]

    h0 = ends(middle)[0]

    def scene(lean, t):
        p = person(hip, lean, (0, -1, -2, -1), 0.5)
        feet(p, 0.21, 0.46, toes=16)
        a, b = ends(lean)
        # up, then in: the weights draw an arc
        h = a + (b - a) * [np.sin(np.pi / 2 * t) if t > 0 else 0, t, t]
        groups = {"back": (rot(X, -(lean - middle)), np.zeros(3))}
        for sd, m in SIDES:
            shoulder(p, sd, 2 + 14 * t, -8 + 12 * t)
            hold(p, sd, mirror(h, m), -X * m, mirror([0.75, -1, 0.2], m), 10)
            groups[f"weight{sd}"] = straight(mirror(h - h0, m))
        return Scene(p, [back_pad(hip, lean), seat_pad(hip)], groups, {"handL": h}, 0.3 + 0.7 * np.sin(np.pi * min(1, t * 0.8)))

    def build():
        k = shapes()
        top = hip[1] - 0.08
        k.pad("static", [0, top - 0.034, 0.12], X * 0.165, Z * 0.19, Y * 0.034, 0.05)
        k.box("static", "shell", [0, top - 0.078, 0.11], X * 0.11, Z * 0.155, Y * 0.010, 0.008)
        b = np.array([0, np.cos(np.radians(middle)), -np.sin(np.radians(middle))])
        c = np.array([0, -b[2], b[1]])
        q = hip - c * 0.112
        k.pad("back", q + b * 0.36, X * 0.15, b * 0.40, c * 0.034, 0.05)
        k.box("back", "shell", q + b * 0.36 - c * 0.044, X * 0.10, b * 0.35, c * 0.010, 0.008)
        for m in (1, -1):
            k.tube("back", F, [q - c * 0.066 + X * 0.045 * m - b * 0.06, q - c * 0.066 + X * 0.045 * m + b * 0.62], 0.02, (0.016, 0.022))
        # the notched arc turns with the back rest, about the hips
        r1, r2 = 0.235, 0.285
        a = np.radians(np.linspace(185, 292, 34))
        arc = [(r2 * np.cos(t), r2 * np.sin(t)) for t in a] + [(r1 * np.cos(t), r1 * np.sin(t)) for t in a[::-1]]
        k.outline("back", "steel", arc, hip, Z, Y, X * 0.006, 0.0015, 2)
        for t in np.radians(np.arange(200, 288, 12)):
            h = hip + 0.26 * np.array([0, np.sin(t), np.cos(t)])
            k.cyl("back", "hole", h - X * 0.0068, h + X * 0.0068, 0.010, 24, bev=0.0004)
        t = np.radians(236)
        pin = hip + 0.26 * np.array([0, np.sin(t), np.cos(t)])
        k.tube("static", F, [[0, 0.075, 0.42], [0, 0.075, -0.62]], 0.04, (0.036, 0.045))
        for z, w in ((0.42, 0.20), (-0.62, 0.29)):
            foot(z, w)
        k.tube("static", F, [[0, 0.09, 0.14], [0, top - 0.09, 0.14]], 0.03, (0.030, 0.045))
        for m in (1, -1):
            k.tube("static", F, [[0.026 * m, 0.09, pin[2] - 0.02], [0.026 * m, pin[1] + 0.03, pin[2]]], 0.02, (0.010, 0.034))
        k.cyl("static", "steel", pin + X * 0.03, pin + X * 0.075, 0.0135)
        k.cyl("static", "accent", pin + X * 0.072, pin + X * 0.115, 0.021, 32, bev=0.006)
        for sd, m in SIDES:
            first = len(k.PARTS)
            k.dumbbell()
            for i in range(first, len(k.PARTS)):
                o, _, material = k.PARTS[i]
                o.location = k.bl(mirror(h0, m))
                k.PARTS[i] = (o, f"weight{sd}", material)
        # must follow the locations just set
        import bpy

        bpy.context.view_layer.update()

    t = np.radians(236)
    pin = hip + 0.26 * np.array([0, np.sin(t), np.cos(t)])
    return register(
        Move("shoulder-press-dumbbell", [0.0, middle, 30.0], scene, build, ["front shoulder", "side shoulder", "triceps", "upper chest"], ARMS,
             {"back": hip}, points={"back pin": pin + [0.115, 0, 0]})
    )


dumbbell_press()


def hack_squat():
    lean, tilt = 38, 24
    b = np.array([0, np.cos(np.radians(lean)), -np.sin(np.radians(lean))])  # up the rails
    c = np.array([0, -b[2], b[1]])  # away from the back pad
    n = np.array([0, np.cos(np.radians(tilt)), -np.sin(np.radians(tilt))])  # away from the foot plate
    up = np.array([0, np.sin(np.radians(tilt)), np.cos(np.radians(tilt))])
    ankle = np.array([0.15, 0.40, 0.52])
    top = ankle * [0, 1, 1] + b * 0.865 - c * 0.17
    depth = 0.43

    def scene(place, t):
        hip = top - b * depth * t
        p = person(hip, lean, (0, -3, -4, -2), 0.75)
        a = ankle + up * place
        feet(p, a[0], a[2], a[1], 13, (0.30, 0.55, 1), tilt)
        for sd, m in SIDES:
            shoulder(p, sd, 2, 6)
            hold(p, sd, mirror(hip + b * 0.50 + c * 0.155 + X * 0.255, m), b, mirror([0.8, -0.9, 0.25], m))
        return Scene(p, [back_pad(hip, lean)], {"sled": straight(-b * depth * t)}, {"hips": hip}, 0.25 + 0.75 * t)

    def build():
        k = shapes()
        h = top
        s = lambda along, out, x=0: h + b * along + c * out + X * x  # noqa: E731  a point of the sled
        g = "sled"
        k.pad(g, s(0.29, -0.114), X * 0.17, b * 0.36, c * 0.036, 0.05)
        k.box(g, "shell", s(0.29, -0.160), X * 0.12, b * 0.31, c * 0.011, 0.01)
        k.pad(g, s(0.77, -0.090), X * 0.125, b * 0.085, c * 0.030, 0.045)
        for x in (0.10, -0.10):
            k.tube(g, F, [s(-0.10, -0.20, x), s(0.86, -0.20, x)], 0.02, (0.018, 0.026))
        for y in (0.02, 0.52):
            k.tube(g, F, [s(y, -0.20, -0.335), s(y, -0.20, 0.335)], 0.025, (0.024, 0.03))
            for m in (1, -1):
                k.cyl(g, "dark", s(y - 0.055, -0.245, 0.33 * m), s(y + 0.055, -0.245, 0.33 * m), 0.043, 40, bev=0.006)
        for m in (1, -1):
            # shoulder pads, and the handles in front of them
            k.tube(g, F, [s(0.68, -0.20, 0.15 * m), s(0.68, -0.05, 0.15 * m), s(0.562, -0.03, 0.15 * m)], 0.02, (0.022, 0.026), fillet=0.05)
            k.pad(g, s(0.528, -0.015, 0.140 * m), X * 0.050, c * 0.085, b * 0.028, 0.035)
            k.tube(g, "steel", [s(0.575, -0.02, 0.15 * m), s(0.60, 0.07, 0.17 * m), s(0.60, 0.155, 0.255 * m), s(0.43, 0.155, 0.255 * m)], 0.0125, fillet=0.045)
            k.tube(g, "rubber", [s(0.565, 0.155, 0.255 * m), s(0.435, 0.155, 0.255 * m)], 0.0175)
            # weights on their horn
            k.cyl(g, "chrome", s(0.27, -0.20, 0.10 * m), s(0.27, -0.20, 0.62 * m), 0.024, 40)
            k.tube(g, F, [s(0.02, -0.20, 0.30 * m), s(0.52, -0.20, 0.30 * m)], 0.02, (0.018, 0.026))
            for x, r in ((0.435, 0.205), (0.478, 0.205)):
                k.cyl(g, "urethane", s(0.27, -0.20, (x - 0.019) * m), s(0.27, -0.20, (x + 0.019) * m), r, 72, bev=0.008)
                k.cyl(g, "steel", s(0.27, -0.20, (x - 0.0205) * m), s(0.27, -0.20, (x + 0.0205) * m), 0.045, 40, bev=0.002)
        # rails
        low = s(-0.62, -0.293)
        high = s(0.88, -0.293)
        for m in (1, -1):
            k.cyl("static", "chrome", low + X * 0.33 * m, high + X * 0.33 * m, 0.021, 40, bev=0.002)
            foot_ = high + b * 0.02
            k.tube("static", F, [foot_ + X * 0.33 * m, [0.33 * m, 0.05, foot_[2] - 0.05]], 0.035, (0.034, 0.042))
            k.tube("static", F, [[0.33 * m, 0.05, foot_[2] - 0.20], [0.33 * m, 0.05, low[2] + 0.02], [0.33 * m, 0.05, 0.86]], 0.035, (0.034, 0.04))
            k.tube("static", F, [low + X * 0.33 * m - b * 0.01, [0.33 * m, 0.06, low[2] + 0.06]], 0.03, (0.032, 0.036))
            k.box("static", "rubber", low + X * 0.33 * m + b * 0.02, X * 0.036, c * 0.036, b * 0.022, 0.01)
        k.tube("static", F, [high + b * 0.02 - X * 0.33, high + b * 0.02 + X * 0.33], 0.03, (0.030, 0.036))
        k.tube("static", F, [[-0.33, 0.05, foot_[2] - 0.05], [0.33, 0.05, foot_[2] - 0.05]], 0.03, (0.03, 0.036))
        # foot plate, wide enough for three places
        q = ankle * [0, 1, 1] - n * (SOLE + 0.013) + up * 0.05
        k.box("static", "rubber", q, X * 0.30, up * 0.27, n * 0.007, 0.012)
        k.box("static", "dark", q - n * 0.016, X * 0.31, up * 0.28, n * 0.009, 0.012)
        for x in (-0.2, 0.2):
            k.tube("static", F, [q + X * x - n * 0.05 - up * 0.24, q + X * x - n * 0.05 + up * 0.24], 0.025, (0.024, 0.028))
        for v in (-0.2, 0.2):
            e = q - n * 0.06 + up * v
            for m in (1, -1):
                k.tube("static", F, [e + X * 0.2 * m, [0.33 * m, 0.07, e[2]]], 0.025, (0.024, 0.03))

    return register(
        Move("hack-squat", [-0.10, 0.0, 0.10], scene, build, ["quadriceps", "glutes", "hamstrings", "calves"], [(f"armslegs/{s}-upperleg-muscle-incr", 0.8) for s in "lr"])
    )


hack_squat()
