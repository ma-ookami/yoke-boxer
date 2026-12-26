'use strict';
// 敵 AI・パンチの種類・空振り
/* ================= enemy AI ================= */
const PT = {
  jab: { wind: 0.5, travel: 0.13, dmg: 8, tele: '● JAB' },
  straight: { wind: 0.68, travel: 0.15, dmg: 12, tele: '● STRAIGHT' },
  hook: { wind: 0.78, travel: 0.22, dmg: 16, tele: '↓ しゃがめ!' },
  upper: { wind: 0.78, travel: 0.2, dmg: 16, tele: '↔ よけろ!' },
  body: { wind: 0.72, travel: 0.2, dmg: 14, tele: '↑ 上へ!' },
  swing: { wind: 0.8, travel: 0.24, dmg: 16, tele: '' },
  mega: { wind: 1.35, travel: 0.3, dmg: 30, tele: '★ 大技!! しゃがめ!' }
};
const PATTERNS = [
  [1, ['jab']], [1, ['straight']], [1, ['jab', 'jab']], [1, ['hook']], [1, ['jab', 'straight']],
  [2, ['jab', 'hook']], [2, ['upper']],
  [3, ['jab', 'jab', 'straight']], [3, ['jab', 'hook']], [3, ['hook', 'hook']],
  [4, ['jab', 'straight', 'hook']], [4, ['upper', 'straight']], [5, ['jab', 'jab', 'jab', 'straight']], [5, ['hook', 'upper', 'hook']],
  [6, ['jab', 'straight', 'jab', 'hook', 'upper']],
  [1, ['body']], [2, ['swing']], [2, ['jab', 'body']], [3, ['swing', 'body']], [3, ['hook', 'body']], [4, ['swing', 'swing']],
  [4, ['body', 'upper']], [5, ['body', 'hook', 'swing']], [6, ['swing', 'body', 'swing', 'hook']]
];
function spawnEnemy(lv) {
  const r = buildEnemy(lv);
  E.name = r.name; E.maxHp = E.hp = 120 + lv * 20; E.state = 'idle'; E.t = 0; E.nextT = 1.6; E.queue = []; E.cur = null;
  E.open = false; E.fall = 0; E.miss = 0; E.mood = null; E.missStreak = 0; E.hurtT = 0; E.wob = 0; E.snap.set(0, 0, 0); E.guardHits = 0; E.side = 0; E.sinceMega = 0; E.whiff = null; E.lastMiss = null;
  E.spd = Math.min(2.3, 1 + (lv - 1) * 0.13) * ((S.rule && S.rule.spd) || 1);
  E.quirk = QUIRK[(lv - 1) % ROSTER.length]; S.lastEhp = E.hp;
  { const loop = Math.floor((lv - 1) / ROSTER.length); E.aim = { lock: Math.min(0.9, r.aim.lock + loop * 0.06), lead: Math.min(0.5, r.aim.lead + loop * 0.08), err: Math.max(0.02, r.aim.err - loop * 0.03) }; }
  E.recoverDur = Math.max(0.42, 0.75 - (lv - 1) * 0.04);
  EF.gp[0].set(-0.14, 1.5, -1.32); EF.gp[1].set(0.14, 1.5, -1.32);
  hud();
}
function startPattern() {
  // 大技: たまに来る。長い振りかぶり→よけきると大チャンス
  E.sinceMega = (E.sinceMega || 0) + 1;
  const q = E.quirk || {}, R = S.rule || {}, megaP = R.megaP || q.megaP || 0.35;
  if (S.mode === 'play' && E.sinceMega >= (R.megaP ? 2 : 4) && Math.random() < megaP) { E.sinceMega = 0; E.queue = ['mega']; nextPunch(false); return; }
  if (R.bodyP && Math.random() < R.bodyP) { E.queue = pick([['body'], ['jab', 'body'], ['body', 'body'], ['body', 'swing']]).slice(); nextPunch(false); return; }
  if (q.pat && Math.random() < 0.65) { E.queue = pick(q.pat).slice(); nextPunch(false); return; }
  const avail = PATTERNS.filter(p => p[0] <= S.lv);
  const weighted = avail.concat(avail.filter(p => p[0] >= S.lv - 1));
  E.queue = pick(weighted)[1].slice();
  nextPunch(false);
}
function nextPunch(chained) {
  const type = E.queue.shift(), d = PT[type];
  E.side = type === 'jab' ? 0 : type === 'straight' ? 1 : (chained ? 1 - E.side : (Math.random() < 0.5 ? 0 : 1));
  const s = E.spd;
  E.cur = { type, side: E.side, wind: d.wind / s * (chained ? 0.6 : 1), travel: d.travel / Math.sqrt(s), dmg: d.dmg, start: new THREE.Vector3(), T: null };
  E.state = 'windup'; E.t = 0;
  const q = E.quirk;
  E.cur.feint = !!(q && q.feint && S.mode === 'play' && !chained && (type === 'jab' || type === 'straight' || type === 'hook') && Math.random() < q.feint);
  sfx.wind(type, E.cur.wind);
}
// 狙いを固める: 残り時間ぶん先読み(lead)+ブレ(err)
function aimTarget(c) {
  const left = Math.max(0, c.wind - E.t) + c.travel, a = E.aim, r = a.err * Math.sqrt(Math.random()), th = Math.random() * Math.PI * 2;
  c.T = { x: clamp(H.x + H.svx * left * a.lead + Math.cos(th) * r, -1, 1), y: clamp(H.y + H.svy * left * a.lead + Math.sin(th) * r, -1, 0.4) };
}
function lockTarget() {
  const c = E.cur;
  if (!c.T) aimTarget(c);
  c.start.copy(EF.gp[c.side]);
  const sx = c.side ? 1 : -1;
  if (c.type === 'mega') { c.ctrl = new THREE.Vector3(sx * 1.15, 1.78, -0.1); c.end = new THREE.Vector3(-sx * 0.6, 1.7, 0.12); }
  else if (c.type === 'hook') { c.ctrl = new THREE.Vector3(sx * 0.75, 1.7, -0.25); c.end = new THREE.Vector3(-sx * 0.3, 1.68, 0.05); }
  else if (c.type === 'body') { c.ctrl = new THREE.Vector3(sx * 0.25, 0.95, -0.6); c.end = headWorld(0, -0.75, new THREE.Vector3()); c.end.z += 0.05; }
  else if (c.type === 'swing') { c.ctrl = new THREE.Vector3(sx * 0.95, 1.5, -0.3); c.end = new THREE.Vector3(-sx * 0.15, 1.5, 0.05); }
  else if (c.type === 'upper') { c.ctrl = new THREE.Vector3(sx * 0.08, 1.05, -0.15); c.end = new THREE.Vector3(sx * 0.04, 2.0, 0.02); }
  else { c.end = headWorld(c.T.x, c.T.y, new THREE.Vector3()); c.end.z += 0.02; c.ctrl = c.start.clone().lerp(c.end, 0.5); }
}
function resolveImpact() {
  const c = E.cur; let clear;
  if (c.type === 'hook' || c.type === 'mega') clear = (-0.38) - H.y;
  else if (c.type === 'upper') clear = Math.abs(H.x) - R_HIT;
  else if (c.type === 'body') clear = H.y - BODY_Y;
  else if (c.type === 'swing') clear = c.side ? (-SWING_X - H.x) : (H.x - SWING_X);
  else clear = Math.hypot(H.x - c.T.x, H.y - c.T.y) - R_HIT;
  if (S.mode !== 'play') return;
  if (clear < 0) playerHit(c); else { const jw = (S.rule && S.rule.justW) || 0.24; dodged(clear < jw, c, clear / jw); }
}
function playerHit(c) {
  S.hp -= Math.round(c.dmg * ((E.quirk && E.quirk.dmg) || 1) * ((S.rule && S.rule.dmg) || 1)); S.hits = (S.hits || 0) + 1; S.combo = 0; setCombo();
  E.missStreak = 0; if (Math.random() < 0.75) E.mood = 'taunt';
  S.shake = 0.35; S.red = 1; S.hitStop = 0.09; S.counterT = 0;
  E.lastMiss = null;
  if (c.type === 'mega') { S.shake = 0.8; S.hitStop = 0.2; popup('ドカーン!!', 'big'); }
  const dirx = c.type === 'hook' || c.type === 'mega' || c.type === 'swing' ? (c.side ? -1 : 1) : (H.x - (c.T ? c.T.x : 0)) || (Math.random() - 0.5);
  H.kx = clamp(dirx, -1, 1) * 0.5; H.ky = c.type === 'upper' ? 0.5 : -0.1; H.kz = 0.25;
  sfx.hurt(); burst(EF.gp[c.side], 0xff4466, 14); buzz(c.type === 'mega' ? 160 : 70); zoneOff();
  S.rhythm *= 0.5;
  if (S.hp <= 0) gameOver();
  hud();
}
// ZONE: 20連続回避で突入。画面の色が抜けて敵の拳だけ光る、時間が少しゆっくり、回避の点2倍。被弾で解除
const ZONE_N = 20;
function zoneOn() {
  S.zone = true; S.zoneN = (S.zoneN || 0) + 1; document.body.classList.add('zone');
  popup('ZONE!!', 'big counter'); announce("He's in the zone!", true); recHighlight('JUST', 2);
  tone(180, 1500, 0.55, 0.22, 'sawtooth'); tone(360, 3000, 0.5, 0.08, 'triangle', 0.05); sfx.cheer(); crowd.boost = 1;
  S.flash = Math.max(S.flash, 0.8); S.slowT = Math.max(S.slowT, 0.5); buzz([40, 40, 40, 40, 120]);
}
function zoneOff(quiet) {
  if (!S.zone) return; S.zone = false; document.body.classList.remove('zone');
  if (!quiet) { popup('ZONE切れ…', 'mid'); tone(900, 140, 0.45, 0.18, 'sawtooth'); }
}
// cr = 余裕 / JUST幅(0=接触寸前、1=JUSTの境目)。近いほど線・揺れ・スロー・音が強くなる
function dodged(just, c, cr) {
  const g = clamp(1 - (cr == null ? 2 : cr) / 2.2, 0, 1);
  addScore((10 + Math.min(S.combo, 40) + (just ? 40 : 0)) * (S.zone ? 2 : 1));
  S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); setCombo();
  if (!S.zone && S.combo >= ZONE_N && S.mode === 'play') zoneOn();
  // かわした手応え: 音程が上がるチャイム / 一瞬のスロー / 空振りでつんのめる / スカッ表示
  sfx.dodge(S.combo); S.microT = 0.09 + g * 0.08; E.miss = 1; if (g > 0.3) noise(0.1 + g * 0.12, 1400, 4200, 1.2, 0.06 + g * 0.26); E.lastMiss = c.type;
  { const a = toScreen(c.start), b = toScreen(c.end || EF.gp[c.side]), hd = toScreen(_hw); swishes.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, hx: hd.x, hy: hd.y, life: 0.35, just, g }); }
  spawnGhost(0.22);
  if (c.type === 'mega') { buzz([20, 30, 20, 30, 60]); S.megaDodge = (S.megaDodge || 0) + 1; S.slowT = Math.max(S.slowT, 0.7); popup('大技スカし!!', 'big counter'); announce('What a dodge!', true); recHighlight('JUST', 2.5); crowd.boost = 1; sfx.cheer(); }
  E.missStreak = (E.missStreak || 0) + 1; if (E.missStreak >= 4 && E.mood !== 'taunt' && Math.random() < 0.7) { E.mood = 'angry'; E.missStreak = 0; }
  if (!just) { const sp = toScreen(EF.gp[c.side]); popupAt(pick(['スカッ', 'ヒョイ', 'スッ']), 'dodge', clamp(sp.x, 60, innerWidth - 60), clamp(sp.y, 80, innerHeight - 80)); }
  S.shake = Math.max(S.shake, 0.08 + g * 0.2); if (!just && g > 0.45) buzz(12);
  crowd.boost = Math.min(1, crowd.boost + 0.15);
  if (just) {
    recHighlight('JUST', 1 + Math.min(S.combo, 30) * 0.03); if (Math.random() < 0.5) announce(pick(['Close!', 'Nice!', 'Whoa!', 'So close!']));
    S.justs++; S.slowT = 0.28 + g * 0.3; S.counterT = 0.95; S.flash = Math.max(S.flash, 0.4 + g * 0.4); sfx.just();
    if (cr < 0.3) { popup('紙一重!!', 'mid just'); burst(_hw, 0xffffff, 16); tone(5200, 5000, 0.2, 0.08, 'triangle'); buzz([20, 25, 45]); } else { popup('JUST!', 'mid just'); buzz(28); }
    crowd.boost = 1;
  }
  if ([10, 25, 50, 100, 200, 300, 500].includes(S.combo)) { announce(S.combo <= 10 ? NUMW[S.combo] + ' in a row!' : pick(['Unbelievable!', 'Untouchable!', 'Amazing!']), true); popup(S.combo + ' 連続回避!!', 'mid milestone'); sfx.cheer(); crowd.boost = 1; }
}
function comboBusy() { return S.mode === 'play' && (S.openLeft > 0 || !!PP.punch); }
// 空振りリアクション: よけられた勢いでクルッ / オットット / ズコーッ。大技は大スカり
function startWhiff() {
  const m = E.lastMiss; E.lastMiss = null; E.whiff = null; if (!m) return;
  let type;
  if (m === 'mega') type = 'mega';
  else {
    const ch = m === 'hook' || m === 'upper' || m === 'swing' || m === 'body' ? 0.55 : m === 'straight' ? 0.35 : 0.15; if (Math.random() > ch) return;
    type = m === 'hook' ? pick(['spin', 'spin', 'stumble', 'trip']) : pick(['stumble', 'trip', 'spin']);
  }
  E.whiff = { type, t: 0, dur: { spin: 0.8, stumble: 1.0, trip: 1.1, mega: 2.0 }[type], dir: E.cur && E.cur.side ? -1 : 1 };
  const q = toScreen(EF.head.getWorldPosition(new THREE.Vector3()));
  popupAt({ spin: 'クルッ', stumble: 'オットット', trip: 'ズコーッ!', mega: '大スカり!!' }[type], 'dodge', clamp(q.x, 80, innerWidth - 80), clamp(q.y - 60, 80, innerHeight - 80));
  if (type === 'spin') sfx.whoosh(); else sfx.stomp();
  if (type === 'trip' || type === 'mega') { crowd.boost = 1; S.shake = Math.max(S.shake, 0.2); }
}
function whiffPose(w, R) {
  const u = clamp(w.t / w.dur, 0, 1), eo = 1 - Math.pow(1 - u, 3), sm = b => b * b * (3 - 2 * b);
  if (w.type === 'spin') { R.rotation.y = w.dir * Math.PI * 2 * eo; R.position.z += Math.sin(u * Math.PI) * 0.2; R.rotation.z = Math.sin(u * Math.PI) * 0.12 * w.dir; }
  else if (w.type === 'stumble') { const b = Math.sin(u * Math.PI); R.position.z += b * 0.45; R.position.x += w.dir * b * 0.15; R.rotation.x = b * 0.35; R.rotation.z = Math.sin(w.t * 13) * 0.18 * (1 - u); }
  else if (w.type === 'trip') { const e = sm(u < 0.35 ? u / 0.35 : u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25); R.rotation.x = e * 1.05; R.position.z += e * 0.25; R.rotation.z = w.dir * e * 0.15; }
  else { // mega: 2回転 → つんのめってフラフラ → 戻る
    const sp = clamp(u / 0.45, 0, 1); R.rotation.y = w.dir * Math.PI * 4 * (1 - Math.pow(1 - sp, 2));
    const e = sm(u < 0.45 ? 0 : u < 0.6 ? (u - 0.45) / 0.15 : u < 0.85 ? 1 : 1 - (u - 0.85) / 0.15);
    R.rotation.x = e * 0.8; R.position.z += e * 0.3; R.rotation.z = Math.sin(w.t * 9) * 0.2 * e;
  }
}
function updateEnemy(dt) {
  E.t += dt;
  if (E.whiff) { E.whiff.t += dt; if (E.whiff.t >= E.whiff.dur || E.state === 'ko' || E.state === 'idle' || E.state === 'windup') E.whiff = null; }
  if (!(E.cur && E.cur.type === 'mega' && (E.state === 'windup' || E.state === 'travel' || E.state === 'follow'))) EF.gloves.forEach(g => { if (g.scale.x !== 1) g.scale.setScalar(1); });
  const sx = s => s ? 1 : -1;
  const guard = s => _v1.set(sx(s) * 0.17, 1.4 + Math.sin(clock * 3 + s) * 0.015, -1.34);
  let k = 16;
  const want = [null, null];
  switch (E.state) {
    case 'idle':
      E.nextT -= dt; if (E.guardHits >= 4) { E.nextT = 0; E.guardHits = 0; }
      if (E.nextT <= 0 && S.mode === 'play') startPattern();
      break;
    case 'windup': {
      const c = E.cur, p = clamp(E.t / c.wind, 0, 1), s = c.side;
      if (c.type === 'mega') { want[s] = new THREE.Vector3(sx(s) * 0.85, 1.72, -1.8); EF.gloves[s].scale.setScalar(1 + p * 0.75); S.shake = Math.max(S.shake, p * 0.06); }
      else if (c.type === 'hook') want[s] = new THREE.Vector3(sx(s) * 0.55, 1.58, -1.45);
      else if (c.type === 'upper') want[s] = new THREE.Vector3(sx(s) * 0.17, 1.12, -1.32);
      else if (c.type === 'body') want[s] = new THREE.Vector3(sx(s) * 0.22, 1.02, -1.42);
      else if (c.type === 'swing') want[s] = new THREE.Vector3(sx(s) * 0.75, 1.45, -1.62);
      else want[s] = new THREE.Vector3(sx(s) * 0.15, 1.53, -1.55);
      k = 7;
      EF.gloveMat.emissive.setRGB(p * 0.9, p * 0.15, p * 0.1);
      if (!c.T && (c.type === 'jab' || c.type === 'straight') && E.t >= c.wind * E.aim.lock) aimTarget(c);
      if (c.feint && E.t >= c.wind * 0.55) { // フェイント: 途中でやめて、すぐ本物を打つ
        EF.gloveMat.emissive.setRGB(0, 0, 0); const q2 = toScreen(_ehead); popupAt('フェイント!', 'dodge', q2.x, q2.y - 70);
        E.queue.unshift(c.type); nextPunch(true); break;
      }
      if (E.t >= c.wind) { lockTarget(); E.state = 'travel'; E.t = 0; sfx.whoosh(); }
      break;
    }
    case 'travel': {
      const c = E.cur, p = Math.pow(clamp(E.t / c.travel, 0, 1), 1.4), q = 1 - p;
      EF.gp[c.side].set(0, 0, 0).addScaledVector(c.start, q * q).addScaledVector(c.ctrl, 2 * q * p).addScaledVector(c.end, p * p);
      streakPush(EF.gp[c.side]);
      if (E.t >= c.travel) { resolveImpact(); E.state = 'follow'; E.t = 0; EF.gloveMat.emissive.setRGB(0, 0, 0); }
      break;
    }
    case 'follow':
      streakPush(EF.gp[E.cur.side]);
      if (E.t >= 0.08) {
        if (E.queue.length) nextPunch(true);
        else { E.state = 'recover'; E.t = 0; E.open = true; startWhiff(); }
      } else want[E.cur.side] = EF.gp[E.cur.side].clone();
      break;
    case 'recover':
      k = 5;
      if (E.t >= E.recoverDur && !comboBusy() && !(E.whiff && E.whiff.t < E.whiff.dur)) {
        if (E.mood && (S.mode === 'play' || S.mode === 'title')) { E.state = E.mood; E.mood = null; E.t = 0; E.open = true; say(E.state); }
        else { E.open = false; E.state = 'idle'; E.nextT = rand(0.25, 0.6) / E.spd * ((E.quirk && E.quirk.idle) || 1); }
      }
      break;
    case 'taunt': {
      const sx2 = s => s ? 1 : -1;
      for (let s = 0; s < 2; s++) want[s] = new THREE.Vector3(sx2(s) * 0.24, 1.22 + Math.sin(E.t * 16 + s * Math.PI) * 0.09, -1.42);
      k = 18;
      if (E.t >= 1.1) { E.open = false; E.state = 'idle'; E.nextT = 0.35 / E.spd; }
      break;
    }
    case 'angry': {
      const sx2 = s => s ? 1 : -1, ph = Math.abs(Math.sin(E.t * 11));
      for (let s = 0; s < 2; s++) want[s] = new THREE.Vector3(sx2(s) * 0.3, 1.05 + ph * 0.18, -1.45);
      k = 22;
      const st = Math.floor(E.t * 11 / Math.PI); if (st !== E.stompN) { E.stompN = st; sfx.stomp(); S.shake = Math.max(S.shake, 0.07); }
      if (E.t >= 1.0) { E.open = false; E.state = 'idle'; E.nextT = 0.3 / E.spd; }
      break;
    }
      break;
    case 'rushed':
      E.open = true; k = 10;
      break;
    case 'stun':
      k = 6;
      if (E.t >= 0.55 && !comboBusy()) { E.open = false; E.state = 'idle'; E.nextT = 0.5 / E.spd; }
      break;
    case 'ko':
      E.fall = Math.min(1, E.t / 1.25);
      if (!E.ropeHit && E.t >= 0.45) { E.ropeHit = true; sfx.stomp(); noise(0.4, 300, 120, 2, 0.3); S.shake = 0.3; }
      if (!E.landed && E.t >= 1.25) { E.landed = true; sfx.big(); S.shake = 0.5; burst(new THREE.Vector3(E.koDir * 0.35, 0.1, -2.5), 0xdddddd, 20); crowd.boost = 1; }
      break;
  }
  for (let s = 0; s < 2; s++) {
    let w = want[s];
    if (!w) {
      w = guard(s).clone();
      if (E.open || E.state === 'stun') { w.y -= 0.32; w.x += sx(s) * 0.12; w.z += 0.05; }
      if (E.state === 'ko') { w.set(sx(s) * 0.32, 2.05, -1.62); }
    }
    if (!(E.state === 'travel' && E.cur.side === s)) EF.gp[s].lerp(w, 1 - Math.exp(-dt * k));
  }
  if (E.state !== 'windup' && E.state !== 'travel') EF.gloveMat.emissive.multiplyScalar(0.8);
}

