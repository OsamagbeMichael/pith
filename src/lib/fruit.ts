import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The shapes of each fruit, and where the dust sits before it turns solid.
// Every fruit is about a ball of radius 1 standing on its south pole at y = -1.

export const SEGMENTS = 9;
const { sin, cos, PI, hypot, max, abs, min } = Math;

/** A curl of 1 hugs the fruit. Smaller numbers lay the peel out flatter. Gives [out, up, turn] along one strip. */
export function uncurl(theta: number, curl: number): [number, number, number] {
  return [sin(curl * theta) / curl, -1 + (1 - cos(curl * theta)) / curl, (curl - 1) * theta];
}

/** One strip of peel: glossy outside (material 0), white pith on the inside and edges (material 1). */
export class Strip {
  geometry = new THREE.BufferGeometry();
  private nu = 18; private nv = 56; private p: Float32Array; private last = -1;
  /** petals: how many strips make the whole. thick: depth of the pith. wander: how far the tear strays from a straight line. */
  constructor(private petals: number, private thick = 0.085, private wander: (theta: number) => number = () => 0) {
    const { nu, nv } = this, PETALS = petals, n = (nu + 1) * (nv + 1), uv = new Float32Array(n * 4), idx: number[] = [];
    for (let s = 0; s < 2; s++) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = s * n + j * (nu + 1) + i, th = (j / nv) * PI, al = ((i / nu) * 2 - 1) * (PI / PETALS);
      uv[k * 2] = al * sin(th); uv[k * 2 + 1] = th;
    }
    const at = (s: number, j: number, i: number) => s * n + j * (nu + 1) + i, quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, b, d, c);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) quad(at(0, j, i), at(0, j + 1, i), at(0, j, i + 1), at(0, j + 1, i + 1));
    const outer = idx.length;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) quad(at(1, j, i), at(1, j, i + 1), at(1, j + 1, i), at(1, j + 1, i + 1));
    for (let j = 0; j < nv; j++) { quad(at(0, j, 0), at(1, j, 0), at(0, j + 1, 0), at(1, j + 1, 0)); quad(at(0, j, nu), at(0, j + 1, nu), at(1, j, nu), at(1, j + 1, nu)); }
    this.p = new Float32Array(n * 6);
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.p, 3)); this.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    this.geometry.setIndex(idx); this.geometry.addGroup(0, outer, 0); this.geometry.addGroup(outer, idx.length - outer, 1);
    this.bend(1);
  }
  bend(curl: number) {
    if (abs(curl - this.last) < 1e-4) return; this.last = curl;
    const { nu, nv, p, thick: depth, wander } = this, PETALS = this.petals; let k = 0;
    for (let s = 0; s < 2; s++) for (let j = 0; j <= nv; j++) {
      const th = (j / nv) * PI, [x0, y0, turn] = uncurl(th, curl), thick = s ? -depth * min(1, sin(th) * 4 + 0.15) : 0;
      const nx = sin(curl * th), ny = -cos(curl * th), cx = x0 + nx * thick, cy = y0 + ny * thick, ix = cos(turn), iy = sin(turn), w = sin(th) * (1 + thick);
      const off = wander(th);
      for (let i = 0; i <= nu; i++) {
        const e = (i / nu) * 2 - 1, al = e * (PI / PETALS) * 0.994 + off, sag = w * (1 - cos(al));
        p[k++] = cx - ix * sag; p[k++] = cy - iy * sag; p[k++] = w * sin(al);
      }
    }
    this.geometry.attributes.position.needsUpdate = true; this.geometry.computeVertexNormals(); this.geometry.computeBoundingSphere();
  }
}

/** One juicy segment, pointing along +x. Found by walking out from its middle until we hit a rounded wedge. */
export function segment() {
  const g = new THREE.SphereGeometry(1, 72, 96), p = g.attributes.position, half = PI / SEGMENTS, sa = sin(half), ca = cos(half), c = new THREE.Vector3(0.5, 0, 0), d = new THREE.Vector3(), q = new THREE.Vector3();
  const smax = (a: number, b: number, k: number) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };
  const f = (x: number, y: number, z: number) => smax(smax(-x * sa + z * ca, -x * sa - z * ca, 0.06) + 0.022, hypot(x, y, z) - 0.87, 0.16);
  const n = new Float32Array(p.count * 3), e = 0.002;
  for (let i = 0; i < p.count; i++) {
    d.set(p.getX(i) * 0.45, p.getY(i) * 0.86, p.getZ(i) * 0.24).normalize();
    let a = 0, b = 1.4; for (let k = 0; k < 26; k++) { const m = (a + b) / 2; q.copy(c).addScaledVector(d, m); if (f(q.x, q.y, q.z) < 0) a = m; else b = m; }
    q.copy(c).addScaledVector(d, a); p.setXYZ(i, q.x, q.y, q.z);
    // the skin of a segment is never flat: long soft ripples make the glass bend light unevenly
    const r = 0.22 * sin(q.y * 7 + q.z * 12) + 0.13 * sin(q.y * 15 - q.x * 11 + 1.3);
    d.set(f(q.x + e, q.y, q.z) - f(q.x - e, q.y, q.z) + r * e, f(q.x, q.y + e, q.z) - f(q.x, q.y - e, q.z) + r * e * 1.4, f(q.x, q.y, q.z + e) - f(q.x, q.y, q.z - e) - r * e).normalize();
    n.set([d.x, d.y, d.z], i * 3);
  }
  g.setAttribute("normal", new THREE.BufferAttribute(n, 3)); return g;
}

