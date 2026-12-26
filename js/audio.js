'use strict';
// 状態(S/H) / 効果音 / BGM
/* ================= state ================= */
const BEST_KEY = 'iw_best_v1';
let best = JSON.parse(localStorage.getItem(BEST_KEY) || '{"combo":0,"ko":0}');
const S = { mode: 'title', hp: 100, combo: 0, maxCombo: 0, ko: 0, lv: 1, rhythm: 0, infs: 0, justs: 0, counters: 0,
  ts: 1, microT: 0, ghostT: 0, slowT: 0, hitStop: 0, counterT: 0, shake: 0, flash: 0, red: 0, lines: 0, koTimer: 0, overTimer: 0, playT: 0, punchCD: 0 };
const H = { x: 0, y: -0.3, tx: 0, ty: -0.3, kx: 0, ky: 0, kz: 0 }; // normalized head + knock
const PP = { punch: null, side: 0 };
const E = { hp: 1, maxHp: 1, state: 'idle', t: 0, nextT: 1.5, queue: [], cur: null, open: false, recoverDur: 0.6,
  sway: 0, snap: new THREE.Vector3(), fall: 0, guardHits: 0, name: '', spd: 1 };
window.__iw = { S, H, E, PP };

const BODY_Y = -0.2, SWING_X = 0.2; // ボディ: これより上なら安全 / 大振り: 振ってきた側と反対へ SWING_X 以上
const HEAD_BASE_Y = 1.62, HSCALE_X = 0.6, HSCALE_Y = 0.55, R_HIT = 0.36;
function headWorld(x, y, out) { return out.set(x * HSCALE_X, HEAD_BASE_Y + y * HSCALE_Y, Math.min(0, y) * 0.15); }

