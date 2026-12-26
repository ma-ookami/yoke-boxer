'use strict';
// 自動パンチ / ∞ 検出
/* ================= player punch ================= */
function punch() {
  if (S.mode !== 'play') return;
  if (PP.punch || S.punchCD > 0) { S.bufT = 0.22; return; } // 先行入力
  S.bufT = 0;
  PP.side ^= 1; PP.punch = { t: 0, side: PP.side, done: false }; sfx.swish();
}
// 自動パンチ: プレイヤーはよけるだけ。当たる場面でだけ打つ(ガードされる時は打たない)
function autoPunch(rdt) {
  S.autoT = Math.max(0, (S.autoT || 0) - rdt);
  if (S.mode !== 'play' || PP.punch || S.punchCD > 0 || E.state === 'ko') return;
  if (S.rush > 0 && E.state === 'rushed') { punch(); return; }               // ラッシュ: 最速で連打
  if (S.counterT > 0 && E.state !== 'idle') { if (S.counterT < 0.85) punch(); return; } // JUST → スローを少し見せてからカウンター
  // スキができた瞬間に速いコンビネーション(ずっと連打はしない)。少し間を置いて「見てから打つ」感じに
  const st = E.state, isOpen = E.open || st === 'stun';
  if (st !== S.autoPrev) { S.autoPrev = st; S.openLeft = !isOpen ? 0 : (st === 'taunt' || st === 'angry') ? 1 : (st === 'recover' && E.whiff) ? (E.whiff.type === 'mega' ? 9 : 3) : st === 'recover' ? 2 : 5; S.comboN = 0; S.autoT = st === 'stun' ? 0.22 : 0.1; }
  if (isOpen && S.openLeft > 0 && S.autoT <= 0) {
    punch(); S.openLeft--; S.comboN++;
    if (PP.punch) { PP.punch.fast = true; PP.punch.n = S.comboN; PP.punch.fin = S.openLeft === 0 && st !== 'taunt' && st !== 'angry'; }
    S.autoT = 0.02;
  }
}
function updatePunch(pdt) {
  const p = PP.punch; if (!p) return;
  p.t += pdt * (S.rush > 0 ? 1.7 : p.fast ? (p.fin ? 1.3 : 2.1) : 1);
  if (!p.done && p.t >= 0.085) { p.done = true; landPunch(p); }
  if (p.t >= 0.25) { PP.punch = null; S.punchCD = S.rush > 0 ? 0 : 0.05; }
}
function doKO(side) {
  const fancy = ['rush', 'counter', 'mega'].includes(S.hitKind); // 派手なKOだけリプレイ
  RP.koT = S.rt; S.replayAt = fancy ? S.rt + 1.7 : 0;
  recHighlight('KO', 5, fancy ? 5.0 : 2.6); setTimeout(() => announce('Knockout!', true), 200);
  E.hp = 0; E.state = 'ko'; E.t = 0; E.queue = []; E.koDir = side ? -1 : 1; E.ropeHit = false; E.landed = false;
  addScore(500); S.ko++; S.slowT = 0.9; S.koTimer = 2.4; S.koCam = 2.8; S.flash = 1; S.lines = 1.2; S.hitStop = 0.18; S.shake = 0.6;
  popup('K.O.!', 'ko'); buzz([80, 40, 160]); sfx.big(); sfx.bell(); sfx.cheer(); crowd.boost = 1; hideBubble();
}
// KO の吹っ飛び: 後ろへ飛んで回転 → ロープでたわむ → 跳ね返って顔から倒れる
function koPose(t) {
  const eo = u => 1 - Math.pow(1 - u, 3);
  const P = { dz: 0, dx: 0, y: 0, tilt: 0, spin: 0, push: 0 };
  const ROPE = -2.27;
  if (t < 0.45) { const u = t / 0.45; P.dz = ROPE * eo(u); P.y = Math.sin(u * Math.PI) * 0.5; P.tilt = 0.55 * u; P.spin = u * Math.PI * 2; P.dx = E.koDir * 0.35 * u; }
  else if (t < 0.75) { const u = (t - 0.45) / 0.3; P.push = Math.sin(u * Math.PI) * 0.45; P.dz = ROPE - P.push * 0.9; P.tilt = 0.55 + Math.sin(u * Math.PI) * 0.2; P.dx = E.koDir * 0.35; }
  else if (t < 1.25) { const u = (t - 0.75) / 0.5; P.dz = ROPE + 0.62 * eo(u); P.tilt = 0.55 - (0.55 + Math.PI / 2) * u * u; P.y = Math.sin(u * Math.PI) * 0.15; P.dx = E.koDir * 0.35; }
  else { const v = t - 1.25; P.dz = ROPE + 0.62; P.dx = E.koDir * 0.35; P.tilt = -Math.PI / 2 + Math.abs(Math.sin(v * 12)) * 0.12 * Math.exp(-v * 5); }
  return P;
}
function dmgNum(n, kind, side) {
  const q = toScreen(EF.head.position), dir = side ? -1 : 1;
  const big = kind === 'c' || kind === 't';
  popupAt(String(n), 'dmg ' + kind, clamp(q.x + dir * (big ? rand(140, 180) : rand(50, 110)), 50, innerWidth - 50), q.y + (big ? rand(70, 110) : -rand(20, 70)));
}
function startRush() {
  if (E.state === 'ko' || S.mode !== 'play') return;
  S.rushN = (S.rushN || 0) + 1;
  S.rush = 3; S.rushHits = 0; E.queue = []; E.cur = null; E.mood = null; E.state = 'rushed'; E.t = 0; E.open = true;
  EF.gloveMat.emissive.setRGB(0, 0, 0); hideBubble();
  S.flash = 0.6; S.lines = 1.2; S.shake = 0.3; crowd.boost = 1; buzz([30, 30, 30]);
  recHighlight('RUSH', 4, 3.6); announce('Infinity rush!', true);
  popup('∞ RUSH!!', 'big counter'); sfx.big(); sfx.cheer(); $('#rhythm').classList.add('rush'); $('#rhythm .t').textContent = '∞ RUSH!!';
}
function endRush() {
  S.rush = 0; S.rhythm = 0; INF.halves = 0; $('#rhythm').classList.remove('rush'); $('#rhythm .t').textContent = '∞ RHYTHM';
  if (E.state === 'rushed') { E.state = 'stun'; E.t = 0; }
}
function landPunch(p) {
  if (E.state === 'ko') return;
  if (S.rush > 0 && E.state === 'rushed') {
    const at = EF.head.position.clone();
    E.hp -= 4; S.rushHits++; S.hitStop = 0.025; S.shake = Math.max(S.shake, 0.12);
    E.snap.set(p.side ? -0.1 : 0.1, rand(-0.02, 0.05), -0.12); E.hurtT = 0.25; E.wob = 0.6;
    sfx.hit(); burst(at, 0xffe14a, 6); spawnDebris('sweat', at, p.side ? -1 : 1, 4);
    const q = toScreen(at); popupAt(S.rushHits + ' HIT', 'rhit', q.x + (S.rushHits % 2 ? 1 : -1) * rand(110, 170), q.y + rand(-90, 10));
    if (S.rushHits % 5 === 0) { spawnDebris('tooth', at, p.side ? -1 : 1, 1); EF.teethLeft = Math.max(0.12, (EF.teethLeft || 1) - 0.1); }
    if (E.hp <= 0) { S.hitKind = 'rush'; endRush(); doKO(p.side); }
    hud(); return;
  }
  const at = EF.head.position.clone();
  const mult = 1 + S.rhythm;
  if (S.counterT > 0 && E.state !== 'idle') {
    const dmg = Math.round(28 * mult); dmgNum(dmg, 'c', p.side); S.hitKind = 'counter';
    buzz([30, 30, 60]); E.hp -= dmg; S.counters++; S.counterT = 0; S.slowT = 0; S.hitStop = 0.16; S.shake = 0.5; S.flash = 0.7; S.lines = 1;
    E.queue = []; E.state = 'stun'; E.t = 0; E.open = true; EF.gloveMat.emissive.setRGB(0, 0, 0);
    E.snap.set(p.side ? -0.18 : 0.18, 0.06, -0.22); E.hurtT = 0.8; E.wob = 1;
    recHighlight('COUNTER', 3); announce('Counter!', true);
    popup('COUNTER!', 'big counter'); sfx.big(); burst(at, 0xffe14a, 30); crowd.boost = 1;
    { const dx = p.side ? -1 : 1, m = EF.head.localToWorld(new THREE.Vector3(0, -0.5, 1)); spawnDebris('tooth', m, dx, 2 + (Math.random() < 0.4 ? 1 : 0)); spawnDebris('sweat', at, dx, 16); EF.teethLeft = Math.max(0.12, (EF.teethLeft || 1) - 0.22); }
  } else if (E.state === 'taunt' || E.state === 'angry') {
    // 煽り・悔しがり中はスキだらけ
    const taunt = E.state === 'taunt', dmg = Math.round((taunt ? 8 : 18) * mult); dmgNum(dmg, 't', p.side); S.hitKind = 'taunt';
    E.hp -= dmg; S.hitStop = 0.1; S.shake = 0.3; S.flash = 0.35; E.snap.set(p.side ? -0.14 : 0.14, 0.05, -0.18); E.hurtT = 0.6; E.wob = 0.9;
    if (taunt) { E.open = false; E.state = 'idle'; E.nextT = 0.3; } else { E.state = 'stun'; E.t = 0; } hideBubble();
    announce(pick(['Gotcha!', 'Too slow!']), true);
    popup('スキあり!', 'mid counter'); sfx.big(); burst(at, 0xffe14a, 18); spawnDebris('sweat', at, p.side ? -1 : 1, 12); crowd.boost = 1;
  } else if (E.open || E.state === 'stun') {
    // コンボ: ジャブ→ジャブ→フィニッシュ(重い)
    S.hitKind = E.whiff && E.whiff.type === 'mega' ? 'mega' : S.hitKind === 'counter' && E.state === 'stun' ? 'counter' : 'open';
    const fin = !!p.fin, dmg = Math.round((fin ? 15 : 5) * mult); if (fin) buzz(30); dmgNum(dmg, fin ? 't' : '', p.side);
    E.hp -= dmg; S.hitStop = fin ? 0.11 : 0.04; S.shake = fin ? 0.32 : 0.12; E.snap.set((p.side ? -1 : 1) * (fin ? 0.15 : 0.07), fin ? 0.05 : 0.02, fin ? -0.2 : -0.09); E.hurtT = fin ? 0.5 : 0.25; E.wob = fin ? 0.9 : 0.45;
    if (fin) { sfx.big(); S.flash = 0.25; spawnDebris('sweat', at, p.side ? -1 : 1, 10); }
    sfx.hit(); burst(at, 0xffffff, 12); crowd.boost = Math.min(1, crowd.boost + 0.3); spawnDebris('sweat', at, p.side ? -1 : 1, 7);
  } else {
    E.hp -= 1; dmgNum(1, 'g', p.side); E.guardHits++; S.shake = 0.06; E.snap.set(0, 0, -0.04); E.wob = Math.max(E.wob, 0.12);
    sfx.guard(); popup('GUARD', 'sm guard'); burst(EF.gp[p.side ? 0 : 1], 0x99aacc, 5);
  }
  if (E.hp <= 0) doKO(p.side);
  hud();
}

