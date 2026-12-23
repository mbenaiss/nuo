import * as THREE from "three";
import type { Place } from "../data";
import { canvas, plastic, random, woodTexture } from "./shapes";

/** Where the user tries a part: a table by a window, or a kitchen counter. `z` is its top, `around` what must stay clear. */
export function room(z: number, around: THREE.Box3, table: boolean, where: Place): THREE.Group {
  const g = new THREE.Group();
  const shade = (o: THREE.Object3D) => {
    o.traverse((x) => {
      if (x instanceof THREE.Mesh) x.castShadow = x.receiveShadow = true;
    });
    return o;
  };
  const [left, right, back] = [around.min.x, around.max.x, around.max.y];
  if (table) {
    const map = woodTexture().clone();
    map.repeat.set(3.4, 2.4);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1500, 1000, 30), new THREE.MeshStandardMaterial({ map, roughness: 0.55 }));
    top.position.set((left + right) / 2, back - 180, z - 15);
    top.receiveShadow = true;
    g.add(top);
  }
  const on = (o: THREE.Object3D, x: number, y: number) => {
    o.position.set(x, y, z);
    g.add(shade(o));
  };
  if (table && where === "kitchen") {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1500, 700), new THREE.MeshStandardMaterial({ map: tiles(), roughness: 0.28 }));
    wall.rotation.x = Math.PI / 2;
    wall.position.set((left + right) / 2, back + 235, z + 350);
    wall.receiveShadow = true;
    g.add(wall);
    on(mug(), left - 80, back - 20);
    on(spoons(), right + 95, back + 120);
    on(pot(), right + 250, back + 60);
    on(plant(), left - 190, back + 120);
    on(lemons(), right + 95, around.min.y + 25);
  } else if (table) {
    on(mug(), left - 85, around.max.y - 10);
    on(plant(), left - 150, back + 130);
    on(books(), right + 150, back + 90);
    on(pencil(), right + 85, around.min.y + 20);
  }
  return g;
}

/** A garden seen out of focus through a window, all around. */
export function backdrop(): THREE.Texture {
  const r = random(11);
  const texture = canvas(1024, 512, (g) => {
    g.fillStyle = "#e9efe6";
    g.fillRect(0, 0, 1024, 512);
    const spot = (x: number, y: number, size: number, color: string) => {
      const s = g.createRadialGradient(x, y, 0, x, y, size);
      s.addColorStop(0, color);
      s.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
      g.fillStyle = s;
      g.fillRect(x - size, y - size, size * 2, size * 2);
    };
    for (let i = 0; i < 160; i++) spot(r() * 1024, 60 + r() * 190, 25 + r() * 60, `hsla(${80 + r() * 45}, 42%, ${58 + r() * 26}%, 0.55)`);
    for (let i = 0; i < 26; i++) spot(r() * 1024, 40 + r() * 130, 12 + r() * 26, "rgba(255,255,240,0.6)");
    // The wall under the window, then the frame.
    const wall = g.createLinearGradient(0, 250, 0, 300);
    wall.addColorStop(0, "rgba(240,235,226,0)");
    wall.addColorStop(0.5, "rgba(240,235,226,1)");
    g.fillStyle = wall;
    g.fillRect(0, 250, 1024, 262);
    for (let x = 40; x < 1024; x += 128) {
      const bar = g.createLinearGradient(x - 11, 0, x + 11, 0);
      bar.addColorStop(0, "rgba(255,255,255,0)");
      bar.addColorStop(0.3, "rgba(252,252,250,.95)");
      bar.addColorStop(0.7, "rgba(238,238,234,.95)");
      bar.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = bar;
      g.fillRect(x - 11, 0, 22, 276);
    }
  });
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

const lathe = (points: [number, number][], material: THREE.Material, turns = 64) => {
  const m = new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), turns), material);
  m.rotation.x = Math.PI / 2;
  return m;
};

function mug(): THREE.Object3D {
  const g = new THREE.Group();
  const glaze = new THREE.MeshStandardMaterial({ color: 0x3f7fbf, roughness: 0.25, side: THREE.DoubleSide });
  g.add(lathe([[0, 0], [34, 0], [38, 3], [40, 12], [40, 92], [39, 94], [37, 92], [36, 10], [0, 8]], glaze));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(24, 5.5, 16, 40, Math.PI * 1.15), glaze);
  handle.rotation.set(Math.PI / 2, -Math.PI * 0.575, 0);
  handle.position.set(-38, 0, 48);
  g.add(handle);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(36.5, 48), new THREE.MeshStandardMaterial({ color: 0x3a2114, roughness: 0.2 }));
  coffee.position.z = 80;
  g.add(coffee);
  return g;
}

