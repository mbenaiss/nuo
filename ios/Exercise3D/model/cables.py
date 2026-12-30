"""The exercises on a cable: columns with a pulley that slides, ropes and bars, and the person in front of them."""

import numpy as np

from gym import ARMS, F, foot, grip, placed, seat, shapes, shoulder_at
from moves import SIDES, SOLE, X, Y, Z, Move, Scene, feet, hold, mirror, person, register, seat_pad, shoulder, straight, unit
from scenes import rot

CABLE, ROPE = 0.0036, 0.0115


def seen(turn):
    """The side of a column the pictures are taken from: its pin is there."""
    return -1 if abs(turn) == 180 else 1


def slot(k, at):
    """The slot of the shield the pin of the weights slides in."""
    k.outline("static", "steel", k.rrect(0.024, 0.36, 0.024), at, Z, Y, X * 0.0012, 0.0008)
    k.outline("static", "hole", k.rrect(0.018, 0.354, 0.018), np.array(at) + X * 0.0012, Z, Y, X * 0.0012, 0.0004)


def column(at, turn, height, group="pulley", stack="stack", tall=2.12, reach=0.0):
    """A column with its weights behind. The pulley, `height` above the floor, looks towards local +Z."""
    k = shapes()

    def build():
        k.box("static", F, [0, 0.045, -0.14], X * 0.33, Z * 0.26, Y * 0.045, 0.014)
        k.box("static", F, [0, tall + 0.03, -0.12], X * 0.13, Z * 0.20, Y * 0.036, 0.016)
        for m in (1, -1):
            k.cyl("static", "chrome", [0.075 * m, 0.08, 0], [0.075 * m, tall + 0.01, 0], 0.017, 32, bev=0.001)
        k.tube("static", F, [[0, 0.08, -0.09], [0, tall + 0.01, -0.09]], 0.04, (0.05, 0.03))
        # notches of the rail
        for y in np.arange(0.2, tall - 0.05, 0.08):
            k.cyl("static", "hole", [0, y, -0.0605], [0, y, -0.0585], 0.008, 16, bev=0.0002)
        # weights
        z0 = -0.26
        slot(k, [0.225, 0.62, z0])
        n, h, y0 = 16, 0.0245, 0.10
        for i in range(n):
            y = y0 + (i + 0.5) * (h + 0.0022)
            k.box(stack if i >= 11 else "static", "plate", [0, y, z0], X * 0.185, Z * 0.068, Y * h / 2, 0.0022, 2)
        top = y0 + n * (h + 0.0022)
        k.box(stack, "silver", [0, top + 0.018, z0], X * 0.15, Z * 0.06, Y * 0.018, 0.006)
        k.cyl(stack, "chrome", [0, top + 0.03, z0], [0, top + 0.32, z0], 0.0062, 16, bev=0.0008)
        y = y0 + 11.5 * (h + 0.0022)
        k.cyl(stack, "accent", [0.17, y, z0], [0.25, y, z0], 0.014, 24, bev=0.004)
        for m in (1, -1):
            k.cyl("static", "chrome", [0.12 * m, 0.08, z0], [0.12 * m, tall, z0], 0.0115, 24, bev=0.001)
            k.outline("static", "shell", k.rrect(0.10, (tall - 0.16) / 2, 0.03), [0.215 * m, 0.08 + (tall - 0.16) / 2 + 0.02, z0], Z, Y, X * 0.010, 0.008)
        k.box("static", F, [0, tall + 0.03, z0], X * 0.235, Z * 0.10, Y * 0.036, 0.016)
        # the pulley on its slide, with its orange pin
        v = height
        k.box(group, "dark", [0, v, 0], X * 0.105, Z * 0.034, Y * 0.052, 0.012)
        k.box(group, "steel", [0, v, 0.036], X * 0.03, Z * 0.006, Y * 0.038, 0.004)
        for m in (1, -1):
            k.outline(group, F, k.rrect(0.062, 0.034, 0.03), [0.017 * m, v, 0.095], Z, Y, X * 0.004, 0.003)
        k.cyl(group, "dark", [-0.012, v, 0.115], [0.012, v, 0.115], 0.044, 48, bev=0.004)
        k.cyl(group, "steel", [-0.026, v, 0.115], [0.026, v, 0.115], 0.010, 24)
        s = seen(turn)
        k.cyl(group, "steel", [0.10 * s, v, 0.0], [0.135 * s, v, 0.0], 0.007, 20)
        k.cyl(group, "accent", [0.13 * s, v, 0.0], [0.17 * s, v, 0.0], 0.021, 32, bev=0.006)
        k.cyl("static", "dark", [0, 0.1, 0.0], [0, tall, 0.0], CABLE, 12, bev=0.0004)

    placed(build, at, turn)


