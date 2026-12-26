process.chdir('C:/Users/masaya/AppData/Local/Temp/claude/s/306210704300/scratchpad');const pp=require('C:/Users/masaya/dev/harimemo/node_modules/puppeteer-core');const fs=require('fs');
(async()=>{const b=await pp.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});const p=await b.newPage();
await p.setViewport({width:1200,height:630});
const bg=fs.readFileSync('og_bg1.png').toString('base64');
// タイトルと同じ ∞(index.html の #logo .inf)をロゴの後ろに敷く
const inf=fs.readFileSync('C:/Users/masaya/dev/yoke-boxer/index.html','utf8').match(/<svg class="inf"[\s\S]*?<\/svg>/)[0];
const infCss='.inf{position:absolute;left:50%;top:50%;width:620px;transform:translate(-50%,-50%) rotate(-6deg);z-index:-1;overflow:visible;filter:drop-shadow(0 6px 0 #000)}.inf path{fill:none;stroke-linecap:round;stroke-linejoin:round}.inf .o{stroke:#000;stroke-width:17}.inf .m{stroke:url(#infg);stroke-width:10}.inf .r{stroke:#fff;stroke-width:3.5;stroke-dasharray:14 86;stroke-dashoffset:-62;opacity:.9}';
const sh='-6px -6px 0 #000,6px -6px 0 #000,-6px 6px 0 #000,6px 6px 0 #000,0 -7px 0 #000,0 7px 0 #000,-7px 0 0 #000,7px 0 0 #000,0 14px 0 rgba(0,0,0,.55)';
await p.setContent(`<body style="margin:0;background:#05060c;width:1200px;height:630px;overflow:hidden;font-family:'Helvetica Neue',Arial,'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;position:relative">
<img src="data:image/png;base64,${bg}" style="position:absolute;left:0;top:70px;width:1200px">
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,6,12,.92) 0%,rgba(5,6,12,.55) 38%,rgba(5,6,12,0) 60%)"></div>
<style>${infCss}</style><div style="position:absolute;top:58px;left:50px;width:1100px;white-space:nowrap;isolation:isolate;text-align:center;font-size:150px;font-weight:900;font-style:italic;line-height:1;letter-spacing:.02em;transform:rotate(-3deg)">${inf}
<span style="color:#ffe14a;text-shadow:${sh}">ヨケ</span><span style="color:#bff9ff;text-shadow:${sh}">ボクサー</span></div>
<div style="position:absolute;top:248px;width:100%;text-align:center;font-size:40px;font-weight:900;color:#fff;text-shadow:0 3px 0 #000,0 0 12px #000">∞を描いて、パンチをよけろ。</div>
<div style="position:absolute;right:28px;bottom:24px;padding:10px 22px;border-radius:40px;background:#e8283c;color:#fff;font-size:30px;font-weight:900;border:4px solid #000;box-shadow:0 6px 0 #000;transform:rotate(-4deg)">ブラウザで今すぐ遊べる</div>
</body>`);
await new Promise(r=>setTimeout(r,400));await p.screenshot({path:'C:/Users/masaya/dev/yoke-boxer/og.png'});await b.close();})();
