import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

/** Draws a scene in the light of a real room: soft shadows from its windows and lamps, a lens that focuses. */

/** The light of a room as the page carries it: 512×256, the logarithm of what a camera measured (assets/README.md). */
export interface RoomLight {
  texture: THREE.DataTexture;
  pixels: Float32Array;
}

const [WIDE, HIGH] = [512, 256];
/** Lights cast at a time, and how many times over once nothing moves. */
const LIGHTS = 4;
export const PASSES = 64;

export function readLight(image: HTMLImageElement): RoomLight {
  const c = Object.assign(document.createElement("canvas"), { width: WIDE, height: HIGH });
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(image, 0, 0);
  const from = g.getImageData(0, 0, WIDE, HIGH).data;
  const pixels = new Float32Array(WIDE * HIGH * 4);
  const value = Float32Array.from({ length: 256 }, (_, v) => (v ? 2 ** ((v / 255) * 20 - 8) : 0));
  for (let y = 0; y < HIGH; y++) {
    for (let x = 0; x < WIDE; x++) {
      const [i, o] = [(y * WIDE + x) * 4, ((HIGH - 1 - y) * WIDE + x) * 4];
      for (let k = 0; k < 3; k++) pixels[o + k] = value[from[i + k]!]!;
      pixels[o + 3] = 1;
    }
  }
  const texture = new THREE.DataTexture(pixels, WIDE, HIGH, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, pixels };
}

/** Halton: spread out whatever the number of draws. */
const spread = (i: number, base: number) => {
  let [f, r] = [1, 0];
  for (; i > 0; i = Math.floor(i / base)) r += (f /= base) * (i % base);
  return r;
};

/** Shared by every material of the studio. */
const bounce = { value: new THREE.Color(0, 0, 0) };
const around = { value: new THREE.Color(0, 0, 0) };

/** How a printed part shows its layers: the way they pile up, in the part's own millimetres. */
export interface Layers {
  axis: [number, number, number];
}

/**
 * Lit by the studio: what comes from the room is cast light by light, with its shadows; only mirrors read the
 * whole room at once. `layers` adds the fine lines of a print.
 */
export function lit<M extends THREE.MeshStandardMaterial>(material: M, layers?: Layers): M {
  const axis = { value: new THREE.Vector3(...(layers?.axis ?? [0, 0, 1])).normalize() };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { nuoBounce: bounce, nuoAround: around, nuoAxis: axis });
    if (layers) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform vec3 nuoAxis;\nvarying vec3 nuoAt;\nvarying vec3 nuoOut;\nvarying vec3 nuoUp;\nvarying vec3 nuoSide;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          nuoAt = position;
          nuoOut = normal;
          nuoUp = normalMatrix * nuoAxis;
          vec3 other = abs(nuoAxis.x) > 0.7 ? vec3(0., 1., 1.) : abs(nuoAxis.y) > 0.7 ? vec3(1., 0., 1.) : vec3(1., 1., 0.);
          nuoSide = normalMatrix * normalize(cross(nuoAxis, other));`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform vec3 nuoAxis;
          varying vec3 nuoAt; varying vec3 nuoOut; varying vec3 nuoUp; varying vec3 nuoSide;
          float nuoHash(float n) { return fract(sin(n * 91.345) * 47453.545); }
          float nuoNoise(float x) { float i = floor(x), f = fract(x); return mix(nuoHash(i), nuoHash(i + 1.), f * f * (3. - 2. * f)) - .5; }`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          {
            float high = dot(nuoAt, nuoAxis), flatness = abs(dot(normalize(nuoOut), nuoAxis));
            float layer = high / 0.2, seen = 1. - smoothstep(.3, .9, fwidth(layer));
            float wall = 1. - smoothstep(.55, .95, flatness);
            float tilt = sin(layer * 6.2832) * .34 * seen + (nuoHash(floor(layer)) - .5) * .12 * seen;
            tilt += nuoNoise(high / .9) * .05 + nuoNoise(high / 3.7) * .03;
            normal = normalize(normal + normalize(nuoUp) * tilt * wall);
            vec3 other = abs(nuoAxis.x) > .7 ? vec3(0., 1., 1.) : abs(nuoAxis.y) > .7 ? vec3(1., 0., 1.) : vec3(1., 1., 0.);
            float line = dot(nuoAt, normalize(cross(nuoAxis, other))) / .42;
            normal = normalize(normal + normalize(nuoSide) * (1. - wall) * (sin(line * 6.2832) * .16 * (1. - smoothstep(.3, .9, fwidth(line))) + nuoNoise(line * .37) * .025));
          }`);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 nuoBounce;\nuniform vec3 nuoAround;")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        {
          float rough = smoothstep(.28, .46, material.roughness);
          float under = .5 - .5 * inverseTransformDirection(normal, viewMatrix).z;
          reflectedLight.indirectDiffuse = material.diffuseColor * RECIPROCAL_PI * (nuoBounce * under + nuoAround);
          reflectedLight.directSpecular *= rough;
          reflectedLight.indirectSpecular *= 1. - rough * .85;
          #ifdef USE_CLEARCOAT
            clearcoatSpecularDirect *= 0.;
          #endif
        }`);
  };
  material.customProgramCacheKey = () => (layers ? "nuo-layers" : "nuo");
  return material;
}

