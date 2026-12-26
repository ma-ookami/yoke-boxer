'use strict';
// ハイライト録画・縦動画 / 実況
/* ================= ハイライト自動録画 =================
   2台の録画を3秒ずらして6秒ごとに撮り直し続ける。見せ場が来たら、2秒以上前から撮っている方を
   見せ場の少し後まで延長して保存。1試合で一番の見せ場(KO>RUSH>COUNTER>JUST)を残す。
   画面(3D+軌跡)に、ポップ文字・連続回避数・ロゴを描き足した合成キャンバスを録る。音も入る。 */
const REC = { ok: false, slots: [], best: null, pending: null, texts: [], mime: '' };
function recSetup() {
  if (REC.canvas || !window.MediaRecorder) return;
  const c = document.createElement('canvas'); if (!c.captureStream) return;
  REC.mime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
  if (!REC.mime) return;
  REC.canvas = c; REC.ctx = c.getContext('2d');
  REC.stream = c.captureStream(30);
  if (AC) { const dest = AC.createMediaStreamDestination(); master.connect(dest); const tr = dest.stream.getAudioTracks()[0]; if (tr) REC.stream.addTrack(tr); }
  REC.ok = true;
}
const RV_W = 720, RV_H = 1280; // 縦動画 9:16(TikTok / リール / ショート向け)
function recSize() { if (REC.canvas.width !== RV_W || REC.canvas.height !== RV_H) { REC.canvas.width = RV_W; REC.canvas.height = RV_H; } }
// 画面 → 縦動画の配置。縦画面ならほぼ全面、横画面なら中央60%を切り出して上下に帯
function recLayout() {
  const cw = innerWidth, ch = innerHeight, k = Math.min(Math.max(RV_W / cw, RV_H / ch), RV_W / (cw * 0.6));
  return { k, ox: (RV_W - cw * k) / 2, oy: (RV_H - ch * k) / 2 };
}
function recStartSlot(sl) {
  const chunks = sl.chunks = []; sl.start = performance.now(); sl.hold = null;
  try { sl.mr = new MediaRecorder(REC.stream, { mimeType: REC.mime, videoBitsPerSecond: 5e6 }); } catch (e) { REC.ok = false; return; }
  sl.mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  sl.mr.start();
}
function recStopSlot(sl, keep) {
  if (!sl.mr || sl.mr.state === 'inactive') return;
  const mr = sl.mr, chunks = sl.chunks;
  mr.onstop = () => { if (keep && (!REC.best || keep.score >= REC.best.score)) { REC.best = { blob: new Blob(chunks, { type: REC.mime.split(';')[0] }), kind: keep.kind, score: keep.score }; recUI(); } };
  mr.stop(); sl.mr = null;
}
function recStart() {
  recSetup(); if (!REC.ok) return;
  recSize(); REC.best = null; REC.pending = null; REC.gen = (REC.gen || 0) + 1; recUI();
  REC.slots.forEach(sl => recStopSlot(sl));
  REC.slots = [{}, {}];
  recStartSlot(REC.slots[0]); setTimeout(() => { if (S.mode === 'play') recStartSlot(REC.slots[1]); }, 3000);
}
function recHighlight(kind, score, after) {
  if (!REC.ok || S.mode !== 'play') return;
  const now = performance.now();
  if (REC.pending) { const P = REC.pending; if (score > P.score) { P.kind = kind; P.score = score; } P.endAt = Math.max(P.endAt, now + (after || 1.8) * 1000); return; }
  if (REC.best && score < REC.best.score) return;
  const cand = REC.slots.filter(sl => sl.mr);
  if (!cand.length) return;
  const pre = cand.filter(sl => now - sl.start >= 2000).sort((a, b) => b.start - a.start)[0] || cand.sort((a, b) => a.start - b.start)[0];
  REC.pending = { slot: pre, kind, score, endAt: now + (after || 1.8) * 1000 };
  pre.hold = true;
}
function recFrame() {
  if (!REC.ok || !REC.slots.length) return;
  const now = performance.now();
  if (now - (REC.lastF || 0) < 31) return; REC.lastF = now; // captureStream(30) に合わせて間引く
  const P = REC.pending;
  if (P && now >= P.endAt) { recStopSlot(P.slot, P); REC.pending = null; if (S.mode === 'play') recStartSlot(P.slot); }
  REC.slots.forEach(sl => { if (sl.mr && !sl.hold && now - sl.start > 6000) { recStopSlot(sl); if (S.mode === 'play') recStartSlot(sl); } });
  if (!REC.slots.some(sl => sl.mr)) return;
  // 合成(縦 9:16)
  const g = REC.ctx, W = RV_W, H2 = RV_H, L = recLayout(), k = L.k, gw = innerWidth * k, gh = innerHeight * k;
  const bg = g.createLinearGradient(0, 0, 0, H2); bg.addColorStop(0, '#0b1030'); bg.addColorStop(0.5, '#05060c'); bg.addColorStop(1, '#1a0820');
  g.fillStyle = bg; g.fillRect(0, 0, W, H2);
  g.filter = S.zone ? 'saturate(.25) contrast(1.2) brightness(.9)' : 'none'; g.drawImage(renderer.domElement, L.ox, L.oy, gw, gh); g.filter = 'none'; g.drawImage(fx, L.ox, L.oy, gw, gh);
  const tint = (col, a) => { g.fillStyle = col.replace('A', a); g.fillRect(L.ox, L.oy, gw, gh); };
  const sl = +$('#slow').style.opacity; if (sl > 0.05) tint('rgba(30,80,170,A)', sl * 0.3);
  const rd = +$('#red').style.opacity; if (rd > 0.05) tint('rgba(255,0,30,A)', rd * 0.3);
  const fl = +$('#flash').style.opacity; if (fl > 0.02) tint('rgba(255,255,255,A)', fl);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const txt = (t, x, y, size, color, stroke) => { g.font = `italic 900 ${size}px Arial, sans-serif`; g.lineWidth = stroke || size * 0.12; g.strokeStyle = '#000'; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); };
  const band = L.oy > 60, topY = band ? L.oy / 2 : 70;
  // 上: ロゴ+モード / 連続回避
  txt('ヨケボクサー', W / 2, band ? topY - 50 : 56, 64, '#ffe14a', 8);
  const modeT = S.gm === 'tour' ? 'トーナメント VS ' + E.name : S.gm === 'daily' ? 'デイリー「' + (S.rule ? S.rule.name : '') + '」' : S.gm === 'chal' ? '挑戦状 目標' + (CHAL ? CHAL.score : 0) + '点' : 'サバイバル Lv.' + S.lv;
  txt(modeT, W / 2, band ? topY + 10 : 112, 30, '#7ff6ff', 5);
  if (S.combo >= 2) { const cy = band ? topY + 75 : 190; txt(S.combo + ' 連続回避', W / 2, cy, S.combo >= 10 ? 62 : 50, S.combo >= 10 ? '#ffe14a' : '#fff', 8); }
  // ポップアップ文字(画面座標 → 縦動画座標)
  for (let i = REC.texts.length - 1; i >= 0; i--) {
    const T = REC.texts[i], age = (now - T.t0) / 900;
    if (age >= 1) { REC.texts.splice(i, 1); continue; }
    const sc = age < 0.12 ? 1.8 - age / 0.12 * 0.8 : 1, al = age < 0.12 ? age / 0.12 : age > 0.75 ? 1 - (age - 0.75) / 0.25 : 1;
    const rise = age > 0.75 ? (age - 0.75) / 0.25 * 0.3 * T.size : 0, size = Math.min(T.size * k * 0.75, 130);
    g.globalAlpha = Math.max(0, al); txt(T.text, clamp(L.ox + T.x * k, size, W - size), L.oy + T.y * k - rise, size * sc, T.color); g.globalAlpha = 1;
  }
  if (S.replay) { g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(0, L.oy - 4, W, 56); g.textAlign = 'left'; txt('● REPLAY', 22, L.oy + 24, 34, '#fff', 5); g.textAlign = 'center'; }
  // 下: テロップ+成績
  const botY = band ? L.oy + gh + (H2 - L.oy - gh) / 2 : H2 - 110;
  const P2 = REC.pending; if (P2 && HL_NAME[P2.kind]) txt('◆ ' + HL_NAME[P2.kind] + ' ◆', W / 2, botY - 40, 44, '#ff9a2a', 7);
  txt('JUST ' + S.justs + '   KO ' + S.ko + '   最大' + S.maxCombo + '連', W / 2, botY + 20, 30, '#fff', 5);
  txt('#ヨケボクサー', W / 2, H2 - 34, 28, '#9fb0d8', 4);
}
const REC_STYLE = [ // [class, サイズ(画面幅比), 色, 縦位置]
  ['ko', 0.2, '#ff3355', 0.4], ['big', 0.13, '#ffe14a', 0.4], ['milestone', 0.08, '#fff', 0.28], ['just', 0.08, '#7ff6ff', 0.4],
  ['inf', 0.05, '#ff9cf0', 0.62], ['guard', 0.04, '#aab4cc', 0.3], ['dmg c', 0.11, '#ffe14a'], ['dmg t', 0.08, '#ff9a2a'], ['dmg g', 0.035, '#aab4cc'],
  ['dmg', 0.055, '#fff'], ['rhit', 0.05, '#ffe14a'], ['dodge j', 0.06, '#7ff6ff'], ['dodge', 0.045, '#fff'], ['mid', 0.08, '#fff', 0.4], ['sm', 0.045, '#fff', 0.52]];