function plant(): THREE.Object3D {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [38, 0], [50, 82], [46, 82], [44, 70], [0, 70]], new THREE.MeshStandardMaterial({ color: 0xf1eee8, roughness: 0.5, side: THREE.DoubleSide })));
  const r = random(5);
  const leaf = new THREE.PlaneGeometry(46, 130, 6, 10);
  const p = leaf.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 130 + 0.5;
    const x = p.getX(i) * Math.sin(Math.PI * Math.pow(t, 0.7)) * 0.95;
    p.setXYZ(i, x, t * 130 * (1 - 0.25 * t), t * t * 62 + Math.abs(x) * 0.35);
  }
  leaf.computeVertexNormals();
  for (let i = 0; i < 26; i++) {
    const green = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.29 + r() * 0.05, 0.42, 0.24 + r() * 0.14), roughness: 0.55, side: THREE.DoubleSide });
    const l = new THREE.Mesh(leaf, green);
    const size = 0.65 + r() * 0.55;
    l.scale.setScalar(size);
    const turn = new THREE.Group();
    turn.rotation.z = i * 2.4 + r();
    l.rotation.x = Math.PI / 2 - 0.15 - r() * 0.75;
    turn.add(l);
    turn.position.z = 70 + r() * 25;
    g.add(turn);
  }
  return g;
}

function books(): THREE.Object3D {
  const g = new THREE.Group();
  let z = 0;
  const pages = new THREE.MeshStandardMaterial({ color: 0xf3ead9, roughness: 0.9 });
  for (const [w, d, h, color, turn] of [[210, 150, 30, "#27456e", 0.05], [200, 140, 20, "#e9e4d8", -0.06], [205, 145, 26, "#d9912f", 0.09], [180, 130, 24, "#a5392c", -0.03]] as const) {
    const book = new THREE.Group();
    const cover = plastic(color);
    for (const y of [1.5, h - 1.5]) book.add(place(new THREE.Mesh(new THREE.BoxGeometry(w, d, 3), cover), 0, 0, y));
    book.add(place(new THREE.Mesh(new THREE.BoxGeometry(w, 3, h), cover), 0, -d / 2 + 1.5, h / 2));
    book.add(place(new THREE.Mesh(new THREE.BoxGeometry(w - 8, d - 8, h - 6), pages), 0, 2, h / 2));
    book.rotation.z = turn;
    book.position.z = z;
    z += h;
    g.add(book);
  }
  return g;
}

function pencil(): THREE.Object3D {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 130, 6), plastic("#e0a11d"));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(3.6, 14, 6), plastic("#e8cfa4"));
  tip.position.y = 72;
  g.add(body, tip);
  g.rotation.z = -1.1;
  body.position.z = tip.position.z = 3.2;
  return g;
}

function tiles(): THREE.CanvasTexture {
  const r = random(3);
  const map = canvas(1024, 512, (g) => {
    g.fillStyle = "#cfcdc6";
    g.fillRect(0, 0, 1024, 512);
    for (let row = 0; row < 8; row++) {
      for (let k = -1; k < 8; k++) {
        const x = k * 128 + (row % 2) * 64;
        g.fillStyle = `hsl(${150 + r() * 25} ${12 + r() * 8}% ${92 + r() * 5}%)`;
        g.beginPath();
        g.roundRect(x + 2, row * 64 + 2, 124, 60, 5);
        g.fill();
        g.fillStyle = "rgba(255,255,255,.35)";
        g.fillRect(x + 8, row * 64 + 5, 112, 3);
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 1.4);
  return map;
}

function pot(): THREE.Object3D {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3c6ca, roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide });
  g.add(lathe([[0, 0], [92, 0], [100, 8], [100, 118], [104, 121], [97, 121], [97, 10], [0, 8]], steel));
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(22, 5, 14, 30, Math.PI), steel);
    handle.rotation.z = (-side * Math.PI) / 2;
    handle.position.set(side * 99, 0, 95);
    g.add(handle);
  }
  return g;
}

function spoons(): THREE.Object3D {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [40, 0], [44, 5], [44, 118], [40, 118], [40, 8], [0, 8]], new THREE.MeshStandardMaterial({ color: 0xe9e3d6, roughness: 0.4, side: THREE.DoubleSide })));
  const wood = plastic("#a9713f");
  for (const [turn, lean, long] of [[0.3, 0.16, 235], [2.2, 0.2, 215], [4.1, 0.14, 250]] as const) {
    const spoon = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CapsuleGeometry(4.5, long, 6, 14), wood);
    stick.rotation.x = Math.PI / 2;
    stick.position.z = long / 2 + 10;
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(20, 28, 18), wood);
    bowl.scale.set(1, 0.32, 1.5);
    bowl.position.z = long + 25;
    spoon.add(stick, bowl);
    spoon.rotation.set(Math.sin(turn) * lean, Math.cos(turn) * lean, 0);
    g.add(spoon);
  }
  return g;
}

function lemons(): THREE.Object3D {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xf2c51d, roughness: 0.45 });
  for (const [x, y, turn] of [[0, 0, 0.4], [58, 22, 2]] as const) {
    const lemon = lathe([[0, -40], [5, -38], [8, -33], [20, -24], [27, -9], [28, 4], [22, 21], [10, 31], [5, 36], [0, 38]], skin, 36);
    const lying = new THREE.Group();
    lemon.rotation.x = 0;
    lying.add(lemon);
    lying.rotation.z = turn;
    lying.position.set(x, y, 28);
    g.add(lying);
  }
  return g;
}

const place = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => {
  o.position.set(x, y, z);
  return o;
};
