import * as THREE from "three";
import { personMaterial, skinRelief } from "./materials";
import type { BodyMeta, ExerciseMeta, LayerName, Pack, Vec3 } from "./pack";
import type { Joints, Mix } from "./rigs";

interface Layer {
  name: LayerName;
  first: number;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  /** Point of the layer each drawn vertex follows (vertices are split along texture seams). */
  source: Uint16Array;
  /** The triangles, over points. */
  triangles: Uint16Array;
  /** Sum of the normals of the triangles around each point. */
  sums: Float32Array;
  position: THREE.BufferAttribute;
  normal: THREE.BufferAttribute;
  shade: THREE.BufferAttribute;
}

/** Positions are stored in tenths of a millimetre, shades out of 255, each pose as its difference from the one before. */
const LENGTH = 1e-4;
const SHADE = 1 / 255;

type Picture = (name: string, colour: boolean) => THREE.Texture;

/** The person: body, clothes and hair, redrawn from the two or four computed poses around the asked one. */
export class Person {
  readonly group = new THREE.Group();
  private readonly layers: Layer[] = [];
  private readonly body: Layer;
  private readonly skin: THREE.MeshPhysicalMaterial;
  private readonly dressedIndex: THREE.BufferAttribute;
  private readonly bareIndex: THREE.BufferAttribute;
  private readonly points: Float32Array;
  private readonly shades: Float32Array;
  private readonly poses: Int16Array;
  private readonly poseShades: Uint8Array;
  private readonly poseSize: number;
  private readonly shadeSize: number;
  private bareNow = false;

  constructor(
    bodyPack: Pack<BodyMeta>,
    private readonly pack: Pack<ExerciseMeta>,
    picture: Picture,
  ) {
    this.skin = personMaterial(
      new THREE.MeshPhysicalMaterial({
        map: picture("skin", true), color: 0xf0ebe8, roughness: 0.56, bumpMap: skinRelief(), bumpScale: 0.35,
        sheen: 0.12, sheenRoughness: 0.6, sheenColor: new THREE.Color(0.5, 0.28, 0.22), specularIntensity: 0.7,
      }),
      "skin",
    );
    const materials = this.materials(picture);
    for (const [name, first, count] of bodyPack.meta.layers) this.layers.push(this.layer(bodyPack, name, first, count, materials[name]));
    this.body = this.layers.find((layer) => layer.name === "body")!;
    this.bareIndex = new THREE.BufferAttribute(bodyPack.array("body.i"), 1);
    this.dressedIndex = new THREE.BufferAttribute(bodyPack.array("body.tee"), 1);
    this.body.mesh.geometry.setIndex(this.dressedIndex);
    this.group.add(...this.layers.map((layer) => layer.mesh));

    const count = bodyPack.meta.layers.reduce((sum, layer) => sum + layer[2], 0);
    this.points = new Float32Array(count * 3);
    this.shades = new Float32Array(count);
    this.poses = readPoses(pack);
    this.poseSize = count * 3;
    this.poseShades = readShades(pack);
    this.shadeSize = this.poseShades.length / (this.poses.length / this.poseSize);
  }

  /** Without the T-shirt and shorts, for the muscle view. */
  get bare(): boolean {
    return this.bareNow;
  }

  set bare(bare: boolean) {
    this.bareNow = bare;
    for (const layer of this.layers) if (layer.name === "tee" || layer.name === "shorts") layer.mesh.visible = !bare;
    this.body.mesh.geometry.setIndex(bare ? this.bareIndex : this.dressedIndex);
  }

  /** The soft light on the skin would tint the dark shorts of the muscle view. */
  set sheen(amount: number) {
    this.skin.sheen = 0.001 + 0.12 * amount;
  }

  /** Draws the mix of poses; returns where its joints are. */
  pose(mix: Mix): Joints {
    this.blend(mix.poses, mix.weights);
    for (const layer of this.layers) if (layer.mesh.visible) this.draw(layer);
    const joints = this.pack.meta.joints;
    const { poses, weights } = mix.joints ?? mix;
    const mixed: Joints = {};
    for (const name in joints[0]) mixed[name] = joints[0][name]!.map((_, i) => poses.reduce((sum, p, k) => sum + joints[p]![name]![i]! * weights[k]!, 0));
    return mixed;
  }

