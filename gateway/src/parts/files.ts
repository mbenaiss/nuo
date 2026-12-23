import { zip } from "../wallet/zip";
import { cross, length, point, sub, weld, type Mesh } from "./mesh";

export interface NamedMesh {
  name: string;
  mesh: Mesh;
  /** #RRGGBB */
  color?: string;
}

export function writeSTL(meshes: Mesh[]): Uint8Array {
  const count = meshes.reduce((n, m) => n + m.faces.length / 3, 0);
  const out = new DataView(new ArrayBuffer(84 + count * 50));
  new TextEncoder().encodeInto("Nuo part, millimetres", new Uint8Array(out.buffer, 0, 80));
  out.setUint32(80, count, true);
  let at = 84;
  for (const m of meshes) {
    for (let i = 0; i < m.faces.length; i += 3) {
      const corners = [0, 1, 2].map((k) => point(m, m.faces[i + k]!));
      const n = cross(sub(corners[1]!, corners[0]!), sub(corners[2]!, corners[0]!));
      const size = length(n) || 1;
      for (const v of [n.map((x) => x / size), ...corners]) {
        for (const x of v) {
          out.setFloat32(at, x, true);
          at += 4;
        }
      }
      at += 2;
    }
  }
  return new Uint8Array(out.buffer);
}

export function readSTL(bytes: Uint8Array): Mesh {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const points: number[] = [];
  const count = bytes.length >= 84 ? view.getUint32(80, true) : 0;
  // A binary file may start with "solid" too: only its length tells.
  if (count && bytes.length === 84 + count * 50) {
    for (let i = 0; i < count; i++) for (let k = 3; k < 12; k++) points.push(view.getFloat32(84 + i * 50 + k * 4, true));
  } else {
    for (const m of new TextDecoder().decode(bytes).matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)) points.push(+m[1]!, +m[2]!, +m[3]!);
  }
  if (!points.length || points.length % 9 || !points.every(Number.isFinite)) throw new Error("this is not an STL file");
  return weld(points, Uint32Array.from({ length: points.length / 3 }, (_, i) => i));
}

const escape = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
const number = (x: number) => String(Math.round(x * 1e5) / 1e5);

/** Each part is an object of its own, in place and with its color: what slicers and the Nuo app read. */
export function write3MF(parts: NamedMesh[]): Uint8Array {
  const colors = parts.map((p) => p.color ?? "#B6BBC2");
  const objects = parts.map(({ name, mesh: m }, i) => {
    const vertices: string[] = [];
    for (let k = 0; k < m.points.length; k += 3) vertices.push(`<vertex x="${number(m.points[k]!)}" y="${number(m.points[k + 1]!)}" z="${number(m.points[k + 2]!)}"/>`);
    const triangles: string[] = [];
    for (let k = 0; k < m.faces.length; k += 3) triangles.push(`<triangle v1="${m.faces[k]}" v2="${m.faces[k + 1]}" v3="${m.faces[k + 2]}"/>`);
    return `<object id="${i + 2}" type="model" name="${escape(name)}" pid="1" pindex="${i}"><mesh><vertices>${vertices.join("")}</vertices><triangles>${triangles.join("")}</triangles></mesh></object>`;
  });
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1">${parts
    .map((p, i) => `<base name="${escape(p.name)}" displaycolor="${colors[i]!.toUpperCase()}FF"/>`)
    .join("")}</basematerials>${objects.join("")}</resources><build>${parts.map((_, i) => `<item objectid="${i + 2}"/>`).join("")}</build></model>`;
  const text = (s: string) => new TextEncoder().encode(s);
  return zip([
    {
      name: "[Content_Types].xml",
      data: text(
        '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
      ),
    },
    {
      name: "_rels/.rels",
      data: text(
        '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>',
      ),
    },
    { name: "3D/3dmodel.model", data: text(model), deflate: true },
  ]);
}