/* ================= ∞ detection ================= */
const INF = { side: 0, maxX: 0, minY: 9, maxY: -9, halves: 0, lastT: 0, flash: 0 };
const INF_ACC = 45;
function updateInfinity(rdt) {
  const s = H.x > 0.15 ? 1 : H.x < -0.15 ? -1 : 0;
  if (s !== 0) {
    if (INF.side !== 0 && s !== INF.side) {
      // なめらかに描いた半周だけ数える(めちゃくちゃに振った動き・速すぎる切り返し・息切れ中は∞にならない)
      const shape = INF.maxX > 0.45 && INF.maxY - INF.minY > 0.3 && INF.accMax < INF_ACC && S.playT - INF.lastT > 0.3 && !S.tired;
      INF.halves = shape && S.playT - INF.lastT < 1.4 ? INF.halves + 1 : (shape ? 1 : 0);
      INF.lastT = S.playT;
      if (INF.halves >= 2 && INF.halves % 2 === 0) {
        S.infs++; S.rhythm = Math.min(1, S.rhythm + 0.2); S.st = Math.min(1, (S.st ?? 1) + 0.06); INF.flash = 1; sfx.inf();
        if (S.rhythm >= 1) startRush(); else popup('∞', 'sm inf');
      }
      INF.maxX = 0; INF.minY = 9; INF.maxY = -9; INF.accMax = 0;
    }
    INF.side = s;
  }
  INF.accMax = Math.max(INF.accMax || 0, S.accS || 0);
  INF.maxX = Math.max(INF.maxX, Math.abs(H.x)); INF.minY = Math.min(INF.minY, H.y); INF.maxY = Math.max(INF.maxY, H.y);
  if (S.playT - INF.lastT > 1.6) { INF.halves = 0; S.rhythm = Math.max(0, S.rhythm - rdt * 0.12); }
  INF.flash = Math.max(0, INF.flash - rdt * 2);
}

