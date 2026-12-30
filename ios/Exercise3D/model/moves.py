"""What the exercises share: a person who sits, stands and holds things, arms that turn about a pivot, and the list of moves.

A move gives, for each value of its setting and each step of the repetition, the person's pose, the pads that press on
them, where the moving groups of its machine are and the points the page follows (cables, names, paths)."""

from dataclasses import dataclass, field

from scenes import X, Y, Z, Pose, J, HANDF, align, dirz, frame, normals, rot, slerp  # noqa: F401
from pose import IDX, NAMES  # noqa: F401
import numpy as np

STEPS = 8
SIDES = (("L", 1), ("R", -1))
SOLE = 0.107  # height of the ankle joint, shoes on
CURL = (62, 80, 46)
THUMB = ((0.6, 0.5, 0.6), (0.64, 0.1, 0.76), (0.98, -0.15, 0.1))  # wrapped over the fingers


def unit(v):
    v = np.array(v, float)
    return v / np.linalg.norm(v)


def mirror(v, m):
    return np.array(v, float) * np.array([m, 1, 1])


@dataclass
class Scene:
    person: Pose
    pads: list = field(default_factory=list)  # (point, normal, along, across, half length, half width)
    groups: dict = field(default_factory=dict)  # name -> (rotation about its pivot, translation)
    points: dict = field(default_factory=dict)
    effort: float = 0.5  # how much the working muscles bulge


@dataclass
class Move:
    name: str
    settings: list
    scene: object  # (setting, amount) -> Scene
    build: object  # () -> None, adds the parts of the machine (machines.py)
    muscles: list  # four names of masks (export.py)
    bulge: list = field(default_factory=list)
    pivots: dict = field(default_factory=dict)  # group -> the point it turns about
    links: list = field(default_factory=list)  # stretched between two points: [from, to, radius, material]
    points: dict = field(default_factory=dict)  # points of the machine
    on: dict = field(default_factory=lambda: {"seat lever": "seat", "roller": "roller"})  # the group some of them follow
    steps: int = STEPS
    # the setting moves the machine only: the person is computed once
    still: bool = False
    # the setting one starts from, the right one
    home: int = 1


# ---- a person


def person(hip, lean, bend=(0, 0, 0, 0), head=0.6):
    """lean: degrees backwards. bend: how much each piece of the spine, from the waist up, comes back forwards."""
    p = Pose(rot(X, -lean), np.array(hip, float))
    a = -lean
    for name, more in zip(("spine04", "spine03", "spine02", "spine01"), bend):
        a += more
        p.R[name] = rot(X, a)
    # the head comes back towards the vertical, whatever the trunk does
    p.R["neck01"] = rot(X, a * (1 - head * 0.45))
    p.R["neck02"] = rot(X, a * (1 - head * 0.75))
    p.R["head"] = rot(X, a * (1 - head))
    p.fk()
    return p


def feet(p, x=0.17, z=0.42, y=SOLE, toes=12, knee=(0.18, 1, 0.6), tilt=0, z_right=None):
    for sd, m in SIDES:
        zz = z if m > 0 or z_right is None else z_right
        p.leg(sd, np.array([x * m, y, zz]), rot(X, -tilt) @ rot(Y, toes * m), mirror(knee, m))


def _grip_rest(curl, thumb):
    """In the rest pose: where a bar held in the closed hand goes from the wrist, and its direction, for each hand."""
    from scenes import grip_center

    p = Pose(np.eye(3), np.array([0, 0.17, 0.0]))
    out = {}
    for sd, _ in SIDES:
        p.R[f"wrist.{sd}"] = np.eye(3)
        p.fk()
        p.grip(sd, curl, thumb)
        o, d = grip_center(p, sd)
        out[sd] = (o - p.pos(f"wrist.{sd}"), d)
    return out


_rests = {}


def shoulder(p, sd, up=0, forward=0):
    """Turns the collar bone: the shoulder goes up, and forwards."""
    m = 1 if sd == "L" else -1
    S = p.R.get("spine01", p.R["root"])
    p.R[f"clavicle.{sd}"] = S @ rot(Z, up * m) @ rot(Y, -forward * m)
    p.fk()


def hold(p, sd, at, along, pole, bent=0, curl=CURL, thumb=THUMB):
    """Closes a hand on a bar. at: middle of the grip; along: the bar's direction on the thumb's side; pole: where the
    elbow goes; bent: degrees the wrist is bent backwards. The hand carries on the forearm."""
    key = (curl, thumb)
    if key not in _rests:
        _rests[key] = _grip_rest(curl, thumb)
    offset, bar = _rests[key][sd]
    along = unit(along)
    at = np.array(at, float)
    wrist = at.copy()
    fingers = unit(at - p.pos(f"upperarm01.{sd}"))
    for _ in range(12):
        f = unit(fingers - along * (fingers @ along))
        H = align(bar, HANDF[sd], along, f)
        # backwards = away from the palm, which looks to where the grip's middle is from the knuckles
        if bent:
            palm = H @ PALM_[sd]
            f = np.cos(np.radians(bent)) * f - np.sin(np.radians(bent)) * unit(palm - along * (palm @ along))
            H = align(bar, HANDF[sd], along, f)
        wrist = at - H @ offset
        p.arm(sd, wrist, H, np.array(pole, float))
        fingers = 0.5 * fingers + 0.5 * unit(p.pos(f"wrist.{sd}") - p.pos(f"lowerarm01.{sd}"))
    p.grip(sd, curl, thumb)
    return np.linalg.norm(p.pos(f"wrist.{sd}") - wrist)  # 0 when the arm reaches


from pose import PALM as PALM_  # noqa: E402


class Swing:
    """An arm of a machine: it turns about `pivot` and takes its handle from `start` to `end` (left side; the right one
    is its mirror)."""

    def __init__(self, pivot, start, end):
        self.start = np.array(start, float)
        end = np.array(end, float)
        pivot = np.array(pivot, float)
        # the pivot slides to be as far from both ends
        middle, way = (self.start + end) / 2, unit(end - self.start)
        self.pivot = pivot - way * ((pivot - middle) @ way)
        a, b = unit(self.start - self.pivot), unit(end - self.pivot)
        self.axis = unit(np.cross(a, b))
        self.angle = np.degrees(np.arccos(np.clip(a @ b, -1, 1)))

    def turn(self, amount):
        return rot(self.axis, self.angle * amount)

    def at(self, amount, point=None):
        point = self.start if point is None else np.array(point, float)
        return self.pivot + self.turn(amount) @ (point - self.pivot)

    def groups(self, amount, name="arm"):
        R = self.turn(amount)
        M = np.diag([-1.0, 1, 1])
        return {f"{name}L": (R, np.zeros(3)), f"{name}R": (M @ R @ M, np.zeros(3))}

    def pivots(self, name="arm"):
        return {f"{name}L": self.pivot, f"{name}R": mirror(self.pivot, -1)}


def back_pad(hip, lean, up=0.33, gap=0.078, half=0.33, width=0.22):
    """The plane of a back rest behind someone who leans back by `lean`."""
    b = np.array([0, np.cos(np.radians(lean)), -np.sin(np.radians(lean))])
    c = np.array([0, -b[2], b[1]])
    return (np.array(hip) - c * gap + b * up, c, b, X, half, width)


def seat_pad(hip, gap=0.08, z=0.09, half=0.2, width=0.22):
    return (np.array(hip) + [0, -gap, z], Y, Z, X, half, width)


def straight(translation):
    return (np.eye(3), np.array(translation, float))


REGISTRY = {}


def register(move):
    REGISTRY[move.name] = move
    return move
