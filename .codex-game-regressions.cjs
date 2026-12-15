const assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
const {chromium}=require("playwright");
const origin="http://127.0.0.1:4181";
const server=spawn("python",["-m","http.server","4181","--bind","127.0.0.1"],{stdio:"ignore"});
(async()=>{
let browser;
try{
browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
await page.addInitScript(()=>{if(location.pathname.includes("gravegain2dF"))Object.defineProperty(window,"localStorage",{get(){throw new DOMException("Storage is blocked","SecurityError")}})});
await page.goto(origin+"/games/gravegain2dF/index.html");
await page.locator("#race").selectOption("orc");
try{await page.locator("#game-content").waitFor({timeout:3500});console.log("PASS Farms race selection with storage blocked");}catch{console.log("FAIL Farms race selection with storage blocked",await page.locator("#race-description").innerText())}
await page.goto(origin+"/games/the-revenue-dragon/index.html");
await page.locator("#TEMPLATE-4weird-start-btn").tap();
const direction=page.locator("#btn-left");
await direction.dispatchEvent("touchstart");
assert.equal(await page.evaluate(()=>window.moveDir),-1);
await direction.dispatchEvent("touchcancel");
console.log((await page.evaluate(()=>window.moveDir))===0?"PASS Dragon cancels held direction":"FAIL Dragon direction sticks after touchcancel");
await page.goto(origin+"/games/the-revenue-jungle/index.html");
await page.locator("#TEMPLATE-4weird-start-btn").tap();
await page.waitForTimeout(1600);
const jumped = await page.evaluate(() => {
  const prototype = AudioContext.prototype;
  const original = prototype.createOscillator;
  let sounds = 0;
  prototype.createOscillator = function(){ sounds++; return original.call(this); };
  const canvas = document.querySelector("canvas");
  const event = {pointerId:8,pointerType:"touch",clientY:250};
  canvas.dispatchEvent(new PointerEvent("pointerdown",event));
  canvas.dispatchEvent(new PointerEvent("pointercancel",event));
  prototype.createOscillator = original;
  return sounds;
});
console.log(jumped?"FAIL Jungle jumps on cancelled tap":"PASS Jungle ignores cancelled tap");
}finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
