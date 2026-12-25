'use strict';
// ファイターのモデル・ポーズ・顔
/* ================= fighters ================= */
function makeFighter(o) {
  const f = { o };
  const skin = toon(o.skin), glove = toon(o.glove, { emissive: new THREE.Color(0x000000) }), shorts = toon(o.shorts);
  f.gloveMat = glove; f.skinMat = skin;
  f.root = new THREE.Group(); scene.add(f.root); f.body = new THREE.Group(); f.root.add(f.body);
  f.head = mesh(SPH, skin, 1.07); f.head.scale.setScalar(0.125); f.body.add(f.head);
  if (o.face) buildFace(f, o, skin);
  else {
    f.head.scale.set(0.125, 0.13, 0.125);
    const hairM = toon(0x1a1a22);
    const hair = new THREE.Mesh(SPH, hairM); hair.scale.set(1.05, 0.92, 1.05); hair.position.set(0, 0.16, 0.08); f.head.add(hair);
    for (let i = 0; i < 7; i++) { const c = mesh(new THREE.ConeGeometry(0.22, 0.6, 6), hairM, 1.1); const a = (i / 6 - 0.5) * 2.2; c.position.set(Math.sin(a) * 0.75, 0.55 - Math.abs(a) * 0.1, 0.55); c.rotation.set(1.1, 0, -a * 0.6); f.head.add(c); }
    [-1, 1].forEach(s => { const e = mesh(SPH, skin, 1.12); e.scale.set(0.18, 0.28, 0.14); e.position.set(s * 1.0, -0.05, 0); f.head.add(e); });
  }
  const tr = o.torsoR || 0.2; f.tr = tr;
  f.torso = limbMesh(new THREE.CylinderGeometry(1, 0.95, 1, 16), skin, tr * 0.86); f.torso.userData.rz = tr * 0.68; f.body.add(f.torso);
  f.chest = limbMesh(new THREE.CylinderGeometry(1, 0.9, 1, 16), skin, tr); f.chest.userData.rz = tr * 0.72; f.body.add(f.chest);
  f.balls = {};
  const ball = (k, sx, sy, sz) => { const m = mesh(SPH, skin, 1.05); m.scale.set(sx, sy, sz); f.body.add(m); f.balls[k] = m; };
  ball('waist', tr * 0.86, tr * 0.5, tr * 0.68); ball('mid', tr * 0.93, tr * 0.55, tr * 0.7); ball('shoulder', tr * 1.12, 0.08, tr * 0.74);
  f.balls.sh = [0, 1].map(() => { const m = mesh(SPH, skin, 1.08); m.scale.setScalar(0.062); f.body.add(m); return m; });
  f.neck = limbMesh(CYL, skin, 0.06); f.body.add(f.neck);
  // ボクサーパンツ(胴まわり+太もも+ベルト+サイドライン)
  const beltM = toon(o.belt || 0xffffff), w = Math.max(0.19, (o.torsoR || 0.2) * 0.95);
  const trunkTex = (hem) => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#' + new THREE.Color(o.shorts).getHexString(); g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#' + new THREE.Color(o.belt || 0xffffff).getHexString(); [0.25, 0.75].forEach(u => g.fillRect(u * 128 - 5, 0, 10, 64));
    if (hem) g.fillRect(0, 0, 128, 7);
    const t = new THREE.CanvasTexture(c); return toon(0xffffff, { map: t }); };
  f.trunk = mesh(new THREE.CylinderGeometry(1, 1.1, 1, 20), trunkTex(false), 1.05); f.trunk.scale.set(w, 0.25, w * 0.8); f.body.add(f.trunk);
  f.belt = mesh(new THREE.CylinderGeometry(1, 1, 1, 18), beltM, 1.06); f.belt.scale.set(w * 1.03, 0.065, w * 0.8); f.body.add(f.belt);
  f.tleg = [0, 1].map(() => { const l = limbMesh(new THREE.CylinderGeometry(1.12, 1, 1, 16), trunkTex(true), 0.112); f.body.add(l); return l; });
  // 脚: 太もも→ひざ→すね(2関節)+ブーツ+足 / 腕: 上腕→ひじ→前腕+グローブ(拳・親指・手首カフ)
  const bootM = toon(o.boots || 0x15151c), laceM = toon(0xffffff);
  const ball2 = (r, mat) => { const m = mesh(SPH, mat || skin, 1.08); m.scale.setScalar(r); f.body.add(m); return m; };
  f.thigh = [0, 1].map(() => { const l = limbMesh(new THREE.CylinderGeometry(0.72, 1, 1, 16), skin, 0.088); f.body.add(l); return l; });
  f.shin = [0, 1].map(() => { const l = limbMesh(new THREE.CylinderGeometry(0.62, 1, 1, 16), skin, 0.072); f.body.add(l); return l; });
  f.knee = [0, 1].map(() => ball2(0.064));
  f.boot = [0, 1].map(() => { const l = limbMesh(new THREE.CylinderGeometry(1, 0.92, 1, 16), bootM, 0.06); f.body.add(l); return l; });
  f.foot = [0, 1].map(() => { const m = mesh(SPH, bootM, 1.08); m.scale.set(0.068, 0.05, 0.125); f.body.add(m); return m; });
  f.upper = [0, 1].map(() => { const l = limbMesh(new THREE.CylinderGeometry(0.8, 1, 1, 16), skin, 0.064); f.body.add(l); return l; });
  f.fore = [0, 1].map(() => { const l = limbMesh(new THREE.CylinderGeometry(0.78, 1, 1, 16), skin, 0.056); f.body.add(l); return l; });
  f.elbow = [0, 1].map(() => ball2(0.052));
  f.gloves = [0, 1].map(s => {
    const g = new THREE.Group(), sx = s ? 1 : -1;
    const fist = mesh(SPH, glove, 1.1); fist.scale.set(0.105, 0.112, 0.1); fist.position.y = 0.012; g.add(fist);
    const th = mesh(SPH, glove, 1.12); th.scale.set(0.038, 0.06, 0.04); th.position.set(-sx * 0.078, -0.015, 0.035); th.rotation.z = sx * 0.4; g.add(th);
    const cuff = mesh(new THREE.CylinderGeometry(0.07, 0.074, 0.1, 16), glove, 1.08); cuff.position.y = -0.1; g.add(cuff);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.016, 16), laceM); band.position.y = -0.075; g.add(band);
    f.body.add(g); return g;
  });
  f.gp = [new THREE.Vector3(), new THREE.Vector3()];
  return f;
}
/* ---- 濃いおふざけ顔 ---- */
const BLACK = new THREE.MeshBasicMaterial({ color: 0x111111 }), WHITE = toon(0xffffff);
function buildFace(f, o, skin) {
  const H0 = f.head, add = (m, x, y, z, sx, sy, sz) => { m.position.set(x, y, z); m.scale.set(sx, sy, sz); H0.add(m); return m; };
  const hb = o.headS || 0.155; H0.scale.setScalar(hb); f.headBase = hb;
  const hairM = toon(o.hairC || 0x1a1a22), skinD = toon(new THREE.Color(o.skin).multiplyScalar(0.85).getHex());
  // 顎(デカ顎+ケツアゴ)
  add(mesh(SPH, skin, 1.06), 0, -0.55, 0.22, 0.82, 0.6, 0.78);
  if (o.chin) [-1, 1].forEach(s => add(mesh(SPH, skin, 1.08), s * 0.15, -0.98, 0.5, 0.24, 0.24, 0.24));
  // 耳
  [-1, 1].forEach(s => add(mesh(SPH, skin, 1.12), s * 1.0, -0.05, 0, 0.2, 0.3, 0.15));
  // 鼻
  add(mesh(SPH, toon(o.nose || new THREE.Color(o.skin).lerp(new THREE.Color(0xff5050), 0.25).getHex()), 1.1), 0, -0.08, 1.02, 0.24, 0.3, 0.26);
  // 目(白目+黒目)・×目
  f.pupils = []; f.xeyes = []; f.eyes = [];
  [-1, 1].forEach(s => {
    const w = add(mesh(SPH, WHITE, 1.18), s * 0.34, 0.2, 0.84, 0.22, 0.2, 0.13); f.eyes.push(w);
    const p = add(new THREE.Mesh(SPH, BLACK), s * 0.34, 0.2, 0.96, 0.09, 0.11, 0.06); p.userData.bx = s * 0.34; f.pupils.push(p);
    const xg = new THREE.Group(); xg.position.set(s * 0.34, 0.2, 0.98); xg.visible = false; H0.add(xg);
    [-1, 1].forEach(r => { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), BLACK); b.scale.set(0.36, 0.08, 0.05); b.rotation.z = r * 0.78; xg.add(b); });
    f.xeyes.push(xg);
  });
  if (o.shades) {
    const sg = new THREE.Group(); H0.add(sg); f.shades = sg;
    [-1, 1].forEach(s => { const l = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), toon(0x111111)); l.position.set(s * 0.34, 0.2, 0.98); l.scale.set(0.5, 0.28, 0.1); sg.add(l); });
    const br = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), toon(0xffd700)); br.position.set(0, 0.28, 1.0); br.scale.set(1.3, 0.06, 0.06); sg.add(br);
  }
  // 太眉(怒り)
  f.brows = [-1, 1].map(s => { const b = add(mesh(new THREE.BoxGeometry(1, 1, 1), hairM), s * 0.34, 0.47, 0.9, 0.46, 0.14, 0.16); b.rotation.z = s * 0.38; b.userData.s = s; return b; });
  // 口(歯むき出し)
  f.mouth = add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), toon(0x3a0a10)), 0, -0.5, 0.92, 0.5, 0.14, 0.12);
  f.teeth = add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), WHITE), 0, -0.47, 0.97, 0.42, 0.07, 0.06);
  // ヒゲ
  if (o.stache) { const m = add(mesh(SPH, hairM, 1.1), 0, -0.3, 1.0, 0.5, 0.11, 0.14); m.rotation.z = 0; [-1, 1].forEach(s => { const t = add(mesh(SPH, hairM), s * 0.42, -0.38, 0.92, 0.18, 0.08, 0.1); t.rotation.z = s * 0.6; }); }
  if (o.beard) add(mesh(SPH, hairM, 1.06), 0, -0.78, 0.3, 0.78, 0.5, 0.7);
  if (o.stubble) add(new THREE.Mesh(SPH, toon(0x3a3030, { transparent: true, opacity: 0.35 })), 0, -0.6, 0.27, 0.84, 0.6, 0.8);
  // 髪型
  const hs = o.hair;
  if (hs === 'pomp') { add(mesh(SPH, hairM, 1.06), 0, 0.42, -0.05, 1.04, 0.75, 1.02); add(mesh(SPH, hairM, 1.06), 0, 0.92, 0.55, 0.75, 0.42, 0.95); }
  else if (hs === 'mohawk') { for (let i = 0; i < 6; i++) { const c = add(mesh(new THREE.ConeGeometry(0.2, 0.9, 5), hairM, 1.1), 0, 0.98 - Math.abs(i - 2.5) * 0.04, 0.7 - i * 0.3, 1, 1, 1); c.rotation.x = -0.25 * (i - 2.5) * 0.4; } }
  else if (hs === 'flattop') { add(mesh(new THREE.BoxGeometry(1, 1, 1), hairM, 1.05), 0, 0.88, -0.05, 1.75, 0.7, 1.7); }
  else if (hs === 'afro') { add(mesh(SPH, hairM, 1.04), 0, 0.85, -0.45, 1.5, 1.15, 1.25); }
  else if (hs === 'spiky') { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const c = add(mesh(new THREE.ConeGeometry(0.25, 0.9, 5), hairM, 1.1), Math.cos(a) * 0.55, 0.8, Math.sin(a) * 0.55 - 0.1, 1, 1, 1); c.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); } add(mesh(SPH, hairM), 0, 0.45, -0.05, 1.03, 0.7, 1.03); }
  if (o.goofy) { // 自キャラ: ツンツン頭・出っ歯・まんまる目・赤ほっぺ・鼻に絆創膏
    f.isPlayer = true;
    add(mesh(SPH, hairM, 1.05), 0, 0.38, -0.18, 1.0, 0.72, 0.95);
    for (let i = 0; i < 7; i++) { const c = mesh(new THREE.ConeGeometry(0.22, 0.6, 6), hairM, 1.1), a = (i / 6 - 0.5) * 2.2; c.position.set(Math.sin(a) * 0.75, 0.55 - Math.abs(a) * 0.1, -0.55); c.rotation.set(-1.1, 0, -a * 0.6); H0.add(c); }
    [-1, 0, 1].forEach(i => { const c = mesh(new THREE.ConeGeometry(0.18, 0.5, 6), hairM, 1.1); c.position.set(i * 0.32, 0.92, 0.25); c.rotation.set(0.5, 0, -i * 0.4); H0.add(c); }); // 前髪
    f.eyes.forEach((e, i) => e.scale.set(0.27, 0.29, 0.14));
    f.pupils.forEach((p, i) => p.scale.set(i ? 0.08 : 0.1, i ? 0.09 : 0.12, 0.06)); // 黒目の大きさが左右で違う
    [-1, 1].forEach(s => add(new THREE.Mesh(SPH, toon(0xff7a8a)), s * 0.56, -0.22, 0.72, 0.2, 0.12, 0.1)); // 赤ほっぺ
    const tape = add(mesh(new THREE.BoxGeometry(1, 1, 1), toon(0xd9a35c), 1.15), 0, 0.03, 1.29, 0.46, 0.11, 0.05); tape.rotation.z = 0.35; // 絆創膏
    f.front = H0.children.filter(c => c.position.z > 0.2);
    f.buck = [-1, 1].map(s => add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), WHITE), s * 0.065, -0.5, 1.0, 0.11, 0.2, 0.07)); // 出っ歯
  }
  if (o.band) { const band = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.03, 0.2, 20), toon(o.band)); band.position.y = 0.52; H0.add(band); }
  // 体型パーツ(毎フレーム poseFighter で配置)
  f.extra = [];
  if (o.build === 'muscle') [-1, 1].forEach(s => { const m = mesh(SPH, skin); m.scale.set(0.1, 0.065, 0.05); f.body.add(m); f.extra.push({ m, t: 0.8, x: s * 0.09, fwd: 0.82 }); });
  if (o.build === 'fat') { const m = mesh(SPH, skin, 1.05); m.scale.set(0.24, 0.22, 0.2); f.body.add(m); f.extra.push({ m, t: 0.3, x: 0, fwd: 0.55, belly: true }); }
  if (o.chestHair) { const m = new THREE.Mesh(SPH, toon(0x2a1a14)); m.scale.set(0.035, 0.06, 0.02); f.body.add(m); f.extra.push({ m, t: 0.66, x: 0, fwd: 0.98 }); }
}
// 表情・ゆがみ
function faceUpdate(f, hurt, ko, dt, mood) {
  if (!f.pupils) return;
  if (f.isPlayer) {
    if (f.frontShown === false) return; // 後ろ向きカメラ中は顔を描かない
    const wow = mood === 'wow' && !hurt;
    f.pupils.forEach((p, i) => { p.position.x = p.userData.bx * (wow ? 1 : 0.8) - H.x * 0.04; p.position.y = 0.2 - H.y * 0.04; p.visible = !hurt; });
    f.xeyes.forEach(x => x.visible = hurt);
    f.mouthOpen = lerp(f.mouthOpen || 0, hurt ? 1 : wow ? 0.6 : 0, 1 - Math.exp(-dt * 20));
    const mo = f.mouthOpen;
    f.mouth.scale.set(wow ? 0.34 : 0.8 - mo * 0.3, 0.16 + mo * 0.3, 0.12); f.mouth.position.y = -0.55 - mo * 0.1;
    f.teeth.visible = false; f.buck.forEach(b => b.position.y = -0.47 - mo * 0.02);
    f.brows.forEach(b => { b.rotation.z = b.userData.s * (hurt ? 0.5 : -0.22); b.position.y = hurt ? 0.45 : wow ? 0.66 : 0.56; });
    return;
  }
  f.pupils.forEach((p, i) => { p.position.x = p.userData.bx + clamp(H.x, -1, 1) * 0.07; p.position.y = 0.2 + H.y * 0.06; p.visible = !hurt && !ko; });
  f.xeyes.forEach(x => x.visible = hurt || ko);
  if (f.shades) f.shades.visible = !(hurt || ko);
  const open = ko ? 1 : hurt ? 0.8 : 0;
  f.mouthOpen = lerp(f.mouthOpen || 0, open, 1 - Math.exp(-dt * 20));
  f.mouth.scale.set(0.5 - f.mouthOpen * 0.15, 0.14 + f.mouthOpen * 0.3, 0.12); f.mouth.position.y = -0.5 - f.mouthOpen * 0.1;
  f.teeth.visible = f.mouthOpen < 0.4;
  f.brows.forEach(b => { b.rotation.z = b.userData.s * (hurt || ko ? -0.45 : 0.38); b.position.y = 0.47 + (hurt || ko ? 0.1 : 0); });
  // 煽り(ニヤけ・半目・片眉上げ)/ 悔しがり(真っ赤・眉ギュッ・歯ぎしり)
  const smug = mood === 'smug' && !hurt && !ko, angry = mood === 'angry' && !hurt && !ko;
  f.eyes.forEach(e => e.scale.y = smug ? 0.09 : angry ? 0.15 : 0.2);
  f.pupils.forEach(p => { p.scale.y = smug ? 0.05 : 0.11; if (smug) p.position.y = 0.17; });
  if (smug) { f.brows[1].position.y = 0.62; f.brows[1].rotation.z = -0.25; f.mouth.scale.x = 0.62; f.mouth.position.x = 0.08; f.mouth.rotation.z = 0.15; f.teeth.position.x = 0.08; f.teeth.rotation.z = 0.15; }
  else { f.mouth.position.x = 0; f.mouth.rotation.z = 0; f.teeth.position.x = 0; f.teeth.rotation.z = 0; }
  if (angry) { f.brows.forEach(b => { b.rotation.z = b.userData.s * 0.7; b.position.y = 0.4; }); f.mouth.scale.set(0.55, 0.1, 0.12); f.teeth.visible = true; }
  const red = angry ? 0.35 + Math.sin(clock * 30) * 0.1 : 0;
  f.skinMat.emissive.setRGB(red, 0, 0);
}
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
// pose: hips, head positions (world), facing dir fz (+1 faces +z), gloves gp
function ik2(a, b, L1, L2, hint) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length() || 1e-4; d.divideScalar(len);
  if (len >= L1 + L2 - 1e-3) return a.clone().lerp(b, L1 / (L1 + L2)); // 伸びきったらそのまま伸びる
  const x = (L1 * L1 - L2 * L2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  const p = hint.clone().addScaledVector(d, -hint.dot(d)); if (p.lengthSq() < 1e-6) p.set(0, 0, 1); p.normalize();
  return a.clone().addScaledVector(d, x).addScaledVector(p, h);
}
function alignY(o, dir) { if (dir.y < 0) o.quaternion.setFromUnitVectors(DOWN, dir).multiply(QZ180); else o.quaternion.setFromUnitVectors(UP, dir); }
function poseFighter(f, hips, head, fz) {
  f.head.position.copy(head);
  if (f.o.face) f.head.rotation.y = fz > 0 ? 0 : Math.PI;
  const neck = _v1.copy(head).add(_v2.set(0, -0.2 - (f.headBase ? 0.03 : 0), -0.02 * fz));
  if (neck.y - hips.y < 0.3) { hips = hips.clone(); hips.y = neck.y - 0.3; } // しゃがむと腰も落とす(胴が水平以下にならない)
  const chest = new THREE.Vector3(hips.x + (neck.x - hips.x) * 0.38, hips.y + (neck.y - hips.y) * 0.5, hips.z + (neck.z - hips.z) * 0.38);
  setLimb(f.torso, hips, chest); setLimb(f.chest, chest, neck);
  f.balls.waist.position.copy(hips); f.balls.mid.position.copy(chest); f.balls.mid.quaternion.copy(f.chest.quaternion);
  f.balls.shoulder.position.copy(neck).addScaledVector(_d.subVectors(neck, chest).normalize(), -0.03); f.balls.shoulder.quaternion.copy(f.chest.quaternion);
  setLimb(f.neck, neck, head);
  const tilt = (head.x - hips.x) * 0.25;
  // パンツは腹の傾きに半分ついていく
  const tq = new THREE.Quaternion().slerp(f.torso.quaternion, 0.55);
  f.trunk.quaternion.copy(tq); f.belt.quaternion.copy(tq);
  f.trunk.position.copy(hips).add(_v2.set(0, -0.07, 0).applyQuaternion(tq)); f.belt.position.copy(hips).add(_v2.set(0, 0.07, 0).applyQuaternion(tq));
  f.pathPt = t => t < 0.5 ? hips.clone().lerp(chest, t / 0.5) : chest.clone().lerp(neck, (t - 0.5) / 0.5);
  for (let s = 0; s < 2; s++) {
    const sx = s ? 1 : -1;
    const hipJ = _v3.set(hips.x + sx * 0.1, hips.y - 0.08, hips.z);
    const foot = _v4.set(sx * 0.2 + tilt * 0.2, 0.06, hips.z - fz * (s ? 0.12 : -0.12));
    const hip = hipJ.clone(), ankle = new THREE.Vector3(foot.x, 0.11, foot.z);
    if (f.legStraight > 0) { const k = f.legStraight; ankle.lerp(_v2.set(hip.x + sx * 0.05, hip.y - 0.875, hip.z + fz * 0.02), k); } // KO: 脚をまっすぐ伸ばす
    const knee = ik2(hip, ankle, 0.44, 0.44, _v2.set(sx * 0.15, 0, fz));
    setLimb(f.thigh[s], hip, knee); setLimb(f.shin[s], knee, ankle); f.knee[s].position.copy(knee);
    setLimb(f.boot[s], ankle, ankle.clone().lerp(knee, 0.33));
    f.foot[s].position.set(ankle.x, ankle.y - 0.06, ankle.z + fz * 0.05);
    const top = hip.clone(); top.y += 0.04; top.x -= sx * 0.02;
    setLimb(f.tleg[s], top, hip.clone().lerp(knee, 0.62));
    const sh = new THREE.Vector3(sx * (f.tr * 1.02), -0.04, 0).applyQuaternion(f.chest.quaternion).add(neck); f.balls.sh[s].position.copy(sh);
    const g = f.gp[s];
    const elbow = ik2(sh, g, 0.3, 0.27, _v2.set(sx * 0.75, -0.65, -fz * 0.15));
    const fdir = _v4.subVectors(g, elbow).normalize(), wrist = g.clone().addScaledVector(fdir, -0.085);
    setLimb(f.upper[s], sh, elbow); setLimb(f.fore[s], elbow, wrist); f.elbow[s].position.copy(elbow);
    f.gloves[s].position.copy(g); alignY(f.gloves[s], fdir);
  }
  if (f.extra) f.extra.forEach(e => { const r = f.o.torsoR || 0.2; e.m.position.copy(f.pathPt(e.t)); e.m.position.x += e.x; e.m.position.z += fz * r * e.fwd; if (e.belly) e.m.position.y -= 0.02; });
}