/* ================= audio ================= */
let AC = null, noiseBuf = null, master = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = 0.8; master.connect(AC.destination);
  setTimeout(bgmInit, 0);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = AC.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 450;
  const g = AC.createGain(); g.gain.value = 0.05; crowdGain = g;
  src.connect(lp).connect(g).connect(master); src.start();
}
let crowdGain = null;
function noise(dur, f0, f1, q, vol, delay) {
  if (!AC) return; const t = AC.currentTime + (delay || 0);
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function tone(f0, f1, dur, vol, type, delay) {
  if (!AC) return; const t = AC.currentTime + (delay || 0);
  const o = AC.createOscillator(); o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  whoosh: () => noise(0.2, 500, 2600, 1.4, 0.22),
  swish: () => noise(0.12, 900, 3000, 1.2, 0.15),
  hit: () => { tone(130, 45, 0.22, 0.7); noise(0.07, 1800, 700, 0.8, 0.5); },
  big: () => { tone(95, 28, 0.45, 0.95); noise(0.18, 2600, 300, 0.6, 0.8); tone(60, 30, 0.6, 0.5, 'triangle'); },
  hurt: () => { tone(100, 40, 0.3, 0.8); noise(0.12, 1200, 300, 0.7, 0.6); },
  guard: () => { tone(230, 140, 0.08, 0.3, 'triangle'); noise(0.04, 900, 600, 1, 0.25); },
  just: () => { tone(3200, 3200, 0.16, 0.12, 'triangle'); tone(4800, 4700, 0.12, 0.06, 'triangle'); tone(1300, 2600, 0.3, 0.14); tone(1950, 3900, 0.3, 0.07); noise(0.35, 4000, 800, 2, 0.12); },
  inf: () => { tone(660, 990, 0.12, 0.1, 'triangle'); tone(990, 1320, 0.14, 0.08, 'triangle', 0.08); },
  bell: () => { [1, 2.76, 5.4].forEach((m, i) => { tone(440 * m, 440 * m * 0.995, 1.8, 0.22 / (i + 1)); tone(440 * m, 440 * m, 1.6, 0.2 / (i + 1), 'sine', 0.35); }); },
  dodge: n => { const f = 520 * Math.pow(2, Math.min(n, 24) / 12); tone(f, f * 1.5, 0.13, 0.13, 'triangle'); tone(f * 1.5, f * 2, 0.1, 0.06, 'sine', 0.05); noise(0.16, 3000, 700, 1.5, 0.18); },
  // 振りかぶり: 種類ごとに音色を変えて、音だけでも何が来るか分かるように
  wind: (type, dur) => {
    if (type === 'jab') { tone(760, 980, 0.07, 0.1, 'square'); noise(0.08, 1800, 2600, 2, 0.08); }
    else if (type === 'straight') { tone(520, 760, 0.11, 0.11, 'square'); tone(260, 380, 0.11, 0.06, 'square'); noise(0.12, 1200, 2200, 2, 0.1); }
    else if (type === 'hook') { tone(95, 150, dur * 0.95, 0.12, 'sawtooth'); noise(dur * 0.95, 250, 900, 3, 0.2); tone(300, 220, 0.12, 0.08, 'square'); }
    else if (type === 'mega') { tone(55, 150, dur * 0.95, 0.16, 'sawtooth'); noise(dur * 0.95, 120, 1400, 3, 0.3); tone(110, 70, dur * 0.95, 0.1, 'square'); }
    else { tone(160, 720, dur * 0.95, 0.09, 'sawtooth'); noise(dur * 0.95, 400, 2400, 3, 0.16); tone(220, 300, 0.1, 0.08, 'square'); }
  },
  laugh: () => { [0, 0.12, 0.24, 0.36].forEach((d, i) => tone(480 - i * 40, 360 - i * 40, 0.08, 0.11, 'square', d)); },
  stomp: () => { tone(85, 40, 0.14, 0.45); noise(0.07, 300, 150, 1, 0.3); },
  grr: () => { tone(95, 70, 0.6, 0.1, 'sawtooth'); tone(100, 75, 0.6, 0.06, 'square'); },
  cheer: () => noise(1.2, 700, 1200, 0.4, 0.25)
};

/* ================= BGM(連続回避で層が増えてテンポが上がる) ================= */
const BGM = { bus: null, lp: null, step: 0, next: 0 };
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
const BASS = [45, 45, 57, 45, 43, 45, 52, 50, 45, 45, 57, 45, 48, 47, 43, 40];
const ARP = [69, 72, 76, 79, 76, 72, 74, 77, 81, 77, 74, 72, 71, 74, 79, 74];
function bgmInit() {
  BGM.lp = AC.createBiquadFilter(); BGM.lp.type = 'lowpass'; BGM.lp.frequency.value = 18000;
  BGM.bus = AC.createGain(); BGM.bus.gain.value = 0.32;
  BGM.bus.connect(BGM.lp).connect(master);
  setInterval(bgmTick, 25);
}
function bgmOsc(type, f0, f1, t, dur, vol, cutoff) {
  const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let n = o.connect(g);
  if (cutoff) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; n = g.connect(f); }
  n.connect(BGM.bus); o.start(t); o.stop(t + dur + 0.02);
}
function bgmNoise(t, dur, freq, type, vol) {
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(BGM.bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
function bgmTick() {
  if (!AC || S.mode !== 'play') { BGM.next = 0; return; }
  const rush = S.rush > 0, c = S.combo;
  const bpm = 116 + Math.min(c, 30) * 0.9 + (rush ? 18 : 0) + (S.zone ? 8 : 0), sixteenth = 60 / bpm / 4;
  if (!BGM.next || BGM.next < AC.currentTime) BGM.next = AC.currentTime + 0.05;
  while (BGM.next < AC.currentTime + 0.12) {
    const t = BGM.next, st = BGM.step % 16;
    if (st % 4 === 0) bgmOsc('sine', 160, 42, t, 0.16, 0.9);                                  // キック
    if (c >= 3 || rush) { if (st % 2 === 0) bgmNoise(t, 0.035, 7500, 'highpass', st % 4 === 2 ? 0.22 : 0.1); } // ハット
    if ((c >= 6 || rush) && (st === 4 || st === 12)) { bgmNoise(t, 0.12, 1800, 'bandpass', 0.5); bgmOsc('triangle', 220, 160, t, 0.06, 0.25); } // スネア
    if ((c >= 10 || rush) && st % 2 === 0) bgmOsc('sawtooth', NOTE(BASS[(st / 2 + (BGM.step >> 4) * 8) % 16]), NOTE(BASS[(st / 2 + (BGM.step >> 4) * 8) % 16]), t, sixteenth * 1.8, 0.28, 700); // ベース
    if (c >= 18 || rush) bgmOsc('square', NOTE(ARP[st] + (rush ? 12 : 0)), NOTE(ARP[st] + (rush ? 12 : 0)), t, sixteenth * 0.9, 0.07, 3200); // アルペジオ
    if (S.zone && st % 4 === 0) bgmOsc('triangle', NOTE(ARP[st] + 24), NOTE(ARP[st] + 24), t, sixteenth * 3.5, 0.06, 7000); // ZONE のきらきら
    BGM.next += sixteenth; BGM.step++;
  }
}

