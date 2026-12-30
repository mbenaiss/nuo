import * as THREE from "three";

/** Values the shaders read, changed at each frame by the stage. */
export const uniforms = {
  /** 0 = the person as in the gym, 1 = the muscle view. */
  muscles: { value: 0 },
  /** Effort of the four painted muscles, 0 to 1. */
  effort: { value: new THREE.Vector4() },
  /** Pulse of the parts one adjusts (orange). */
  glow: { value: 0 },
};

type Draw = (context: CanvasRenderingContext2D, size: number) => void;

function drawn(size: number, repeat: number, draw: Draw): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 8;
  return texture;
}

/** Spots of random greys that repeat without a seam, for the relief of paint, vinyl and skin. */
const grain = (spots: number, low: number, high: number, radius: number, repeat: number) =>
  drawn(256, repeat, (g, size) => {
    const middle = Math.floor((low + high) / 2);
    g.fillStyle = `rgb(${middle},${middle},${middle})`;
    g.fillRect(0, 0, size, size);
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < spots; i++) {
      const grey = Math.floor(low + random() * (high - low));
      const r = radius * (0.5 + random());
      const x = random() * size;
      const y = random() * size;
      g.fillStyle = `rgba(${grey},${grey},${grey},.55)`;
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          g.beginPath();
          g.arc(x + dx, y + dy, r, 0, 7);
          g.fill();
        }
      }
    }
  });

export const skinRelief = () => grain(5000, 90, 160, 1.5, 26);

const studs: Draw = (g, size) => {
  g.fillStyle = "#555";
  g.fillRect(0, 0, size, size);
  g.fillStyle = "#ccc";
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      g.beginPath();
      g.arc(x * 32 + 16, y * 32 + 16, 9, 0, 7);
      g.fill();
    }
  }
};

const knurling: Draw = (g, size) => {
  g.fillStyle = "#888";
  g.fillRect(0, 0, size, size);
  g.strokeStyle = "#222";
  g.lineWidth = 3;
  for (let i = -size; i < size * 2; i += 8) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + size, size);
    g.moveTo(i + size, 0);
    g.lineTo(i, size);
    g.stroke();
  }
};

/** Skin and cloth: the shade computed for each pose, and the muscle view (muscles lit on a grey body in dark shorts). */
export function personMaterial<M extends THREE.MeshStandardMaterial>(material: M, kind: "skin" | "cloth"): M {
  const skin = kind === "skin";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uMuscles: uniforms.muscles, uEffort: uniforms.effort });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute float aShade; attribute vec4 aMask; attribute float aFibre; attribute float aHeight;
varying float vShade; varying vec4 vMask; varying float vFibre; varying float vHeight;`,
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvShade = aShade; vMask = aMask; vFibre = aFibre; vHeight = aHeight;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying float vShade; varying vec4 vMask; varying float vFibre; varying float vHeight;
uniform float uMuscles; uniform vec4 uEffort;
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float noise1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash1(i), hash1(i + 1.), f); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float light = dot(diffuseColor.rgb, vec3(.3, .6, .1));
vec4 mask = smoothstep(vec4(.36), vec4(.56), vMask);
float fibre = .50 + .55 * noise1(vFibre * 5.) + .30 * (noise1(vFibre * 17.) - .5);
vec4 lit = mask * uEffort;
float effort = max(max(lit.x, lit.y), max(lit.z, lit.w));
float muscle = max(max(mask.x, mask.y), max(mask.z, mask.w));
vec3 calm = ${skin ? "vec3(.27, .262, .26) * (.55 + .75 * light)" : "vec3(.035, .036, .042)"};
vec3 flesh = mix(mix(vec3(.23, .085, .065), vec3(.50, .075, .03), smoothstep(.15, .58, effort)), vec3(.95, .115, .008), smoothstep(.55, 1., effort));
vec3 shown = mix(calm, flesh * fibre, muscle * ${skin ? "1." : ".75"} * step(.001, effort));
diffuseColor.rgb = mix(diffuseColor.rgb, shown, uMuscles);
${
  skin
    ? `float shorts = smoothstep(.030, .034, vHeight) * (1. - smoothstep(.218, .222, vHeight));
vec3 dark = vec3(.022, .023, .027) + flesh * fibre * muscle * .42 * smoothstep(.1, .5, effort);
diffuseColor.rgb = mix(diffuseColor.rgb, dark, shorts * step(.001, uMuscles));`
    : ""
}`,
      )
      .replace(
        "#include <aomap_fragment>",
        `vec3 shade = pow(vec3(vShade), ${skin ? "mix(vec3(.86, 1.12, 1.22), vec3(1.1), uMuscles)" : "vec3(1.15)"});
reflectedLight.indirectDiffuse *= shade;
reflectedLight.indirectSpecular *= vShade * vShade;
reflectedLight.directDiffuse *= mix(vec3(1.), shade, .55);
reflectedLight.directSpecular *= mix(1., vShade, .7);
totalEmissiveRadiance += vec3(1., .16, .02) * effort * effort * muscle * uMuscles * .22 * fibre;`,
      );
  };
  // Two versions of the same three.js material: without a key, the first one compiled would serve both.
  material.customProgramCacheKey = () => `person-${kind}`;
  return material;
}

