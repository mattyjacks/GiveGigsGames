const {chromium}=require("playwright");
const {spawn}=require("node:child_process");
const games=[
["neonracer"],["neonbreaker"],["aiwhackamole"],["friendslop","#friendslop-4weird-start-btn","#friendslop-4weird-play-again-btn"],
["the-revenue-jungle",null,null,"#btn-jump,#btn-duck"],["gravegain3dD","#creation-quick-start,#start-btn",null,"#btn-fire,#btn-cam"],
["the-revenue-dragon"],["gravegain2dF","#skip-tutorial",null,"#sleep,#supplies,[data-view],#sell"]
];
(async()=>{
const server=spawn("python",["-m","http.server","4175","--bind","127.0.0.1"],{stdio:"ignore"});
let browser;
try {
browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
await new Promise(r=>setTimeout(r,1000));
async function play([slug,start,restart,touch],mobile){
const gameBrowser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
const p=await gameBrowser.newPage({viewport:mobile?{width:390,height:844}:{width:960,height:650},hasTouch:mobile,isMobile:mobile});
const errors=new Set();
p.on("pageerror",e=>errors.add(e.message));
p.on("console",e=>{if(["error","warning"].includes(e.type()))errors.add(e.text());});
p.on("response",r=>{if(r.status()>=400)errors.add(r.status()+" "+r.url())});
const act=l=>mobile?l.tap({timeout:2000}):l.click({timeout:2000});
let inputs=0;
try{
await p.goto("http://127.0.0.1:4175/games/"+slug+"/index.html",{waitUntil:"domcontentloaded"});
if(slug==="gravegain2dF"){await p.locator("#race").selectOption("orc");await p.waitForLoadState("domcontentloaded");}
const starter=p.locator(start||"#TEMPLATE-4weird-start-btn").filter({visible:true}).first();
await starter.waitFor({timeout:100000});
await (mobile?starter.tap({timeout:100000}):starter.click({timeout:100000}));
const summary=()=>p.evaluate(()=>({text:document.body.innerText.trim().replace(/\n+/g," | ").slice(0,400),bytes:[...performance.getEntriesByType("navigation"),...performance.getEntriesByType("resource")].reduce((n,r)=>n+r.transferSize,0)}));
const initial=await summary();
const end=Date.now()+(mobile?14000:61500);
while(Date.now()<end){
try{
const again=p.locator(restart||"#TEMPLATE-4weird-play-again-btn").filter({visible:true}).first();
if(await again.isVisible())await act(again);
const ctl=touch&&p.locator(touch).filter({visible:true});
const n=ctl?await ctl.count():0;
const x=(mobile?55:160)+inputs*67%(mobile?280:630), y=140+inputs*53%380;
if(n&&(mobile||slug==="gravegain2dF"))await act(ctl.nth(inputs%n));
else if(mobile)await p.touchscreen.tap(x,y);
else if(slug==="aiwhackamole"){const target=p.locator(".alignment-bubble, #fw-bubble-grid button").filter({visible:true}).first();if(await target.count())await act(target);else await p.mouse.click(x,y);}
else {
const keys=slug==="gravegain3dD"?["w","a","d","Space"]:["ArrowLeft","ArrowRight","Space","ArrowUp","ArrowDown"];
const k=keys[inputs%keys.length]; await p.keyboard.down(k); await p.mouse.move(x,y); await p.waitForTimeout(225); await p.keyboard.up(k);
}
inputs++;
}catch{}
await p.waitForTimeout(150);
}
console.log(JSON.stringify({slug,mobile,inputs,initial,final:await summary(),errors:[...errors].slice(0,8)}));
}catch(e){console.log(JSON.stringify({slug,mobile,inputs,failed:e.message,errors:[...errors].slice(0,20),body:(await p.locator("body").innerText()).slice(0,700)}));}
await gameBrowser.close();
}
const selected=process.argv.slice(2); const lineup=games.filter(g=>selected.includes(g[0])); await Promise.all(lineup.map(g=>play(g,false)));await Promise.all(lineup.map(g=>play(g,true)));
} finally {await browser?.close(); server.kill();}
})().catch(e=>{console.error(e.message);process.exit(1)});
