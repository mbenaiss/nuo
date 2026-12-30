from human import *
from scipy.sparse.csgraph import connected_components

N = len(COORD)
AF = np.concatenate([FV[GR == 0], FV[GR == 1], FV[GR == 126]])
used = np.unique(AF)
L = lap(AF, N)


def smooth(v, n, M=L):
    for _ in range(n):
        v = 0.5 * v + 0.5 * (M @ v)
    return v


NB = np.array(L.argmax(axis=1)).ravel()
TR = tri(AF)


def frames(v):
    n = normals(v, TR)
    t = v[NB] - v
    t -= n * (t * n).sum(1, keepdims=True)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    return np.stack([n, t, np.cross(n, t)], 2)


MUSH = 8


def restdelta(c):
    s = smooth(c, MUSH)
    F = frames(s)
    return np.einsum("nji,nj->ni", F, c - s)


def slerp(A, B, t):
    R = B @ A.T
    w = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])
    s = np.linalg.norm(w) / 2
    c = (np.trace(R) - 1) / 2
    if s < 1e-8:
        return A if t < 0.5 else B
    return rot(w, np.degrees(np.arctan2(s, c)) * t) @ A


def J(n):
    return HEAD[IDX[n]]


class Pose:
    def __init__(s, rootR, hip):
        """hip: where the middle of the two hip joints goes."""
        s.R = {"root": rootR}
        mid = (J("upperleg01.L") + J("upperleg01.R")) / 2
        s.root = hip + rootR @ (J("root") - mid)
        s.fk()

    def fk(s):
        s.D = np.zeros((len(NAMES), 3, 3))
        s.P = np.zeros((len(NAMES), 3))
        for i, n in enumerate(NAMES):
            p = PAR[i]
            if p < 0:
                s.D[i] = s.R["root"]
                s.P[i] = s.root
                continue
            s.P[i] = s.P[p] + s.D[p] @ (HEAD[i] - HEAD[p])
            s.D[i] = s.R.get(n, s.D[p])

    def pos(s, n):
        return s.P[IDX[n]]

    def set(s, **k):
        for a, b in k.items():
            s.R[a] = b
        s.fk()

    def two(s, a, b, c, goal, pole, rest_pole):
        h = s.pos(a)
        l1 = np.linalg.norm(J(b) - J(a))
        l2 = np.linalg.norm(J(c) - J(b))
        d = goal - h
        L_ = np.linalg.norm(d)
        if L_ > 0.9985 * (l1 + l2):
            d *= 0.9985 * (l1 + l2) / L_
            L_ = 0.9985 * (l1 + l2)
        u = d / L_
        x = (l1 * l1 - l2 * l2 + L_ * L_) / (2 * L_)
        y = np.sqrt(max(l1 * l1 - x * x, 0))
        p = pole - u * (pole @ u)
        p /= np.linalg.norm(p)
        k = h + u * x + p * y
        A = align(J(b) - J(a), rest_pole, k - h, p)
        B = align(J(c) - J(b), rest_pole, goal - k if L_ < 0.99 * (l1 + l2) else h + d - k, p)
        return A, B, k

    def leg(s, sd, ankle, footR, pole):
        A, B, k = s.two(f"upperleg01.{sd}", f"lowerleg01.{sd}", f"foot.{sd}", ankle, pole, np.array([0, 0, 1.0]))
        s.R[f"upperleg01.{sd}"] = slerp(s.R["root"], A, 0.92)
        s.R[f"upperleg02.{sd}"] = A
        # keep the chain exact: the first thigh bone turns fully, the skin smoothing does the rest
        s.R[f"upperleg01.{sd}"] = A
        s.R[f"lowerleg01.{sd}"] = B
        s.R[f"foot.{sd}"] = footR
        s.fk()
        return k

    def arm(s, sd, wrist, handR, pole, clav=None):
        if clav is not None:
            s.R[f"clavicle.{sd}"] = clav
            s.fk()
        a, b, c = J(f"upperarm01.{sd}"), J(f"lowerarm01.{sd}"), J(f"wrist.{sd}")
        rp = b - (a + c) / 2
        rp /= np.linalg.norm(rp)
        A, B, k = s.two(f"upperarm01.{sd}", f"lowerarm01.{sd}", f"wrist.{sd}", wrist, pole, rp)
        s.R[f"upperarm01.{sd}"] = A
        s.R[f"lowerarm01.{sd}"] = B
        ax = (c - b) / np.linalg.norm(c - b)
        T = B.T @ handR  # twist of the hand about the forearm, half of it given to the lower forearm
        w = np.array([T[2, 1] - T[1, 2], T[0, 2] - T[2, 0], T[1, 0] - T[0, 1]])
        q = np.array([1 + np.trace(T), *w])
        tw = 2 * np.degrees(np.arctan2(q[1:] @ ax, q[0]))
        tw = (tw + 180) % 360 - 180
        s.R[f"lowerarm02.{sd}"] = B @ rot(ax, tw * 0.6)
        s.R[f"wrist.{sd}"] = handR
        s.fk()
        return k, tw

    def grip(s, sd, curl=(62, 78, 45), thumb=(20, 25, 30), spread=0):
        """Closes the fingers around a bar lying across the palm."""
        H = s.R[f"wrist.{sd}"]
        kn = J(f"finger2-1.{sd}") - J(f"finger5-1.{sd}")
        f = J(f"finger3-1.{sd}") - J(f"wrist.{sd}")
        palm = np.cross(kn, f) * (1 if sd == "L" else -1)
        s.palm = palm / np.linalg.norm(palm)
        for i in (2, 3, 4, 5):
            d = J(f"finger{i}-2.{sd}") - J(f"finger{i}-1.{sd}")
            ax = np.cross(d, PALM[sd])
            a = 0
            for j in (1, 2, 3):
                a += curl[j - 1]
                s.R[f"finger{i}-{j}.{sd}"] = H @ rot(ax, a)
        if np.ndim(thumb) == 2:
            # the thumb closes over the fingers: where each of its bones goes, along the hand, the bar and the palm
            b = kn / np.linalg.norm(kn)
            n = PALM[sd] - b * (PALM[sd] @ b)
            n /= np.linalg.norm(n)
            f = np.cross(b, n)
            f *= np.sign(f @ HANDF[sd])
            bones = [J(f"finger1-{j}.{sd}") for j in (1, 2, 3)] + [TAIL[IDX[f"finger1-3.{sd}"]]]
            R = np.eye(3)
            for j in range(3):
                d = R @ (bones[j + 1] - bones[j])
                to = thumb[j][0] * f + thumb[j][1] * b + thumb[j][2] * n
                ax = np.cross(d, to)
                R = rot(ax, np.degrees(np.arctan2(np.linalg.norm(ax), d @ to))) @ R
                s.R[f"finger1-{j + 1}.{sd}"] = H @ R
            s.fk()
            return
        d = J(f"finger1-2.{sd}") - J(f"finger1-1.{sd}")
        ax = np.cross(d, PALM[sd])
        a = 0
        for j in (1, 2, 3):
            a += thumb[j - 1]
            s.R[f"finger1-{j}.{sd}"] = H @ rot(ax, a)
        s.fk()

    def skin(s, c=COORD, rd=None):
        s.Rv = np.einsum("nb,bij->nij", W, s.D)
        t = np.einsum("nb,bi->ni", W, s.P - np.einsum("bij,bj->bi", s.D, HEAD))
        v = np.einsum("nij,nj->ni", s.Rv, c) + t
        if rd is None:
            rd = restdelta(c)
        m = smooth(v, MUSH)
        o = m + np.einsum("nij,nj->ni", frames(m), rd)
        o[~np.isin(np.arange(N), used)] = v[~np.isin(np.arange(N), used)]
        return o