def outlet(at, turn, height):
    """Where the cable leaves the pulley, and the pin one pulls to slide it."""
    R = rot(Y, turn)
    at = np.array(at, float)
    return at + R @ np.array([0, height, 0.155]), at + R @ np.array([0.17 * seen(turn), height, 0])


def standing(lean=-8, hip=(0, 0.995, -0.03), x=0.13, head=0.8, toes=10, z=0.0):
    p = person(hip, lean, (0, 1, 1, 1), head)
    feet(p, x, z, toes=toes, knee=(0.12, 0.3, 1))
    return p


def forearm(angle):
    """Its direction, seen from the side, `angle` above the horizontal; then the thumb's when the palms face each other."""
    a = np.radians(angle)
    return np.array([0, np.sin(a), np.cos(a)]), np.array([0, np.cos(a), -np.sin(a)])


def moved(start, now, R=None):
    return (np.eye(3) if R is None else R, np.array(now) - np.array(start))


# ---------------------------------------------------------------- elbows still: triceps and biceps
REACH = 0.355  # from the elbow to the middle of the closed hand


def elbows(name, tool, first, last, heights, z, lean, muscles, elbow, rise):
    """Forearms that turn about still elbows. tool: rope, bar or ez."""
    hip = np.array([0, 0.995, -0.04 if lean < -5 else -0.01])
    high = heights[-1] > 1.5  # triceps push down from a high pulley, curls pull up from a low one
    home = heights[-1] if high else heights[0]
    S = shoulder_at(hip, lean)
    at, turn = np.array([0, 0, z]), 180

    def hands(t):
        a = first + (last - first) * t
        d, u = forearm(a)
        E = S + elbow
        if tool == "rope":
            x = (0.055 + 0.105 * t) if high else (0.10 + 0.045 * t)
            side = (x - E[0]) / REACH
            h = E + REACH * np.array([side, *(d[1:] * np.sqrt(1 - side**2))])
            return h, unit(u + (d * -0.25 if high else d * 0.0)), a
        x = 0.165
        side = (x - E[0]) / REACH
        h = E + REACH * np.array([side, *(d[1:] * np.sqrt(1 - side**2))])
        along = -X if tool == "bar" else unit(X * 0.94 + u * 0.342)
        return h, along, a

    h0, along0, a0 = hands(0)
    centre0 = h0 * [0, 1, 1]
    sign = 1 if high else -1  # the rope leaves by the thumb, or under the little finger

    def scene(height, t):
        p = standing(lean, hip)
        h, along, a = hands(t)
        for sd, m in SIDES:
            shoulder(p, sd, -3, 4)
            hold(p, sd, mirror(h, m), mirror(along, m), mirror([0.25, -0.35, -1], m), 6 if tool == "bar" else 0)
        pulley, pin = outlet(at, turn, height)
        groups = {"pulley": straight([0, height - home, 0]), "stack": straight([0, rise * t, 0])}
        points = {"pulley": pulley, "pin": pin, "handL": h}
        middle = h * [0, 1, 1]
        if tool == "rope":
            points["ring"] = middle + unit(pulley - middle) * np.sqrt(0.29**2 - h[0] ** 2)
            for sd, m in SIDES:
                R = _turn(mirror(along0, m), mirror(along, m))
                groups[f"rope{sd}"] = moved(mirror(h0, m), mirror(h, m), R)
                points[f"rope{sd}"] = mirror(h + sign * along * 0.055, m)
        else:
            R = rot(X, -(a - a0))
            groups["bar"] = moved(centre0, middle, R)
            # the bar turns freely in its ring, which always looks at the pulley
            points["middle"] = middle
            points["ring"] = middle + unit(pulley - middle) * 0.05
        return Scene(p, [], groups, points, 0.15 + 0.85 * t)

    def build():
        k = shapes()
        column(at, turn, home)
        if tool == "rope":
            for sd, m in SIDES:
                h, u = mirror(h0, m), mirror(along0, m) * sign
                k.tube(f"rope{sd}", "rubber", [h - u * 0.066, h + u * 0.057], ROPE)
                k.cyl(f"rope{sd}", "dark", h - u * 0.054, h - u * 0.094, 0.021, 32, bev=0.008)
                k.cyl(f"rope{sd}", "rubber", h + u * 0.050, h + u * 0.061, ROPE + 0.0006, 24, bev=0.004)
            return
        c = centre0
        _, n = forearm(a0)
        if tool == "bar":
            k.cyl("bar", "chrome", c - X * 0.27, c + X * 0.27, 0.0135, 32, bev=0.002)
            for m in (1, -1):
                k.cyl("bar", "knurl", c + X * 0.09 * m, c + X * 0.24 * m, 0.0142, 32, bev=0.0004)
                k.cyl("bar", "rubber", c + X * 0.268 * m, c + X * 0.285 * m, 0.019, 32, bev=0.004)
        else:
            line = [(0, 0), (0.06, 0), (0.108, -0.0225), (0.222, 0.019), (0.27, 0.0), (0.33, 0.0)]
            for m in (1, -1):
                k.tube("bar", "chrome", [c + X * x * m + n * y for x, y in line], 0.0135, fillet=0.02)
                a, b = (c + X * x * m + n * y for x, y in ((0.125, -0.0163), (0.21, 0.0147)))
                k.tube("bar", "knurl", [a, b], 0.0142)
                k.cyl("bar", "rubber", c + X * 0.322 * m, c + X * 0.34 * m, 0.019, 32, bev=0.004)
        k.cyl("bar", "steel", c - X * 0.017, c + X * 0.017, 0.021, 32, bev=0.004)

    links = [["pulley", "ring", CABLE, "dark"]]
    if tool == "rope":
        links += [["ring", "ropeL", ROPE, "rubber"], ["ring", "ropeR", ROPE, "rubber"]]
        pivots = {f"rope{sd}": mirror(h0, m) for sd, m in SIDES}
    else:
        links += [["middle", "ring", 0.007, "steel"]]
        pivots = {"bar": centre0}
    return register(Move(name, heights, scene, build, muscles, ARMS, pivots, links, still=True, home=2 if high else 0))


