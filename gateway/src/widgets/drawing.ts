// The `drawing` block: shapes on a canvas the bot chose the size of. Everything geometric is turned here into one
// path of moves, lines and cubic curves, so that the phone has a single kind of outline to draw.

export class DrawingError extends Error {}

/** 0 move (x, y), 1 line (x, y), 2 cubic curve (x1, y1, x2, y2, x, y), 3 close. */
export type Segment = [0, number, number] | [1, number, number] | [2, number, number, number, number, number, number] | [3];

/** Keeps the numbers short on the wire: a tenth of a point is under a pixel. */
const r = (n: number) => Math.round(n * 100) / 100;

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const NUMBER = /^[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/;
/** The two flags of an arc may be written stuck together: « a5 5 0 0110 10 ». */
const FLAG = /^[\s,]*([01])/;

/** An SVG path (`d`), every command read, made absolute and cubic. */
export function parsePath(d: string, field = "d"): Segment[] {
  const out: Segment[] = [];
  let rest = d.trim();
  let cmd = "";
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  // The last control point, which S and T mirror.
  let cubic: [number, number] | undefined;
  let quad: [number, number] | undefined;
  const curve = (x1: number, y1: number, x2: number, y2: number, ex: number, ey: number) => out.push([2, r(x1), r(y1), r(x2), r(y2), r(ex), r(ey)]);
  while ((rest = rest.replace(/^[\s,]+/, ""))) {
    const letter = /^[a-zA-Z]/.exec(rest)?.[0];
    if (letter) {
      if (!(letter.toUpperCase() in ARGS)) throw new DrawingError(`${field}: "${letter}" is not a path command`);
      cmd = letter;
      rest = rest.slice(1);
    } else if (!cmd || cmd.toUpperCase() === "Z") {
      throw new DrawingError(`${field}: a path starts with M and holds only commands and numbers`);
    } else if (cmd === "M") {
      cmd = "L";
    } else if (cmd === "m") {
      cmd = "l";
    }
    const upper = cmd.toUpperCase();
    if (!out.length && upper !== "M") throw new DrawingError(`${field}: a path starts with M`);
    const n: number[] = [];
    for (let i = 0; i < ARGS[upper]!; i++) {
      const m = (upper === "A" && (i === 3 || i === 4) ? FLAG : NUMBER).exec(rest);
      if (!m) throw new DrawingError(`${field}: ${cmd} takes ${ARGS[upper]} numbers`);
      n.push(Number(m[1]));
      rest = rest.slice(m[0].length);
    }
    const relative = cmd !== upper;
    const dx = relative ? x : 0;
    const dy = relative ? y : 0;
    let nextCubic: [number, number] | undefined;
    let nextQuad: [number, number] | undefined;
    switch (upper) {
      case "M":
        [x, y] = [n[0]! + dx, n[1]! + dy];
        [startX, startY] = [x, y];
        out.push([0, r(x), r(y)]);
        break;
      case "L":
      case "H":
      case "V":
        if (upper !== "V") x = n[0]! + dx;
        if (upper !== "H") y = (upper === "V" ? n[0]! : n[1]!) + dy;
        out.push([1, r(x), r(y)]);
        break;
      case "C":
      case "S": {
        const [x1, y1] = upper === "C" ? [n[0]! + dx, n[1]! + dy] : cubic ? [2 * x - cubic[0], 2 * y - cubic[1]] : [x, y];
        const o = upper === "C" ? 2 : 0;
        nextCubic = [n[o]! + dx, n[o + 1]! + dy];
        [x, y] = [n[o + 2]! + dx, n[o + 3]! + dy];
        curve(x1, y1, nextCubic[0], nextCubic[1], x, y);
        break;
      }
      case "Q":
      case "T": {
        nextQuad = upper === "Q" ? [n[0]! + dx, n[1]! + dy] : quad ? [2 * x - quad[0], 2 * y - quad[1]] : [x, y];
        const o = upper === "Q" ? 2 : 0;
        const [ex, ey] = [n[o]! + dx, n[o + 1]! + dy];
        const [qx, qy] = nextQuad;
        curve(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey), ex, ey);
        [x, y] = [ex, ey];
        break;
      }
      case "A": {
        const [ex, ey] = [n[5]! + dx, n[6]! + dy];
        out.push(...svgArc(x, y, Math.abs(n[0]!), Math.abs(n[1]!), (n[2]! * Math.PI) / 180, !!n[3], !!n[4], ex, ey));
        [x, y] = [ex, ey];
        break;
      }
      case "Z":
        out.push([3]);
        [x, y] = [startX, startY];
        break;
    }
    cubic = nextCubic;
    quad = nextQuad;
  }
  if (!out.length) throw new DrawingError(`${field} is empty`);
  return out;
}

