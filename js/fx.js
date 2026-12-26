'use strict';
// パーティクル / 2D オーバーレイ
/* ================= fx: particles / 2D overlay ================= */
const parts = [];
const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
function burst(at, color, n) {
  for (let i = 0; i < n; i++) {
    let m = parts.find(p => !p.alive);
    if (!m) { const mm = new THREE.Mesh(SPH, partMat.clone()); scene.add(mm); m = { mesh: mm }; parts.push(m); }
    m.alive = true; m.life = rand(0.25, 0.5); m.max = m.life; m.mesh.visible = true; m.mesh.material.color.setHex(color);
    m.mesh.position.copy(at); m.v = new THREE.Vector3(rand(-1, 1), rand(-0.5, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(1.5, 4));
  }
}
/* ---- 殴られリアクション: 歯・汗・星 ---- */
const debris = [];
const TOOTH = new THREE.BoxGeometry(0.03, 0.038, 0.025), TOOTH_M = toon(0xffffff), SWEAT_M = new THREE.MeshBasicMaterial({ color: 0xaee8ff, transparent: true, opacity: 0.9 });
function spawnDebris(kind, at, dirx, n) {
  for (let i = 0; i < n; i++) {
    const m = kind === 'tooth' ? mesh(TOOTH, TOOTH_M, 1.25) : new THREE.Mesh(SPH, SWEAT_M);
    if (kind !== 'tooth') m.scale.setScalar(rand(0.008, 0.018));
    m.position.copy(at); scene.add(m);
    const v = kind === 'tooth'
      ? new THREE.Vector3(dirx * rand(1.2, 2.4) + rand(-0.4, 0.4), rand(1.8, 3), rand(-1.2, 0.2))
      : new THREE.Vector3(dirx * rand(0.5, 2.5) + rand(-1, 1), rand(0.3, 2.2), rand(-1.5, 0.6));
    debris.push({ m, v, kind, life: kind === 'tooth' ? 3 : rand(0.4, 0.8), spin: new THREE.Vector3(rand(-20, 20), rand(-20, 20), rand(-20, 20)) });
  }
}
function updateDebris(dt) {
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i]; d.life -= dt;
    d.v.y -= 7 * dt; d.m.position.addScaledVector(d.v, dt);
    if (d.kind === 'tooth') {
      d.m.rotation.x += d.spin.x * dt; d.m.rotation.y += d.spin.y * dt; d.m.rotation.z += d.spin.z * dt;
      if (d.m.position.y < 0.02) { d.m.position.y = 0.02; d.v.y = Math.abs(d.v.y) * 0.4; d.v.x *= 0.6; d.v.z *= 0.6; d.spin.multiplyScalar(0.5); }
    }
    if (d.life <= 0) { scene.remove(d.m); debris.splice(i, 1); }
  }
}
const STAR_GEO = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 1, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); })();
const STAR_M = new THREE.MeshBasicMaterial({ color: 0xffe14a, side: THREE.DoubleSide }), STAR_O = new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide });
const stars = [0, 1, 2].map(() => { const m = new THREE.Mesh(STAR_GEO, STAR_M); const o = new THREE.Mesh(STAR_GEO, STAR_O); o.scale.setScalar(1.3); o.position.z = -0.01; m.add(o); m.scale.setScalar(0.05); m.visible = false; scene.add(m); return m; });
function updateStars(on, head) {
  stars.forEach((m, i) => {
    m.visible = on; if (!on) return;
    const a = clock * 6 + i * Math.PI * 2 / 3;
    m.position.set(head.x + Math.cos(a) * 0.22, head.y + 0.27 + Math.sin(a * 2) * 0.02, head.z + Math.sin(a) * 0.12);
    m.quaternion.copy(camera.quaternion); m.rotateZ(clock * 4 + i);
  });
}
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x5ff6ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
const ghosts = [];
const ghostPool = [];
function spawnGhost(life) {
  let q = ghostPool.pop();
  if (!q) {
    if (ghosts.length >= 4) q = ghosts.shift(); // 同時に出すのは4体まで
    else {
      const g = P.root.clone(true), mat = ghostMat.clone(), src = [], dst = [];
      P.root.traverse(o => src.push(o)); g.traverse(o => dst.push(o));
      const headKids = new Set(); P.head.traverse(o => { if (o !== P.head) headKids.add(o); });
      dst.forEach((m, i) => { if (m.isMesh) { if (m.material === outlineMat || headKids.has(src[i])) m.visible = false; else m.material = mat; } });
      q = { g, mat, src, dst };
    }
  }
  for (let i = 0; i < q.src.length; i++) { const a = q.src[i], b = q.dst[i]; b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale); }
  q.life = life || 0.4; q.g.visible = true; if (!q.g.parent) scene.add(q.g); ghosts.push(q);
}
function updateGhosts(rdt) {
  for (let i = ghosts.length - 1; i >= 0; i--) { const q = ghosts[i]; q.life -= rdt; q.mat.opacity = Math.max(0, q.life) * 1.1; if (q.life <= 0) { q.g.visible = false; ghostPool.push(q); ghosts.splice(i, 1); } }
}
function updateParts(dt) {
  parts.forEach(p => {
    if (!p.alive) return; p.life -= dt;
    if (p.life <= 0) { p.alive = false; p.mesh.visible = false; return; }
    p.v.y -= 6 * dt; p.mesh.position.addScaledVector(p.v, dt); p.mesh.scale.setScalar(0.025 * (p.life / p.max) + 0.004);
  });
}
const fx = $('#fx'), fg = fx.getContext('2d');
let DPR = 1;
const trail = [], streak = [];
const _pv = new THREE.Vector3();
function toScreen(v) { _pv.copy(v).project(camera); return { x: (_pv.x * 0.5 + 0.5) * innerWidth, y: (-_pv.y * 0.5 + 0.5) * innerHeight }; }
function streakPush(v) { const p = toScreen(v); p.life = 0.22; streak.push(p); if (streak.length > 60) streak.shift(); }
const swishes = [], ZONE_T = new Set(['hook', 'upper', 'body', 'swing', 'mega']);
function zoneRect(c) { // 頭の可動範囲(正規化座標)のうち当たる範囲
  if (c.type === 'hook' || c.type === 'mega') return [[-1, -0.38, 1, 0.4]];
  if (c.type === 'upper') return [[-R_HIT, -1, R_HIT, 0.4]];
  if (c.type === 'body') return [[-1, -1, 1, BODY_Y]];
  if (c.type === 'swing') return [c.side ? [-SWING_X, -1, 1, 0.4] : [-1, -1, SWING_X, 0.4]];
  return null;
}
const _zv = new THREE.Vector3();
function drawZone() {
  if (S.mode !== 'play' || E.state !== 'windup' || !E.cur) return;
  const rs = zoneRect(E.cur); if (!rs) return;
  const p = clamp(E.t / E.cur.wind, 0, 1), pt = (x, y) => toScreen(headWorld(x, y, _zv));
  rs.forEach(([x0, y0, x1, y1]) => {
    const a = pt(x0, y0), b = pt(x1, y0), c = pt(x1, y1), d = pt(x0, y1);
    fg.beginPath(); fg.moveTo(a.x, a.y); fg.lineTo(b.x, b.y); fg.lineTo(c.x, c.y); fg.lineTo(d.x, d.y); fg.closePath();
    fg.fillStyle = 'rgba(255,40,70,' + (0.08 + p * 0.22) + ')'; fg.fill();
    fg.setLineDash([10, 8]); fg.lineDashOffset = -clock * 40; fg.lineWidth = 3; fg.strokeStyle = 'rgba(255,90,110,' + (0.4 + p * 0.6) + ')'; fg.stroke(); fg.setLineDash([]);
  });
}
function drawFx(rdt) {
  fg.setTransform(DPR, 0, 0, DPR, 0, 0); fg.clearRect(0, 0, innerWidth, innerHeight);
  fg.lineCap = fg.lineJoin = 'round';
  drawZone();
  if (S.zone && S.mode === 'play') zoneGlow();
  // 風切り線: グローブが頭の横をかすめた軌跡に沿って白い線が流れる
  for (let i = swishes.length - 1; i >= 0; i--) {
    const w = swishes[i]; w.life -= rdt; if (w.life <= 0) { swishes.splice(i, 1); continue; }
    const k = w.life / 0.35 * (1 + (w.g || 0) * 0.9), dx = w.bx - w.ax, dy = w.by - w.ay, L = Math.hypot(dx, dy);
    fg.save(); fg.shadowColor = 'rgba(0,0,0,.6)'; fg.shadowBlur = 4;
    fg.strokeStyle = w.just ? 'rgba(127,246,255,' + k + ')' : 'rgba(255,255,255,' + k + ')';
    const R0 = Math.min(innerWidth, innerHeight);
    if (L < 120) { // ストレート/ジャブ(画面奥→手前): グローブがかすめた点から放射状の線
      for (let j = 0; j < 9; j++) {
        const th = j / 9 * Math.PI * 2 + 0.3, r1 = R0 * (0.08 + (1 - k) * 0.12), r2 = r1 + R0 * 0.12 * k + R0 * 0.04;
        fg.lineWidth = 5 * k + 1.5; fg.beginPath(); fg.moveTo(w.bx + Math.cos(th) * r1, w.by + Math.sin(th) * r1); fg.lineTo(w.bx + Math.cos(th) * r2, w.by + Math.sin(th) * r2); fg.stroke();
      }
    } else { // フック/アッパー: 軌跡に沿って頭の横を流れる平行線
      const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, len = R0 * 0.5;
      for (let j = -2; j <= 2; j++) {
        const off = j * 18, sh = (1 - k) * len * 0.7, l2 = len * (1 - Math.abs(j) * 0.15);
        const sx = w.hx + nx * off - ux * (l2 * 0.6 - sh), sy = w.hy + ny * off - uy * (l2 * 0.6 - sh);
        fg.lineWidth = (j === 0 ? 7 : 4) * k + 1.5; fg.beginPath(); fg.moveTo(sx, sy); fg.lineTo(sx + ux * l2 * k, sy + uy * l2 * k); fg.stroke();
      }
    }
    fg.restore();
  }
  // ∞ guide
  if (S.mode === 'play' && S.playT < 9) {
    const a = S.playT < 7 ? 0.35 : 0.35 * (9 - S.playT) / 2;
    fg.strokeStyle = `rgba(255,255,255,${a})`; fg.setLineDash([6, 10]); fg.lineWidth = 3; fg.beginPath();
    for (let i = 0; i <= 64; i++) {
      const t = i / 64 * Math.PI * 2, p = toScreen(headWorld(Math.sin(t) * 0.8, -0.35 + Math.sin(2 * t) * 0.4, _v4));
      i ? fg.lineTo(p.x, p.y) : fg.moveTo(p.x, p.y);
    }
    fg.stroke(); fg.setLineDash([]);
  }
  // head trail
  if (S.mode === 'play' || S.mode === 'over') {
    const hp = toScreen(P.head.position); trail.push(hp); if (trail.length > 34) trail.shift();
    const gold = INF.flash, hue = gold > 0 ? 48 : 188 - S.rhythm * 140;
    for (let i = 1; i < trail.length; i++) {
      const a = i / trail.length;
      fg.strokeStyle = `hsla(${hue},100%,${60 + gold * 20}%,${a * 0.8})`;
      fg.lineWidth = 2 + a * (7 + gold * 6 + S.rhythm * 4);
      fg.beginPath(); fg.moveTo(trail[i - 1].x, trail[i - 1].y); fg.lineTo(trail[i].x, trail[i].y); fg.stroke();
    }
  }
  // 狙いマーカー(ジャブ/ストレートの狙いが固まってから着弾まで)
  if (S.mode === 'play' && E.cur && E.cur.T && (E.state === 'windup' || E.state === 'travel') && (E.cur.type === 'jab' || E.cur.type === 'straight')) {
    const q = toScreen(headWorld(E.cur.T.x, E.cur.T.y, _v4)), rr = 22 + Math.sin(clock * 40) * 2;
    fg.strokeStyle = 'rgba(255,60,80,.85)'; fg.lineWidth = 3; fg.beginPath(); fg.arc(q.x, q.y, rr, 0, Math.PI * 2); fg.stroke();
    fg.beginPath(); [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => { fg.moveTo(q.x + dx * (rr - 8), q.y + dy * (rr - 8)); fg.lineTo(q.x + dx * (rr + 8), q.y + dy * (rr + 8)); }); fg.stroke();
  }
  // enemy glove streak
  for (let i = streak.length - 1; i >= 0; i--) { streak[i].life -= rdt; if (streak[i].life <= 0) streak.splice(i, 1); }
  for (let i = 1; i < streak.length; i++) {
    const a = streak[i].life / 0.22;
    fg.strokeStyle = `rgba(255,${190 + a * 60},${170 + a * 80},${a * 0.9})`; fg.lineWidth = 3 + a * 16;
    fg.beginPath(); fg.moveTo(streak[i - 1].x, streak[i - 1].y); fg.lineTo(streak[i].x, streak[i].y); fg.stroke();
  }
}


// ZONE 中は敵の拳だけ光らせる(3D は色を抜くので 2D で上から光を足す)
function zoneGlow() {
  fg.save(); fg.globalCompositeOperation = 'lighter';
  for (let s = 0; s < 2; s++) {
    const p = toScreen(EF.gp[s]), r = Math.min(innerWidth, innerHeight) * 0.11 * (1 + Math.sin(clock * 12 + s) * 0.12);
    const gr = fg.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, 'rgba(255,120,90,.85)'); gr.addColorStop(0.45, 'rgba(255,40,60,.4)'); gr.addColorStop(1, 'rgba(255,0,40,0)');
    fg.fillStyle = gr; fg.beginPath(); fg.arc(p.x, p.y, r, 0, Math.PI * 2); fg.fill();
  }
  fg.restore();
}