/** A scene in the studio's light. */
export interface Stage {
  /** Something moved: one quick picture. */
  move(scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number): void;
  /** Nothing moves: a little more light, until the picture is done. */
  settle(scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number): void;
}

export interface Studio {
  /** `table`: nothing shines from under it, and its color tints what comes back up. */
  stage(scene: THREE.Scene, around3d: { center: THREE.Vector3; reach: number }, table?: THREE.Color): Stage;
  resize(): void;
}

export function studio(renderer: THREE.WebGLRenderer, light: RoomLight, exposure: number): Studio {
  const precise = renderer.extensions.has("EXT_color_buffer_float");
  const target = (type: THREE.TextureDataType, samples = 0) => new THREE.WebGLRenderTarget(1, 1, { type, samples, depthBuffer: samples >= 0 });
  const quick = target(THREE.HalfFloatType, 4);
  const one = target(THREE.HalfFloatType);
  let [sum, spare] = [target(precise ? THREE.FloatType : THREE.HalfFloatType), target(precise ? THREE.FloatType : THREE.HalfFloatType)];
  for (const t of [sum, spare]) t.texture.minFilter = t.texture.magFilter = THREE.NearestFilter;
  const flatVertex = "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }";
  const add = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { before: { value: null }, now: { value: null }, share: { value: 1 } },
    vertexShader: flatVertex,
    fragmentShader: "varying vec2 at; uniform sampler2D before, now; uniform float share; void main() { gl_FragColor = vec4(mix(texture2D(before, at).rgb, min(texture2D(now, at).rgb, vec3(24.)), share), 1.); }",
    depthTest: false, depthWrite: false,
  }));
  const develop = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { first: { value: null }, last: { value: null }, share: { value: 0 }, exposure: { value: exposure } },
    vertexShader: flatVertex,
    fragmentShader: `varying vec2 at; uniform sampler2D first, last; uniform float share, exposure;
      void main() {
        vec2 c = at - .5;
        vec3 v = mix(texture2D(first, at).rgb, texture2D(last, at).rgb, share) * exposure * (1. - .32 * dot(c, c));
        gl_FragColor = vec4(v, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
      }`,
    depthTest: false, depthWrite: false,
  }));

  const size = new THREE.Vector2();
  const lens = new THREE.PerspectiveCamera();

  function resize() {
    renderer.getDrawingBufferSize(size);
    for (const t of [quick, one, sum, spare]) t.setSize(size.x, size.y);
  }

  const show = (share: number) => {
    const u = (develop.material as THREE.ShaderMaterial).uniforms;
    u.first!.value = quick.texture;
    u.last!.value = sum.texture;
    u.share!.value = share;
    renderer.setRenderTarget(null);
    develop.render(renderer);
  };

  const stage: Studio["stage"] = (scene, around3d, table) => {
    // MARK: Where the light comes from

    const { pixels } = light;
    const share = new Float32Array(WIDE * HIGH + 1);
    const whole = new THREE.Color(0, 0, 0);
    const flat = new THREE.Color(0, 0, 0);
    for (let y = 0; y < HIGH; y++) {
      const up = Math.sin(((y + 0.5) / HIGH - 0.5) * Math.PI);
      const angle = Math.sqrt(1 - up * up) * (Math.PI / HIGH) * ((2 * Math.PI) / WIDE);
      for (let x = 0; x < WIDE; x++) {
        const i = y * WIDE + x;
        const p = [pixels[i * 4]!, pixels[i * 4 + 1]!, pixels[i * 4 + 2]!] as const;
        const counts = table && up < 0 ? 0 : angle * (0.35 + 0.65 * Math.max(0, up));
        share[i + 1] = share[i]! + (0.3 * p[0] + 0.6 * p[1] + 0.1 * p[2]) * counts;
        whole.r += p[0] * angle, whole.g += p[1] * angle, whole.b += p[2] * angle;
        const down = angle * Math.max(0, up);
        flat.r += p[0] * down, flat.g += p[1] * down, flat.b += p[2] * down;
      }
    }
    const total = share[share.length - 1]!;
    const up = table ? flat.clone().multiply(table).multiplyScalar(0.5) : new THREE.Color(0, 0, 0);
    whole.multiplyScalar(0.035);

    const lights = Array.from({ length: LIGHTS }, () => {
      const l = new THREE.DirectionalLight(0xffffff, 1);
      l.castShadow = true;
      l.shadow.mapSize.set(1024, 1024);
      l.target.position.copy(around3d.center);
      const r = around3d.reach;
      Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 8 });
      scene.add(l, l.target);
      return l;
    });

    /** One light where the room is bright: the brighter a spot, the more often it is drawn. */
    function cast(l: THREE.DirectionalLight, u: number, a: number, b: number) {
      let [low, high] = [0, WIDE * HIGH - 1];
      while (low < high) {
        const m = (low + high) >> 1;
        if (share[m + 1]! < u * total) low = m + 1;
        else high = m;
      }
      const [x, y] = [low % WIDE, Math.floor(low / WIDE)];
      const turn = ((x + a) / WIDE - 0.5) * 2 * Math.PI;
      const rise = ((y + b) / HIGH - 0.5) * Math.PI;
      // The room is measured with Y up, the parts are drawn with Z up.
      l.position.set(Math.cos(rise) * Math.cos(turn), -Math.cos(rise) * Math.sin(turn), Math.sin(rise)).multiplyScalar(around3d.reach * 4).add(around3d.center);
      const angle = Math.cos(rise) * (Math.PI / HIGH) * ((2 * Math.PI) / WIDE);
      const chance = (share[low + 1]! - share[low]!) / total;
      l.color.fromArray(pixels, low * 4).multiplyScalar(angle / Math.max(chance, 1e-12) / LIGHTS);
    }

    let count = 0;
    return {
      move(s, camera) {
        count = 0;
        bounce.value.copy(up);
        around.value.copy(whole);
        // Always the same few, so that shadows do not dance.
        lights.forEach((l, i) => {
          l.shadow.radius = 9;
          l.shadow.normalBias = 1.4;
          cast(l, (i + 0.5) / LIGHTS, 0.5, 0.5);
        });
        renderer.setRenderTarget(quick);
        renderer.render(s, camera);
        show(0);
      },
      settle(s, camera, focus) {
        if (count >= PASSES) return;
        const n = ++count;
        lights.forEach((l, i) => {
          l.shadow.radius = 1;
          l.shadow.normalBias = 0.35;
          const k = (n - 1) * LIGHTS + i + 1;
          cast(l, (i + spread(n, 2)) / LIGHTS, spread(k, 3), spread(k, 5));
        });
        lens.copy(camera, false);
        const p = lens.projectionMatrix.elements;
        const [turn, wide] = [n * 2.399963, Math.sqrt((n - 0.5) / PASSES) * focus * 0.0055];
        const [dx, dy] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
        // Moving the eye while what it looks at stays put: the rest goes out of focus.
        p[8]! += -(p[0]! * dx) / focus + ((spread(n, 2) - 0.5) * 2) / size.x;
        p[9]! += -(p[5]! * dy) / focus + ((spread(n, 3) - 0.5) * 2) / size.y;
        lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
        lens.matrixAutoUpdate = false;
        lens.matrixWorldAutoUpdate = false;
        lens.matrixWorld.copy(camera.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(dx, dy, 0));
        lens.matrixWorldInverse.copy(lens.matrixWorld).invert();
        renderer.setRenderTarget(one);
        renderer.render(s, lens);
        const u = (add.material as THREE.ShaderMaterial).uniforms;
        u.before!.value = sum.texture;
        u.now!.value = one.texture;
        u.share!.value = 1 / n;
        renderer.setRenderTarget(spare);
        add.render(renderer);
        [sum, spare] = [spare, sum];
        show(Math.min(1, n / 14));
      },
    };
  };
  return { stage, resize };
}