/** Paint, vinyl, metal and rubber of the machines, made once for the page. */
export class MachineMaterials {
  private readonly paint = grain(2600, 105, 150, 2.2, 1);
  private readonly leather = grain(2200, 70, 175, 4.2, 3);
  private readonly studs = drawn(128, 2, studs);
  private readonly knurling = drawn(64, 6, knurling);

  private readonly looks: Record<string, THREE.MeshPhysicalMaterialParameters> = {
    frame: { color: 0x55575b, metalness: 0.55, roughness: 0.42, bumpMap: this.paint, bumpScale: 0.25 },
    shell: { color: 0x34353a, metalness: 0.1, roughness: 0.5, bumpMap: this.paint, bumpScale: 0.5 },
    dark: { color: 0x1c1d20, metalness: 0.1, roughness: 0.38 },
    vinyl: { color: 0x26262a, metalness: 0, roughness: 0.5, bumpMap: this.leather, bumpScale: 0.7, clearcoat: 0.18, clearcoatRoughness: 0.45 },
    rubber: { color: 0x1b1b1e, metalness: 0, roughness: 0.85 },
    grip: { color: 0x222327, metalness: 0, roughness: 0.78, bumpMap: this.studs, bumpScale: 2.2 },
    chrome: { color: 0xe6e8ea, metalness: 1, roughness: 0.09 },
    steel: { color: 0xb4b7bb, metalness: 1, roughness: 0.28 },
    silver: { color: 0xa3a6aa, metalness: 0.85, roughness: 0.34 },
    plate: { color: 0x43454a, metalness: 0.75, roughness: 0.36 },
    hole: { color: 0x040404, metalness: 0, roughness: 0.9 },
    urethane: { color: 0x1e1e21, metalness: 0, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.4 },
    knurl: { color: 0xbfc2c6, metalness: 1, roughness: 0.36, bumpMap: this.knurling, bumpScale: 1.4 },
    /** Everything one adjusts is orange. */
    accent: { color: 0xff5a17, metalness: 0, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.25 },
  };

  make(name: string, shade: THREE.Texture): THREE.Material {
    const look = this.looks[name];
    if (!look) throw new Error(`material ${name} is unknown`);
    const material = new THREE.MeshPhysicalMaterial(look);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.tShade = { value: shade };
      shader.uniforms.uGlow = name === "accent" ? uniforms.glow : { value: 0 };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 aShadeUv; varying vec2 vShadeUv;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvShadeUv = aShadeUv;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D tShade; uniform float uGlow; varying vec2 vShadeUv;")
        .replace(
          "vec3 outgoingLight =",
          `float shade = texture2D(tShade, vShadeUv).r;
reflectedLight.indirectDiffuse *= shade;
reflectedLight.indirectSpecular *= mix(shade, 1., metalness * .35);
reflectedLight.directDiffuse *= mix(1., shade, .4);
totalEmissiveRadiance += vec3(1., .27, .04) * uGlow;
vec3 outgoingLight =`,
        );
    };
    material.customProgramCacheKey = () => `machine-${name}`;
    return material;
  }
}

/** Rubber tiles that fade into the picture of the gym, with the shade computed under the machine and live shadows. */
export function floorMaterial(shade: THREE.Texture): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    lights: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, { tShade: { value: null } }]),
    vertexShader: `varying vec3 vWorld;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  vec4 worldPosition = modelMatrix * vec4(position, 1.);
  vWorld = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  #include <shadowmap_vertex>
}`,
    fragmentShader: `varying vec3 vWorld;
uniform sampler2D tShade;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
float hash2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() {
  vec2 p = vWorld.xz;
  float r = length(p);
  vec2 u = p / 4.4 + .5;
  float shade = 1.;
  if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) shade = texture2D(tShade, u).r;
  shade = mix(shade, 1., smoothstep(1.8, 2.2, max(abs(p.x), abs(p.y))));
  float sun = getShadowMask();
  float speck = step(.965, hash2(floor(p * 260.))) * (1. - smoothstep(1., 3.6, distance(cameraPosition, vWorld) / 1.6));
  vec2 tile = abs(fract(p + .5) - .5);
  float seam = 1. - smoothstep(.001, .006, min(tile.x, tile.y));
  vec3 rubber = vec3(.082, .083, .090) + vec3(.10, .10, .11) * speck * .6 + .012 * hash2(floor(p * 700.));
  rubber *= 1. - .5 * seam;
  vec3 light = vec3(1.05) * shade + vec3(1.25, 1.18, 1.08) * sun * mix(.4, 1., shade) * .75;
  gl_FragColor = vec4(rubber * light * (.80 - .35 * smoothstep(.0, 3.4, r)), 1. - smoothstep(1.5, 4.6, r));
  #include <colorspace_fragment>
}`,
  });
  material.uniforms.tShade!.value = shade;
  return material;
}