PALM = {}
for sd in "LR":
    # the palm looks down in the rest pose: its normal, from the knuckles and the hand's length
    kn = J(f"finger2-1.{sd}") - J(f"finger5-1.{sd}")
    f = J(f"finger3-1.{sd}") - J(f"wrist.{sd}")
    p = np.cross(kn, f)
    p /= np.linalg.norm(p)
    PALM[sd] = p if p[1] < 0 else -p
    assert True
HANDF = {sd: (lambda a: a / np.linalg.norm(a))(J(f"finger3-1.{sd}") - J(f"wrist.{sd}")) for sd in "LR"}


def hand(sd, fingers, palm):
    """Rotation of the hand: where the fingers' roots point and where the palm looks."""
    return align(HANDF[sd], PALM[sd], np.array(fingers, float), np.array(palm, float))


def fit(p, posed, Rv):
    """Clothes and hair on the posed body; their thickness turns with the skin."""
    rest = (COORD[p["refs"]] * p["ws"][..., None]).sum(1)
    off = p["v"] - rest
    R = (Rv[p["refs"]] * np.abs(p["ws"])[..., None, None]).sum(1) / np.abs(p["ws"]).sum(1)[:, None, None]
    U, _, Vt = np.linalg.svd(R)
    R = U @ Vt
    return (posed[p["refs"]] * p["ws"][..., None]).sum(1) + np.einsum("nij,nj->ni", R, off)


def islands(f, n):
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]]])
    _, l = connected_components(sparse.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    return l


if __name__ == "__main__":
    for n in ("upperarm01", "lowerarm01", "wrist", "upperleg01", "lowerleg01", "foot"):
        print(n, J(n + ".L"))
    for a, b in (("upperleg01", "lowerleg01"), ("lowerleg01", "foot"), ("upperarm01", "lowerarm01"), ("lowerarm01", "wrist")):
        print(a, np.linalg.norm(J(a + ".L") - J(b + ".L")))
    print("palm", PALM, "handf", HANDF, "floor", FLOOR)
    p = proxy("clothes", "male_casualsuit06")
    l = islands(p["f"], len(p["v"]))
    for i in range(l.max() + 1):
        q = p["v"][l == i]
        print(i, len(q), q.min(0).round(2), q.max(0).round(2))
    print("dele", len(p["dele"]))
