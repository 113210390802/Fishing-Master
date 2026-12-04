const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});const errors=[];let checks=0;
 const check=(condition,label)=>{assert(condition,label);checks++;console.log('PASS '+label)};
 try{
  for(const width of [1440,390]){
   const context=await browser.newContext({viewport:{width,height:width===390?844:1000},hasTouch:width===390,isMobile:width===390,deviceScaleFactor:width===390?2:1});
   const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.goto(pathToFileURL(path.join(root,'index.html')).href);await p.locator('#titleStart').click();await p.locator('#titleOverlay').waitFor({state:'hidden'});
   await p.evaluate(()=>{
    clearTimers();G.target=FISHES.find(f=>f.id==='trout');G.state='bite';
    const pos=Scene.landing(.92);Object.assign(Scene.float,{x:pos.x,y:pos.y,baseX:pos.x,baseY:pos.y,vis:true});startReel();onUp();
   });
   check(await p.evaluate(()=>G.reel.realistic && !G.held),'realistic fight starts '+width);
   await p.waitForFunction(()=>TackleRig.ready||TackleRig.error);
   check(await p.evaluate(()=>TackleRig.ready&&!TackleRig.error&&TackleRig.diagnostics.ready),'downloaded hand meshes and local textures render offline '+width);
   const box=await p.locator('#sceneCanvas').boundingBox();
   const aim=await p.evaluate(()=>G.reel.fishX);
   const rotated=await p.evaluate(()=>GameViewport.rotated);
   const point=rotated?{x:box.x+box.width*.54,y:box.y+box.height*aim}:{x:box.x+box.width*aim,y:box.y+box.height*.46};
   const cdp=width===390?await context.newCDPSession(p):null;
   if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});else{await p.mouse.move(point.x,point.y);await p.mouse.down();}
   await p.waitForTimeout(350);
   check(await p.evaluate(()=>G.held && G.reel.dragX!==null && G.reel.winding),'pointer drag also reels '+width);
   await p.screenshot({path:path.join(root,'previews',`realistic-reeling-${width}.png`)});
   const tension=await p.evaluate(()=>G.reel.tension),crank=await p.evaluate(()=>Scene.crankAngle);
   if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();
   await p.waitForTimeout(400);
   check(await p.evaluate(t=>!G.held&&!G.reel.winding&&G.reel.tension<t,tension),'release cools tension '+width);
   const stopped=await p.evaluate(()=>Scene.crankAngle);await p.waitForTimeout(120);
   check(await p.evaluate(a=>Math.abs(Scene.crankAngle-a)<.001,stopped),'released reel crank stops '+width);
   if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});}
   else{await p.mouse.move(point.x,point.y);await p.mouse.down();await p.locator('#sceneCanvas').dispatchEvent('pointercancel',{pointerId:1,isPrimary:true,button:0});await p.mouse.up();}
   check(await p.evaluate(()=>!G.held && G.reel.dragX===null),'pointer cancellation resets reel input '+width);
   await p.locator('[data-tab="shop"]').click();
   check(await p.evaluate(()=>G.paused&&!G.held),'switching tabs pauses fight '+width);
   await p.locator('[data-tab="fish"]').click();
   check(await p.evaluate(()=>!G.paused&&!G.held),'returning requires fresh press '+width);
   await context.close();
  }
  check(errors.length===0,'no runtime errors');fs.writeFileSync(path.join(root,'previews/realistic-validation.json'),JSON.stringify({checks,errors},null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