  private blend(poses: number[], weights: number[]) {
    const { points, shades, poseSize, shadeSize } = this;
    points.fill(0);
    shades.fill(0);
    // The bare body has its own shades, kept after those of the dressed one: no shadow of the T-shirt on it.
    const bare = shadeSize - shades.length;
    poses.forEach((pose, k) => {
      const length = weights[k]! * LENGTH;
      const from = pose * poseSize;
      for (let i = 0; i < poseSize; i++) points[i]! += this.poses[from + i]! * length;
      const shade = weights[k]! * SHADE;
      const shadeFrom = pose * shadeSize;
      for (let i = 0; i < shades.length; i++) shades[i]! += this.poseShades[shadeFrom + (this.bareNow && i < bare ? shades.length + i : i)]! * shade;
    });
  }

  private draw(layer: Layer) {
    const { points, shades } = this;
    const { triangles, sums, source } = layer;
    const o = layer.first * 3;
    sums.fill(0);
    for (let i = 0; i < triangles.length; i += 3) {
      const a = triangles[i]! * 3;
      const b = triangles[i + 1]! * 3;
      const c = triangles[i + 2]! * 3;
      const ax = points[o + a]!, ay = points[o + a + 1]!, az = points[o + a + 2]!;
      const ux = points[o + b]! - ax, uy = points[o + b + 1]! - ay, uz = points[o + b + 2]! - az;
      const vx = points[o + c]! - ax, vy = points[o + c + 1]! - ay, vz = points[o + c + 2]! - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      sums[a]! += nx; sums[a + 1]! += ny; sums[a + 2]! += nz;
      sums[b]! += nx; sums[b + 1]! += ny; sums[b + 2]! += nz;
      sums[c]! += nx; sums[c + 1]! += ny; sums[c + 2]! += nz;
    }
    const position = layer.position.array;
    const normal = layer.normal.array;
    const shade = layer.shade.array;
    for (let i = 0; i < source.length; i++) {
      const p = source[i]! * 3;
      const v = i * 3;
      const length = 1 / (Math.hypot(sums[p]!, sums[p + 1]!, sums[p + 2]!) || 1);
      for (let k = 0; k < 3; k++) {
        position[v + k] = points[o + p + k]!;
        normal[v + k] = sums[p + k]! * length;
      }
      shade[i] = shades[layer.first + source[i]!]!;
    }
    layer.position.needsUpdate = layer.normal.needsUpdate = layer.shade.needsUpdate = true;
  }

  private materials(picture: Picture): Record<LayerName, THREE.Material> {
    const cloth = picture("cloth_n", false);
    const tee = new THREE.MeshPhysicalMaterial({
      color: 0xb9b6af, roughness: 0.92, normalMap: cloth, normalScale: new THREE.Vector2(1.15, 1.15), map: picture("cloth_ao", true),
      sheen: 0.4, sheenRoughness: 0.8, sheenColor: new THREE.Color(0.3, 0.3, 0.3), side: THREE.DoubleSide,
    });
    const shorts = new THREE.MeshPhysicalMaterial({
      color: 0x2f3136, roughness: 0.8, normalMap: cloth, normalScale: new THREE.Vector2(1.3, 1.3),
      sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(0.12, 0.12, 0.14), side: THREE.DoubleSide,
    });
    return {
      body: this.skin,
      tee: personMaterial(tee, "cloth"),
      shorts: personMaterial(shorts, "cloth"),
      shoes: personMaterial(new THREE.MeshPhysicalMaterial({ map: picture("shoe", true), roughness: 0.72 }), "skin"),
      hair: new THREE.MeshStandardMaterial({ map: picture("hair", true), color: 0x8f7f74, roughness: 0.5, alphaTest: 0.32, side: THREE.DoubleSide, alphaToCoverage: true }),
      eyes: new THREE.MeshPhysicalMaterial({ map: picture("eye", true), roughness: 0.12, transparent: true, clearcoat: 1, clearcoatRoughness: 0.04, color: 0xdedede }),
      brow: new THREE.MeshStandardMaterial({ map: picture("brow", true), roughness: 0.8, transparent: true, depthWrite: false, color: 0x777777 }),
      lash: new THREE.MeshStandardMaterial({ map: picture("lash", true), roughness: 0.8, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: 0x222222, opacity: 0.55 }),
    };
  }