const P = makeFighter({ skin: 0xe9b88f, glove: 0x18c8ff, shorts: 0x101830, torsoR: 0.17, face: true, goofy: true, headS: 0.14 });

const ROSTER = [
  { name: 'ゴンゾ・タカギ', skin: 0xd9a07a, glove: 0xff2a3d, shorts: 0xffd400, hair: 'pomp', stache: true, chin: true, build: 'muscle', chestHair: true, aim: { lock: 0.45, lead: 0, err: 0.14 }, style: '大ぶり' },
  { name: 'アイアン・ボルカ', skin: 0x8c5a3c, glove: 0xffe14a, shorts: 0x2a2a2a, hair: 'mohawk', hairC: 0xff2a8a, build: 'muscle', stubble: true, aim: { lock: 0.6, lead: 0, err: 0.06 }, style: '力まかせ' },
  { name: 'ミスター・ツンドラ', skin: 0xf5d7c4, glove: 0x6af0ff, shorts: 0x2246ff, hair: 'flattop', hairC: 0xf2d24a, stache: true, build: 'fat', torsoR: 0.27, aim: { lock: 0.4, lead: 0, err: 0.2 }, style: 'テキトー' },
  { name: 'レッド・ブル・ジョー', skin: 0xc68860, glove: 0xb10022, shorts: 0x111111, band: 0xff6a00, chin: true, stubble: true, build: 'muscle', aim: { lock: 0.75, lead: 0.1, err: 0.04 }, style: 'しつこい' },
  { name: 'ザ・ミラージュ', skin: 0xe0b090, glove: 0xd04bff, shorts: 0x40ffb0, hair: 'afro', hairC: 0x2a1a10, shades: true, torsoR: 0.19, aim: { lock: 0.55, lead: 0.4, err: 0.05 }, style: '先読み' },
  { name: 'キング・ガロウ', skin: 0x6b4430, glove: 0xffd700, shorts: 0x7a0000, hair: 'spiky', hairC: 0xeeeeee, beard: true, build: 'fat', torsoR: 0.27, aim: { lock: 0.8, lead: 0.3, err: 0.03 }, style: '王者' },
  { name: 'ザ・インフィニティ', skin: 0xb98a6a, glove: 0xffd700, shorts: 0x5a1aa8, belt: 0xffd700, hair: 'mohawk', hairC: 0xffd700, shades: true, beard: true, build: 'muscle', torsoR: 0.26, aim: { lock: 0.85, lead: 0.45, err: 0.02 }, style: '最終ボス' }
];
let EF = null;
// 相手ごとのクセ(パンチの組み立て・大技率・フェイント・間合い・一撃の重さ)
const QUIRK = [
  { note: '大ぶりのパワー馬鹿', pat: [['hook'], ['swing'], ['jab', 'hook'], ['swing', 'swing'], ['jab'], ['straight']] },
  { note: 'ボディと大技の鉄球', pat: [['body'], ['jab', 'body'], ['straight'], ['body', 'hook'], ['upper']], megaP: 0.55 },
  { note: '遅いが一撃が重い雪だるま', pat: [['body'], ['jab'], ['body', 'body'], ['upper'], ['swing']], dmg: 1.35, idle: 1.4 },
  { note: '休まず連打する暴れ牛', pat: [['jab', 'jab', 'straight'], ['jab', 'straight', 'hook'], ['swing', 'body', 'swing'], ['jab', 'jab', 'jab', 'body']], idle: 0.55 },
  { note: '先読みとフェイントの幻影', pat: [['jab'], ['straight'], ['jab', 'straight'], ['upper'], ['hook'], ['straight', 'straight']], feint: 0.35 },
  { note: '何でもこなす無敗の王者', pat: null, megaP: 0.5, feint: 0.15 },
  { note: '∞を極めた最終ボス', pat: null, megaP: 0.55, feint: 0.25, idle: 0.65, dmg: 1.2 }
];
const CHAL_NOTE = QUIRK.map(q => q.note);
function buildEnemy(lv) {
  if (EF) scene.remove(EF.root);
  const r = ROSTER[(lv - 1) % ROSTER.length];
  EF = makeFighter(Object.assign({ face: true, torsoR: 0.23 + Math.min(lv, 8) * 0.004 }, r));
  return r;
}

