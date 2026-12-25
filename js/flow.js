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
  const main = S.gm === 'daily' || S.gm === 'chal' ? S.score + '点' : S.gm === 'tour' ? (S.tourWon ? E.name + 'に勝利' : E.name + 'に敗北') : S.maxCombo + '連続回避';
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
function tourStars() { try { const a = JSON.parse(localStorage.getItem(TOUR_KEY) || '[]'); return ROSTER.map((_, i) => a[i] || 0); } catch (e) { return ROSTER.map(() => 0); } }
function tourUnlocked(i, st) { if (i === 0) return true; if (st[i - 1] <= 0) return false; if (i === ROSTER.length - 1) return st.slice(0, -1).reduce((a, b) => a + b, 0) >= 12; return true; }
function showTitle() {
  setRandom(null); S.mode = 'title'; S.gm = 'endless'; S.rule = null; hideBubble();
  ['#over', '#tour'].forEach(q => $(q).classList.add('hide')); $('#title').classList.remove('hide');
  $('#hud').style.opacity = 0; $('#rhythm').style.opacity = 0; comboEl.style.opacity = 0;
  titleIdx = 0; titleChal(); dailyInfo(); showBest();
}
function dailyInfo() { const r = dailyRule(), d = dailyStore(); $('#dailyInfo').textContent = '今日のルール「' + r.name + '」' + (d.best ? ' / ベスト ' + d.best + '点' : ''); }
function showTour() {
  setRandom(null); S.mode = 'title'; hideBubble();
  ['#over', '#title'].forEach(q => $(q).classList.add('hide')); $('#tour').classList.remove('hide');
  $('#hud').style.opacity = 0; $('#rhythm').style.opacity = 0; comboEl.style.opacity = 0;
  const st = tourStars(), total = st.reduce((a, b) => a + b, 0);
  $('#tourStars').textContent = '★ ' + total + ' / ' + (ROSTER.length * 3) + (st[ROSTER.length - 1] ? '  — 優勝済み!' : '');
  $('#tourList').innerHTML = ROSTER.map((r, i) => {
    const ok = tourUnlocked(i, st), boss = i === ROSTER.length - 1;
    const lockMsg = boss ? '★12以上で挑戦できる' : '前の相手に勝つと挑戦できる';
    return '<button class="tc' + (ok ? '' : ' lock') + (boss ? ' boss' : '') + '" data-i="' + i + '"><span class="no">' + (boss ? '♛' : i + 1) + '</span><span><div class="n">' + (ok ? r.name : '???') + '</div><div class="q">' + (ok ? QUIRK[i].note : lockMsg) + '</div></span><span class="s">' + '★'.repeat(st[i]) + '☆'.repeat(3 - st[i]) + '</span></button>';
  }).join('');
  [...document.querySelectorAll('#tourList .tc')].forEach(b => b.addEventListener('click', () => { const i = +b.dataset.i; if (tourUnlocked(i, tourStars())) startGame('tour', i); }));
}
function tourWin() {
  const stars = S.hp >= 80 ? 3 : S.hp >= 40 ? 2 : 1, st = tourStars(), i = S.tourIdx;
  S.tourNew = stars > st[i]; st[i] = Math.max(st[i], stars); localStorage.setItem(TOUR_KEY, JSON.stringify(st));
  S.tourStarsGot = stars; S.tourWon = true; S.mode = 'over'; setRandom(null);
  if (i === ROSTER.length - 1) { announce('New champion!', true); sfx.cheer(); }
  showResult();
}
function dailyEnd() {
  if (S.mode !== 'play') return;
  S.mode = 'over'; E.queue = []; if (S.gm === 'daily') dailySave(); else setRandom(null);
  announce('Time!', true); popup('TIME UP!', 'big counter'); S.overTimer = 1.4;
}
function dailySave() { setRandom(null); const d = dailyStore(); d.tries++; S.dailyNew = S.score > d.best; d.best = Math.max(d.best, S.score); localStorage.setItem(DAILY_KEY, JSON.stringify(d)); }
function addScore(n) { if ((S.gm === 'daily' || S.gm === 'chal') && S.mode === 'play') S.score += n; }
function startGame(gm, idx) {
  if (typeof gm !== 'string') gm = 'endless';
  S.gm = gm; S.tourIdx = idx | 0; S.tourWon = false; S.rule = gm === 'daily' ? dailyRule() : gm === 'chal' ? RULES[CHAL.r % RULES.length] : null; S.score = 0; S.hits = 0;
  Object.assign(S, { tiredN: 0, rushN: 0, megaDodge: 0 });
  S.seed = gm === 'daily' ? strHash('yoke' + todayStr()) : gm === 'chal' ? CHAL.seed : 0;
  setRandom(S.seed ? mulberry(S.seed) : null);
  $('#tour').classList.add('hide');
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
  popup(gm === 'tour' ? 'VS ' + E.name : gm === 'daily' ? '今日のルール「' + S.rule.name + '」' : gm === 'chal' ? '挑戦状! ' + CHAL.score + '点を超えろ' : 'ROUND 1', 'mid milestone'); setTimeout(() => S.mode === 'play' && popup('FIGHT!', 'big counter'), 700);
}
function gameOver() {
  if (S.gm === 'daily') { S.dailyT = 0; dailySave(); } else if (S.gm === 'chal') { S.dailyT = 0; setRandom(null); }
  announce(pick(['Down!', 'He is down!', 'Game over!']), true);
  if (S.rush > 0) endRush();
  S.mode = 'over'; S.hp = 0; S.slowT = 1.2; S.overTimer = 1.8; E.queue = [];
  const nb = { combo: Math.max(best.combo, S.maxCombo), ko: Math.max(best.ko, S.ko) };
  S.newBest = S.maxCombo > best.combo;
  best = nb; localStorage.setItem(BEST_KEY, JSON.stringify(best));
  setRandom(null);
}
function showResult() {
  S.titleIdx = calcTitle(); REC.card = cardInfo();
  recFinish();
  const gm = S.gm, ttl = $('#overTitle');
  $('#nextBtn').classList.add('hide'); $('#retryBtn').classList.remove('hide');
  $('#menuBtn').textContent = gm === 'tour' ? 'トーナメント表' : 'タイトルへ';
  ttl.style.color = ''; ttl.textContent = 'DOWN...';
  if (gm === 'tour') {
    const i = S.tourIdx, boss = i === ROSTER.length - 1;
    if (S.tourWon) {
      ttl.textContent = boss ? '優勝!!' : 'WIN!';
      const st = tourStars(), nx = i + 1;
      if (nx < ROSTER.length && tourUnlocked(nx, st)) $('#nextBtn').classList.remove('hide');
      $('#resBox').innerHTML = '<div class="stars">' + '★'.repeat(S.tourStarsGot) + '☆'.repeat(3 - S.tourStarsGot) + '</div>' + (S.tourNew ? '<div class="new">NEW!</div>' : '') +
        '<div class="k">' + E.name + ' に勝利 / 残り体力 ' + Math.max(0, Math.round(S.hp)) + ' / 被弾 ' + S.hits + '</div>' +
        '<div class="k">★3: 体力80以上 ★2: 40以上</div>' + (nx === ROSTER.length - 1 && !tourUnlocked(nx, st) ? '<div class="k">最終ボスは★12以上で挑戦できる</div>' : '');
      $('#retryBtn').textContent = 'もう一度(★を狙う)';
    } else {
      $('#resBox').innerHTML = '<div class="k">' + E.name + ' に負けた…</div><div class="k">' + QUIRK[i].note + '</div>';
      $('#retryBtn').textContent = '再挑戦';
    }
    resShow();
    return;
  }
  if (gm === 'chal') {
    const win = S.score > CHAL.score; ttl.textContent = win ? '挑戦成功!!' : '挑戦失敗…';
    $('#resBox').innerHTML = '<div class="k">挑戦状 ルール「' + S.rule.name + '」 目標 ' + CHAL.score + '点' + (CHAL.t >= 0 ? '(相手の称号「' + TITLES[CHAL.t % TITLES.length][0] + '」)' : '') + '</div><div class="big">' + S.score + '<span style="font-size:22px">点</span></div>' +
      '<div class="k">' + (win ? '目標を ' + (S.score - CHAL.score) + '点上回った!' : 'あと ' + (CHAL.score - S.score + 1) + '点…') + '</div>' +
      '<div><span class="k">回避</span>' + S.maxCombo + '連 <span class="k" style="margin-left:12px">JUST</span>' + S.justs + ' <span class="k" style="margin-left:12px">KO</span>' + S.ko + '</div>';
    $('#retryBtn').textContent = 'もう一回挑戦';
    resShow();
    return;
  }
  if (gm === 'daily') {
    const d = dailyStore();
    ttl.textContent = 'TIME UP!';
    $('#resBox').innerHTML = '<div class="k">デイリー ' + todayStr() + ' ルール「' + S.rule.name + '」</div><div class="big">' + S.score + '<span style="font-size:22px">点</span></div>' + (S.dailyNew ? '<div class="new">今日のベスト更新!</div>' : '') +
      '<div><span class="k">回避</span>' + S.maxCombo + '連 <span class="k" style="margin-left:12px">JUST</span>' + S.justs + ' <span class="k" style="margin-left:12px">KO</span>' + S.ko + '</div><div class="k">今日のベスト ' + d.best + '点(' + d.tries + '回挑戦)</div>';
    $('#retryBtn').textContent = 'もう一回';
    resShow();
    return;
  }
  $('#retryBtn').textContent = 'もう一回';
  $('#resBox').innerHTML =
    `<div class="k">最大連続回避</div><div class="big">${S.maxCombo}</div>${S.newBest ? '<div class="new">NEW RECORD!</div>' : ''}` +
    `<div><span class="k">KO</span>${S.ko} <span class="k" style="margin-left:14px">JUST</span>${S.justs} <span class="k" style="margin-left:14px">COUNTER</span>${S.counters} <span class="k" style="margin-left:14px">∞</span>${S.infs}</div>` +
    `<div class="k">ベスト ${best.combo}連続回避 / ${best.ko}KO</div>`;
  resShow();
}
function resShow() {
  const t = TITLES[S.titleIdx];
  $('#resBox').insertAdjacentHTML('afterbegin', '<div class="ttl"><small>今回の称号</small><b>「' + t[0] + '」</b><i>' + t[1] + '</i></div>');
  $('#chalBtn').classList.toggle('hide', !(S.gm === 'daily' || S.gm === 'chal'));
  $('#over').classList.remove('hide'); $('#hud').style.opacity = 0; $('#rhythm').style.opacity = 0; comboEl.style.opacity = 0;
}
$('#startBtn').addEventListener('click', startGame);
$('#retryBtn').addEventListener('click', () => startGame(S.gm, S.tourIdx));
$('#nextBtn').addEventListener('click', () => startGame('tour', S.tourIdx + 1));
$('#menuBtn').addEventListener('click', () => S.gm === 'tour' ? showTour() : showTitle());
$('#tourBtn').addEventListener('click', () => { initAudio(); showTour(); });
$('#tourBack').addEventListener('click', showTitle);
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
    : S.gm === 'tour' ? `ヨケボクサー トーナメント ${S.tourWon ? E.name + 'に勝利' : E.name + 'に挑戦中'} ★${tourStars().reduce((a, b) => a + b, 0)}/${ROSTER.length * 3}`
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

