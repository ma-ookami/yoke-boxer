'use strict';
// 共通ヘルパー / レンダラー・シーン
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ================= renderer / scene ================= */
const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060c);
scene.fog = new THREE.Fog(0x05060c, 6, 22);
const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 60);

scene.add(new THREE.HemisphereLight(0x8fb4ff, 0x1a1020, 0.55));
const key = new THREE.DirectionalLight(0xffffff, 0.75); key.position.set(1.5, 6, 3); scene.add(key);
const rim = new THREE.DirectionalLight(0x4fd8ff, 0.7); rim.position.set(-3, 3, -5); scene.add(rim);
const rim2 = new THREE.DirectionalLight(0xff4fa0, 0.45); rim2.position.set(3, 2, -4); scene.add(rim2);

const gm = new THREE.DataTexture(new Uint8Array([80, 80, 80, 255, 165, 165, 165, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
gm.minFilter = gm.magFilter = THREE.NearestFilter; gm.needsUpdate = true;
const toon = (color, extra) => new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: gm }, extra || {}));
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x0a0a12, side: THREE.BackSide });
const SPH = new THREE.SphereGeometry(1, 16, 12);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const TCYL = new THREE.CylinderGeometry(1, 0.78, 1, 14);
function mesh(geo, mat, outline) {
  const m = new THREE.Mesh(geo, mat);
  if (outline) { const o = new THREE.Mesh(geo, outlineMat); o.scale.setScalar(outline); m.add(o); }
  return m;
}
function limbMesh(geo, mat, r) {
  const m = mesh(geo, mat); m.userData.r = r;
  const o = new THREE.Mesh(geo, outlineMat); o.scale.set(1.14, 1.0, 1.14); m.add(o);
  return m;
}
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), QZ180 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI), _d = new THREE.Vector3();
function setLimb(m, a, b) {
  _d.subVectors(b, a); const len = _d.length() || 1e-4;
  m.position.addVectors(a, b).multiplyScalar(0.5);
  _d.multiplyScalar(1 / len);
  if (_d.y < 0) m.quaternion.setFromUnitVectors(DOWN, _d).multiply(QZ180); else m.quaternion.setFromUnitVectors(UP, _d);
  m.scale.set(m.userData.r, len, m.userData.rz || m.userData.r);
}