/** A point on the leaf. a runs along it, b across it (-1 to 1). Starts at the stem. */
export function leafPoint(a: number, b: number, out = new THREE.Vector3()) {
  const w = 0.25 * Math.pow(sin(PI * Math.pow(a, 0.8)), 0.85);
  return out.set(0.02 + a * 0.92, 0.16 + 0.34 * sin(a * 2.3) + abs(b) * w * 0.35, b * w + 0.1 * a * a);
}
export function leaf() {
  const g = new THREE.PlaneGeometry(1, 1, 40, 16), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { leafPoint(p.getX(i) + 0.5, p.getY(i) * 2, v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}

/** Where the dust sits when it forms the fruit: skin with tiny pores, then stem and leaf. */
export type Dust = { pos: Float32Array; nor: Float32Array };
export function orangeDust(n: number): Dust {
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), v = new THREE.Vector3(), skin = Math.floor(n * 0.93), pores: THREE.Vector3[] = [], G = PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 520; i++) { const y = 1 - (2 * (i + 0.5)) / 520, r = Math.sqrt(1 - y * y); pores.push(new THREE.Vector3(cos(G * i) * r + (Math.random() - 0.5) * 0.05, y, sin(G * i) * r + (Math.random() - 0.5) * 0.05).normalize()); }
  for (let i = 0; i < n; i++) {
    if (i < skin) {
      for (let t = 0; t < 4; t++) { v.randomDirection(); if (!pores.some((q) => q.dot(v) > 0.99945)) break; }
      const dip = 1 - 0.1 * Math.exp(-(1 - v.y) * 26); pos.set([v.x * dip, v.y * dip, v.z * dip], i * 3); nor.set([v.x, v.y, v.z], i * 3);
    } else if (i < skin + n * 0.008) { const a = Math.random() * PI * 2, h = Math.random(); pos.set([cos(a) * 0.035, 0.9 + h * 0.28, sin(a) * 0.035], i * 3); nor.set([0, 0, 0], i * 3); }
    else { const a = Math.random(), rib = Math.random() < 0.14; leafPoint(a, rib ? (Math.random() - 0.5) * 0.04 : Math.random() * 2 - 1, v); pos.set([v.x, v.y + 0.92, v.z], i * 3); nor.set([0, 0, 0], i * 3); }
  }
  return { pos, nor };
}

// ---- pomegranate ----

/** The little crown. a goes round it, v goes up it. */
export function crownPoint(a: number, v: number, out = new THREE.Vector3()) {
  const point = Math.pow(abs(cos(a * 3)), 0.7), r = 0.15 - 0.05 * sin(v * PI * 0.8) + 0.17 * v * v;
  return out.set(cos(a) * r, v * (0.2 + 0.24 * point), sin(a) * r);
}
export function crown() {
  const g = new THREE.PlaneGeometry(1, 1, 96, 14), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { crownPoint((p.getX(i) + 0.5) * PI * 2, p.getY(i) + 0.5, v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
export function pomegranateDust(n: number): Dust {
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), v = new THREE.Vector3(), skin = Math.floor(n * 0.9);
  for (let i = 0; i < n; i++) {
    if (i < skin) { v.randomDirection(); const ribs = 0.5 + 0.5 * cos(Math.atan2(v.z, v.x) * 5); if (Math.random() > 0.55 + 0.45 * ribs) v.randomDirection(); pos.set([v.x, v.y, v.z], i * 3); nor.set([v.x, v.y, v.z], i * 3); }
    else { crownPoint(Math.random() * PI * 2, Math.sqrt(Math.random()), v); pos.set([v.x, v.y + 0.95, v.z], i * 3); }
  }
  return { pos, nor };
}
/** One seed: a fat drop with soft corners. */
export function seed() {
  const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), w = (0.74 - 0.26 * y) * (1 + 0.09 * cos(a * 5)); p.setXYZ(i, x * w, y * 1.08, z * w); }
  return smooth(g);
}
/** Where the seeds sit when packed, and where they hang once loose. */
export function seedSpots(n: number) {
  const G = PI * (3 - Math.sqrt(5)), home: THREE.Vector3[] = [], away: THREE.Vector3[] = [];
  const shells = [[0.72, 0.56], [0.5, 0.3], [0.27, 0.14]];
  shells.forEach(([r, share]) => { const m = Math.round(n * share); for (let i = 0; i < m; i++) { const y = 1 - (2 * (i + 0.5)) / m, k = Math.sqrt(1 - y * y); home.push(new THREE.Vector3(cos(G * i) * k, y, sin(G * i) * k).multiplyScalar(r)); } });
  home.forEach((h) => { const d = h.clone().normalize(), far = 1.05 + Math.pow(Math.random(), 1.4) * 1.75; away.push(new THREE.Vector3(d.x * far * 1.15, d.y * far * 0.78 + 0.42, d.z * far).addScaledVector(new THREE.Vector3().randomDirection(), 0.16)); });
  return { home, away };
}

