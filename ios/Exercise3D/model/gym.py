"""The machines of the gym and how one moves on them. Shapes after the Matrix Ultra range, drawn without its name."""

import numpy as np

from moves import SIDES, X, Y, Z, Move, Scene, Swing, back_pad, feet, hold, mirror, person, register, seat_pad, shoulder, straight, unit
from pose import J
from scenes import rot

F = "frame"
_hip = (J("upperleg01.L") + J("upperleg01.R")) / 2


def shoulder_at(hip, lean):
    return np.array(hip) + rot(X, -lean) @ (J("upperarm01.L") - _hip)


def shapes():
    import machines

    return machines


def placed(build, at, turn=0):
    """Builds something around the origin, then stands it somewhere, turned about the vertical."""
    k = shapes()
    first = len(k.PARTS)
    build()
    from mathutils import Matrix

    move = Matrix.Translation(k.bl(at)) @ Matrix.Rotation(np.radians(turn), 4, "Z")
    for o, _, _ in k.PARTS[first:]:
        o.matrix_world = move @ o.matrix_world


def tower(at, turn=0, plates=8, height=1.42):
    """The weight stack behind its two shields; `plates` of them rise with the pin."""
    k = shapes()

    def build():
        for z, n in ((-0.155, -1), (0.155, 1)):
            h = height
            k.outline("static", "shell", [(-0.29, 0.10), (0.29, 0.10), (0.31, 0.16), (0.31, h - 0.06), (0.26, h), (-0.26, h), (-0.31, h - 0.06), (-0.31, 0.16)], [0, 0, z], X, Y, Z * 0.012, 0.009)
            k.outline("static", "dark", k.rrect(0.20, h * 0.35, 0.03), [0, h * 0.56, z + n * 0.013], X, Y, Z * 0.004, 0.003)
        k.box("static", F, [0, 0.045, 0], X * 0.34, Z * 0.21, Y * 0.045, 0.014)
        k.box("static", F, [0, height - 0.005, 0], X * 0.29, Z * 0.15, Y * 0.028, 0.014)
        for m in (1, -1):
            k.cyl("static", "chrome", [0.13 * m, 0.08, 0], [0.13 * m, height - 0.02, 0], 0.0125, 24, bev=0.001)
            k.tube("static", F, [[0.27 * m, 0.08, 0.10], [0.27 * m, height - 0.02, 0.10]], 0.02, (0.022, 0.03))
        n, h, y0 = 16, 0.0245, 0.10
        for i in range(n):
            y = y0 + (i + 0.5) * (h + 0.0022)
            k.box("stack" if i >= n - plates else "static", "plate", [0, y, 0], X * 0.205, Z * 0.072, Y * h / 2, 0.0022, 2)
        top = y0 + n * (h + 0.0022)
        k.box("stack", "silver", [0, top + 0.018, 0], X * 0.17, Z * 0.065, Y * 0.018, 0.006)
        k.cyl("stack", "chrome", [0, top + 0.03, 0], [0, top + 0.42, 0], 0.0062, 16, bev=0.0008)
        y = y0 + (n - plates + 0.5) * (h + 0.0022)
        k.cyl("stack", "steel", [-0.17, y, 0], [-0.245, y, 0], 0.006, 16, bev=0.0008)
        k.cyl("stack", "accent", [-0.235, y, 0], [-0.285, y, 0], 0.017, 24, bev=0.004)

    placed(build, at, turn)


def stack_pin(at, turn=0, plates=8):
    y = 0.10 + (16 - plates + 0.5) * 0.0267
    return np.array(at) + rot(Y, turn) @ np.array([-0.285, y, 0])


def seat(top, z=0.09, group="seat", half=0.20, width=0.215, post=(0, 0.02), lever=0.24):
    """A seat on its post, with the orange lever that sets its height. top: height of the pad's face."""
    k = shapes()
    k.pad(group, [0, top - 0.036, z], X * width, Z * half, Y * 0.036, 0.055)
    k.box(group, "shell", [0, top - 0.082, z - 0.01], X * width * 0.72, Z * half * 0.8, Y * 0.011, 0.008)
    k.tube(group, F, [[post[0], top - 0.09, post[1]], [post[0], 0.24, post[1]]], 0.03, (0.027, 0.036))
    k.tube("static", F, [[post[0], 0.34, post[1]], [post[0], 0.04, post[1]]], 0.04, (0.036, 0.045))
    k.tube(group, "steel", [[0.03, top - 0.12, 0.06], [lever - 0.06, top - 0.12, 0.10], [lever, top - 0.11, 0.12]], 0.008, fillet=0.03)
    k.tube(group, "accent", [[lever - 0.035, top - 0.115, 0.108], [lever + 0.055, top - 0.105, 0.138]], 0.0155)


