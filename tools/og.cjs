const pp=require('C:/Users/masaya/dev/harimemo/node_modules/puppeteer-core');
(async()=>{const b=await pp.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-gl=angle']});const p=await b.newPage();
await p.setViewport({width:1200,height:630});
await p.goto('file:///C:/Users/masaya/dev/yoke-boxer/index.html');await new Promise(r=>setTimeout(r,1500));
await p.evaluate(()=>{document.querySelector('#title').style.display='none';});
for(const t of [0,1,2]){await new Promise(r=>setTimeout(r,700));await p.screenshot({path:'og_bg'+t+'.png'});}
await b.close();})();