function recText(text, cls, x, y) {
  if (!REC.ok) return;
  const st = REC_STYLE.find(s => (' ' + cls + ' ').includes(' ' + s[0] + ' ')) || ['', 0.05, '#fff', 0.4];
  const size = Math.min(innerWidth * st[1], st[0] === 'ko' ? 150 : st[0] === 'big' ? 96 : 60);
  const col = /counter/.test(cls) ? '#ffe14a' : /just/.test(cls) ? '#7ff6ff' : st[2];
  REC.texts.push({ text, size, color: col, x: x != null ? x : innerWidth / 2, y: y != null ? y : innerHeight * (st[3] || 0.4), t0: performance.now() });
}
function recFinish() {
  if (REC.pending) { const P = REC.pending; REC.pending = null; recStopSlot(P.slot, P); }
  REC.slots.forEach(sl => recStopSlot(sl)); REC.slots = [];
  recUI(); setTimeout(recExport, 400);
}
function drawEndCard(g, card, t) {
  const W = RV_W, H2 = RV_H, e = Math.min(1, t / 0.35), pop = 1 + (1 - e) * 0.5;
  const bg = g.createLinearGradient(0, 0, 0, H2); bg.addColorStop(0, '#2a0a3a'); bg.addColorStop(1, '#05060c'); g.fillStyle = bg; g.fillRect(0, 0, W, H2);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const txt = (s2, x, y, size, color, stroke) => { g.font = `italic 900 ${size}px Arial, sans-serif`; g.lineWidth = stroke || size * 0.12; g.strokeStyle = '#000'; g.strokeText(s2, x, y); g.fillStyle = color; g.fillText(s2, x, y); };
  txt('ヨケボクサー', W / 2, 220, 80, '#ffe14a', 10);
  txt('今回の称号', W / 2, 470, 34, '#7ff6ff', 5);
  g.save(); g.translate(W / 2, 570); g.scale(pop, pop); g.globalAlpha = e;
  let fs2 = 84; g.font = `italic 900 ${fs2}px Arial`; while (g.measureText('「' + card.title + '」').width > W - 60 && fs2 > 40) { fs2 -= 4; g.font = `italic 900 ${fs2}px Arial`; }
  txt('「' + card.title + '」', 0, 0, fs2, '#fff', 10); g.restore(); g.globalAlpha = 1;
  txt(card.sub, W / 2, 660, 32, '#d8e4ff', 5);
  txt(card.main, W / 2, 800, 70, '#ffe14a', 9);
  txt(card.stats, W / 2, 880, 30, '#fff', 5);
  txt('あなたは何をよけられる?', W / 2, 1060, 36, '#ff9cf0', 6);
  txt('#ヨケボクサー', W / 2, 1140, 40, '#9fb0d8', 6);
}
async function recExport() {
  if (!REC.best || REC.best.final || REC.exporting || !REC.card) return;
  REC.exporting = true; const gen = REC.gen; const tt = $('#hlTitle'); if (tt) tt.textContent = '縦動画を仕上げ中…';
  try {
    const v = document.createElement('video'); v.playsInline = true; v.src = URL.createObjectURL(REC.best.blob);
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = rej; setTimeout(res, 3000); });
    const c = document.createElement('canvas'); c.width = RV_W; c.height = RV_H; const g = c.getContext('2d');
    const st = c.captureStream(30);
    if (AC) { try { const src = AC.createMediaElementSource(v), dest = AC.createMediaStreamDestination(); src.connect(dest); const tr = dest.stream.getAudioTracks()[0]; if (tr) st.addTrack(tr); } catch (e) { v.muted = true; } } else v.muted = true;
    const chunks = [], mr = new MediaRecorder(st, { mimeType: REC.mime, videoBitsPerSecond: 5e6 });
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.start(); await v.play().catch(() => {});
    const card = REC.card; let endT = 0;
    await new Promise(res => { const step = () => {
      if (!v.ended && v.currentTime < (v.duration || 1e9) - 0.05 && !(endT)) g.drawImage(v, 0, 0, RV_W, RV_H);
      else { if (!endT) endT = performance.now(); const t = (performance.now() - endT) / 1000; drawEndCard(g, card, t); if (t > 2.4) return res(); }
      requestAnimationFrame(step); }; step(); });
    await new Promise(res => { mr.onstop = res; mr.stop(); });
    URL.revokeObjectURL(v.src);
    if (gen === REC.gen) REC.best = { blob: new Blob(chunks, { type: REC.mime.split(';')[0] }), kind: REC.best.kind, score: REC.best.score, final: true };
  } catch (e) { /* 失敗したら元の動画のまま */ }
  REC.exporting = false; recUI();
}
const HL_NAME = { KO: 'K.O.シーン', RUSH: '∞ラッシュ', COUNTER: 'カウンター', JUST: 'ギリギリ回避' };
function recUI() {
  const box = $('#hl'); if (!box) return;
  if (!REC.best) { box.classList.add('hide'); return; }
  box.classList.remove('hide');
  const v = $('#hlv'); if (v.dataset.src) URL.revokeObjectURL(v.dataset.src);
  const u = URL.createObjectURL(REC.best.blob); v.src = u; v.dataset.src = u; v.play().catch(() => {});
  $('#hlTitle').textContent = 'ハイライト:' + (HL_NAME[REC.best.kind] || '');
}
function recFile() { const ext = REC.mime.includes('mp4') ? 'mp4' : 'webm'; return new File([REC.best.blob], `yoke-boxer-${Date.now()}.${ext}`, { type: REC.best.blob.type }); }

/* ================= 実況アナウンス(ブラウザの読み上げ) ================= */
const ANN = { last: 0, voice: null };
function annVoice() {
  if (ANN.voice || !window.speechSynthesis) return ANN.voice;
  const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
  ANN.voice = vs.find(v => /male|david|daniel|alex|fred|google uk english male/i.test(v.name)) || vs[0] || null;
  return ANN.voice;
}
function announce(text, prio) {
  if (!window.speechSynthesis) return;
  const now = performance.now();
  if (!prio && (speechSynthesis.speaking || now - ANN.last < 1500)) return;
  if (prio) speechSynthesis.cancel();
  ANN.last = now;
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; const v = annVoice(); if (v) u.voice = v;
  u.rate = 1.05; u.pitch = 0.55; u.volume = 1;
  speechSynthesis.speak(u);
}
const NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

