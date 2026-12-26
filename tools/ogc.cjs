const pp=require('C:/Users/masaya/dev/harimemo/node_modules/puppeteer-core');const fs=require('fs');
(async()=>{const b=await pp.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});const p=await b.newPage();
await p.setViewport({width:1200,height:630});
const bg=fs.readFileSync('og_bg1.png').toString('base64');
const sh='-6px -6px 0 #000,6px -6px 0 #000,-6px 6px 0 #000,6px 6px 0 #000,0 -7px 0 #000,0 7px 0 #000,-7px 0 0 #000,7px 0 0 #000,0 14px 0 rgba(0,0,0,.55)';
await p.setContent(`<body style="margin:0;background:#05060c;width:1200px;height:630px;overflow:hidden;font-family:'Helvetica Neue',Arial,'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;position:relative">
<img src="data:image/png;base64,${bg}" style="position:absolute;left:0;top:70px;width:1200px">
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,6,12,.92) 0%,rgba(5,6,12,.55) 38%,rgba(5,6,12,0) 60%)"></div>
<div style="position:absolute;top:34px;width:100%;text-align:center;font-size:150px;font-weight:900;font-style:italic;line-height:1;letter-spacing:.02em;transform:rotate(-3deg)">
<span style="color:#ffe14a;text-shadow:${sh}">ヨケ</span><span style="color:#bff9ff;text-shadow:${sh}">ボクサー</span></div>
<div style="position:absolute;top:212px;width:100%;text-align:center;font-size:40px;font-weight:900;color:#fff;text-shadow:0 3px 0 #000,0 0 12px #000">∞を描いて、パンチをよけろ。</div>
<div style="position:absolute;right:28px;bottom:24px;padding:10px 22px;border-radius:40px;background:#e8283c;color:#fff;font-size:30px;font-weight:900;border:4px solid #000;box-shadow:0 6px 0 #000;transform:rotate(-4deg)">ブラウザで今すぐ遊べる</div>
</body>`);
await new Promise(r=>setTimeout(r,400));await p.screenshot({path:'C:/Users/masaya/dev/yoke-boxer/og.png'});await b.close();})();
