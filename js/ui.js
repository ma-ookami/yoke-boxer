'use strict';
// 入力 / UI ヘルパー / タイトル画面
/* ================= input ================= */
const keys = {};
let touchMain = null; const touchStart = new Map();
const gl = $('#gl');
function clampT() { H.tx = clamp(H.tx, -1, 1); H.ty = clamp(H.ty, -1, 0.4); }
gl.addEventListener('pointerdown', e => {
  initAudio(); if (S.replay) { endReplay(); return; } // タップでリプレイを飛ばす
  if (e.pointerType === 'mouse') return;
  touchStart.set(e.pointerId, { t: performance.now(), x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: 0 });
  if (touchMain === null) touchMain = e.pointerId;
});
window.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') {
    H.tx = (e.clientX / innerWidth - 0.5) * 2.5; H.ty = -(e.clientY / innerHeight - 0.42) * 2.8; clampT(); return;
  }
  const st = touchStart.get(e.pointerId); if (!st || e.pointerId !== touchMain) return;
  const dx = e.clientX - st.lx, dy = e.clientY - st.ly; st.lx = e.clientX; st.ly = e.clientY;
  st.moved += Math.abs(dx) + Math.abs(dy);
  const k = 2.6 / Math.min(innerWidth, innerHeight * 0.9);
  H.tx += dx * k; H.ty -= dy * k * 0.9; clampT();
});
function endTouch(e) {
  const st = touchStart.get(e.pointerId); if (!st) return;
  touchStart.delete(e.pointerId);
  if (e.pointerId === touchMain) {
    touchMain = null;
    const rest = touchStart.keys().next(); if (!rest.done) touchMain = rest.value;
  }
}
window.addEventListener('pointerup', endTouch); window.addEventListener('pointercancel', endTouch);
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  keys[e.code] = true; initAudio(); if (S.replay && !e.repeat) endReplay();
  if (e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
function keyInput(rdt) {
  const sp = 3.4 * rdt;
  if (keys.ArrowLeft || keys.KeyA) H.tx -= sp; if (keys.ArrowRight || keys.KeyD) H.tx += sp;
  if (keys.ArrowUp || keys.KeyW) H.ty += sp; if (keys.ArrowDown || keys.KeyS) H.ty -= sp;
  clampT();
}

/* ================= UI helpers ================= */
const LINES = { taunt: ['どうした?', 'おっそ!', 'ホラホラ〜', '効いた?', 'ザコ〜', 'ちょろいぜ'], angry: ['ぐぬぬ…', 'チョロチョロすんな!', '当たれ〜!', 'なぜだ!?', 'くそ〜っ!'] };
function say(kind) {
  const bb = $('#bubble'); bb.textContent = pick(LINES[kind]); bb.className = kind === 'angry' ? 'angry' : ''; bb.style.opacity = 1;
  if (kind === 'taunt') sfx.laugh(); else sfx.grr();
}
function hideBubble() { $('#bubble').style.opacity = 0; }
function popupAt(text, cls, x, y) {
  recText(text, cls, x, y);
  const d = document.createElement('div'); d.className = 'pp ' + cls; d.textContent = text; d.style.left = x + 'px'; d.style.top = y + 'px';
  $('#pops').appendChild(d); setTimeout(() => d.remove(), 950);
}
function popup(text, cls) {
  recText(text, cls);
  const d = document.createElement('div'); d.className = 'pp ' + cls; d.textContent = text;
  $('#pops').appendChild(d); setTimeout(() => d.remove(), 950);
}
const comboEl = $('#combo');
function setCombo() {
  comboEl.querySelector('.n').textContent = S.combo;
  comboEl.style.opacity = S.combo >= 2 ? 1 : 0;
  comboEl.classList.toggle('hot', S.combo >= 10);
  comboEl.classList.remove('pop'); void comboEl.offsetWidth; comboEl.classList.add('pop');
}
function hud() {
  $('#pbar .fg').style.width = Math.max(0, S.hp) + '%';
  $('#ebar .fg').style.width = Math.max(0, E.hp / E.maxHp * 100) + '%';
  $('#ebar .nm').textContent = 'Lv.' + S.lv + ' ' + E.name;
  $('#ko').textContent = S.gm === 'tour' ? (S.tourIdx === ROSTER.length - 1 ? 'FINAL' : (S.tourIdx + 1) + '回戦') : (S.gm === 'daily' || S.gm === 'chal') ? '⏱ ' + Math.max(0, Math.ceil(S.dailyT || 0)) + '  ' + (S.score || 0) + '点' : 'KO ' + S.ko;
  $('#rhythm .fg').style.width = (S.rhythm * 100) + '%';
}
// ---- タイトル画面: ロゴがグローブをよける / 挑戦者が日替わりで煽ってくる ----
const TAGS = ['∞を描いて、かわして、ぶん殴れ。', 'よけろ。殴るのは拳が勝手にやる。', '顔面スレスレ、それが快感。', 'パンチは自動。よけるのはキミ。', '殴られたくなければ、揺れろ。', '1発も当たらずに勝て。'];
const CHAL_NOTE_OLD = ['大ぶりのパワー馬鹿', '力まかせの鉄球', 'テキトーな雪だるま', 'しつこい暴れ牛', '先読みする幻影', '無敗の王者'];
let titleIdx = 0;
function titleSwing() {
  if (S.mode !== 'title') return;
  const lg = $('#logo'), gv = $('#glv'), sk = $('#suka');
  const ch = [...lg.querySelectorAll('i')]; ch.forEach((c, i) => { c.style.animationDelay = ((ch.length - 1 - i) * 0.055) + 's'; });
  [lg, gv, sk].forEach(el => { el.classList.remove('swing', 'go'); void el.offsetWidth; });
  lg.classList.add('swing'); gv.classList.add('go'); setTimeout(() => sk.classList.add('go'), 250);
  if (AC) sfx.whoosh();
}
function titleChal() {
  if (S.mode !== 'title') return;
  const i = titleIdx++ % ROSTER.length; spawnEnemy(i + 1); E.mood = 'taunt';
  const c = $('#chal'); c.innerHTML = '<small>挑戦者 ' + (i + 1) + ' / ' + ROSTER.length + '</small>' + E.name + ' ― ' + CHAL_NOTE[i];
  c.classList.remove('in'); void c.offsetWidth; c.classList.add('in');
}
function titleTick() { $('#tagline').textContent = pick(TAGS); }
setInterval(titleSwing, 3000); setTimeout(titleSwing, 900);
setInterval(titleChal, 5200); setTimeout(titleChal, 50);
titleTick();
function showBest() { $('#bestT').textContent = best.combo ? `ベスト ${best.combo}連続回避 / ${best.ko}KO` : ''; }
showBest();

