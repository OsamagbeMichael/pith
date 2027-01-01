import * as THREE from "three";
import { crown, type Dust, halfShell, kernel, leaf, orangeDust, pomegranateDust, seed, seedSpots, segment, SEGMENTS, Strip, uncurl, walnutDust } from "./fruit";
import type { Slug } from "./menu";

// Each fruit puts its solid parts in a group and knows how to open them. Black outside, pale pith, glass heart.
export type Solid = {
  group: THREE.Group; dust: Dust;
  /** o: how open, 0 to 1. point: where the pointer is, in the fruit's own space, with the direction you are looking. */
  update(o: number, t: number, dt: number, point: THREE.Vector3 | null, look: THREE.Vector3): void;
  /** Size once open. */ size: number;
  /** Refuses to open until pulled far enough, then goes all at once. */ snaps?: boolean;
  /** Turns to face you when open. */ faces?: boolean;
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), C = (c: string) => new THREE.Color(c);

function canvas(draw: (g: CanvasRenderingContext2D) => void) { const c = document.createElement("canvas"); c.width = c.height = 512; draw(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
const pores = (count: number, size: number) => canvas((g) => {
  g.fillStyle = "#fff"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < count; i++) { const a = ((i * 0.618034) % 1) * 512, b = ((i * 0.381966 * 1.7 + Math.random() * 0.03) % 1) * 512, r = size + Math.random() * size * 0.8; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { const q = g.createRadialGradient(a + ox, b + oy, 0, a + ox, b + oy, r); q.addColorStop(0, "rgba(0,0,0,.95)"); q.addColorStop(0.55, "rgba(0,0,0,.5)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(a + ox - r, b + oy - r, r * 2, r * 2); } }
});
const felt = () => canvas((g) => {
  g.fillStyle = "#888"; g.fillRect(0, 0, 512, 512); g.lineCap = "round";
  for (let i = 0; i < 2600; i++) { const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.283, l = 8 + Math.random() * 26; g.strokeStyle = `rgba(${Math.random() < 0.5 ? "255,255,255" : "0,0,0"},.07)`; g.lineWidth = 2 + Math.random() * 7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.8) * l * 1.6, y + Math.sin(a + 0.8) * l * 1.6); g.stroke(); }
});
const black = (o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color: "#0b0908", roughness: 0.26, clearcoat: 0.75, clearcoatRoughness: 0.16, alphaHash: true, ...o });
const pale = (o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color: "#fff1dd", roughness: 0.85, sheen: 0.6, sheenColor: C("#ffc9a0"), alphaHash: true, ...o });
const glass = (tint: string, glow: string, o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ roughness: 0.03, transmission: 1, ior: 1.42, thickness: 0.9, attenuationColor: C(tint), attenuationDistance: 0.85, dispersion: 3, emissive: C(glow), emissiveIntensity: 0.05, envMapIntensity: 1.25, clearcoat: 1, clearcoatRoughness: 0.02, ...o });

/** Peel in strips that fold back from the top. Whatever sits on top rides away on the first strip. */
function peel(group: THREE.Group, n: number, mats: THREE.Material[], flat: number, thick?: number, wander?: (t: number) => number) {
  const top = new THREE.Group(), strips = Array.from({ length: n }, (_, i) => { const s = new Strip(n, thick, wander), pivot = new THREE.Group(); pivot.rotation.y = (i / n) * Math.PI * 2; pivot.add(new THREE.Mesh(s.geometry, mats)); if (!i) pivot.add(top); group.add(pivot); return s; });
  return { top, open: (o: number) => strips.forEach((s, i) => { const mine = clamp(o * 1.3 - ((i * 5) % n) * 0.05, 0, 1.15), curl = 1 - flat * mine; s.bend(curl); if (!i) { const [x, y, turn] = uncurl(Math.PI, curl); top.position.set(x, y - (1 - mine) * 0.01, 0); top.rotation.z = turn; } }) };
}

function orange(dust: number): Solid {
  const group = new THREE.Group(), holes = pores(150, 9); holes.repeat.set(1.5, 1.5);
  const skin = black({ bumpMap: holes, bumpScale: 5 }), { top, open } = peel(group, 6, [skin, pale({ bumpMap: felt(), bumpScale: 2.2 })], 0.6);
  const flesh = glass("#ff6608", "#ff3c00"), shape = segment(), segs = Array.from({ length: SEGMENTS }, (_, i) => { const m = new THREE.Mesh(shape, flesh), pivot = new THREE.Group(); pivot.rotation.y = ((i + 0.5) / SEGMENTS) * Math.PI * 2; pivot.add(m); group.add(pivot); return m; });
  const green = black({ color: "#0d0b09", roughness: 0.3, side: THREE.DoubleSide }), star = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, r = 0.105 + 0.035 * Math.cos(a * 5); if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(r, 0); }
  const cap = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.02, bevelSize: 0.015, bevelThickness: 0.015 }), green); cap.rotation.x = -Math.PI / 2;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, 0.26, 16), green); stem.position.y = 0.14; top.add(cap, stem, new THREE.Mesh(leaf(), green));
  return { group, dust: orangeDust(dust), size: 0.8, update(o, t) {
    open(o); segs.forEach((m, i) => { m.visible = o > 0.015; const k = clamp(o * 1.5 - 0.35 - ((i * 4) % SEGMENTS) * 0.02, 0, 1.2); m.position.set(k * (0.82 + 0.05 * Math.sin(t * 0.9 + i)), k * (0.34 + 0.07 * Math.sin(t * 1.1 + i * 2)), 0); m.rotation.set(0, k * 0.16 * Math.sin(t * 0.6 + i * 1.7), -k * 0.34); m.scale.setScalar(1 + 0.1 * k); });
  } };
}