def backrest(hip, lean, low=0.06, high=0.66, gap=0.078, width=0.17, group="static", post=True):
    """The pad behind the back, `low` to `high` from the hips."""
    k = shapes()
    b = np.array([0, np.cos(np.radians(lean)), -np.sin(np.radians(lean))])
    c = np.array([0, -b[2], b[1]])
    middle, half = np.array(hip) + b * (low + high) / 2 - c * (gap + 0.036), (high - low) / 2
    k.pad(group, middle, X * width, b * half, c * 0.036, 0.05)
    k.box(group, "shell", middle - c * 0.046, X * width * 0.7, b * half * 0.86, c * 0.011, 0.01)
    return middle - c * 0.07, b, c


def foot(z, half=0.33, x=0):
    """A foot of the frame, across, on its rubber."""
    k = shapes()
    k.box("static", F, [x, 0.03, z], X * half, Z * 0.036, Y * 0.027, 0.012)
    k.box("static", "rubber", [x, 0.004, z], X * (half + 0.004), Z * 0.04, Y * 0.004, 0.002)


def grip(group, at, along, half=0.065):
    """A handle: rubber sleeve and metal ends."""
    k = shapes()
    at, along = np.array(at, float), unit(along)
    k.tube(group, "rubber", [at - along * half, at + along * half], 0.0175)
    for m in (1, -1):
        k.cyl(group, "silver", at + along * half * m, at + along * (half + 0.012) * m, 0.0205, 32, bev=0.003)


def both(build):
    """Builds the left arm, then its mirror."""
    for sd, m in SIDES:
        build(sd, lambda *p, m=m: mirror(p[0] if len(p) == 1 else p, m), m)


# ---------------------------------------------------------------- pec fly
def pec_fly():
    lean, hip = 6, np.array([0, 0.575, 0.0])
    S = shoulder_at(hip, lean)
    height = S[1] - 0.075
    a, r = np.radians(-2), 0.605
    pivot = np.array([0.165, height, S[2] + 0.02])
    start = pivot + r * np.array([np.cos(a), 0, np.sin(a)])
    b = np.radians(100)
    end = pivot + r * np.array([np.cos(b), 0, np.sin(b)])
    arm = Swing(pivot, start, end)
    stack = (0, 0, -0.66)

    def scene(lift, t):
        h = hip + [0, lift, 0]
        p = person(h, lean, (0, 1, 2, 2))
        feet(p, 0.19, 0.44, toes=14)
        for sd, m in SIDES:
            shoulder(p, sd, -3, -10 + 26 * t)
            at = arm.at(t)
            turn = arm.turn(t)
            out = turn @ np.array([0.2, -0.45, -1.0])
            hold(p, sd, mirror(at, m), Y, mirror(out, m), bent=4)
        groups = arm.groups(t) | {"seat": straight([0, lift, 0]), "stack": straight([0, 0.30 * t, 0])}
        return Scene(p, [back_pad(h, lean), seat_pad(h)], groups, {"handL": arm.at(t)}, 0.3 + 0.7 * t)

    def build():
        k = shapes()
        seat(hip[1] - 0.08)
        spine, up, out = backrest(hip, lean, 0.03, 0.74)
        k.tube("static", F, [[0, 0.05, -0.30], [0, 0.80, -0.30], [0, 1.78, -0.30]], 0.05, (0.05, 0.042))
        for y in (0.75, 1.15):
            k.box("static", F, [0, y, (-0.30 + spine[2]) / 2 - 0.02], X * 0.03, Y * 0.045, Z * 0.09, 0.006)
        k.tube("static", F, [[0, 0.05, 0.36], [0, 0.05, -0.62]], 0.04, (0.045, 0.038))
        foot(0.36, 0.26)
        k.box("static", F, [0, 1.80, -0.17], X * 0.25, Z * 0.17, Y * 0.045, 0.02)
        k.box("static", "shell", [0, 1.855, -0.17], X * 0.21, Z * 0.14, Y * 0.014, 0.01)
        tower(stack)
        k.tube("static", F, [[0, 1.42, -0.66], [0, 1.80, -0.42], [0, 1.80, -0.25]], 0.03, (0.04, 0.03), fillet=0.16)

        def side(sd, at, m):
            g = f"arm{sd}"
            top = at(pivot[0], 1.71, pivot[2])
            k.cyl("static", "steel", top + [0, 0.06, 0], top + [0, -0.02, 0], 0.03, 32)
            k.cyl(g, "dark", top + [0, 0.015, 0], top + [0, -0.055, 0], 0.052, 40, bev=0.006)
            o = unit(start - pivot)
            # the beam goes out over the arm, then comes down to the handle
            j = lambda out_, y: at(pivot + o * out_ + [0, y - height, 0])  # noqa: E731
            k.tube(g, F, [j(0, 1.68), j(0.42, 1.70), j(r + 0.075, 1.50), j(r + 0.075, 1.14), j(r, height + 0.13)], 0.026, (0.02, 0.032), fillet=0.20)
            k.tube(g, "steel", [j(r, height + 0.17), j(r, height - 0.11)], 0.0125)
            grip(g, j(r, height), Y, 0.075)
            k.box(g, "accent", j(r + 0.075, 1.22), X * 0.012, Z * 0.024, Y * 0.02, 0.006)

        both(side)

    return Move(
        "pec-fly", [-0.07, 0.0, 0.07], scene, build, ["whole chest", "front shoulder", "biceps"],
        [("torso/torso-muscle-pectoral-incr", 0.5)], arm.pivots(), points={"pin": stack_pin(stack), "seat lever": [0.27, hip[1] - 0.185, 0.13]},
    )