def _turn(a, b):
    """The shortest turn that brings a onto b."""
    a, b = unit(a), unit(b)
    axis = np.cross(a, b)
    s = np.linalg.norm(axis)
    return np.eye(3) if s < 1e-6 else rot(axis, np.degrees(np.arctan2(s, a @ b)))


elbows("triceps-rope", "rope", 42, -76, [1.35, 1.65, 1.95], 0.62, -12, ["triceps", "forearm"], np.array([0.015, -0.265, 0.045]), 0.34)
elbows("triceps-bar", "bar", 40, -78, [1.35, 1.65, 1.95], 0.62, -10, ["triceps", "forearm"], np.array([0.015, -0.265, 0.045]), 0.34)
elbows("hammer-curl", "rope", -62, 58, [0.16, 0.44, 0.72], 0.74, -3, ["biceps", "forearm"], np.array([0.020, -0.268, 0.02]), 0.36)
elbows("curl-bar", "ez", -64, 60, [0.16, 0.44, 0.72], 0.74, -3, ["biceps", "forearm"], np.array([0.020, -0.268, 0.02]), 0.36)


# ---------------------------------------------------------------- cable fly, standing between two columns
def cable_fly():
    hip, lean = np.array([0, 0.985, -0.03]), -8
    S = shoulder_at(hip, lean)
    where = {sd: (np.array([1.20 * m, 0, S[2] - 0.12]), -90 * m) for sd, m in SIDES}
    home = 1.32
    r = 0.565

    def hand(t):
        a = np.radians(-6 + 113 * t)
        return S + np.array([r * np.cos(a), -0.075 - 0.03 * t, r * np.sin(a)])

    def frame_(h, m):
        """The strap's frame: along the bar, towards the pulley."""
        pull = unit((where["L" if m > 0 else "R"][0] - h) * [1, 0, 1])
        return np.stack([Y, pull, np.cross(Y, pull)], 1)

    h0 = {sd: mirror(hand(0), m) for sd, m in SIDES}

    def scene(height, t):
        p = person(hip, lean, (0, 1, 2, 2), 0.9)
        p.leg("L", np.array([0.13, SOLE, 0.24]), rot(Y, 6), np.array([0.1, 0.3, 1]))
        p.leg("R", np.array([-0.15, SOLE + 0.02, -0.26]), rot(X, 12) @ rot(Y, -16), np.array([-0.2, 0.2, 1]))
        groups = {"pulley": straight([0, height - home, 0]), "stack": straight([0, 0.32 * t, 0])}
        points = {}
        for sd, m in SIDES:
            shoulder(p, sd, -3, -10 + 28 * t)
            h = mirror(hand(t), m)
            a = np.radians(113 * t)
            out = np.array([0.2 * np.cos(a) + np.sin(a), -0.45, -np.cos(a) + 0.2 * np.sin(a)])
            hold(p, sd, h, Y, mirror(out, m), 4)
            B = frame_(h, m)
            groups[f"grip{sd}"] = moved(h0[sd], h, B @ frame_(h0[sd], m).T)
            pulley, pin = outlet(*where[sd], height)
            points |= {f"pulley{sd}": pulley, f"ring{sd}": h + B[:, 1] * 0.135}
            if m > 0:
                points |= {"pin": pin, "handL": h}
        return Scene(p, [], groups, points, 0.25 + 0.75 * t)

    def build():
        k = shapes()
        for sd, m in SIDES:
            column(*where[sd], home)
            h, B = h0[sd], frame_(h0[sd], m)
            g = f"grip{sd}"
            grip(g, h, Y, 0.06)
            for n in (1, -1):
                k.tube(g, "rubber", [h + Y * 0.066 * n, h + Y * 0.074 * n + B[:, 1] * 0.02, h + B[:, 1] * 0.125], 0.005, (0.014, 0.0025), fillet=0.012)
            k.cyl(g, "steel", h + B[:, 1] * 0.135 - Y * 0.009, h + B[:, 1] * 0.135 + Y * 0.009, 0.013, 24, bev=0.003)

    return register(
        Move("cable-fly", [0.86, 1.32, 1.78], scene, build, ["whole chest", "front shoulder", "biceps"], [("torso/torso-muscle-pectoral-incr", 0.5)],
             {f"grip{sd}": h0[sd] for sd in "LR"}, [[f"pulley{sd}", f"ring{sd}", CABLE, "dark"] for sd in "LR"], still=True)
    )