function pomegranate(dust: number): Solid {
  const N = 300, group = new THREE.Group(), leather = pores(420, 5); leather.repeat.set(0.9, 0.9); const pits = pores(60, 24); pits.repeat.set(1.1, 1.1);
  const skin = black({ bumpMap: leather, bumpScale: 1.1, roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.1 });
  const { top, open } = peel(group, 5, [skin, pale({ color: "#ffe6d8", bumpMap: pits, bumpScale: 9 })], 0.5, 0.13, (a) => Math.sin(a) * (0.15 * Math.sin(a * 5.3) + 0.06 * Math.sin(a * 13 + 1)) + 0.02 * Math.sin(a * 31));
  top.add(new THREE.Mesh(crown(), black({ roughness: 0.34, side: THREE.DoubleSide })));
  const seeds = new THREE.InstancedMesh(seed(), glass("#ff0f3c", "#ff0030", { thickness: 0.35, attenuationDistance: 0.3, ior: 1.45 }), N); seeds.frustumCulled = false; group.add(seeds);
  const { home, away } = seedSpots(N), p = home.map((h) => h.clone()), v = home.map(() => new THREE.Vector3()), size = home.map(() => 0.098 + Math.random() * 0.03), axis = home.map(() => new THREE.Vector3().randomDirection());
  const up = new THREE.Vector3(0, 1, 0), base = home.map((h) => new THREE.Quaternion().setFromUnitVectors(up, h.clone().normalize().negate())), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), g = new THREE.Vector3(), d = new THREE.Vector3();
  return { group, dust: pomegranateDust(dust), size: 0.82, update(o, t, dt, point, look) {
    open(o); seeds.visible = o > 0.015; if (!seeds.visible) { p.forEach((x, i) => { x.copy(home[i]); v[i].set(0, 0, 0); }); return; }
    const h = Math.min(dt, 0.033);
    for (let i = 0; i < N; i++) {
      const k = clamp(o * 1.55 - 0.42 - ((i * 7) % 23) * 0.006); g.copy(home[i]).lerp(away[i], k * k * (3 - 2 * k)); g.y += k * 0.07 * Math.sin(t * 0.9 + i); g.x += k * 0.05 * Math.sin(t * 0.7 + i * 2.1);
      const loose = k > 0.3; v[i].addScaledVector(d.copy(g).sub(p[i]), (loose ? 16 : 120) * h);
      // the pointer is a finger going straight into the page: anything near that line gets shoved aside
      if (point && k > 0.5) { d.copy(p[i]).sub(point); d.addScaledVector(look, -d.dot(look)); const r = d.length(); if (r < 0.6) v[i].addScaledVector(d.normalize(), (1 - r / 0.6) * 46 * h); }
      v[i].multiplyScalar(Math.exp(-h * (loose ? 2.6 : 16))); p[i].addScaledVector(v[i], h);
      q.setFromAxisAngle(axis[i], k * (t * (0.3 + (i % 5) * 0.1) + i)).multiply(base[i]); seeds.setMatrixAt(i, m.compose(p[i], q, s.setScalar(size[i] * (1 + 0.15 * k))));
    }
    seeds.instanceMatrix.needsUpdate = true;
  } };
}

function walnut(dust: number): Solid {
  const group = new THREE.Group(), shell = [black({ roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.22 }), pale({ color: "#f6dcba", roughness: 0.62 })], heart = glass("#ffa62e", "#8a3a00", { color: C("#ffd9a0"), attenuationDistance: 1.1, thickness: 0.8, ior: 1.4, emissiveIntensity: 0.12 });
  const halves = [-1, 1].map((side) => { const s = new THREE.Mesh(halfShell(side), shell), k = new THREE.Mesh(kernel(side), heart); group.add(s, k); return { side, s, k }; });
  return { group, dust: walnutDust(dust), size: 0.84, snaps: true, faces: true, update(o, t) {
    const late = clamp(o * 1.4 - 0.4, 0, 1.15);
    halves.forEach(({ side, s, k }) => {
      s.position.set(side * (o * 1.42 + late * 0.03 * Math.sin(t * 0.9)), late * 0.06 * Math.sin(t * 1.1 + side), -0.25 * o); s.rotation.set(0, side * o * 1.05, -side * o * 0.16);
      k.visible = o > 0.015; k.position.set(side * late * 0.3, late * (0.02 + 0.05 * Math.sin(t * 1.3 + side)), late * 0.35); k.rotation.set(late * 0.12 * Math.sin(t * 0.7), side * late * (0.3 + 0.1 * Math.sin(t * 0.5)), -side * late * 0.14); k.scale.setScalar(1 + late * 0.16);
    });
  } };
}

export const GROW: Record<Slug, (dust: number) => Solid> = { orange, pomegranate, walnut };
