"""Everything worn, cut from MakeHuman's outfits: the T-shirt, shorts from the jeans, shoes, hair, eyes."""

from scenes import *


def sub(p, keep):
    q = dict(p)
    q["f"] = p["f"][keep]
    q["fuv"] = p["fuv"][keep]
    return q


O = proxy("clothes", "male_casualsuit06")
_l = islands(O["f"], len(O["v"]))
TEE = sub(O, _l[O["f"][:, 0]] == 0)
HEM = -0.17
JEAN = sub(O, _l[O["f"][:, 0]] == 1)
SHORT = sub(JEAN, (JEAN["v"][JEAN["f"]][:, :, 1].mean(1) > HEM))
# loosen the shorts' legs, more and more towards the hem
v = SHORT["v"].copy()
y = np.clip((0.12 - v[:, 1]) / (0.12 - HEM), 0, 1) ** 1.3
for sgn in (1, -1):
    m = v[:, 0] * sgn > 0
    hipx = 0.125 * sgn
    leg = m & (v[:, 1] < 0.13)
    cx, cz = v[leg & (v[:, 1] > HEM - 0.05)][:, [0, 2]].mean(0)
    k = 1 + 0.20 * y[leg]
    v[leg, 0] = cx + (v[leg, 0] - cx) * np.where((v[leg, 0] - cx) * sgn > 0, k, 1 + 0.06 * y[leg])
    v[leg, 2] = cz + (v[leg, 2] - cz) * k
_e = np.sort(np.concatenate([SHORT["f"][:, [a, (a + 1) % 4]] for a in range(4)]), 1)
_u, _c = np.unique(_e, axis=0, return_counts=True)
rim = np.unique(_u[_c == 1])
rim = rim[v[rim, 1] < HEM + 0.06]
v[rim, 1] = HEM
SHORT["v"] = v
SHOE = proxy("clothes", "shoes05")
HAIR = proxy("hair", "short01")
EYES = proxy("eyes", "high-poly")
BROW = proxy("eyebrows", "eyebrow010")
LASH = proxy("eyelashes", "eyelashes01")
_y = COORD[:, 1]
hid = np.zeros(N, bool)
de = O["dele"]
hid_short = np.zeros(N, bool)
hid_short[de] = 1
hid_short &= (_y < 0.17) & (_y > HEM + 0.045)
hid_tee = np.zeros(N, bool)
hid_tee[de] = 1
hid_tee &= _y >= 0.17
hid_shoe = np.zeros(N, bool)
hid_shoe[SHOE["dele"]] = 1
hid_shoe &= _y < -0.6


def keep(h):
    return ~h[BODY].any(1)


BODY_BARE = keep(hid_shoe)
BODY_TEE = keep(hid_short | hid_shoe | hid_tee)