cable_fly()


# ---------------------------------------------------------------- the two pulls on a cable, seated
def cable_pulldown():
    hip = np.array([0, 0.57, 0.0])
    S = shoulder_at(hip, 6)
    wide = 0.395
    top, z = 2.16, S[2] + 0.13
    start, end = np.array([0, S[1] + 0.555, z - 0.03]), np.array([0, S[1] + 0.005, z + 0.045])
    slope = unit([-1, 0.22, 0])

    def scene(roll, t):
        lean = 5 + 11 * t
        p = person(hip, lean, (0, 1, 1, 1), 0.5)
        feet(p, 0.17, 0.44, toes=10)
        c = start + (end - start) * t
        for sd, m in SIDES:
            shoulder(p, sd, 24 - 28 * t, 4 - 18 * t)
            hold(p, sd, mirror(c + [wide, 0, 0], m), mirror(slope, m), mirror([0.5, -1, -0.45], m))
        groups = {"bar": straight(c - start), "roller": straight([0, roll, 0]), "stack": straight([0, 0.55 * t, 0])}
        return Scene(p, [seat_pad(hip)], groups, {"ring": c + [0, 0.075, 0], "handL": c + [wide, 0, 0]}, 0.2 + 0.8 * t)

    def build():
        k = shapes()
        seat(hip[1] - 0.08, lever=0.22)
        post = 0.80
        k.tube("static", F, [[0, 0.05, -0.22], [0, 0.05, post + 0.05]], 0.04, (0.045, 0.038))
        k.tube("static", F, [[0, 0.06, post], [0, top + 0.06, post], [0, top + 0.06, z - 0.05]], 0.045, (0.045, 0.036), fillet=0.10)
        for m in (1, -1):
            k.outline("static", F, k.rrect(0.058, 0.05, 0.03), [0.019 * m, top - 0.005, z], Z, Y, X * 0.004, 0.003)
        k.cyl("static", "dark", [-0.012, top - 0.015, z - 0.045 + 0.045], [0.012, top - 0.015, z], 0.046, 48, bev=0.004)
        k.cyl("static", "steel", [-0.028, top - 0.015, z], [0.028, top - 0.015, z], 0.010, 24)
        foot(-0.22, 0.26)
        z0 = post + 0.17
        slot(k, [0.235, 0.62, z0])
        k.box("static", F, [0, 0.045, z0 - 0.03], X * 0.30, Z * 0.16, Y * 0.045, 0.014)
        n, h, y0 = 18, 0.0245, 0.10
        for i in range(n):
            k.box("stack" if i >= 11 else "static", "plate", [0, y0 + (i + 0.5) * (h + 0.0022), z0], X * 0.195, Z * 0.07, Y * h / 2, 0.0022, 2)
        y = y0 + n * (h + 0.0022)
        k.box("stack", "silver", [0, y + 0.018, z0], X * 0.16, Z * 0.062, Y * 0.018, 0.006)
        k.cyl("stack", "chrome", [0, y + 0.03, z0], [0, y + 0.36, z0], 0.0062, 16, bev=0.0008)
        y = y0 + 11.5 * (h + 0.0022)
        k.cyl("stack", "accent", [0.19, y, z0], [0.26, y, z0], 0.015, 24, bev=0.004)
        for m in (1, -1):
            k.cyl("static", "chrome", [0.125 * m, 0.08, z0], [0.125 * m, 1.62, z0], 0.012, 24, bev=0.001)
            k.outline("static", "shell", k.rrect(0.105, 0.76, 0.03), [0.225 * m, 0.86, z0], Z, Y, X * 0.010, 0.008)
        k.box("static", F, [0, 1.64, z0 - 0.04], X * 0.245, Z * 0.14, Y * 0.03, 0.014)
        # thigh rollers
        ry, rz = 0.716, 0.30
        k.tube("roller", F, [[0, ry - 0.30, 0.46], [0, ry, 0.45], [0, ry, rz]], 0.024, (0.024, 0.03), fillet=0.05)
        k.tube("static", F, [[0, 0.07, 0.62], [0, 0.42, 0.46], [0, 0.60, 0.46]], 0.032, (0.033, 0.040), fillet=0.1)
        k.cyl("roller", "steel", [-0.27, ry, rz], [0.27, ry, rz], 0.014)
        for m in (1, -1):
            k.cyl("roller", "vinyl", [0.055 * m, ry, rz], [0.27 * m, ry, rz], 0.062, 48, bev=0.018)
        k.cyl("static", "accent", [0.03, 0.55, 0.46], [0.115, 0.55, 0.46], 0.021, 32, bev=0.006)
        # the wide bar
        c = start
        k.tube("bar", "chrome", [c + [x, y_, 0] for x, y_ in ((-0.52, -0.027), (-0.30, 0.0215), (0.30, 0.0215), (0.52, -0.027))], 0.0135, fillet=0.05)
        for m in (1, -1):
            k.tube("bar", "rubber", [c + [m * (wide - 0.085), 0.019, 0], c + [m * (wide + 0.115), -0.0255 * 1.0, 0]], 0.0165)
        k.cyl("bar", "steel", c + [-0.02, 0.0215, 0], c + [0.02, 0.0215, 0], 0.021, 32, bev=0.004)
        k.tube("bar", "steel", [c + [0, 0.0215, 0], c + [0, 0.075, 0]], 0.007)

    return register(
        Move("cable-pulldown", [0.0, 0.07, 0.14], scene, build, ["lats", "upper back", "biceps", "rear shoulder"], [("torso/torso-muscle-dorsi-incr", 0.6)] + ARMS,
             {}, [["pulley", "ring", CABLE, "dark"]], {"pulley": np.array([0, top - 0.055, z]), "roller pin": [0.115, 0.55, 0.46], "roller": [0.18, 0.656, 0.30], "pin": [0.26, 0.41, 0.97]}, still=True, home=0)
    )