register(pec_fly())


# ---------------------------------------------------------------- presses and pulls on levers
def lever(g, sd, m, arm, outside, along, bend=None, half=0.065):
    """The left or right arm of a machine, from its axle to its handle, passing outside the elbow."""
    k = shapes()
    at = lambda p: mirror(p, m)  # noqa: E731
    axle = np.array([outside, arm.pivot[1], arm.pivot[2]])
    h, along = arm.start, unit(along)
    end = h - along * (half + 0.03)
    corner = np.array([outside, end[1], end[2]])
    middle = [np.array([outside, *q], float) for q in bend or []]
    k.cyl(g, "dark", at(axle + X * 0.035), at(axle - X * 0.035), 0.058, 40, bev=0.006)
    k.cyl(g, "steel", at(axle + X * 0.040), at(axle - X * 0.10), 0.022, 32)
    k.tube(g, F, [at(q) for q in (axle, *middle, corner, end)], 0.026, (0.020, 0.032), fillet=0.09)
    k.tube(g, "steel", [at(end), at(h + along * (half + 0.004))], 0.0125)
    grip(g, at(h), at(along), half)


def push_hands(p, arm, along, pole, t, bent, up=(0, 0), forward=(-8, 10)):
    R = arm.turn(t)
    for sd, m in SIDES:
        shoulder(p, sd, up[0] + (up[1] - up[0]) * t, forward[0] + (forward[1] - forward[0]) * t)
        hold(p, sd, mirror(arm.at(t), m), mirror(R @ unit(along), m), mirror(pole, m), bent)


