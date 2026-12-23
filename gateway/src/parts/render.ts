import { crc32, deflateSync } from "node:zlib";
import { box, boxSize, cross, dot, faceNormals, isOverhang, length, point, type Mesh, type Vec } from "./mesh";

/** Draws a part without a graphics card: the pictures a bot looks at to check its own work. */

export interface Drawn {
  mesh: Mesh;
  /** #RRGGBB */
  color?: string;
  /** What the part is made for (a phone, a pipe), drawn see-through. */
  reference?: boolean;
}

export interface Section {
  axis: "x" | "y" | "z";
  at: number;
}

const TILE = { width: 480, height: 420 };
/** Pixels drawn per pixel shown, each way. */
const FINE = 2;
const CREASE = Math.cos((28 * Math.PI) / 180);
const PAPER: Vec = [245, 244, 241];
const INK: Vec = [38, 40, 46];
const REFERENCE: Vec = [70, 130, 220];
const WARNING: Vec = [232, 72, 42];
const CUT: Vec = [226, 150, 60];
export const PALETTE = ["#AEB6C1", "#E3A857", "#7FB38A", "#C78BB0", "#8DA6D8", "#D98C73"];

interface View {
  title: string;
  /** From the part to the eye. */
  toward: Vec;
  up: Vec;
  /** The parts as they lie on the printer's bed, not as they are used. */
  onBed?: boolean;
  section?: Section;
}