cable_pulldown()


def cable_row():
    hip = np.array([0, 0.52, -0.02])
    belly = hip[1] + 0.20
    ankle, tilt = np.array([0.125, 0.40, 0.845]), 58
    at, turn, home = np.array([0, 0, 1.44]), 180, belly

    def torso(t):
        return -9 + 15 * t

    def hand(t):
        S = shoulder_at(hip, torso(t))
        a = np.array([0.052, S[1] - 0.20, S[2] + 0.585])
        b = np.array([0.052, belly + 0.015, hip[2] + 0.19])
        return a + (b - a) * t

    h0 = hand(0)

    def scene(height, t):
        p = person(hip, torso(t), (0, 1 + 2 * (1 - t), 2 * (1 - t), 1), 0.75)
        feet(p, ankle[0], ankle[2], ankle[1], 8, (0.18, 1, 0.3), tilt)
        h = hand(t)
        for sd, m in SIDES:
            shoulder(p, sd, 1 - 5 * t, 18 - 38 * t)
            hold(p, sd, mirror(h, m), mirror([0.12, 1, 0.12 - 0.25 * t], m), mirror([0.32 - 0.05 * t, -0.7, -1], m))
        pulley, pin = outlet(at, turn, height)
        c = h * [0, 1, 1]
        groups = {"bar": moved(h0 * [0, 1, 1], c), "pulley": straight([0, height - home, 0]), "stack": straight([0, 0.40 * t, 0])}
        return Scene(p, [seat_pad(hip, z=0.10, half=0.3)], groups, {"ring": c + [0, 0, 0.15], "pulley": pulley, "pin": pin, "handL": h}, 0.2 + 0.8 * t)

    def build():
        k = shapes()
        column(at, turn, home)
        top = hip[1] - 0.08
        k.pad("static", [0, top - 0.036, 0.06], X * 0.17, Z * 0.36, Y * 0.036, 0.055)
        k.box("static", "shell", [0, top - 0.082, 0.06], X * 0.12, Z * 0.31, Y * 0.011, 0.008)
        k.tube("static", F, [[0, top - 0.13, -0.24], [0, top - 0.13, 0.62], [0, 0.17, 0.98], [0, 0.05, 1.32]], 0.035, (0.036, 0.042), fillet=0.12)
        k.tube("static", F, [[0, top - 0.13, -0.18], [0, 0.05, -0.18]], 0.03, (0.033, 0.036))
        foot(-0.18, 0.26)
        # foot plates
        n = np.array([0, np.cos(np.radians(tilt)), -np.sin(np.radians(tilt))])
        up = np.array([0, np.sin(np.radians(tilt)), np.cos(np.radians(tilt))])
        q = ankle - n * (SOLE + 0.014) + up * 0.055
        for m in (1, -1):
            c = q * [m, 1, 1]
            k.box("static", "rubber", c, X * 0.075, up * 0.155, n * 0.008, 0.01)
            k.box("static", "dark", c - n * 0.014, X * 0.08, up * 0.16, n * 0.007, 0.01)
        k.tube("static", F, [q * [-1, 1, 1] - n * 0.035, q - n * 0.035], 0.022, (0.026, 0.02))
        k.tube("static", F, [q * [0, 1, 1] - n * 0.035, [0, 0.20, 0.96]], 0.03, (0.028, 0.034))
        # the close handle
        c = h0 * [0, 1, 1]
        for m in (1, -1):
            g = c + X * h0[0] * m
            along = unit([0.12 * m, 1, 0.12])
            grip("bar", g, along, 0.058)
            for s in (1, -1):
                k.tube("bar", "chrome", [g + along * 0.06 * s, g + along * 0.082 * s + Z * 0.02, c + [0.012 * m, 0.012 * s, 0.125]], 0.007, fillet=0.02)
        k.cyl("bar", "steel", c + [0, 0, 0.112], c + [0, 0, 0.152], 0.017, 32, bev=0.004)

    return register(
        Move("cable-row", [0.30, belly, 1.14], scene, build, ["lats", "upper back", "rear shoulder", "biceps"], [("torso/torso-muscle-dorsi-incr", 0.6)] + ARMS,
             {}, [["pulley", "ring", CABLE, "dark"]], still=True)
    )


cable_row()
