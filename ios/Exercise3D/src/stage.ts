import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { ExerciseId, View } from "./exercises";
import { floorMaterial, MachineMaterials, uniforms } from "./materials";
import { ease } from "./motion";
import type { BodyMeta, ExerciseMeta, Pack, Vec3 } from "./pack";
import { Person } from "./person";
import { type Groups, type Joints, pointOf, type Rig, rigOf } from "./rigs";

interface Flight {
  from: THREE.Vector3;
  fromTarget: THREE.Vector3;
  to: THREE.Vector3;
  toTarget: THREE.Vector3;
  start: number;
  duration: number;
}

const FIELD_OF_VIEW = 30;
/** Turns the picture of the gym so that its light comes from the key light's side. */
const GYM_YAW = 0.5;

/** The 3D view: the person, the machine, the gym. */
export class Stage {
  /** Called when a finger starts turning the view. */
  onTouch?: () => void;
  joints: Joints = {};

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 60);
  private readonly controls: OrbitControls;
  private readonly person: Person;
  private readonly groups: Groups = {};
  readonly rig: Rig;
  private readonly links: { from: string; to: string; mesh: THREE.Object3D }[] = [];
  private flight: Flight | null = null;
  private posed = "";
  private last = 0;
  private muscles = 0;
  private glow = 0;
  private musclesGoal = 0;
  private glowGoal = 0;

  constructor(
    canvas: HTMLCanvasElement,
    id: ExerciseId,
    private readonly bodyPack: Pack<BodyMeta>,
    private readonly pack: Pack<ExerciseMeta>,
  ) {
    this.rig = rigOf(id, pack.meta);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 0.8, maxDistance: 7.5, minPolarAngle: 0.25, maxPolarAngle: 1.56, rotateSpeed: 0.7 });
    this.controls.addEventListener("start", () => {
      this.flight = null;
      this.onTouch?.();
    });
    this.addGym();
    this.addLights();
    this.person = new Person(bodyPack, pack, (name, colour) => this.picture(bodyPack, name, colour));
    this.scene.add(this.person.group);
    this.addMachine();
  }

  /** Lights the muscles on the bare body. */
  showMuscles(on: boolean) {
    this.musclesGoal = on ? 1 : 0;
  }

  /** Makes the parts one adjusts pulse. */
  showControls(on: boolean) {
    this.glowGoal = on ? 1 : 0;
  }

  set effort(levels: number[]) {
    // An exercise may name fewer than four muscles.
    uniforms.effort.value.fromArray([...levels, 0, 0, 0].slice(0, 4));
  }

  pose(setting: number, amount: number) {
    // The person is computed on the processor: nothing to redo while nothing moves.
    const key = `${setting.toFixed(5)} ${amount.toFixed(5)} ${this.person.bare}`;
    if (key === this.posed) return;
    this.posed = key;
    this.joints = this.person.pose(this.rig.mix(setting, amount));
    this.rig.move(this.groups, setting, amount, this.joints, this.pack.meta);
    for (const { from, to, mesh } of this.links) stretch(mesh, this.pointAt(from), this.pointAt(to));
  }

  /** Moves the camera so that the view fits in the part of the picture left free by the panel. */
  look(view: View, freeHeight: number, duration: number) {
    const tan = Math.tan((FIELD_OF_VIEW / 2) * (Math.PI / 180));
    const distance = Math.max(view.width / 2 / (tan * this.camera.aspect), view.height / 2 / (tan * freeHeight));
    const around = (view.around * Math.PI) / 180;
    const above = (view.above * Math.PI) / 180;
    const target = new THREE.Vector3(...view.target);
    const position = new THREE.Vector3(Math.sin(around) * Math.cos(above), Math.sin(above), Math.cos(around) * Math.cos(above)).multiplyScalar(distance).add(target);
    if (duration) {
      this.flight = { from: this.camera.position.clone(), fromTarget: this.controls.target.clone(), to: position, toTarget: target, start: performance.now(), duration };
      return;
    }
    this.flight = null;
    this.camera.position.copy(position);
    this.controls.target.copy(target);
    this.controls.update();
  }

  resize(width: number, height: number, panelHeight: number) {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.setViewOffset(width, height, 0, panelHeight / 2, width, height);
    this.camera.updateProjectionMatrix();
  }

  render(now: number) {
    const elapsed = Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    if (this.flight) this.fly(this.flight, now);
    this.muscles += (this.musclesGoal - this.muscles) * (1 - Math.exp(-7.5 * elapsed));
    if (Math.abs(this.musclesGoal - this.muscles) < 0.004) this.muscles = this.musclesGoal;
    this.glow += (this.glowGoal - this.glow) * (1 - Math.exp(-6 * elapsed));
    uniforms.muscles.value = this.muscles;
    uniforms.glow.value = this.glow * (0.35 + 0.3 * Math.sin(now / 260));
    this.person.sheen = 1 - this.muscles;
    const bare = this.muscles > 0.02;
    if (this.person.bare !== bare) this.person.bare = bare;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  /** Where a named point is, with the pose shown. */
  pointAt(name: string): Vec3 {
    return pointOf(name, this.joints, this.pack.meta);
  }

  /** Where a point of the scene is on the screen. */
  project(point: Vec3, width: number, height: number): [number, number] {
    const p = new THREE.Vector3(...point).project(this.camera);
    return [(p.x * 0.5 + 0.5) * width, (-p.y * 0.5 + 0.5) * height];
  }

  private fly(flight: Flight, now: number) {
    const k = ease(Math.min(1, (now - flight.start) / flight.duration));
    const a = new THREE.Spherical().setFromVector3(flight.from.clone().sub(flight.fromTarget));
    const b = new THREE.Spherical().setFromVector3(flight.to.clone().sub(flight.toTarget));
    // The short way round.
    const turn = b.theta - a.theta - Math.PI * 2 * Math.round((b.theta - a.theta) / (Math.PI * 2));
    this.controls.target.lerpVectors(flight.fromTarget, flight.toTarget, k);
    this.camera.position
      .setFromSpherical(new THREE.Spherical(a.radius + (b.radius - a.radius) * k, a.phi + (b.phi - a.phi) * k, a.theta + turn * k))
      .add(this.controls.target);
    if (k >= 1) this.flight = null;
  }

  private picture<Meta>(pack: Pack<Meta>, name: string, colour: boolean, flip = true): THREE.Texture {
    const texture = new THREE.TextureLoader().load(pack.picture(name));
    texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.flipY = flip;
    texture.anisotropy = 8;
    return texture;
  }

  private addGym() {
    this.scene.background = new THREE.Color(0x343434);
    const [height, width] = this.bodyPack.shape("env") as Vec3;
    const rows = this.bodyPack.array("env");
    const flipped = new Uint16Array(rows.length);
    const row = width * 4;
    for (let y = 0; y < height; y++) flipped.set(rows.subarray((height - 1 - y) * row, (height - y) * row), y * row);
    const light = new THREE.DataTexture(flipped, width, height, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping);
    light.minFilter = light.magFilter = THREE.LinearFilter;
    light.needsUpdate = true;
    const generator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = generator.fromEquirectangular(light).texture;
    this.scene.environmentRotation.y = GYM_YAW;
    this.scene.environmentIntensity = 0.82;
    generator.dispose();

    // The blurred gym stops a little under the horizon: the floor hides the rest.
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(20, 64, 40, 0, Math.PI * 2, 0, (Math.PI * 1240) / 2048),
      new THREE.MeshBasicMaterial({ map: this.picture(this.bodyPack, "back", true), side: THREE.BackSide, toneMapped: false, depthWrite: false }),
    );
    sky.scale.x = -1;
    sky.rotation.y = GYM_YAW + Math.PI + 1.8;
    sky.position.y = 1.25;
    sky.renderOrder = -2;
    this.scene.add(sky);
  }

  private addLights() {
    const key = new THREE.DirectionalLight(0xfff4e9, 2.15);
    key.position.set(2.2, 4.2, 2.6);
    key.target.position.set(0, 0.6, 0.1);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.8, bottom: -1.5, near: 0.5, far: 9 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.012;
    key.shadow.radius = 5;
    const rim = new THREE.DirectionalLight(0xe4ebf5, 1.5);
    rim.position.set(-3, 2.6, -2.6);
    const fill = new THREE.DirectionalLight(0xffe2cc, 0.35);
    fill.position.set(3, 0.8, -1.5);
    this.scene.add(key, key.target, rim, fill);
  }

  private addMachine() {
    const materials = new MachineMaterials();
    this.addParts("machine", materials, this.scene);
    if (this.rig.dumbbells) {
      for (const side of ["dbL", "dbR"]) {
        const dumbbell = new THREE.Group();
        this.addParts("dumbbell", materials, dumbbell);
        this.groups[side] = dumbbell;
        this.scene.add(dumbbell);
      }
    }
    this.addLinks(materials);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), floorMaterial(this.picture(this.pack, "floor", false, false)));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.renderOrder = -1;
    this.scene.add(floor);
  }

  /** Cables and ropes: cylinders one metre long, stretched at each pose; the thick ones have round ends. */
  private addLinks(materials: MachineMaterials) {
    const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    white.needsUpdate = true;
    for (const [from, to, radius, material] of this.pack.meta.grid?.links ?? []) {
      const look = materials.make(material, white);
      const add = (geometry: THREE.BufferGeometry) => {
        geometry.setAttribute("aShadeUv", new THREE.BufferAttribute(new Float32Array(geometry.getAttribute("position").count * 2), 2));
        const mesh = new THREE.Mesh(geometry, look);
        mesh.castShadow = mesh.receiveShadow = true;
        this.scene.add(mesh);
        return mesh;
      };
      this.links.push({ from, to, mesh: add(new THREE.CylinderGeometry(radius, radius, 1, 16, 1, true)) });
      if (radius > 0.008) for (const end of [from, to]) this.links.push({ from: end, to: end, mesh: add(new THREE.SphereGeometry(radius, 16, 12)) });
    }
  }

  /** Parts that move together share a group (`sled`, `back`…), found again by name when posing. */
  private addParts(object: "machine" | "dumbbell", materials: MachineMaterials, parent: THREE.Object3D) {
    const shade = this.picture(this.pack, object, false);
    const groups: Groups = {};
    for (const part of this.pack.meta.parts[object]!) {
      const [group, material] = part.split("|") as [string, string];
      const read = (kind: string) => this.pack.array(`${object}|${part}|${kind}`);
      const position = read("p") as Float32Array;
      const normal = Float32Array.from(read("n"), (n) => n / 127);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(boxMapping(position, normal), 2));
      geometry.setAttribute("aShadeUv", new THREE.BufferAttribute(read("u"), 2));
      geometry.setIndex(new THREE.BufferAttribute(read("i"), 1));
      const mesh = new THREE.Mesh(geometry, materials.make(material, shade));
      mesh.castShadow = mesh.receiveShadow = true;
      if (!groups[group]) {
        groups[group] = new THREE.Group();
        parent.add(groups[group]);
      }
      groups[group].add(mesh);
    }
    if (object === "machine") Object.assign(this.groups, groups);
  }
}

const UP = new THREE.Vector3(0, 1, 0);

function stretch(mesh: THREE.Object3D, from: Vec3, to: Vec3) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const way = b.clone().sub(a);
  const length = way.length();
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  if (length < 1e-6) return;
  mesh.scale.set(1, length, 1);
  mesh.quaternion.setFromUnitVectors(UP, way.divideScalar(length));
}

/** Texture coordinates for the relief of the materials, taken from the side each face looks at. */
function boxMapping(position: Float32Array, normal: Float32Array): Float32Array {
  const uv = new Float32Array((position.length / 3) * 2);
  for (let i = 0; i < uv.length / 2; i++) {
    const [nx, ny, nz] = [0, 1, 2].map((k) => Math.abs(normal[i * 3 + k]!)) as Vec3;
    const [x, y, z] = [0, 1, 2].map((k) => position[i * 3 + k]!) as Vec3;
    uv[i * 2] = (nx > ny && nx > nz ? z : x) * 4;
    uv[i * 2 + 1] = (ny > nx && ny > nz ? z : y) * 4;
  }
  return uv;
}
