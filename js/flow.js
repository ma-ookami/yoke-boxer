'use strict';
// ゲーム進行・モード・結果・シェア
/* ================= game flow ================= */
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
let QUAL = 1; // 1→0.8→0.65 と自動で下げる
function resize() {
  DPR = Math.min(IS_TOUCH ? 1.5 : 2, devicePixelRatio);
  renderer.setPixelRatio(DPR * QUAL);
  renderer.setSize(innerWidth, innerHeight, false);
  fx.width = innerWidth * DPR; fx.height = innerHeight * DPR;
  camera.aspect = innerWidth / innerHeight;
  S.portrait = camera.aspect < 0.8;
  camera.fov = S.baseFov = S.portrait ? 60 : 48;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---- モード: endless(サバイバル)/ tour(トーナメント)/ daily(デイリーチャレンジ) ---- */
const RULES = [
  { name: '大技まつり', desc: '大技がガンガン来る', megaP: 0.7 },
  { name: 'ボディ地獄', desc: 'ボディ攻撃だらけ', bodyP: 0.5 },
  { name: '超高速', desc: '相手のスピード1.3倍', spd: 1.3 },
  { name: 'スタミナ半分', desc: 'すぐバテる', stK: 2 },
  { name: '一撃が重い', desc: '被ダメージ2倍', dmg: 2 },
  { name: 'JUSTまつり', desc: 'ギリギリ判定が広い', justW: 0.34 }
];
const TITLES = [ // [称号, ひとこと, 条件]
  ['無傷の亡霊', '一発も当たらずに倒した', () => S.hits === 0 && S.ko >= 1],
  ['紙一重の貴公子', 'ギリギリ回避の天才', () => S.justs >= 8],
  ['回避の神', '40連続回避の領域', () => S.maxCombo >= 40],
  ['大技キラー', '大技を何度もスカした', () => S.megaDodge >= 2],
  ['カウンター職人', '返し技で稼ぐタイプ', () => S.counters >= 5],
  ['ラッシュ中毒', '∞ラッシュが止まらない', () => S.rushN >= 3],
  ['∞の申し子', '体が勝手に∞を描く', () => S.infs >= 25],
  ['KOマシーン', '倒して倒して倒しまくる', () => S.ko >= 5],
  ['バテたゴリラ', '暴れすぎて息切れ', () => S.tiredN >= 4],
  ['被弾マニア', '顔面で受けるスタイル', () => S.hits >= 10],
  ['秒殺された人', 'ゴングと同時に沈んだ', () => S.hp <= 0 && S.playT < 20 && S.ko === 0],
  ['ヒョイヒョイ名人', 'よけるのはまあまあ得意', () => S.maxCombo >= 15],
  ['∞を描かない人', 'ムゲンとは無縁', () => S.infs <= 2],
  ['駆け出しボクサー', 'これからに期待', () => true]
];
function calcTitle() { return TITLES.findIndex(t => t[2]()); }
function cardInfo() {
  const t = TITLES[calcTitle()];
  const main = S.gm === 'daily' || S.gm === 'chal' ? S.score + '点' : S.gm === 'tour' ? (S.tourWon ? '優勝!!' : tourRound(S.tourIdx) + '敗退') : S.maxCombo + '連続回避';
  return { title: t[0], sub: t[1], main, stats: 'JUST ' + S.justs + ' / KO ' + S.ko + ' / 最大' + S.maxCombo + '連' };
}
// 挑戦状リンク: ?ch=シード-ルール番号-点数-称号番号(36進)
const CHAL = (() => { try { const q = new URLSearchParams(location.search).get('ch'); if (!q) return null; const [a, b, c, d] = q.split('-').map(x => parseInt(x, 36)); if (!(a > 0) || isNaN(b) || isNaN(c)) return null; return { seed: a, r: b, score: c, t: isNaN(d) ? -1 : d }; } catch (e) { return null; } })();
function chalLink() {
  const base = (/^https?:/.test(location.href) ? location.href : location.href).split('#')[0].split('?')[0];
  const r = RULES.indexOf(S.rule);
  return base + '?ch=' + [S.seed, Math.max(0, r), S.score, S.titleIdx].map(x => x.toString(36)).join('-');
}
const DAILY_LEN = 60, TOUR_KEY = 'yoke_tour', DAILY_KEY = 'yoke_daily';
function todayStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function strHash(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const RAND0 = Math.random;
function setRandom(fn) { Math.random = fn || RAND0; } // デイリーは日付シードで全員同じ並びから始まる
function dailyRule() { return RULES[strHash(todayStr()) % RULES.length]; }
function dailyStore() { try { const d = JSON.parse(localStorage.getItem(DAILY_KEY) || '{}'); return d.date === todayStr() ? d : { date: todayStr(), best: 0, tries: 0 }; } catch (e) { return { date: todayStr(), best: 0, tries: 0 }; } }
// トーナメントの記録: best=最高到達(何回戦まで行ったか)、champ=優勝回数
function tourRec() { try { const a = JSON.parse(localStorage.getItem(TOUR_KEY) || '{}'); return Array.isArray(a) ? { best: a.filter(x => x > 0).length, champ: a[ROSTER.length - 1] ? 1 : 0 } : { best: a.best || 0, champ: a.champ || 0 }; } catch (e) { return { best: 0, champ: 0 }; } }
function tourSave(champ) { const r = tourRec(); S.tourNew = S.tourIdx + 1 > r.best; r.best = Math.max(r.best, S.tourIdx + 1); if (champ) r.champ++; localStorage.setItem(TOUR_KEY, JSON.stringify(r)); }
function tourRound(i) { return i === ROSTER.length - 1 ? 'FINAL' : (i + 1) + '回戦'; }
function showTitle() {
  setRandom(null); zoneOff(true); S.mode = 'title'; S.gm = 'endless'; S.rule = null; hideBubble();
  $('#over').classList.add('hide'); $('#title').classList.remove('hide');
  $('#hud').style.opacity = 0; $('#rhythm').style.opacity = 0; comboEl.style.opacity = 0;
  titleIdx = 0; titleChal(); dailyInfo(); showBest();
}
function dailyInfo() { const r = dailyRule(), d = dailyStore(); $('#dailyInfo').textContent = '今日のルール「' + r.name + '」' + (d.best ? ' / ベスト ' + d.best + '点' : ''); }
// 勝ったら自動で次の相手へ(ストーリー的に勝ち抜く)。体力は試合ごとに全快
function tourNext() {
  S.tourIdx++; S.lv = S.tourIdx + 1; S.hp = 100; spawnEnemy(S.lv);
  const fin = S.tourIdx === ROSTER.length - 1;
  announce(fin ? 'Final match. Fight!' : 'Round ' + NUMW[S.tourIdx + 1] + '. Fight!', true);
  popup(tourRound(S.tourIdx) + ' VS ' + E.name, 'mid milestone'); setTimeout(() => { if (S.mode === 'play') { popup('FIGHT!', 'big counter'); say('taunt'); } }, 900);
  if (fin) sfx.cheer();
}
function tourWin() {
  zoneOff(true); tourSave(true); S.tourWon = true; S.mode = 'over'; setRandom(null);
  announce('New champion!', true); sfx.cheer();
  showResult();
}
function dailyEnd() {
  if (S.mode !== 'play') return;
  zoneOff(true); S.mode = 'over'; E.queue = []; if (S.gm === 'daily') dailySave(); else setRandom(null);
  announce('Time!', true); popup('TIME UP!', 'big counter'); S.overTimer = 1.4;
}
function dailySave() { setRandom(null); const d = dailyStore(); d.tries++; S.dailyNew = S.score > d.best; d.best = Math.max(d.best, S.score); localStorage.setItem(DAILY_KEY, JSON.stringify(d)); }
function addScore(n) { if ((S.gm === 'daily' || S.gm === 'chal') && S.mode === 'play') S.score += n; }
function startGame(gm, idx) {
  if (typeof gm !== 'string') gm = 'endless';
  S.gm = gm; S.tourIdx = idx | 0; S.tourWon = false; S.rule = gm === 'daily' ? dailyRule() : gm === 'chal' ? RULES[CHAL.r % RULES.length] : null; S.score = 0; S.hits = 0;
  Object.assign(S, { tiredN: 0, rushN: 0, megaDodge: 0, zoneN: 0 }); zoneOff(true);
  S.seed = gm === 'daily' ? strHash('yoke' + todayStr()) : gm === 'chal' ? CHAL.seed : 0;
  setRandom(S.seed ? mulberry(S.seed) : null);
  hideBubble(); $('#chal').classList.remove('in'); S.replayAt = 0; if (S.replay) endReplay();
  initAudio();
  $('#rhythm').classList.remove('rush');
  Object.assign(S, { st: 1, tired: false, accS: 0, koCam: 0, rush: 0, bufT: 0, rushHits: 0, mode: 'play', hp: 100, combo: 0, maxCombo: 0, ko: 0, lv: 1, rhythm: 0, infs: 0, justs: 0, counters: 0, slowT: 0, hitStop: 0, counterT: 0, koTimer: 0, overTimer: 0, playT: 0 });
  Object.assign(H, { ux: 0, uy: 0, x: 0, y: -0.3, tx: 0, ty: -0.3, kx: 0, ky: 0, kz: 0 });
  PP.punch = null; trail.length = 0; INF.halves = 0;
  S.lv = gm === 'tour' ? S.tourIdx + 1 : (gm === 'daily' || gm === 'chal') ? 2 : 1; if (gm === 'daily' || gm === 'chal') S.dailyT = DAILY_LEN;
  spawnEnemy(S.lv); setCombo(); comboEl.style.opacity = 0;
  $('#title').classList.add('hide'); $('#over').classList.add('hide');
  $('#hud').style.opacity = 1; $('#rhythm').style.opacity = 1;
  recStart(); announce(gm === 'tour' && S.tourIdx === ROSTER.length - 1 ? 'Final match. Fight!' : 'Round one. Fight!', true);
  popup(gm === 'tour' ? '1回戦 VS ' + E.name : gm === 'daily' ? '今日のルール「' + S.rule.name + '」' : gm === 'chal' ? '挑戦状! ' + CHAL.score + '点を超えろ' : 'ROUND 1', 'mid milestone'); setTimeout(() => S.mode === 'play' && popup('FIGHT!', 'big counter'), 700);
}
function gameOver() {
  if (S.gm === 'tour') tourSave(false);
  if (S.gm === 'daily') { S.dailyT = 0; dailySave(); } else if (S.gm === 'chal') { S.dailyT = 0; setRandom(null); }
  announce(pick(['Down!', 'He is down!', 'Game over!']), true);
  if (S.rush > 0) endRush();
  zoneOff(true);
  S.mode = 'over'; S.hp = 0; S.slowT = 1.2; S.overTimer = 1.8; E.queue = [];
  const nb = { combo: Math.max(best.combo, S.maxCombo), ko: Math.max(best.ko, S.ko) };
  S.newBest = S.maxCombo > best.combo;
  best = nb; localStorage.setItem(BEST_KEY, JSON.stringify(best));
  setRandom(null);
}
// 結果カードの中身(モード・称号・主役の数字・成績タイル・補足)
function resRender(o) {
  const t = TITLES[S.titleIdx];
  $('#resBox').innerHTML =
    '<div class="rtop"><span class="rmode">' + o.mode + '</span><span>' + (o.date || '') + '</span></div>' +
    '<div class="rttl"><small>称号</small><b>「' + t[0] + '」</b><i>' + t[1] + '</i></div>' +
    '<div class="rhero"><small>' + o.label + '</small><b>' + o.hero + (o.unit ? '<u>' + o.unit + '</u>' : '') + '</b>' + (o.isNew ? '<em class="rnew">' + o.isNew + '</em>' : '') + '</div>' +
    (o.note ? '<div class="rnote">' + o.note + '</div>' : '') +
    '<div class="rstats">' + o.stats.map(s => '<div><small>' + s[0] + '</small><b>' + s[1] + (s[2] ? '<u>' + s[2] + '</u>' : '') + '</b></div>').join('') + '</div>' +
    (o.foot ? '<div class="rfoot">' + o.foot + '</div>' : '');
}
function showResult() {
  S.titleIdx = calcTitle(); REC.card = cardInfo();
  recFinish();
  const gm = S.gm, ttl = $('#overTitle');
  $('#retryBtn').classList.remove('hide'); $('#menuBtn').textContent = 'タイトルへ'; ttl.style.color = '';
  const base = [['回避', S.maxCombo, '連'], ['JUST', S.justs], ['KO', S.ko]];
  if (gm === 'tour') {
    const i = S.tourIdx, r = tourRec();
    if (S.tourWon) {
      ttl.textContent = '優勝!!';
      resRender({ mode: 'TOURNAMENT', label: 'CHAMPION', hero: '全' + ROSTER.length + '人抜き', note: '最後の相手 ' + E.name, stats: [['残り体力', Math.max(0, Math.round(S.hp))], ['被弾', S.hits], ['JUST', S.justs]], foot: '優勝 ' + r.champ + '回目' });
    } else {
      ttl.textContent = 'DOWN...';
      resRender({ mode: 'TOURNAMENT', label: '結果', hero: tourRound(i), unit: '敗退', isNew: S.tourNew ? '最高記録!' : '', note: E.name + ' に負けた… ' + QUIRK[i].note, stats: [['回避', S.maxCombo, '連'], ['JUST', S.justs], ['被弾', S.hits]], foot: '最高 ' + (r.best >= ROSTER.length ? 'FINAL' : r.best + '回戦') + (r.champ ? ' / 優勝 ' + r.champ + '回' : '') });
    }
    $('#retryBtn').textContent = '1回戦から';
  } else if (gm === 'chal') {
    const win = S.score > CHAL.score; ttl.textContent = win ? '挑戦成功!!' : '挑戦失敗…';
    resRender({ mode: '挑戦状 · ' + S.rule.name, date: '目標 ' + CHAL.score + '点', label: 'SCORE', hero: S.score, unit: '点', isNew: win ? 'WIN!' : '', note: win ? '目標を ' + (S.score - CHAL.score) + '点上回った!' : 'あと ' + (CHAL.score - S.score + 1) + '点…', stats: base, foot: CHAL.t >= 0 ? '相手の称号「' + TITLES[CHAL.t % TITLES.length][0] + '」' : '' });
    $('#retryBtn').textContent = 'もう一回挑戦';
  } else if (gm === 'daily') {
    const d = dailyStore(); ttl.textContent = 'TIME UP!';
    resRender({ mode: 'DAILY · ' + S.rule.name, date: todayStr(), label: 'SCORE', hero: S.score, unit: '点', isNew: S.dailyNew ? 'ベスト更新!' : '', stats: base, foot: '今日のベスト ' + d.best + '点(' + d.tries + '回挑戦)' });
    $('#retryBtn').textContent = 'もう一回';
  } else {
    ttl.textContent = 'DOWN...';
    resRender({ mode: 'SURVIVAL', label: '最大連続回避', hero: S.maxCombo, unit: '連', isNew: S.newBest ? 'NEW RECORD!' : '', stats: [['KO', S.ko], ['JUST', S.justs], ['COUNTER', S.counters], ['∞', S.infs]], foot: 'ベスト ' + best.combo + '連続回避 / ' + best.ko + 'KO' });
    $('#retryBtn').textContent = 'もう一回';
  }
  ttl.classList.toggle('gold', /優勝|成功/.test(ttl.textContent));
  resShow();
}
function resShow() {
  $('#chalBtn').classList.toggle('hide', !(S.gm === 'daily' || S.gm === 'chal'));
  $('#over').classList.remove('hide'); $('#hud').style.opacity = 0; $('#rhythm').style.opacity = 0; comboEl.style.opacity = 0;
}
$('#startBtn').addEventListener('click', startGame);
$('#retryBtn').addEventListener('click', () => startGame(S.gm, 0));
$('#menuBtn').addEventListener('click', showTitle);
$('#tourBtn').addEventListener('click', () => startGame('tour', 0));
$('#dailyBtn').addEventListener('click', () => startGame('daily'));
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); }
$('#chalBtn').addEventListener('click', () => {
  const link = chalLink(), text = (S.titleIdx >= 0 ? '【称号「' + TITLES[S.titleIdx][0] + '」】' : '') + 'ヨケボクサーで' + S.score + '点。この点数、超えられる?挑戦状はこちら→';
  if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => toast('挑戦状リンクをコピーしました'), () => {});
  window.open('https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(link) + '&hashtags=' + encodeURIComponent('ヨケボクサー'), '_blank', 'noopener');
});
if (CHAL) {
  const b = $('#chalBanner'); b.classList.remove('hide'); $('#title').classList.add('hasChal');
  b.innerHTML = '挑戦状が届いた!<small>' + CHAL.score + '点を超えろ' + (CHAL.t >= 0 ? '(相手の称号「' + TITLES[CHAL.t % TITLES.length][0] + '」)' : '') + ' / ルール「' + RULES[CHAL.r % RULES.length].name + '」60秒</small><button class="btn" id="chalGo">挑戦を受ける</button>';
  $('#chalGo').addEventListener('click', () => startGame('chal'));
}
dailyInfo();
$('#hlSave').addEventListener('click', () => {
  if (!REC.best) return; const fl = recFile(), a = document.createElement('a');
  a.href = URL.createObjectURL(fl); a.download = fl.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
});
$('#hlShare').addEventListener('click', () => {
  if (!REC.best) return; const fl = recFile(), text = `ヨケボクサーで ${S.maxCombo}連続回避・${S.ko}KO! #ヨケボクサー`;
  if (navigator.canShare && navigator.canShare({ files: [fl] })) navigator.share({ files: [fl], text }).catch(() => {});
  else $('#hlSave').click();
});
function shareText() {
  const tt = S.titleIdx >= 0 ? '【称号「' + TITLES[S.titleIdx][0] + '」】' : '';
  return tt + (S.gm === 'chal' ? `ヨケボクサーの挑戦状(目標${CHAL.score}点)に ${S.score}点で${S.score > CHAL.score ? '勝った!' : '負けた…'}` : '') + (S.gm === 'chal' ? '' : S.gm === 'daily' ? `ヨケボクサー デイリー ${todayStr()}「${S.rule.name}」で ${S.score}点! 最大${S.maxCombo}連続回避・JUST${S.justs}・${S.ko}KO`
    : S.gm === 'tour' ? `ヨケボクサー トーナメント ${S.tourWon ? '優勝!! 全' + ROSTER.length + '人抜き' : tourRound(S.tourIdx) + 'で' + E.name + 'に敗退'}`
    : `ヨケボクサーで ${S.maxCombo}連続回避・${S.ko}KO! ∞を描いてパンチをかわせ`);
}
function shareUrl() { return /^https?:/.test(location.href) ? location.href.split('#')[0].split('?')[0] : ''; }
// X(旧Twitter)の投稿画面を開く
$('#xBtn').addEventListener('click', () => {
  const u = shareUrl();
  window.open('https://x.com/intent/post?text=' + encodeURIComponent(shareText()) + '&hashtags=' + encodeURIComponent('ヨケボクサー') + (u ? '&url=' + encodeURIComponent(u) : ''), '_blank', 'noopener');
});
$('#shareBtn').addEventListener('click', () => {
  const text = shareText() + ' #ヨケボクサー', url = shareUrl();
  if (navigator.share) navigator.share(url ? { text, url } : { text }).catch(() => {});
  else $('#xBtn').click();
});