const unit = (v: Vec): Vec => {
  const l = length(v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

const rgb = (hex: string): Vec => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Vec;

const AXES = { x: 0, y: 1, z: 2 } as const;

function views(section: Section): View[] {
  const cut: Record<Section["axis"], Pick<View, "toward" | "up">> = {
    x: { toward: [1, 0, 0], up: [0, 0, 1] },
    y: { toward: [0, -1, 0], up: [0, 0, 1] },
    z: { toward: [0, 0, 1], up: [0, 1, 0] },
  };
  return [
    { title: "FRONT RIGHT", toward: [0.62, -0.85, 0.5], up: [0, 0, 1] },
    { title: "BACK LEFT", toward: [-0.62, 0.85, 0.5], up: [0, 0, 1] },
    { title: "AS PRINTED, FROM BELOW. RED = OVERHANG", toward: [0.62, -0.7, -0.75], up: [0, 0, 1], onBed: true },
    { title: "FRONT", toward: [0, -1, 0], up: [0, 0, 1] },
    { title: "RIGHT", toward: [1, 0, 0], up: [0, 0, 1] },
    { title: `CUT AT ${section.axis.toUpperCase()} = ${section.at.toFixed(1)}`, ...cut[section.axis], section },
  ];
}

interface Prepared {
  item: Drawn;
  normals: Vec[];
  color: Vec;
  bed: number;
  creases: [Vec, Vec][];
}

/** The edges where the surface turns, which make the shape readable. */
function creases(m: Mesh, normals: Vec[]): [Vec, Vec][] {
  const count = m.points.length / 3;
  const first = new Map<number, number>();
  const out: [Vec, Vec][] = [];
  for (let f = 0; f < normals.length; f++) {
    for (let k = 0; k < 3; k++) {
      const a = m.faces[f * 3 + k]!;
      const b = m.faces[f * 3 + ((k + 1) % 3)]!;
      const key = Math.min(a, b) * count + Math.max(a, b);
      const other = first.get(key);
      if (other === undefined) first.set(key, f);
      else if (dot(normals[f]!, normals[other]!) < CREASE * length(normals[f]!) * length(normals[other]!)) out.push([point(m, a), point(m, b)]);
    }
  }
  return out;
}

/** A black part shows no shape: drawn dark grey. */
const readable = (c: Vec): Vec => {
  const lack = 90 - Math.max(...c);
  return lack > 0 ? (c.map((v) => v + lack) as Vec) : c;
};

function prepare(items: Drawn[]): Prepared[] {
  let part = 0;
  return items.map((item) => {
    const normals = faceNormals(item.mesh);
    const color = item.reference ? REFERENCE : readable(rgb(item.color ?? PALETTE[part++ % PALETTE.length]!));
    return { item, normals, color, bed: box([item.mesh]).min[2], creases: creases(item.mesh, normals) };
  });
}

/** Six views in one PNG. `items` as they are used, `onBed` the parts alone as they are printed. */
export function drawSheet(items: Drawn[], onBed: Drawn[], section?: Section): Uint8Array {
  const own = box(items.filter((i) => !i.reference).map((i) => i.mesh));
  const used = prepare(items);
  const printed = prepare(onBed);
  const cut = section ?? { axis: "x" as const, at: (own.min[0] + own.max[0]) / 2 };
  const sheet = new Canvas(TILE.width * 3, TILE.height * 2);
  views(cut).forEach((view, i) => {
    const tile = drawView(view.onBed ? printed : used, view);
    const x = (i % 3) * TILE.width;
    const y = Math.floor(i / 3) * TILE.height;
    sheet.paste(tile, x, y);
    sheet.text(view.title, x + 12, y + 12, 2);
    const s = boxSize(own).map((v) => v.toFixed(1));
    const size = { FRONT: `X ${s[0]}   Z ${s[2]}`, RIGHT: `Y ${s[1]}   Z ${s[2]}` }[view.title];
    if (size) sheet.text(`${size} MM`, x + 12, y + TILE.height - 26, 2);
    sheet.frame(x, y, TILE.width, TILE.height);
  });
  return png(sheet);
}

function drawView(parts: Prepared[], view: View): Canvas {
  const all = box(parts.map((p) => p.item.mesh));
  const w = TILE.width * FINE;
  const h = TILE.height * FINE;
  const eye = unit(view.toward);
  const right = unit(cross(view.up, eye));
  const up = cross(eye, right);
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [0, 1, 2].map((k) => ((n >> k) & 1 ? all.max : all.min)[k]!) as Vec);
  const spread = (axis: Vec) => {
    const at = corners.map((c) => dot(c, axis));
    return [Math.min(...at), Math.max(...at)] as const;
  };
  const [x0, x1] = spread(right);
  const [y0, y1] = spread(up);
  const scale = Math.min((w * 0.84) / (x1 - x0 || 1), (h * 0.74) / (y1 - y0 || 1));
  const project = (p: Vec): Vec => [w / 2 + (dot(p, right) - (x0 + x1) / 2) * scale, h / 2 - (dot(p, up) - (y0 + y1) / 2) * scale, dot(p, eye)];
  const cutAxis = view.section ? AXES[view.section.axis] : undefined;
  // The eye of a cut looks along its axis: what is in front of the plane is what is nearer than this depth.
  const nearest = view.section ? view.section.at * eye[cutAxis!]! : Infinity;

  const light = unit([right[0] * -0.35 + up[0] * 0.55 + eye[0], right[1] * -0.35 + up[1] * 0.55 + eye[1], right[2] * -0.35 + up[2] * 0.55 + eye[2]]);
  const layer = () => ({ depth: new Float64Array(w * h).fill(-Infinity), color: new Float32Array(w * h * 3) });
  const solid = layer();
  const ghost = layer();
  for (const part of parts) {
    const target = part.item.reference ? ghost : solid;
    const m = part.item.mesh;
    for (let f = 0; f < part.normals.length; f++) {
      const n = part.normals[f]!;
      const size = length(n);
      if (!size) continue;
      const facing = dot(n, eye) / size;
      const inside = facing < 0;
      if (inside && !view.section) continue;
      const corner = [0, 1, 2].map((k) => point(m, m.faces[f * 3 + k]!)) as [Vec, Vec, Vec];
      const hangs = view.onBed && isOverhang(n, Math.min(...corner.map((c) => c[2])), part.bed);
      const lit = 0.42 + 0.58 * Math.max(0, dot(n, light) / size);
      // Past the cut, the back of a far wall is what fills the solid.
      const color = inside ? (part.item.reference ? REFERENCE : CUT) : hangs ? WARNING : part.color;
      fill(target, w, h, corner.map(project) as [Vec, Vec, Vec], nearest, color.map((c) => c * (inside ? 1 : lit)) as Vec);
    }
  }
  const bias = length(boxSize(all)) * 0.004;
  for (const part of parts) {
    const target = part.item.reference ? ghost : solid;
    for (const [a, b] of part.creases) line(target, w, h, project(a), project(b), nearest, bias, part.item.reference ? [30, 80, 170] : INK);
  }
  const out = new Canvas(TILE.width, TILE.height);
  for (let y = 0; y < TILE.height; y++) {
    for (let x = 0; x < TILE.width; x++) {
      const sum: Vec = [0, 0, 0];
      for (let s = 0; s < FINE * FINE; s++) {
        const i = (y * FINE + Math.floor(s / FINE)) * w + x * FINE + (s % FINE);
        const veil = ghost.depth[i]! > solid.depth[i]! ? 0.38 : 0;
        for (let k = 0; k < 3; k++) {
          const behind = solid.depth[i]! > -Infinity ? solid.color[i * 3 + k]! : PAPER[k]!;
          sum[k]! += behind * (1 - veil) + ghost.color[i * 3 + k]! * veil;
        }
      }
      out.set(x, y, sum.map((c) => c / (FINE * FINE)) as Vec);
    }
  }
  return out;
}

interface Layer {
  depth: Float64Array;
  color: Float32Array;
}

function fill(t: Layer, w: number, h: number, [a, b, c]: [Vec, Vec, Vec], nearest: number, color: Vec) {
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(area) < 1e-9) return;
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const v = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) / area;
      const u = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const depth = a[2] + v * (b[2] - a[2]) + u * (c[2] - a[2]);
      const i = y * w + x;
      if (depth > nearest || depth <= t.depth[i]!) continue;
      t.depth[i] = depth;
      t.color.set(color, i * 3);
    }
  }
}