// ---- walnut ----

function smooth(g: THREE.BufferGeometry) { g.deleteAttribute("uv"); g.deleteAttribute("normal"); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m; }
function grain(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const h = (i: number, j: number, k: number) => { const q = sin((X + i) * 127.1 + (Y + j) * 311.7 + (Z + k) * 74.7) * 43758.5453; return q - Math.floor(q); }, L = (a: number, b: number, t: number) => a + (b - a) * t;
  return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
/** 1 along wandering lines, 0 elsewhere. The wrinkles of the shell and the folds of the kernel. */
const fold = (x: number, y: number, z: number, sharp: number) => Math.exp(-abs(grain(x, y, z) - 0.5) * sharp);

/** Shell surface in direction d. Returns how deep in a wrinkle we are. */
export function shellPoint(d: THREE.Vector3, out: THREE.Vector3) {
  const wob = grain(d.x * 2 + 9, d.y * 2, d.z * 2) * 1.6, seam = Math.exp(-((d.x / 0.085) ** 2)), groove = (fold(d.x * 3.6 + wob, d.y * 1.7, d.z * 3.6, 17) * 0.75 + fold(d.x * 7 + 5, d.y * 3.4 + wob, d.z * 7, 13) * 0.4) * (1 - seam);
  const r = 1 - 0.085 * groove + 0.055 * seam + 0.15 * Math.exp(-(1 - d.y) * 16) + 0.05 * Math.exp(-(1 + d.y) * 20);
  out.set(d.x * r * 0.92, d.y * r, d.z * r * 0.94); return groove;
}
export function halfShell(side: number) {
  const A = 220, B = 84, pos: number[] = [], idx: number[] = [], d = new THREE.Vector3(), v = new THREE.Vector3(), R = (layer: number, j: number, i: number) => layer * A * (B + 1) + j * A + (i % A);
  for (let layer = 0; layer < 2; layer++) for (let j = 0; j <= B; j++) for (let i = 0; i < A; i++) {
    const phi = (j / B) * (PI / 2), a = (i / A) * PI * 2; d.set(cos(phi) * side, sin(phi) * cos(a), sin(phi) * sin(a));
    if (!layer) shellPoint(d, v); else { const r = 0.9 + 0.025 * grain(d.x * 3, d.y * 3, d.z * 3) - 0.045 * fold(d.x * 3.2 + 4, d.y * 2.2, d.z * 3.2, 12) * sin(phi * 2); v.set(d.x * r * 0.92, d.y * r, d.z * r * 0.94); }
    pos.push(v.x, v.y, v.z);
  }
  const tri = (a: number, b: number, c: number, flip: boolean) => { if (flip) idx.push(a, c, b); else idx.push(a, b, c); };
  for (let layer = 0; layer < 2; layer++) for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const f = (side > 0) === !layer; tri(R(layer, j, i), R(layer, j + 1, i), R(layer, j, i + 1), !f); tri(R(layer, j, i + 1), R(layer, j + 1, i), R(layer, j + 1, i + 1), !f); }
  const skin = (A * B * 6), base = pos.length / 3;
  for (const layer of [0, 1]) for (let i = 0; i < A; i++) { const k = R(layer, B, i) * 3; pos.push(pos[k], pos[k + 1], pos[k + 2]); }
  for (let i = 0; i < A; i++) { const a = base + i, b = base + ((i + 1) % A), c = base + A + i, e = base + A + ((i + 1) % A); tri(a, c, b, side < 0); tri(b, c, e, side < 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.addGroup(0, skin, 0); g.addGroup(skin, idx.length - skin, 1); g.computeVertexNormals(); return g;
}
/** Half of the kernel: a lobe with deep soft folds, flat where it meets its twin. */
export function kernel(side: number) {
  const g = new THREE.SphereGeometry(1, 150, 110), p = g.attributes.position, q = side * 11;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = grain(x * 1.6 + q, y * 1.6, z * 1.6) * 1.8, f = fold(x * 2 + w + q, y * 2.5, z * 2.2, 9), f2 = fold(x * 4.4 + q, y * 4.8 + w, z * 4.4, 9), r = 1 - 0.24 * f - 0.08 * f2;
    let X = 0.36 + x * side * 0.38 * r; if (X < 0.06) X = 0.06 - (0.06 - X) * 0.25; p.setXYZ(i, X * side, y * 0.76 * r * (1 - 0.1 * y), z * 0.62 * r);
  }
  return smooth(g);
}
export function walnutDust(n: number): Dust {
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), d = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    for (let t = 0; t < 7; t++) { d.randomDirection(); if (i % 11 === 0) { d.x *= 0.05; d.normalize(); } const g = shellPoint(d, v); if (Math.random() > g * 1.5) break; }
    pos.set([v.x, v.y, v.z], i * 3); nor.set([d.x, d.y, d.z], i * 3);
  }
  return { pos, nor };
}