def press(name, lean, hip, start, end, pivot, along, pole, outside, muscles, spread, travel=0.26, bend=None, back=(0.03, 0.74), up=(0, 0)):
    """A press with a back rest, its levers hung behind the person, their stack beside."""
    S = shoulder_at(hip, lean)
    arm = Swing(np.array([S[0], *(S[1:] + pivot)]), S + start, S + end)
    stack = (-0.80, 0, -0.12)

    def scene(lift, t):
        h = hip + [0, lift, 0]
        p = person(h, lean, (0, -3, -4, -2) if lean > 30 else (0, -1, -2, -1), 0.5)
        feet(p, spread, 0.46, toes=16)
        push_hands(p, arm, along, pole, t, 12, up)
        groups = arm.groups(t) | {"seat": straight([0, lift, 0]), "stack": straight([0, travel * t, 0])}
        return Scene(p, [back_pad(h, lean), seat_pad(h)], groups, {"handL": arm.at(t)}, 0.3 + 0.7 * np.sin(np.pi * min(1, t * 0.8)))

    def build():
        k = shapes()
        seat(hip[1] - 0.08)
        spine, b, c = backrest(hip, lean, *back)
        y, z = arm.pivot[1:]
        # one beam from the floor to the axle, carrying the back rest
        low = spine - b * 0.16 - c * 0.05
        k.tube("static", F, [[0, 0.05, 0.38], [0, 0.05, low[2] - 0.05], [0, 0.05, z - 0.06]], 0.04, (0.045, 0.038))
        k.tube("static", F, [[0, 0.06, z + 0.02], [0, y * 0.55, z - 0.02], [0, y, z]], 0.045, (0.045, 0.040), fillet=0.2)
        k.tube("static", F, [low, [0, low[1] - 0.10, low[2] - 0.10], [0, 0.07, low[2] - 0.16]], 0.035, (0.036, 0.042), fillet=0.12)
        k.tube("static", F, [spine + b * 0.10 - c * 0.02, [0, y * 0.74, z]], 0.026, (0.024, 0.034))
        k.cyl("static", F, [-outside + 0.05, y, z], [outside - 0.05, y, z], 0.036, 40)
        foot(0.38, 0.26)
        foot(z - 0.04, 0.34)
        tower(stack, 90)
        k.tube("static", F, [[-0.45, 0.05, -0.12], [0, 0.05, -0.12]], 0.035, (0.036, 0.034))
        k.tube("static", F, [[-0.80, 1.41, -0.12], [-0.60, 1.41, z * 0.8], [-0.12, y, z]], 0.024, (0.022, 0.03), fillet=0.14)
        for sd, m in SIDES:
            lever(f"arm{sd}", sd, m, arm, outside, along, bend)

    return register(
        Move(name, [-0.07, 0.0, 0.07], scene, build, muscles, [("torso/torso-muscle-pectoral-incr", 0.3)] + ARMS, arm.pivots(),
             points={"pin": stack_pin(stack, 90), "seat lever": [0.27, hip[1] - 0.185, 0.13]})
    )


ARMS = [(f"armslegs/{s}-upperarm-shoulder-muscle-incr", 0.5) for s in "lr"] + [(f"armslegs/{s}-upperarm-muscle-incr", 0.5) for s in "lr"]

press("incline-machine-press", 40, np.array([0, 0.53, 0.10]), [0.155, 0.045, 0.155], [-0.035, 0.475, 0.41], [0.36, -0.60], [-1, 0.10, 0.10], [0.75, -0.75, -0.25], 0.47,
      ["upper chest", "chest", "front shoulder", "triceps"], 0.24)
press("shoulder-press", 14, np.array([0, 0.575, 0.05]), [0.165, 0.055, 0.135], [0.0, 0.61, 0.09], [0.25, -0.80], [-1, 0.06, 0.16], [0.75, -1, 0.25], 0.47,
      ["front shoulder", "side shoulder", "triceps", "upper chest"], 0.2, up=(2, 16))