/** An ellipse's arc from angle `a` over `sweep` (radians, clockwise on screen), without the move to its start. */
function curves(cx: number, cy: number, rx: number, ry: number, a: number, sweep: number, tilt = 0): Segment[] {
  const steps = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9));
  const d = sweep / steps;
  const k = (4 / 3) * Math.tan(d / 4);
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  const at = (px: number, py: number): [number, number] => [r(cx + px * rx * cos - py * ry * sin), r(cy + px * rx * sin + py * ry * cos)];
  const out: Segment[] = [];
  for (let i = 0; i < steps; i++) {
    const [s, e] = [a + i * d, a + (i + 1) * d];
    out.push([
      2,
      ...at(Math.cos(s) - k * Math.sin(s), Math.sin(s) + k * Math.cos(s)),
      ...at(Math.cos(e) + k * Math.sin(e), Math.sin(e) - k * Math.cos(e)),
      ...at(Math.cos(e), Math.sin(e)),
    ]);
  }
  return out;
}

/** SVG's arc, given by its ends: its center is worked out as in the SVG specification (appendix B.2.4). */
function svgArc(x1: number, y1: number, rx: number, ry: number, tilt: number, large: boolean, clockwise: boolean, x2: number, y2: number): Segment[] {
  if (x1 === x2 && y1 === y2) return [];
  if (!rx || !ry) return [[1, r(x2), r(y2)]];
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  const [hx, hy] = [(x1 - x2) / 2, (y1 - y2) / 2];
  const px = cos * hx + sin * hy;
  const py = -sin * hx + cos * hy;
  const grow = Math.sqrt((px * px) / (rx * rx) + (py * py) / (ry * ry));
  if (grow > 1) [rx, ry] = [rx * grow, ry * grow];
  const under = rx * rx * py * py + ry * ry * px * px;
  const f = (large === clockwise ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - under) / under));
  const [ux, uy] = [(f * rx * py) / ry, (-f * ry * px) / rx];
  const cx = cos * ux - sin * uy + (x1 + x2) / 2;
  const cy = sin * ux + cos * uy + (y1 + y2) / 2;
  const a = Math.atan2((py - uy) / ry, (px - ux) / rx);
  let sweep = Math.atan2((-py - uy) / ry, (-px - ux) / rx) - a;
  if (clockwise && sweep < 0) sweep += 2 * Math.PI;
  if (!clockwise && sweep > 0) sweep -= 2 * Math.PI;
  return curves(cx, cy, rx, ry, a, sweep, tilt);
}

export function ellipse(cx: number, cy: number, rx: number, ry: number): Segment[] {
  return [[0, r(cx + rx), r(cy)], ...curves(cx, cy, rx, ry, 0, 2 * Math.PI), [3]];
}

/** Degrees run clockwise from the top, as on a watch. */
export function arc(cx: number, cy: number, radius: number, from: number, to: number): Segment[] {
  const a = ((from - 90) * Math.PI) / 180;
  const sweep = (Math.max(-360, Math.min(360, to - from)) * Math.PI) / 180;
  return [[0, r(cx + radius * Math.cos(a)), r(cy + radius * Math.sin(a))], ...curves(cx, cy, radius, radius, a, sweep)];
}

export function rect(x: number, y: number, w: number, h: number, radius = 0): Segment[] {
  const c = Math.min(radius, w / 2, h / 2);
  if (c <= 0) return [[0, r(x), r(y)], [1, r(x + w), r(y)], [1, r(x + w), r(y + h)], [1, r(x), r(y + h)], [3]];
  const q = Math.PI / 2;
  return [
    [0, r(x + c), r(y)],
    [1, r(x + w - c), r(y)],
    ...curves(x + w - c, y + c, c, c, -q, q),
    [1, r(x + w), r(y + h - c)],
    ...curves(x + w - c, y + h - c, c, c, 0, q),
    [1, r(x + c), r(y + h)],
    ...curves(x + c, y + h - c, c, c, q, q),
    [1, r(x), r(y + c)],
    ...curves(x + c, y + c, c, c, 2 * q, q),
    [3],
  ];
}
