import * as THREE from "three";
import { GROW, type Solid } from "./fruits";
import { type Item, MENU, type Slug, type Stage } from "./menu";
import { backFrag, backVert, dustFrag, dustVert } from "./shaders";

const DUST = 64000;
type Ready = Solid & { item: Item; words: THREE.Texture; room: THREE.Texture; mats: THREE.Material[] };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x: number) => x * x * (3 - 2 * x);

/** dust -> (hold) -> solid -> (pull) -> open -> (button) -> dust */
export class Scene {
  stage: Stage = "dust";
  onStage: (s: Stage) => void = () => {};
  onHeat: (h: number) => void = () => {};
  /** Tells the page when the flood has passed its edges, so the small text can change colour. */
  onHot: (hot: boolean) => void = () => {};
  private hot = false; private inv = new THREE.Matrix4(); private p = new THREE.Vector3(); private look = new THREE.Vector3();
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  private fruit = new THREE.Group(); private dust: THREE.Points; private grown = new Map<Slug, Ready>(); private now!: Ready; private want: Slug; private morph = 1; private snapped = false;
  private back: THREE.ShaderMaterial; private dustMat: THREE.ShaderMaterial;
  private raf = 0; private last = 0; private t = 0; private ac = new AbortController(); private ro: ResizeObserver;
  private form = 0; private heat = 0; private flood = 0; private open = 0; private openV = 0; private goal = 0; private word = 0;
  private held = false; private auto = false; private from = new THREE.Vector2(); private at = new THREE.Vector2(0.6, 0.6); private soft = new THREE.Vector2(0.6, 0.6);
  private spin = new THREE.Vector2(0, 0.25); private turn = new THREE.Vector2(0.34, -0.5); private seen = false; private spread = 1;

  constructor(private host: HTMLElement, private font: string, private still: boolean, first: Slug) {
    this.want = first;
    this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 1.05;
    this.r.domElement.className = "absolute inset-0 h-full w-full touch-none cursor-grab active:cursor-grabbing"; this.r.domElement.setAttribute("aria-hidden", "true"); host.append(this.r.domElement);
    this.back = new THREE.ShaderMaterial({ vertexShader: backVert, fragmentShader: backFrag, depthWrite: false, depthTest: false, toneMapped: false, uniforms: { uRes: { value: new THREE.Vector2() }, uMouse: { value: new THREE.Vector2(-999, -999) }, uCenter: { value: new THREE.Vector2() }, uTime: { value: 0 }, uFlood: { value: 0 }, uWord: { value: 0 }, uForm: { value: 0 }, uHeat: { value: 0 }, uAtlas: { value: null }, uDeep: { value: new THREE.Color() }, uMain: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uEmber: { value: new THREE.Color() }, uBox: { value: [new THREE.Vector4(), new THREE.Vector4()] } } });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.back); quad.frustumCulled = false; quad.renderOrder = -10; this.scene.add(quad);
    const key = new THREE.DirectionalLight("#fff", 1.6); key.position.set(-4, 5, 5); this.scene.add(key);

