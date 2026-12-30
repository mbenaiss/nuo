/** What model/pack.py writes for the app: numbers in one gzipped block, pictures as data URIs. */
export interface PackSource<Meta> {
  /** Name of each array → its place in the block, its type and its shape. */
  head: Record<string, [offset: number, type: ArrayType, shape: number[]]>;
  meta: Meta;
  bin: string;
  pictures: Record<string, string>;
}

const TYPES = {
  float32: Float32Array,
  float16: Uint16Array,
  uint16: Uint16Array,
  uint8: Uint8Array,
  int8: Int8Array,
};
type ArrayType = keyof typeof TYPES;
export type Numbers = Float32Array<ArrayBuffer> | Uint16Array<ArrayBuffer> | Uint8Array<ArrayBuffer> | Int8Array<ArrayBuffer>;

/** Layers of the person, drawn over the same moving points. */
export type LayerName = "body" | "tee" | "shorts" | "shoes" | "hair" | "eyes" | "brow" | "lash";

export interface BodyMeta {
  /** Name, first point and number of points of each layer. */
  layers: [name: LayerName, first: number, count: number][];
}

export type Vec3 = [number, number, number];

/** How an exercise of the shared kind moves (model/moves.py). */
export interface Grid {
  /** Computed values of the setting; for each, `steps` poses along the movement. */
  settings: number[];
  steps: number;
  /** The setting moves the machine only: the person has one row of poses, the joints have them all. */
  still: boolean;
  /** Moving group → the point it turns about. */
  pivots: Record<string, Vec3>;
  /** Cables and ropes: stretched from one point to another, with their radius and material. */
  links: [from: string, to: string, radius: number, material: string][];
  /** Points of the machine that follow a group. */
  on: Record<string, string>;
}

export interface ExerciseMeta {
  /** Joints of each computed pose, in metres. */
  joints: Record<string, number[]>[];
  /** Named points of the machine: levers, pins, pivots. */
  points: Record<string, Vec3>;
  /** Parts of the machine and of the dumbbell, as "moving group|material". */
  parts: Record<string, string[]>;
  grid?: Grid;
}

export class Pack<Meta> {
  private constructor(
    private readonly source: PackSource<Meta>,
    private readonly buffer: ArrayBuffer,
  ) {}

  static async open<Meta>(source: PackSource<Meta>): Promise<Pack<Meta>> {
    const bytes = Uint8Array.from(atob(source.bin), (c) => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Pack(source, await new Response(stream).arrayBuffer());
  }

  get meta(): Meta {
    return this.source.meta;
  }

  shape(name: string): number[] {
    return this.entry(name)[2];
  }

  array(name: string): Numbers {
    const [offset, type, shape] = this.entry(name);
    return new TYPES[type](this.buffer, offset, shape.reduce((a, b) => a * b, 1));
  }

  picture(name: string): string {
    const uri = this.source.pictures[name];
    if (!uri) throw new Error(`picture ${name} is missing`);
    return uri;
  }

  private entry(name: string) {
    const entry = this.source.head[name];
    if (!entry) throw new Error(`array ${name} is missing`);
    return entry;
  }
}