def lat_pulldown():
    hip = np.array([0, 0.57, 0.0])
    S = shoulder_at(hip, 4)
    arm = Swing(np.array([S[0], S[1] + 0.3, 0.92]), S + [0.055, 0.575, 0.17], S + [0.215, 0.0, 0.17])
    along = [-1, 0.28, 0.05]
    stack = (-0.80, 0, 0.20)

    def scene(roll, t):
        lean = 3 + 8 * t
        p = person(hip, lean, (0, 1, 1, 1), 0.5)
        feet(p, 0.17, 0.44, toes=10)
        push_hands(p, arm, along, [0.65, -1, -0.45], t, 0, (24, -4), (4, -14))
        groups = arm.groups(t) | {"roller": straight([0, roll, 0]), "stack": straight([0, 0.32 * t, 0])}
        return Scene(p, [seat_pad(hip)], groups, {"handL": arm.at(t)}, 0.2 + 0.8 * t)

    def build():
        k = shapes()
        seat(hip[1] - 0.08, lever=0.22)
        y, z = arm.pivot[1:]
        k.tube("static", F, [[0, 0.05, -0.20], [0, 0.05, z + 0.02], [0, y * 0.6, z + 0.06], [0, y, z]], 0.045, (0.048, 0.042), fillet=0.22)
        k.cyl("static", F, [-0.42, y, z], [0.42, y, z], 0.036, 40)
        foot(-0.20, 0.26)
        foot(z, 0.34)
        tower(stack, 90)
        k.tube("static", F, [[-0.45, 0.05, 0.20], [0, 0.05, 0.20]], 0.035, (0.036, 0.034))
        k.tube("static", F, [[-0.80, 1.41, 0.20], [-0.60, 1.43, 0.6], [-0.12, y, z]], 0.024, (0.022, 0.03), fillet=0.14)
        # thigh rollers on their post, with an orange pin to set the height
        ry, rz = 0.716, 0.30
        k.tube("roller", F, [[0, ry - 0.30, 0.44], [0, ry, 0.43], [0, ry, rz]], 0.024, (0.024, 0.03), fillet=0.05)
        k.tube("static", F, [[0, 0.07, 0.62], [0, 0.42, 0.44], [0, 0.60, 0.44]], 0.032, (0.033, 0.040), fillet=0.1)
        k.cyl("roller", "steel", [-0.27, ry, rz], [0.27, ry, rz], 0.014)
        for m in (1, -1):
            k.cyl("roller", "vinyl", [0.055 * m, ry, rz], [0.27 * m, ry, rz], 0.062, 48, bev=0.018)
        k.cyl("static", "steel", [0.03, 0.55, 0.44], [0.075, 0.55, 0.44], 0.008, 20)
        k.cyl("static", "accent", [0.07, 0.55, 0.44], [0.115, 0.55, 0.44], 0.021, 32, bev=0.006)
        for sd, m in SIDES:
            lever(f"arm{sd}", sd, m, arm, 0.47, along)

    return register(
        Move("lat-pulldown", [-0.0, 0.07, 0.14], scene, build, ["lats", "upper back", "biceps", "rear shoulder"],
             [("torso/torso-muscle-dorsi-incr", 0.6)] + ARMS, arm.pivots(), still=True, home=0,
             points={"pin": stack_pin(stack, 90), "roller pin": [0.115, 0.55, 0.44], "roller": [0.18, 0.716 - 0.06, 0.30]})
    )


lat_pulldown()


def seated_row():
    hip = np.array([0, 0.575, -0.02])
    S = shoulder_at(hip, 0)
    arm = Swing(np.array([S[0], S[1] + 0.62, 0.34]), S + [-0.01, -0.125, 0.585], S + [0.125, -0.19, 0.115])
    along = [-0.25, 1, 0.10]
    front = S[2] + 0.138
    stack = (-0.80, 0, 0.45)

    def scene(lift, t):
        h = hip + [0, lift, 0]
        p = person(h, 0, (0, 1, -1, -1), 0.5)
        feet(p, 0.21, 0.40, toes=14)
        push_hands(p, arm, along, [0.35, -0.6, -1], t, 0, (2, -4), (16, -20))
        groups = arm.groups(t) | {"seat": straight([0, lift, 0]), "stack": straight([0, 0.30 * t, 0])}
        return Scene(p, [seat_pad(h)], groups, {"handL": arm.at(t)}, 0.2 + 0.8 * t)

    def build():
        k = shapes()
        seat(hip[1] - 0.08, z=0.05, half=0.18)
        k.pad("static", [0, S[1] - 0.16, front + 0.036], X * 0.115, Y * 0.17, Z * 0.036, 0.05)
        k.box("static", "shell", [0, S[1] - 0.16, front + 0.082], X * 0.08, Y * 0.14, Z * 0.011, 0.01)
        y, z = arm.pivot[1:]
        post = 0.80
        k.tube("static", F, [[0, 0.05, -0.24], [0, 0.05, post], [0, y * 0.6, post], [0, y + 0.02, post], [0, y + 0.02, z - 0.03]], 0.045, (0.048, 0.042), fillet=0.2)
        k.tube("static", F, [[0, S[1] - 0.16, front + 0.08], [0, S[1] - 0.18, post]], 0.026, (0.026, 0.034))
        k.box("static", "dark", [0, S[1] - 0.175, front + 0.20], X * 0.036, Y * 0.045, Z * 0.05, 0.008)
        k.cyl("static", "accent", [0.035, S[1] - 0.175, front + 0.20], [0.085, S[1] - 0.175, front + 0.20], 0.021, 32, bev=0.006)
        k.cyl("static", F, [-0.36, y, z], [0.36, y, z], 0.036, 40)
        foot(-0.24, 0.26)
        foot(post, 0.34)
        tower(stack, 90)
        k.tube("static", F, [[-0.45, 0.05, 0.45], [0, 0.05, 0.45]], 0.035, (0.036, 0.034))
        for m in (1, -1):
            k.tube("static", F, [[0, 0.16, post - 0.04], [0.24 * m, 0.17, post - 0.10]], 0.016)
        for sd, m in SIDES:
            lever(f"arm{sd}", sd, m, arm, 0.40, along)

    return register(
        Move("seated-row", [-0.07, 0.0, 0.07], scene, build, ["lats", "upper back", "rear shoulder", "biceps"],
             [("torso/torso-muscle-dorsi-incr", 0.6)] + ARMS, arm.pivots(),
             points={"pin": stack_pin(stack, 90), "seat lever": [0.27, hip[1] - 0.185, 0.13], "chest pin": [0.085, S[1] - 0.175, front + 0.20]})
    )


