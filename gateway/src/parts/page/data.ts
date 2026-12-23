/** What the workshop hands to the page it writes for the user (page.ts), read by its script (client/main.ts). */

/** Base64 of little-endian numbers. */
export interface PackedMesh {
  /** Float32: x, y, z per point. */
  points: string;
  /** Uint32: three points per triangle. */
  faces: string;
}

/** Drawn as the real thing instead of a plain solid. */
export type Look = "phone" | "wood" | "metal" | "fabric" | "glass";

export interface PagePart {
  name: string;
  color: string;
  mesh: PackedMesh;
  /** As it lies on the bed, when it is printed another way than it is used. */
  laid?: PackedMesh;
  /** Where it comes from when it is put together with the others. */
  from: [number, number, number];
  print: { size: [number, number, number]; grams: number; supports: boolean; file: string };
  /** Float32, mm under 1 kg per point, and Uint8, how hard each point works. */
  bent?: { moves: string; strain: string };
}

/** Where the user tries it. */
export type Place = "desk" | "kitchen";

export interface PageStep {
  title: string;
  text?: string;
  /** What this step puts in place: the names of parts and references. */
  adds: string[];
}

export interface PageReference {
  name: string;
  mesh: PackedMesh;
  /** Grams, when it is known. */
  mass?: number;
  /** The table, the wall: what the part is fixed to. */
  fixed: boolean;
  look?: Look;
  /** Where it comes from when the user puts it in place. */
  from: [number, number, number];
}

export interface PageData {
  title: string;
  place: Place;
  parts: PagePart[];
  references: PageReference[];
  /** It stands on a table: kilograms, millimetres. */
  standing?: { mass: number; center: [number, number, number]; inertia: number; foot: [number, number][]; floor: number };
  /** It hangs from, or is held by, something: kilograms. */
  held?: { bend: number; breaks: number; load?: number };
  /** Putting it together, once printed. */
  steps: PageStep[];
  buy: string[];
  print: { bed: [number, number, number]; walls: number; infill: number; material: string; forma: boolean };
}