  private layer(bodyPack: Pack<BodyMeta>, name: LayerName, first: number, count: number, material: THREE.Material): Layer {
    const source = bodyPack.array(`${name}.g`) as Uint16Array;
    const index = bodyPack.array(`${name}.i`) as Uint16Array<ArrayBuffer>;
    const geometry = new THREE.BufferGeometry();
    const add = (attribute: string, array: Float32Array | Uint8Array, size: number, normalized = false) => {
      const buffer = new THREE.BufferAttribute(array, size, normalized);
      geometry.setAttribute(attribute, buffer);
      return buffer;
    };
    const moving = (attribute: string, size: number) => add(attribute, new Float32Array(source.length * size), size).setUsage(THREE.DynamicDrawUsage);
    const position = moving("position", 3);
    const normal = moving("normal", 3);
    const shade = moving("aShade", 1);
    add("uv", bodyPack.array(`${name}.uv`) as Float32Array, 2);
    geometry.setIndex(new THREE.BufferAttribute(index, 1));

    // Muscles painted on the skin and the clothes; the height says where the dark shorts of the muscle view go.
    const mask = new Uint8Array(source.length * 4);
    const fibre = new Float32Array(source.length);
    const height = new Float32Array(source.length).fill(9);
    if (name === "body" || name === "tee" || name === "shorts") {
      const masks = this.pack.array(`${name}.mask`);
      const fibres = this.pack.array(`${name}.fibre`);
      source.forEach((point, i) => {
        for (let k = 0; k < 4; k++) mask[i * 4 + k] = masks[point * 4 + k]!;
        fibre[i] = fibres[point]!;
      });
    }
    if (name === "body") {
      const heights = bodyPack.array("body.y");
      source.forEach((point, i) => (height[i] = heights[point]!));
    }
    add("aMask", mask, 4, true);
    add("aFibre", fibre, 1);
    add("aHeight", height, 1);

    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    const detail = name === "brow" || name === "lash";
    mesh.castShadow = mesh.receiveShadow = !detail && name !== "eyes";
    mesh.renderOrder = detail ? 2 : name === "eyes" ? 1 : 0;
    return { name, first, mesh, source, triangles: Uint16Array.from(index, (i) => source[i]!), sums: new Float32Array(count * 3), position, normal, shade };
  }
}

function readPoses(pack: Pack<ExerciseMeta>): Int16Array {
  // Stored axis by axis, low bytes apart from high ones: it compresses to a third of the size.
  const low = pack.array("poses.low");
  const high = pack.array("poses.high");
  const [count, axes, points] = pack.shape("poses.low") as Vec3;
  const size = points * axes;
  const out = new Int16Array(count * size);
  for (let p = 0; p < count; p++) {
    for (let axis = 0; axis < axes; axis++) {
      for (let v = 0; v < points; v++) {
        const from = (p * axes + axis) * points + v;
        const to = p * size + v * axes + axis;
        const step = low[from]! | (high[from]! << 8);
        out[to] = p ? out[to - size]! + step : step;
      }
    }
  }
  return out;
}

function readShades(pack: Pack<ExerciseMeta>): Uint8Array {
  const steps = pack.array("shades");
  const size = pack.shape("shades")[1]!;
  const out = new Uint8Array(steps.length);
  for (let i = 0; i < steps.length; i++) out[i] = i >= size ? out[i - size]! + steps[i]! : steps[i]!;
  return out;
}