/* ---- ring ---- */
const BACK_ROPES = [], ROPE_N = 16, ROPE_R = 0.025;
// 奥のロープ: 体の当たり位置から形を決める(張った糸=ポストまで直線)+揺れ。体には食い込まない
const _rp = new THREE.Vector3(), _rq = new THREE.Vector3();
function ropeSamples(f) {
  const out = [], B = f.balls;
  const add = (m, r) => { m.getWorldPosition(_rp); out.push([_rp.x, _rp.y, _rp.z, r]); };
  const seg = (a, b, ra, rb) => { a.getWorldPosition(_rp); b.getWorldPosition(_rq); for (let i = 1; i < 4; i++) { const u = i / 4; out.push([_rp.x + (_rq.x - _rp.x) * u, _rp.y + (_rq.y - _rp.y) * u, _rp.z + (_rq.z - _rp.z) * u, ra + (rb - ra) * u]); } };
  const tr = f.tr, rw = tr * 0.95, rm = tr * 1.0, rs = tr * 1.1;
  add(f.trunk, Math.max(0.19, tr * 0.95) * 1.1); add(B.waist, rw); add(B.mid, rm); add(B.shoulder, rs); add(f.head, 0.14);
  seg(B.waist, B.mid, rw, rm); seg(B.mid, B.shoulder, rm, rs); seg(B.shoulder, f.head, rs * 0.6, 0.13);
  B.sh.forEach(m => add(m, 0.075)); f.tleg.forEach(m => add(m, 0.12));
  return out;
}
// 倒れたときマットに食い込まないよう、体の一番低い点が床(y=0)より下なら root を持ち上げる
function floorLift(f) {
  const pts = ropeSamples(f), add = (m, r) => { m.getWorldPosition(_rp); pts.push([0, _rp.y, 0, r]); };
  f.gloves.forEach(m => add(m, 0.13)); f.foot.forEach(m => add(m, 0.13)); f.knee.forEach(m => add(m, 0.07)); f.elbow.forEach(m => add(m, 0.06));
  if (f.extra) f.extra.forEach(e => add(e.m, Math.max(e.m.scale.x, e.m.scale.y, e.m.scale.z) * 1.05));
  f.head.getWorldPosition(_rp); pts.push([0, _rp.y, 0, 0.18]);
  let low = Infinity; pts.forEach(p => { low = Math.min(low, p[1] - p[3] * 1.06); });
  return low < 0 ? -low : 0;
}
function ropeUpdate(f, active, dt) {
  const pts = active ? ropeSamples(f) : null;
  BACK_ROPES.forEach(r => {
    const XL = r.A.x, XR = r.B.x, z0 = r.A.z, tgt = r.tgt.fill(0);
    if (pts) pts.forEach(([px, py, pz, pr]) => {
      const dy = Math.abs(py - r.y), rr2 = (pr + ROPE_R) * (pr + ROPE_R) - dy * dy; if (rr2 <= 0) return;
      const rr = Math.sqrt(rr2), D = z0 - (pz - rr) + 0.01; if (D <= 0) return;
      const a = Math.max(XL + 0.05, px - rr), b = Math.min(XR - 0.05, px + rr);
      for (let i = 1; i < ROPE_N; i++) { const x = XL + (XR - XL) * i / ROPE_N;
        const d = x < a ? D * (x - XL) / (a - XL) : x > b ? D * (XR - x) / (XR - b) : D; if (d > tgt[i]) tgt[i] = d; }
    });
    for (let i = 1; i < ROPE_N; i++) {
      // ばね(張力)で目標へ。体より手前には戻れない
      r.vel[i] += ((tgt[i] - r.cur[i]) * 260 - r.vel[i] * 7) * dt; r.cur[i] += r.vel[i] * dt;
      if (r.cur[i] < tgt[i]) { r.cur[i] = tgt[i]; if (r.vel[i] < 0) r.vel[i] = 0; }
    }
    // たわんでいない時は1本の棒で描く(描画を軽く)
    let mx = 0; for (let i = 1; i < ROPE_N; i++) mx = Math.max(mx, Math.abs(r.cur[i]), Math.abs(r.vel[i]) * 0.05);
    const flat = mx < 0.002;
    if (flat !== r.flat) { r.flat = flat; r.seg.forEach((m, i) => m.visible = !flat || i === 0); }
    if (flat) { setLimb(r.seg[0], r.A, r.B); return; }
    for (let i = 0; i < ROPE_N; i++) {
      const x0 = XL + (XR - XL) * i / ROPE_N, x1 = XL + (XR - XL) * (i + 1) / ROPE_N, d0 = r.cur[i], d1 = r.cur[i + 1];
      setLimb(r.seg[i], _rp.set(x0, r.y - d0 * 0.12, z0 - d0), _rq.set(x1, r.y - d1 * 0.12, z0 - d1));
    }
  });
}
(function buildRing() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#1d3f8f'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 10; g.strokeRect(14, 14, 484, 484);
  g.fillStyle = 'rgba(255,255,255,.12)'; g.font = 'italic 900 230px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('∞', 256, 270);
  const tex = new THREE.CanvasTexture(c);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshToonMaterial({ map: tex, gradientMap: gm }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -0.8; scene.add(floor);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.9, 7.6), toon(0x111522)); apron.position.set(0, -0.46, -0.8); scene.add(apron);
  const postMat = toon(0xdddddd), cols = [0xff3355, 0xffffff, 0x2f7bff];
  const P = [[-3.4, -4.2], [3.4, -4.2], [3.4, 2.6], [-3.4, 2.6]];
  P.forEach(p => { const m = mesh(CYL, postMat); m.scale.set(0.08, 1.5, 0.08); m.position.set(p[0], 0.75, p[1]); scene.add(m); });
  for (let i = 0; i < 4; i++) {
    const a = P[i], b = P[(i + 1) % 4];
    cols.forEach((col, k) => {
      const y = 0.45 + k * 0.4, A = new THREE.Vector3(a[0], y, a[1]), B = new THREE.Vector3(b[0], y, b[1]);
      if (i === 0) {
        const mat = toon(col), seg = []; for (let j = 0; j < ROPE_N; j++) { const m = limbMesh(CYL, mat, ROPE_R); scene.add(m); seg.push(m); }
        BACK_ROPES.push({ A, B, seg, y, cur: new Float32Array(ROPE_N + 1), vel: new Float32Array(ROPE_N + 1), tgt: new Float32Array(ROPE_N + 1) });
      } else { const r = limbMesh(CYL, toon(col), 0.025); setLimb(r, A, B); scene.add(r); }
    });
  }
  ropeUpdate(null, false, 0);
})();
/* ---- crowd (points + camera flashes) ---- */
const crowd = (function () {
  const N = 1400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), base = [];
  for (let i = 0; i < N; i++) {
    const a = rand(-Math.PI, Math.PI), r = rand(6.5, 13), h = rand(0, 1);
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = 0.3 + h * (r - 5) * 0.9 + rand(0, .6); pos[i * 3 + 2] = Math.sin(a) * r - 0.8;
    const v = rand(0.08, 0.22); base.push(v); col[i * 3] = v; col[i * 3 + 1] = v * 1.1; col[i * 3 + 2] = v * 1.5;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, fog: true }));
  scene.add(pts);
  const lit = [];
  return {
    boost: 0,
    update(dt) {
      const want = 1 + this.boost * 14;
      for (let k = 0; k < want; k++) if (Math.random() < 0.5) { const i = Math.floor(Math.random() * N); lit.push([i, 0.12]); }
      for (let j = lit.length - 1; j >= 0; j--) {
        const L = lit[j]; L[1] -= dt; const i = L[0];
        const v = L[1] > 0 ? 1 : base[i];
        col[i * 3] = v; col[i * 3 + 1] = v * (L[1] > 0 ? 1 : 1.1); col[i * 3 + 2] = v * (L[1] > 0 ? 1 : 1.5);
        if (L[1] <= 0) lit.splice(j, 1);
      }
      g.attributes.color.needsUpdate = true;
      this.boost = Math.max(0, this.boost - dt * 1.5);
    }
  };
})();


// 振動(対応端末のみ。iOS Safari は navigator.vibrate が無いので何もしない)
function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