seated_row()


# ---------------------------------------------------------------- legs, turning about the knee
def knee_machine(name, front):
    """Seated leg curl (the roller behind the ankles) or leg extension (in front of them)."""
    lean = 20
    hip = np.array([0, 0.70, 0.0])
    thigh, shin = np.linalg.norm(J("lowerleg01.L") - J("upperleg01.L")), np.linalg.norm(J("foot.L") - J("lowerleg01.L"))
    wide = 0.02
    joint = np.array([J("upperleg01.L")[0], *hip[1:]])
    knee = joint + unit([wide, 0.012, np.sqrt(thigh**2 - wide**2)]) * thigh
    first, last = (92, 6) if front else (6, 104)
    radius = 0.36
    aside = -0.105 if front else 0.100
    down = lambda a: np.array([0, -np.sin(np.radians(a)), np.cos(np.radians(a))])  # noqa: E731  the shin
    behind = lambda a: np.array([0, -np.cos(np.radians(a)), -np.sin(np.radians(a))])  # noqa: E731
    stack = (-0.80, 0, -0.02)
    hands = np.array([0.30, 0.70, 0.13]) if front else np.array([0.135, 0.955, 0.335])

    def scene(shift, t):
        h = hip + [0, 0, shift]
        a = first + (last - first) * t
        p = person(h, lean, (0, -1, -2, 0), 0.7)
        for sd, m in SIDES:
            foot_ = mirror(knee + [0, 0, shift] + down(a) * shin, m)
            p.leg(sd, foot_, rot(X, -(90 - a) + 4) @ rot(Y, 6 * m), mirror([0.05, 1, 0.25 if a < 60 else 0.8], m))
        for sd, m in SIDES:
            shoulder(p, sd, 0, 0)
            along, pole = ([0, 0.25, 1], [0.35, 0.1, -1]) if front else ([0.0, 1, 0.25], [0.8, -0.8, -0.3])
            hold(p, sd, mirror(hands, m), mirror(along, m), mirror(pole, m))
        groups = {"arm": (rot(X, a - first), np.zeros(3)), "back": straight([0, 0, shift]), "stack": straight([0, 0.28 * t, 0])}
        points = {"roller": knee * [1, 1, 1] + down(a) * radius + behind(a) * aside}
        return Scene(p, [back_pad(h, lean), seat_pad(h, z=0.12)], groups, points, 0.2 + 0.8 * t)

    def build():
        k = shapes()
        top = hip[1] - 0.08
        k.pad("static", [0, top - 0.036, 0.085], X * 0.225, Z * 0.205, Y * 0.036, 0.055)
        k.box("static", "shell", [0, top - 0.082, 0.075], X * 0.17, Z * 0.17, Y * 0.011, 0.008)
        spine, b, c = backrest(hip, lean, 0.03, 0.70, group="back")
        low = spine - b * 0.20 - c * 0.03
        k.tube("back", F, [spine + b * 0.1 - c * 0.01, low, [0, top - 0.17, low[2] + 0.05], [0, top - 0.17, 0.06]], 0.03, (0.030, 0.036), fillet=0.1)
        k.box("static", F, [0, top - 0.17, 0.0], X * 0.045, Z * 0.13, Y * 0.052, 0.01)
        k.tube("static", F, [[0, top - 0.2, 0.0], [0, 0.05, -0.05]], 0.045, (0.045, 0.055))
        k.tube("static", F, [[0, 0.05, -0.40], [0, 0.05, 0.62]], 0.04, (0.045, 0.038))
        foot(-0.40, 0.30)
        foot(0.62, 0.30)
        # orange knob that frees the back rest
        k.cyl("static", "steel", [0.04, top - 0.17, 0.03], [0.17, top - 0.17, 0.03], 0.008, 20)
        k.cyl("static", "accent", [0.16, top - 0.17, 0.03], [0.21, top - 0.17, 0.03], 0.021, 32, bev=0.006)
        # the axle, level with the knees, and the arm with its roller
        y, z = knee[1], knee[2]
        ax = 0.335
        k.cyl("static", "dark", [-ax - 0.075, y, z], [-ax - 0.015, y, z], 0.075, 48, bev=0.01)
        k.tube("static", F, [[-ax - 0.05, y, z], [-ax - 0.05, y - 0.16, z - 0.10], [-ax - 0.05, 0.05, z - 0.14]], 0.03, (0.028, 0.045), fillet=0.1)
        k.tube("static", F, [[-ax - 0.05, 0.05, z - 0.14], [0, 0.05, z - 0.14]], 0.035, (0.036, 0.034))
        k.cyl("arm", "accent", [-ax - 0.085, y, z], [-ax - 0.076, y, z], 0.024, 32, bev=0.002)
        r = knee + down(first) * radius + behind(first) * aside
        k.cyl("arm", "steel", [-ax - 0.02, y, z], [-ax + 0.03, y, z], 0.03, 32)
        k.tube("arm", F, [[-ax, y, z], [-ax, r[1], r[2]], [-0.24, r[1], r[2]]], 0.024, (0.022, 0.034), fillet=0.05)
        k.cyl("arm", "steel", [-0.27, r[1], r[2]], [0.255, r[1], r[2]], 0.014)
        k.cyl("arm", "vinyl", [-0.235, r[1], r[2]], [0.235, r[1], r[2]], 0.055, 48, bev=0.018)
        tower(stack, 90)
        if front:
            for m in (1, -1):
                k.tube("static", F, [[0.16 * m, top - 0.10, 0.10], [hands[0] * m, top - 0.09, 0.10], [hands[0] * m, 0.70, 0.02], [hands[0] * m, 0.725, 0.21]], 0.014, fillet=0.04)
                k.tube("static", "rubber", [hands * [m, 1, 1] - [0, 0.012, 0.05], hands * [m, 1, 1] + [0, 0.012, 0.062]], 0.0175)
        else:
            # the pad that keeps the thighs down, with the two handles
            q = np.array([0, knee[1] + 0.128, knee[2] - 0.115])
            k.tube("thigh", F, [[-ax - 0.05, y + 0.02, z - 0.02], [-ax - 0.05, q[1] + 0.03, q[2]], [-0.23, q[1] + 0.02, q[2]]], 0.024, (0.022, 0.034), fillet=0.06)
            k.cyl("thigh", "steel", [-0.26, q[1], q[2]], [0.25, q[1], q[2]], 0.014)
            k.cyl("thigh", "vinyl", [-0.235, q[1], q[2]], [0.235, q[1], q[2]], 0.056, 48, bev=0.018)
            for m in (1, -1):
                h = hands * [m, 1, 1]
                d = unit([0, 1, 0.25])
                k.tube("thigh", "steel", [[h[0], q[1], q[2]], h + d * 0.07], 0.0125)
                grip("thigh", h, d, 0.055)

    return register(
        Move(name, [-0.06, 0.0, 0.06], scene, build, ["quadriceps"] if front else ["hamstrings", "calves"],
             [(f"armslegs/{s}-upperleg-muscle-incr", 0.7) for s in "lr"], {"arm": [0, knee[1], knee[2]]},
             points={"pin": stack_pin(stack, 90), "axle": [0.24, knee[1], knee[2]], "back knob": [0.21, hip[1] - 0.25, 0.03]})
    )


knee_machine("leg-curl", False)
knee_machine("leg-extension", True)
