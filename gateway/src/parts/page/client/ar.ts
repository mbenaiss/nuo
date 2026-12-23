import * as THREE from "three";
import { USDZExporter } from "three/addons/exporters/USDZExporter.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { PageData } from "../data";
import { pla } from "./matter";

/** The part at its real size, as a file the iPhone's camera can put in the user's own room. */

type Handler = { postMessage(m: unknown): void } | undefined;
/** Only the iPhone and iPad apps have it (ios/Nuo/Cards/ArtifactCard.swift). */
const app = (window as unknown as { webkit?: { messageHandlers?: Record<string, Handler> } }).webkit?.messageHandlers?.nuoAR;
const safari = document.createElement("a").relList?.supports?.("ar") ?? false;
export const canPlace = !!app || safari;

/**
 * Metres, Y up, the origin where it touches: under it when it stands, on top of the desk or on the wall it is
 * fixed to otherwise.
 */
export async function roomModel(data: PageData, solids: { part: PageData["parts"][number]; geometry: THREE.BufferGeometry }[], used: THREE.Box3, fixed: THREE.Box3 | undefined): Promise<Uint8Array> {
  const middle = used.getCenter(new THREE.Vector3());
  const thick = fixed?.getSize(new THREE.Vector3());
  // A wall is thin from front to back.
  const wall = !!thick && thick.y < thick.z && thick.y < thick.x;
  const at = new THREE.Vector3(middle.x, wall ? fixed!.min.y : middle.y, wall ? middle.z : (fixed?.max.z ?? data.standing?.floor ?? used.min.z));
  const group = new THREE.Group();
  for (const s of solids) {
    const g = mergeVertices(new THREE.BufferGeometry().setAttribute("position", s.geometry.getAttribute("position")).setAttribute("normal", s.geometry.getAttribute("normal")), 1e-3);
    g.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(at.clone().negate())));
    g.scale(0.001, 0.001, 0.001);
    const { color } = pla(s.part.color, { axis: s.part.up });
    group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.45 })));
  }
  group.updateMatrixWorld(true);
  return new Uint8Array(await new USDZExporter().parseAsync(group, { ar: { anchoring: { type: "plane" }, planeAnchoring: { alignment: wall ? "vertical" : "horizontal" } } }) as unknown as ArrayBuffer);
}

export function openInRoom(file: Uint8Array, title: string) {
  const blob = new Blob([file as BlobPart], { type: "model/vnd.usdz+zip" });
  if (!app) {
    // Safari opens the camera from a link that holds a picture.
    const link = Object.assign(document.createElement("a"), { rel: "ar", href: `${URL.createObjectURL(blob)}#allowsContentScaling=0`, download: "part.usdz" });
    link.append(document.createElement("img"));
    return link.click();
  }
  const reader = new FileReader();
  reader.onload = () => app.postMessage({ title, usdz: (reader.result as string).split(",")[1] });
  reader.readAsDataURL(blob);
}