function line(t: Layer, w: number, h: number, a: Vec, b: Vec, nearest: number, bias: number, color: Vec) {
  const steps = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1));
  for (let s = 0; s <= steps; s++) {
    const at = [0, 1, 2].map((k) => a[k]! + ((b[k]! - a[k]!) * s) / steps) as Vec;
    if (at[2] > nearest) continue;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]] as const) {
      const x = Math.floor(at[0]) + dx;
      const y = Math.floor(at[1]) + dy;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = y * w + x;
      if (at[2] + bias < t.depth[i]! || t.depth[i] === -Infinity) continue;
      t.color.set(color, i * 3);
    }
  }
}

/** 5 × 7 letters, one number per row, the leftmost dot in the high bit. */
const LETTERS: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31], "0": [14, 17, 19, 21, 25, 17, 14], "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 6, 8, 16, 31], "3": [14, 17, 1, 6, 1, 17, 14], "4": [2, 6, 10, 18, 31, 2, 2], "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14], "7": [31, 1, 2, 4, 8, 8, 8], "8": [14, 17, 17, 14, 17, 17, 14], "9": [14, 17, 17, 15, 1, 2, 12],
  "=": [0, 0, 31, 0, 31, 0, 0], ".": [0, 0, 0, 0, 0, 12, 12], ",": [0, 0, 0, 0, 12, 4, 8], "-": [0, 0, 0, 31, 0, 0, 0],
};

class Canvas {
  readonly pixels: Uint8Array;

  constructor(readonly width: number, readonly height: number) {
    this.pixels = new Uint8Array(width * height * 3).fill(255);
  }

  set(x: number, y: number, color: Vec) {
    this.pixels.set(color, (y * this.width + x) * 3);
  }

  paste(other: Canvas, left: number, top: number) {
    for (let y = 0; y < other.height; y++) {
      this.pixels.set(other.pixels.subarray(y * other.width * 3, (y + 1) * other.width * 3), ((top + y) * this.width + left) * 3);
    }
  }

  frame(left: number, top: number, w: number, h: number) {
    for (let x = 0; x < w; x++) this.set(left + x, top, [205, 203, 198]);
    for (let y = 0; y < h; y++) this.set(left, top + y, [205, 203, 198]);
  }

  text(text: string, left: number, top: number, size: number) {
    [...text].forEach((letter, n) => {
      LETTERS[letter]?.forEach((row, y) => {
        for (let x = 0; x < 5; x++) {
          if (!((row >> (4 - x)) & 1)) continue;
          for (let i = 0; i < size * size; i++) this.set(left + (n * 6 + x) * size + (i % size), top + y * size + Math.floor(i / size), INK);
        }
      });
    });
  }
}

function png({ width, height, pixels }: Canvas): Uint8Array {
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) rows.set(pixels.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}