    const n = DUST, rand = new Float32Array(n * 4).map(() => Math.random()), start = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 1.2 + Math.pow(Math.random(), 0.6) * 4.2; start.set([Math.cos(a) * r, (Math.random() - 0.5) * 3.4, Math.sin(a) * r * 0.7], i * 3); }
    const g = new THREE.BufferGeometry(); for (const k of ["position", "aNormal", "aPrev", "aPrevNormal"]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aFrom", new THREE.BufferAttribute(start, 3)); g.setAttribute("aRand", new THREE.BufferAttribute(rand, 4));
    this.dustMat = new THREE.ShaderMaterial({ vertexShader: dustVert, fragmentShader: dustFrag, transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTime: { value: 0 }, uForm: { value: 0 }, uHeat: { value: 0 }, uGone: { value: 0 }, uSize: { value: 2 }, uPoint: { value: new THREE.Vector2(9, 9) }, uMorph: { value: 1 }, uEmber: { value: new THREE.Color() } } });
    this.dust = new THREE.Points(g, this.dustMat); this.dust.frustumCulled = false; this.fruit.add(this.dust); this.scene.add(this.fruit); this.serve(first, true);

    const on = { signal: this.ac.signal }, el = this.r.domElement;
    const put = (e: PointerEvent) => { const b = el.getBoundingClientRect(); this.at.set((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); this.seen = true; };
    el.addEventListener("pointerdown", (e) => { if (e.button) return; el.setPointerCapture(e.pointerId); put(e); this.soft.copy(this.at); this.from.copy(this.at); this.held = true; this.auto = false; this.snapped = false; }, on);
    addEventListener("pointermove", (e) => {
      const x = this.at.x, y = this.at.y; put(e);
      if (this.held && this.stage !== "solid") { this.spin.y += (this.at.x - x) * 9; this.spin.x += (this.at.y - y) * 5; }
    }, on);
    const up = (e: PointerEvent) => { if (!this.held) return; this.held = false; if (this.stage === "solid") this.goal = this.open > 0.42 ? 1 : 0; if (e.pointerType !== "mouse") this.seen = false; };
    addEventListener("pointerup", up, on); addEventListener("pointercancel", up, on);
    this.ro = new ResizeObserver(this.resize); this.ro.observe(host); this.resize();
    this.r.compile(this.scene, this.cam);
    // grow the other fruits while nobody is waiting for them
    MENU.filter((x) => x.slug !== first).forEach((x, i) => setTimeout(() => { if (this.ac.signal.aborted) return; const f = this.grow(x.slug); this.r.compile(f.group, this.cam, this.scene); }, 3400 + i * 900));
    this.raf = requestAnimationFrame((t) => { this.last = t; this.frame(t); });
  }

  /** The button. Does whatever the word on the page is asking for. */
  next() {
    if (this.stage === "dust") { this.form = Math.max(this.form, 0.9); this.auto = true; }
    else if (this.stage === "solid") this.goal = 1;
    else this.goal = 0;
  }
  /** Ask for another fruit. Whatever is open closes first, then the dust moves over. */
  show(slug: Slug) { this.want = slug; }

  private grow(slug: Slug): Ready {
    const had = this.grown.get(slug); if (had) return had;
    const item = MENU.find((x) => x.slug === slug)!, solid = GROW[slug](DUST), mats = new Set<THREE.Material>();
    solid.group.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => mats.add(x)); });
    const f = { ...solid, item, words: this.atlas(item.rows), room: this.light(item), mats: [...mats] }; solid.update(0, 0, 0.016, null, new THREE.Vector3(0, 0, 1)); this.grown.set(slug, f); return f;
  }
  private serve(slug: Slug, first = false) {
    const f = this.grow(slug), a = this.dust.geometry.attributes as Record<string, THREE.BufferAttribute>, b = this.back.uniforms, set = (k: string, v: Float32Array) => { (a[k].array as Float32Array).set(v); a[k].needsUpdate = true; };
    if (first) { set("aPrev", f.dust.pos); set("aPrevNormal", f.dust.nor); } else { set("aPrev", this.now.dust.pos); set("aPrevNormal", this.now.dust.nor); this.morph = 0; this.fruit.remove(this.now.group); }
    set("position", f.dust.pos); set("aNormal", f.dust.nor); this.now = f; this.fruit.add(f.group); this.scene.environment = f.room; b.uAtlas.value = f.words;
    (["uDeep", "uMain", "uGlow"] as const).forEach((k, i) => b[k].value.setRGB(...f.item.flood[i])); b.uEmber.value.setRGB(...f.item.ember); this.dustMat.uniforms.uEmber.value.setRGB(...f.item.ember); this.solid(0);
  }

  destroy() {
    cancelAnimationFrame(this.raf); this.ac.abort(); this.ro.disconnect();
    this.grown.forEach((f) => { f.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); f.mats.forEach((m) => m.dispose()); f.words.dispose(); f.room.dispose(); }); this.dust.geometry.dispose(); this.back.dispose(); this.dustMat.dispose();
    this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove();
  }

  private go(s: Stage) { if (this.stage === s) return; this.stage = s; this.onStage(s); }

  private atlas(rows: string[]) {
    const c = document.createElement("canvas"), W = 1024, H = 768; c.width = W * 2; c.height = H * 3; const g = c.getContext("2d")!;
    g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.font = `560px ${this.font}`; g.letterSpacing = "-14px";
    // first half hugs the left edge, second half hugs the right, so the fruit always has room between them
    rows.forEach((w, r) => [w.slice(0, 2), w.slice(2)].forEach((s, i) => { g.textAlign = i ? "right" : "left"; g.fillText(s, i ? W * 2 - (s.endsWith("f") ? 40 : 2) : 16, H * r + 530); }));
    const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
  }

  private light(item: Item) {
    const env = new THREE.Scene(); env.background = new THREE.Color(...item.flood[0]).multiplyScalar(0.2);
    const box = (w: number, h: number, p: [number, number, number], i: number, c = "#fff") => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m); };
    box(5, 8, [-7, 5, 5], 9); box(1.2, 10, [8, 2, 3], 7, "#ffd9c0"); box(9, 2, [0, 9, -2], 5); box(10, 5, [0, -8, 2], 0.9, `#${new THREE.Color(...item.flood[1]).getHexString()}`); box(3, 1, [3, 6, 8], 4);
    const pm = new THREE.PMREMGenerator(this.r); const t = pm.fromScene(env, 0.015).texture; pm.dispose(); return t;
  }

  private solid(k: number) { this.now.group.visible = k > 0.01; this.now.mats.forEach((m) => { if (m.alphaHash) m.opacity = k; }); }

  private resize = () => {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h;
    const wide = w > h * 1.05, f = wide ? Math.min(0.5, (0.36 * w) / h) : Math.min(0.42, (0.66 * w) / h), cy = wide ? 0.5 : 0.455;
    this.cam.position.set(0, 0, 4.01 / f); this.cam.setViewOffset(w, h, 0, -(0.5 - cy) * -h, w, h); this.cam.updateProjectionMatrix();
    const u = this.back.uniforms, d = this.r.getPixelRatio(); u.uRes.value.set(w, h); u.uCenter.value.set(w / 2, h * cy); this.dustMat.uniforms.uSize.value = 1.55 * d * Math.min(1.15, h / 850);
    const bw = wide ? Math.min(w * 0.5, h * 0.98) : w * 0.98, bh = bw * 0.75, pad = wide ? Math.max(32, w / 2 - h * 1.02) : 16, [a, b] = u.uBox.value as THREE.Vector4[];
    if (wide) { a.set(pad + bw / 2, h * cy, bw, bh); b.set(w - pad - bw / 2, h * cy, bw, bh); } else { const dy = f * h * 0.5 + bw * 0.2; a.set(pad + bw / 2, h * cy - dy, bw, bh); b.set(w - pad - bw / 2, h * cy + dy, bw, bh); }
  };

  private frame = (ms: number) => {
    this.raf = requestAnimationFrame(this.frame); const dt = Math.min((ms - this.last) / 1000, 0.05); this.last = ms; this.t += dt * (this.still ? 0.25 : 1);
    const k = (v: number) => 1 - Math.exp(-v * dt), quick = this.still ? 3 : 1;
    this.form = Math.min(1, this.form + (dt / 2.6) * quick); this.soft.lerp(this.at, k(9));

    // asked for another fruit: close up, cool down, then let the dust travel
    const moving = this.want !== this.now.item.slug;
    if (moving) { this.auto = false; this.goal = 0; if (this.stage !== "dust" && this.open < 0.06) this.go("dust"); if (this.stage === "dust" && this.flood <= 0 && this.morph >= 1) this.serve(this.want); }
    this.morph = Math.min(1, this.morph + (dt / 1.9) * quick);

    // hold: heat builds while you press, leaks away if you let go early
    if (this.stage === "dust") {
      if ((this.held || this.auto) && this.form > 0.6 && !moving && this.morph > 0.75) this.heat += (dt / 1.15) * quick; else this.heat -= dt * 1.4;
      this.heat = clamp(this.heat); this.onHeat(this.heat); this.flood = Math.max(0, this.flood - dt / 0.9);
      if (this.heat >= 1) { this.auto = false; this.from.copy(this.at); this.spin.y += 2.5; this.go("solid"); }
    } else { this.flood = Math.min(1, this.flood + (dt / 1.25) * quick); this.heat = Math.max(0, this.heat - dt * 1.5); }

    // pull: distance from where you grabbed opens the peel, with some resistance, then it springs
    if (this.stage === "solid" && this.held && !moving && this.flood > 0.3) { const d = Math.hypot((this.at.x - this.from.x) * this.host.clientWidth, (this.at.y - this.from.y) * this.host.clientHeight) / Math.min(this.host.clientWidth, this.host.clientHeight); 
      if (!this.now.snaps) this.goal = clamp(d * 2.1, 0, 0.92);
      else if (d > 0.3 || this.snapped) { this.goal = 1; if (!this.snapped) { this.snapped = true; this.openV = 7; } }
      else this.goal = d * 0.09 * (1 + 0.5 * Math.sin(this.t * 60)); // it creaks, but holds
    }
    this.openV += ((this.goal - this.open) * (this.held ? 90 : 46) - this.openV * (this.held ? 15 : 9.5)) * dt; this.open += this.openV * dt;
    if (this.stage === "solid" && !this.held && this.goal === 1 && this.open > 0.6) this.go("open");
    if (this.stage === "open" && this.goal === 0 && this.open < 0.03) this.go("dust");

    const o = Math.max(0, this.open), F = ease(this.flood), body = clamp(this.flood * 3.2), target = this.stage === "dust" ? 0 : o > 0.5 ? 2 : 1;
    if (this.hot !== F > 0.4) { this.hot = F > 0.4; this.onHot(this.hot); }
    this.word += clamp(target - this.word, -dt * 1.5, dt * 1.5);
    this.solid(body);
    this.spin.x *= Math.exp(-dt * 2.4); this.spin.y += (0.22 - this.spin.y) * k(1.6); this.turn.x = clamp(this.turn.x + this.spin.x * dt, 0.05, 0.95); this.turn.y += this.spin.y * dt * (this.still ? 0.3 : 1);
    if (this.now.faces && o > 0.1) { const full = Math.PI * 2, off = this.turn.y - Math.round(this.turn.y / full) * full; this.spin.y += ((this.held ? 0 : -off * 2.6) - 0.22) * k(3.2); }
    const px = this.seen ? this.soft.x - 0.5 : 0, py = this.seen ? this.soft.y - 0.5 : 0; this.fruit.rotation.set(this.turn.x + py * 0.3 + o * 0.22, this.turn.y + px * 0.5, px * -0.12);
    this.spread = 1 - (1 - this.now.size) * clamp(o); const beat = 1 + this.heat * this.heat * 0.03 * Math.sin(this.t * 34); this.fruit.scale.setScalar(this.spread * beat); this.fruit.position.y = Math.sin(this.t * 0.8) * 0.03 + o * 0.12;

    const b = this.back.uniforms, u = this.dustMat.uniforms; b.uTime.value = u.uTime.value = this.t; b.uFlood.value = F; b.uWord.value = this.word; b.uForm.value = ease(this.form); b.uHeat.value = u.uHeat.value = this.stage === "dust" ? this.heat : 1;
    u.uForm.value = this.form; u.uGone.value = clamp(this.flood * 2.2); this.dust.visible = this.flood < 0.5;
    b.uMouse.value.set(this.seen ? this.soft.x * this.host.clientWidth : -9999, this.soft.y * this.host.clientHeight);
    const tan = Math.tan((14 * Math.PI) / 180), cy = b.uCenter.value.y / this.host.clientHeight; if (this.seen) u.uPoint.value.set((this.soft.x - 0.5) * 2 * tan * this.cam.aspect, (cy - this.soft.y) * 2 * tan); else u.uPoint.value.set(9, 9);
    if (body > 0.01) {
      this.fruit.updateMatrixWorld(); const inv = this.inv.copy(this.fruit.matrixWorld).invert(), z = this.cam.position.z;
      const at = this.seen ? this.p.set(u.uPoint.value.x * z, u.uPoint.value.y * z, 0).applyMatrix4(inv) : null;
      this.now.update(o, this.t, dt, at, this.look.set(0, 0, 1).transformDirection(inv));
    }
    u.uMorph.value = this.morph;
    this.r.render(this.scene, this.cam);
  };
}
