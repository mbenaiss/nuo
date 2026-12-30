from pose import *

X = np.array([1.0, 0, 0])
Y = np.array([0, 1.0, 0])
Z = np.array([0, 0, 1.0])


def dirz(deg):
    a = np.radians(deg)
    return np.array([0, np.sin(a), np.cos(a)])  # 0 = forward, 90 = up


MIR = np.array([-1, 1, 1.0])
# ------------------------------------------------ leg press
RAIL = 27
U = np.array([0, np.sin(np.radians(RAIL)), -np.cos(np.radians(RAIL))])  # where the sled goes when the legs push
HIP0 = np.array([0, 0.545, 0.0])
RECL = 36  # the back pad's lean from vertical
PLATE_T = 15
PN = np.array([0, np.sin(np.radians(PLATE_T)), -np.cos(np.radians(PLATE_T))])
PUP = np.array([0, np.cos(np.radians(PLATE_T)), np.sin(np.radians(PLATE_T))])
ANK0 = np.array([0.155, 0.775, 0.60])
SOLE = 0.0  # set from the shoes below


def legpress(s, quad=0):
    hip = HIP0 + U * s
    R = rot(X, -RECL)
    p = Pose(R, hip)
    p.set(
        spine03=rot(X, -RECL + 2),
        spine02=rot(X, -RECL + 4),
        spine01=rot(X, -RECL + 6),
        neck01=rot(X, -RECL + 12),
        neck02=rot(X, -RECL + 18),
        head=rot(X, -RECL + 25),
    )
    k = {}
    for sd, m in (("L", 1), ("R", -1)):
        FR = frame(-PUP * 0 + PUP, -PN) @ frame(Z, -Y * -1).T if False else None
        # sole on the plate: rest forward (Z) -> up the plate, rest up (Y) -> away from the plate, toes 12 degrees out
        B = np.stack([X, PN, PUP], 1)
        FR = B @ rot(Y, 12 * m)
        ank = ANK0 * np.array([m, 1, 1])
        k[sd] = p.leg(sd, ank, FR, np.array([0.16 * m, 1, 0.25]))
    for sd, m in (("L", 1), ("R", -1)):
        w = hip + np.array([0.335 * m, 0.035, 0.055])
        H = hand(sd, np.array([-0.10 * m, -0.62, 0.75]), np.array([-m, 0, 0.05]))
        p.arm(sd, w, H, np.array([0.45 * m, -0.25, -1]), clav=slerp(p.R["spine01"], rot(Z, -4 * m) @ p.R["spine01"], 1))
        p.grip(sd, (55, 70, 40), (15, 25, 25))
    return p, k


# ------------------------------------------------ incline press
SEAT_Y = 0.445
PAD = 0.075


def bench(th, t, back=None):
    """th: the back pad's angle from horizontal. t: 0 arms bent, 1 arms straight."""
    phi = -(90 - th)
    b = dirz(180 - th)
    c = dirz(90 - th)
    R = rot(X, phi)
    hip = np.array([0, SEAT_Y + 0.080 + 0.0025 * th / 15, 0.0])
    p = Pose(R, hip)
    p.set(
        spine04=R @ rot(X, -3),
        spine03=R @ rot(X, -5),
        spine02=R @ rot(X, -1),
        spine01=R @ rot(X, 3),
        neck01=R @ rot(X, -3),
        neck02=R @ rot(X, -5),
        head=R @ rot(X, -1 + th * 0.12),
    )
    k = {}
    for sd, m in (("L", 1), ("R", -1)):
        ank = np.array([0.27 * m, 0.107, 0.40 + 0.03 * np.sin(np.radians(th))])
        k[sd] = p.leg(sd, ank, rot(Y, 20 * m), np.array([0.35 * m, 0.5, 1]))
    for sd, m in (("L", 1), ("R", -1)):
        # shoulder blades back and down
        p.set(**{f"clavicle.{sd}": p.R["spine01"] @ rot(Y, 9 * m * (1 - 0.35 * t)) @ rot(Z, -5 * m)})
        sh = p.pos(f"upperarm01.{sd}")
        la = 0.2697
        lf = 0.2787
        abd = np.radians(54)
        d = np.sin(abd) * m * X - np.cos(abd) * b - 0.46 * c
        d /= np.linalg.norm(d)
        e = sh + la * d
        w0 = e + lf * (Y * 0.995 + X * m * 0.03 + Z * 0.0)
        w1 = sh + (la + lf) * 0.985 * (Y * 0.992 - X * m * 0.10 + Z * 0.0)
        a = 0.5 - 0.5 * np.cos(np.pi * 0 + np.pi * t) if False else t
        w = w0 + (w1 - w0) * a + X * m * 0.045 * np.sin(np.pi * a) * (1 - a)
        pole = d - Y * 0.55 + X * m * 0.25
        ax = np.array([m * np.cos(np.radians(22)), 0, np.sin(np.radians(22))])  # handles slightly turned in
        palm = np.cross(ax, Y) * m
        palm = palm if palm[2] > 0 else -palm
        H = hand(sd, np.array([0, 0.97, -0.22]) @ np.eye(3) * 1.0, palm)
        kk, tw = p.arm(sd, w, H, pole)
        p.grip(sd, (60, 80, 48), (28, 32, 35))
        k["tw" + sd] = tw
    return p, k


def grip_center(p, sd):
    """Middle of the closed hand: where the bar goes, and the bar's direction."""
    a = (p.pos(f"finger2-1.{sd}") + p.pos(f"finger5-1.{sd}")) / 2
    b = (p.pos(f"finger2-3.{sd}") + p.pos(f"finger5-3.{sd}")) / 2
    (p.pos(f"finger2-2.{sd}") + p.pos(f"finger5-2.{sd}")) / 2
    d = p.pos(f"finger2-1.{sd}") - p.pos(f"finger5-1.{sd}")
    H = p.R[f"wrist.{sd}"] @ PALM[sd]
    o = a * 0.62 + b * 0.38
    return o + H * 0.006, d / np.linalg.norm(d)
