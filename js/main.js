'use strict';
// メインループ
/* ================= main loop ================= */
let last = performance.now(), clock = 0;
const _hw = new THREE.Vector3(), _hips = new THREE.Vector3(), _ehead = new THREE.Vector3(), _ehips = new THREE.Vector3();
H.vx = 0; H.vy = 0;
spawnEnemy(1);
/* ---- KO スローリプレイ: 体の全パーツの姿勢を毎フレーム記録し、KO 後に別アングルのスローで再生 ---- */
const RP = { objs: null, key: null, buf: [], pool: [], koT: 0, t0: 0, t1: 0, live: null };
function rpObjs() {
  if (RP.key === EF.root && RP.objs) return RP.objs;
  const o = []; P.root.traverse(x => o.push(x)); EF.root.traverse(x => o.push(x)); BACK_ROPES.forEach(r => r.seg.forEach(m => o.push(m)));
  RP.objs = o; RP.key = EF.root; RP.pool.push(...RP.buf); RP.buf.length = 0; return o;
}
function rpWrite(a, objs) { let k = 0; for (const x of objs) { const p = x.position, q = x.quaternion, c = x.scale; a[k++] = p.x; a[k++] = p.y; a[k++] = p.z; a[k++] = q.x; a[k++] = q.y; a[k++] = q.z; a[k++] = q.w; a[k++] = c.x; a[k++] = c.y; a[k++] = c.z; a[k++] = x.visible ? 1 : 0; } }
function rpRead(a, objs) { let k = 0; for (const x of objs) { x.position.set(a[k], a[k + 1], a[k + 2]); x.quaternion.set(a[k + 3], a[k + 4], a[k + 5], a[k + 6]); x.scale.set(a[k + 7], a[k + 8], a[k + 9]); x.visible = a[k + 10] > 0.5; k += 11; } }
function rpRecord(rt) {
  const objs = rpObjs(), n = objs.length * 11;
  let fr = RP.pool.pop(); if (!fr || fr.d.length !== n) fr = { d: new Float32Array(n) };
  fr.t = rt; rpWrite(fr.d, objs); RP.buf.push(fr);
  while (RP.buf.length && RP.buf[0].t < rt - 4) RP.pool.push(RP.buf.shift());
}
function startReplay() {
  P.front.forEach(m => m.visible = true); P.buck.forEach(m => m.visible = true); P.frontShown = true;
  const objs = rpObjs(); if (RP.buf.length < 10) return;
  RP.live = new Float32Array(objs.length * 11); rpWrite(RP.live, objs);
  RP.t0 = Math.max(RP.buf[0].t, RP.koT - 0.25); RP.t1 = Math.min(RP.buf[RP.buf.length - 1].t, RP.koT + 1.3);
  S.replay = { t: RP.t0, idx: 0 };
  stars.forEach(m => m.visible = false); hideBubble(); $('#tele').style.opacity = 0; $('#pops').innerHTML = '';
  $('#replay').classList.add('on'); announce(pick(['Let\'s see that again!', 'Replay!']), true);
}
function endReplay() { rpRead(RP.live, RP.objs); S.replay = null; $('#replay').classList.remove('on'); }
function replayFrame(rdt) {
  const R = S.replay;
  R.t += rdt * (R.t < RP.koT + 0.2 ? 0.3 : 1.4); // 決めの瞬間はスーパースロー
  if (R.t >= RP.t1) { endReplay(); return false; }
  const b = RP.buf; while (R.idx < b.length - 2 && b[R.idx + 1].t <= R.t) R.idx++;
  rpRead(b[R.idx].d, RP.objs); P.front.forEach(m => m.visible = true); P.buck.forEach(m => m.visible = true); P.xeyes.forEach(m => m.visible = false); P.root.updateMatrixWorld(true); EF.root.updateMatrixWorld(true);
  const hE = EF.head.getWorldPosition(new THREE.Vector3()), hP = P.head.getWorldPosition(new THREE.Vector3());
  const u = clamp((R.t - RP.t0) / (RP.t1 - RP.t0), 0, 1), f = clamp((R.t - RP.koT) / 1.2, 0, 1);
  const tgt = hP.lerp(hE, 0.5 + 0.5 * f); tgt.y = Math.max(0.7, tgt.y - f * 0.3);
  const ang = 1.3 + u * 0.95, rad = (S.portrait ? 2.4 : 1.7) + u * 1.6;
  camera.position.set(tgt.x + Math.sin(ang) * rad, tgt.y + 0.1 + u * 0.7, tgt.z + Math.cos(ang) * rad); camera.lookAt(tgt);
  const fov = S.baseFov - 6 + u * 6; camera.fov = fov; camera.updateProjectionMatrix();
  crowd.update(rdt);
  renderer.render(scene, camera);
  fg.setTransform(DPR, 0, 0, DPR, 0, 0); fg.clearRect(0, 0, innerWidth, innerHeight);
  recFrame();
  return true;
}
const PERF = { acc: 0, n: 0, slow: 0 };
function perfWatch(dtRaw) {
  if (S.mode !== 'play' || document.hidden) return;
  PERF.acc += dtRaw; PERF.n++;
  if (PERF.acc >= 2) { const avg = PERF.acc / PERF.n * 1000; PERF.acc = 0; PERF.n = 0;
    if (avg > 24 && QUAL > 0.65) { if (++PERF.slow >= 2) { QUAL = QUAL > 0.9 ? 0.8 : 0.65; PERF.slow = 0; resize(); } } else PERF.slow = 0; }
}
// スタミナ: 急な方向転換・急停止(加速度)で減る。なめらかな∞はほぼ減らない。空になると息切れして動きが重くなる
const ST = { A0: 28, K: 0.01, REGEN: 0.3 };
let stEl = null;
function staminaUpdate(acc, rdt) {
  if (S.mode !== 'play' || S.replay) return;
  S.accS = lerp(S.accS || 0, acc, 1 - Math.exp(-rdt * 8));
  const cost = Math.max(0, S.accS - ST.A0) * ST.K * ((S.rule && S.rule.stK) || 1);
  S.st = clamp((S.st ?? 1) + (cost > 0 ? -cost : ST.REGEN) * rdt, 0, 1);
  if (S.st <= 0 && !S.tired) { S.tired = true; S.tiredN = (S.tiredN || 0) + 1; popup('息切れ…', 'sm guard'); sfx.grr(); if (E.state === 'idle') E.nextT = Math.min(E.nextT, 0.1); } // バテたら相手はすぐ攻めてくる
  if (S.tired && S.st >= 0.6) S.tired = false;
  if (!stEl) stEl = $('#pbar .sf');
  stEl.style.width = (S.st * 100).toFixed(1) + '%'; $('#pbar').classList.toggle('tired', !!S.tired);
}
function staminaW() { if (S.mode !== 'play') return 1; if (S.tired) return 0.16; const st = S.st ?? 1; return st > 0.3 ? 1 : 0.45 + st / 0.3 * 0.55; }
function frame(now) {
  perfWatch(Math.min(0.2, (now - last) / 1000));
  const rdt = Math.min(0.05, (now - last) / 1000); last = now;
  S.rt = (S.rt || 0) + rdt;
  if (S.replayAt && S.rt >= S.replayAt) { S.replayAt = 0; if (S.mode === 'play') startReplay(); }
  if (S.replay && replayFrame(rdt)) { requestAnimationFrame(frame); return; }
  // time scale
  if (S.hitStop > 0) { S.hitStop -= rdt; S.ts = 0.03; }
  else if (S.slowT > 0) { S.slowT -= rdt; S.ts = lerp(S.ts, 0.2, 1 - Math.exp(-rdt * 30)); }
  else if (S.microT > 0) { S.microT -= rdt; S.ts = 0.4; }
  else S.ts = lerp(S.ts, S.zone ? 0.82 : 1, 1 - Math.exp(-rdt * 7));
  const dt = rdt * S.ts; clock += dt;
  S.counterT = Math.max(0, S.counterT - rdt); S.punchCD = Math.max(0, S.punchCD - rdt);
  if (S.mode === 'play') S.playT += rdt;
  if ((S.gm === 'daily' || S.gm === 'chal') && S.mode === 'play') {
    if (!S.replay && !(S.koTimer > 0)) S.dailyT -= rdt;
    if (E.hp < S.lastEhp) { addScore(Math.round(S.lastEhp - E.hp) * 2); } S.lastEhp = E.hp;
    $('#ko').textContent = '⏱ ' + Math.max(0, Math.ceil(S.dailyT)) + '  ' + S.score + '点';
    if (S.dailyT <= 0) dailyEnd();
  }

  // player head
  keyInput(rdt);
  const ps = S.hitStop > 0 ? 0.05 : Math.max(S.ts, 0.55);
  let tx = H.tx, ty = H.ty;
  if (S.tired && S.mode === 'play') { tx = lerp(tx, 0, 0.7); ty = lerp(ty, -0.25, 0.7); } // 息切れ: 真ん中で棒立ち気味になる
  if (PP.punch) { tx *= 0.75; ty = lerp(ty, -0.15, 0.3); }
  if (S.mode === 'over' || S.mode === 'title') { tx = S.mode === 'title' ? Math.sin(clock * 1.3) * 0.7 : H.x; ty = S.mode === 'title' ? -0.35 + Math.sin(clock * 2.6) * 0.35 : -0.9; }
  const px = H.x, py = H.y;
  { const W = 30 * staminaW(), Z = 0.55, T = rdt * ps, n = Math.max(1, Math.ceil(T * 240)), h = T / n;
    H.ux = H.ux || 0; H.uy = H.uy || 0;
    for (let i = 0; i < n; i++) {
      H.ux += (W * W * (tx - H.x) - 2 * Z * W * H.ux) * h; H.uy += (W * W * (ty - H.y) - 2 * Z * W * H.uy) * h;
      H.x += H.ux * h; H.y += H.uy * h;
    } }
  H.vx = (H.x - px) / Math.max(rdt, 1e-3); H.vy = (H.y - py) / Math.max(rdt, 1e-3);
  const osvx = H.svx || 0, osvy = H.svy || 0;
  { const sk = 1 - Math.exp(-rdt * 10); H.svx = lerp(H.svx || 0, H.vx, sk); H.svy = lerp(H.svy || 0, H.vy, sk); }
  staminaUpdate(Math.hypot(H.svx - osvx, H.svy - osvy) / Math.max(rdt, 1e-3), rdt);
  const kd = Math.exp(-rdt * 7); H.kx *= kd; H.ky *= kd; H.kz *= kd;
  if (S.mode === 'play' && !(S.rush > 0)) updateInfinity(rdt);
  if (S.rush > 0) { S.rush -= rdt; S.rhythm = Math.max(0, S.rush / 3); if (S.rush <= 0) endRush(); }
  S.bufT = Math.max(0, (S.bufT || 0) - rdt); if (S.bufT > 0 && !PP.punch && S.punchCD <= 0) punch();
  autoPunch(rdt);
  if (BGM.lp) BGM.lp.frequency.setTargetAtTime(S.ts < 0.6 ? 650 : 18000, AC.currentTime, 0.05);

  // enemy / punches
  if (S.mode === 'play' || S.mode === 'over' || S.mode === 'title') updateEnemy(S.mode === 'title' ? dt * 0.6 : dt);
  updatePunch(rdt * Math.max(S.ts, 0.5));
  if (S.koTimer > 0) {
    S.koTimer -= rdt;
    if (S.koTimer <= 0 && S.mode === 'play' && S.gm === 'tour') { if (S.tourIdx >= ROSTER.length - 1) tourWin(); else tourNext(); }
    else if (S.koTimer <= 0 && S.mode === 'play') {
      S.lv++; S.hp = Math.min(100, S.hp + 30); spawnEnemy(S.lv);
      announce('Round ' + (S.lv <= 10 ? NUMW[S.lv] : S.lv) + '. Fight!', true);
      popup('ROUND ' + S.lv, 'mid milestone'); setTimeout(() => S.mode === 'play' && popup('FIGHT!', 'big counter'), 700);
    }
  }
  if (S.overTimer > 0) { S.overTimer -= rdt; if (S.overTimer <= 0) showResult(); }

  // pose player
  headWorld(H.x, H.y, _hw).add(_v1.set(H.kx * 0.3, H.ky * 0.2, H.kz * 0.4));
  S.hipX = lerp(S.hipX || 0, H.x * 0.13, 1 - Math.exp(-rdt * 6)); // 胴は遅れてついてくる → 速く動くほど上半身が傾く
  _hips.set(S.hipX - H.vx * 0.004, 1.0 + Math.min(0, H.y) * 0.3, 0.12 - Math.min(0, H.y) * 0.08);
  const pg = (s) => {
    const sx = s ? 1 : -1, g = P.gp[s];
    const want = _v2.copy(_hw).add(_v3.set(sx * 0.14, -0.1, -0.2));
    if (PP.punch && PP.punch.side === s) {
      const t = PP.punch.t, e = t < 0.085 ? Math.pow(t / 0.085, 0.7) : Math.max(0, 1 - (t - 0.085) / 0.165);
      const tgt = _v4.copy(EF.head.position).add(_v1.set(-sx * 0.03, -0.02, 0.15));
      want.lerp(tgt, e); g.copy(want); return;
    }
    g.lerp(want, 1 - Math.exp(-rdt * 30));
  };
  pg(0); pg(1);
  poseFighter(P, _hips, _hw, -1);
  { const sp = Math.min(0.28, Math.hypot(H.svx || 0, H.svy || 0) * 0.035); P.head.scale.set(0.125 * (1 + sp), 0.13 * (1 - sp * 0.6), 0.125 * (1 + sp * 0.3)); P.head.rotation.z = clamp(-(H.svx || 0) * 0.03, -0.35, 0.35); }
  P.gloveMat.emissive.setRGB(S.rhythm * 0.15, S.rhythm * 0.5, S.rhythm * 0.6);

  // pose enemy
  E.sway = Math.sin(clock * 2.2) * 0.06;
  E.snap.multiplyScalar(Math.exp(-dt * 6)); E.miss *= Math.exp(-dt * 3.5);
  const wind = E.state === 'windup' ? clamp(E.t / E.cur.wind, 0, 1) * (E.cur.side ? 1 : -1) : 0;
  _ehead.set(E.sway + E.snap.x - wind * 0.08, 1.64 + Math.abs(Math.sin(clock * 4.4)) * 0.02 + E.snap.y, -1.6 + E.snap.z + (E.state === 'travel' ? 0.08 : 0));
  _ehead.z += E.miss * 0.2; _ehead.y -= E.miss * 0.06;
  if (E.state === 'taunt') { _ehead.x += Math.sin(clock * 9) * 0.07; _ehead.y += Math.abs(Math.sin(clock * 9)) * 0.03; }
  if (E.state === 'angry') { _ehead.y -= Math.abs(Math.sin(E.t * 11)) * 0.07; _ehead.x += Math.sin(clock * 47) * 0.012; }
  _ehips.set(E.sway * 0.4, 1.0, -1.68);
  poseFighter(EF, _ehips, _ehead, 1);
  E.hurtT = Math.max(0, E.hurtT - dt); E.wob *= Math.exp(-dt * 5);
  { const w = E.wob * Math.sin(clock * 38), b = EF.headBase; EF.head.scale.set(b * (1 + w * 0.25), b * (1 - w * 0.22), b * (1 + w * 0.1)); EF.head.rotation.set(-E.snap.z * 2, E.snap.x * 4, E.snap.x * 2.5); if (E.state === 'ko') EF.head.rotation.x -= E.fall * 0.6; }
  { const show = S.mode !== 'play' || S.koCam > 0 || !!window.__iw.cam; if (P.frontShown !== show) { P.frontShown = show; P.front.forEach(m => m.visible = show); P.buck.forEach(m => m.visible = show); } }
  faceUpdate(P, S.red > 0.25 || S.mode === 'over', false, rdt, S.slowT > 0 || PP.punch ? 'wow' : null);
  faceUpdate(EF, E.hurtT > 0 || E.state === 'stun' || !!(E.whiff && E.whiff.type === 'mega'), E.state === 'ko', rdt, E.state === 'taunt' ? 'smug' : E.state === 'angry' ? 'angry' : null);
  { const bb = $('#bubble'); if (E.state === 'taunt' || E.state === 'angry') { const q = toScreen(_v1.copy(_ehead).add(_v2.set(0, 0.36, 0))); bb.style.left = q.x + 'px'; bb.style.top = q.y + 'px'; } else if (bb.style.opacity !== '0') hideBubble(); }
  if (EF.teeth) EF.teeth.scale.x = 0.42 * (EF.teethLeft || 1);
  { const C = _v1.set(0, 0, -1.68); EF.body.position.copy(C).negate();
    EF.legStraight = E.state === 'ko' ? clamp((E.t - 0.35) / 0.6, 0, 1) : 0;
    if (E.state === 'ko') { const k = koPose(E.t); EF.root.position.set(C.x + k.dx, k.y, C.z + k.dz); EF.root.rotation.set(-k.tilt, k.spin, 0); }
    else { EF.root.position.copy(C); EF.root.rotation.set(0, 0, 0); if (E.whiff) whiffPose(E.whiff, EF.root); } }
  EF.root.updateMatrixWorld(true);
  if (E.state === 'ko' || E.whiff) { const L = floorLift(EF); if (L > 0) { EF.root.position.y += L; EF.root.updateMatrixWorld(true); } }
  ropeUpdate(EF, E.state === 'ko', Math.min(dt, 0.05)); updateStars(E.state === 'stun' || (E.state === 'ko' && E.t > 1.25) || (E.whiff && E.whiff.type === 'mega' && E.whiff.t > 0.8), EF.head.getWorldPosition(_v2));

  // camera
  S.shake = Math.max(0, S.shake - rdt * 1.6);
  const sh = S.shake * S.shake * 0.25;
  const cz = S.portrait ? 2.4 : 1.9;
  camera.position.set(_hw.x * 0.55 + 0.12 + rand(-sh, sh), (S.portrait ? 2.8 : 2.1) + (_hw.y - HEAD_BASE_Y) * 0.4 + rand(-sh, sh), cz);
  camera.lookAt(_hw.x * 0.25, S.portrait ? 1.15 : 1.42, -1.6);
  camera.rotateZ(clamp(-H.x * 0.05 - H.vx * 0.006, -0.12, 0.12));
  if (S.koCam > 0) {
    S.koCam -= rdt;
    const prog = 1 - S.koCam / 2.8, w = Math.min(1, prog * 5) * Math.min(1, S.koCam / 0.5), wE = w * w * (3 - 2 * w);
    const tgt = EF.root.position.clone(); tgt.y = 0.9;
    const ang = 0.9 + prog * 1.1, rad = S.portrait ? 3.6 : 3.0;
    const cp = new THREE.Vector3(tgt.x + Math.sin(ang) * rad, 1.5 + prog * 0.6, tgt.z + Math.cos(ang) * rad);
    const nl = new THREE.Vector3(_hw.x * 0.25, S.portrait ? 1.15 : 1.42, -1.6);
    camera.position.lerp(cp, wE); camera.lookAt(nl.lerp(tgt, wE));
  }
  { const fov = S.baseFov - (1 - S.ts) * 7; if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); } }
  // JUST 中は残像
  if (S.slowT > 0 && S.mode === 'play') { S.ghostT -= rdt; if (S.ghostT <= 0) { S.ghostT = 0.09; spawnGhost(); } }
  updateGhosts(rdt);
  crowd.update(rdt); updateParts(dt); updateDebris(dt);
  if (crowdGain) crowdGain.gain.value = 0.04 + crowd.boost * 0.12;

  // overlays
  S.flash = Math.max(0, S.flash - rdt * 3); S.red = Math.max(0, S.red - rdt * 2.2); S.lines = Math.max(0, S.lines - rdt * 1.8);
  $('#flash').style.opacity = S.flash * 0.6;
  $('#red').style.opacity = S.red;
  $('#lines').style.opacity = Math.max(S.lines, S.slowT > 0 ? 0.35 : 0);
  $('#slow').style.opacity = clamp((1 - S.ts) * 1.25, 0, 1);
  const tele = $('#tele');
  if (S.mode === 'play' && E.state === 'windup' && E.cur) {
    const p = toScreen(_v1.copy(_ehead).add(_v2.set(0, 0.3, 0)));
    tele.textContent = E.cur.type === 'swing' ? (E.cur.side ? '← 左へ逃げろ!' : '右へ逃げろ! →') : PT[E.cur.type].tele; tele.style.left = p.x + 'px'; tele.style.top = p.y + 'px';
    tele.style.opacity = 1; tele.style.background = E.cur.type === 'mega' ? 'rgba(190,0,255,.95)' : ZONE_T.has(E.cur.type) ? 'rgba(255,140,0,.95)' : 'rgba(255,40,60,.9)';
  } else tele.style.opacity = 0;

  if (S.mode === 'play' && !S.replay) rpRecord(S.rt);
  if (window.__iw.cam) { camera.position.fromArray(__iw.cam[0]); camera.lookAt(new THREE.Vector3().fromArray(__iw.cam[1])); }
  renderer.render(scene, camera);
  drawFx(rdt);
  recFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
