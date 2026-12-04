const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const errors=[],results=[],framingResults=[];let checks=0;
  const check=(condition,label)=>{assert(condition,label);checks++;console.log('PASS '+label)};
  try {
    for(const width of [1440,390]) {
      const context=await browser.newContext({viewport:{width,height:width===390?844:1000},deviceScaleFactor:width===390?2:1,isMobile:width===390,hasTouch:width===390});
      const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
      await page.goto(pathToFileURL(path.join(root,'index.html')).href);
      await page.waitForFunction(()=>TackleRig.ready||TackleRig.error);
      check(await page.evaluate(()=>TackleRig.ready&&!TackleRig.error),'3D hand and gear assets load offline '+width);
      await page.locator('#titleStart').click();await page.locator('#titleOverlay').waitFor({state:'hidden'});
      await page.waitForTimeout(500);
      const idlePose=await page.evaluate(()=>TackleRig.diagnostics);
      check(idlePose.singleHanded && idlePose.rightGripOffset<-.04 && idlePose.rightGripOffset>-.09,'single hand rests farther back on the handle '+width);
      await page.screenshot({path:path.join(root,'previews',`tackle-idle-${width}.png`)});
      const gripStart=await page.evaluate(()=>{clearTimers();G.target=FISHES.find(f=>f.id==='trout');G.state='bite';const p=Scene.landing(.92);Object.assign(Scene.float,{x:p.x,y:p.y,baseX:p.x,baseY:p.y,vis:true});startReel();onDown();Scene.rodTip();return TackleRig.diagnostics.rightGripOffset;});
      check(Math.abs(gripStart-idlePose.rightGripOffset)<.001,'starting to wind does not jump the supporting hand '+width);
      await page.waitForTimeout(500);
      await page.waitForFunction(()=>Math.abs(TackleRig.diagnostics.rightGripOffset)<.001);
      const d=await page.evaluate(()=>TackleRig.diagnostics);results.push({width,...d});
      check(!d.singleHanded && Math.abs(d.rightGripOffset)<.001,'winding settles back at the reel seat '+width);
      check(d.continuousArmMeshes&&d.nativeHandedness&&await page.evaluate(()=>Object.values(ANGLER_ASSETS.arms).every(a=>a.vertices>3000&&a.maxFingerLengthError<1e-5)),'continuous native left/right arms preserve finger segment lengths '+width);
      check(d.rightPalmFacingCamera>.1&&d.rightGripAxisAlignment>.999&&d.rodAcrossPalm>.75&&d.rodAcrossPalm<.95&&d.rodAlongFingers>.3&&d.rodAlongFingers<.65,'rod follows a diagonal palm grip rather than a rigid transverse fist '+width);
      check(d.rightThumbClearance>.005&&d.rightThumbClearance<.012&&d.leftThumbClearance>.006&&d.leftThumbClearance<.014,'thumb pads stay outside the solid handle and knob cores '+width);
      check(d.rightElbow.x>d.rightWrist.x&&d.rightElbow.y>d.rightWrist.y,'supporting forearm slopes down and right from the wrist '+width);
      check(d.rightGripStyle==='diagonal-power'&&d.leftGripStyle==='index-thumb-pinch','rod hand uses a power grip and reel hand uses a relaxed pinch '+width);
      check(d.rightWristAngle<35&&d.leftWristAngle<35,'wrists remain within a restrained bend while winding '+width);
      check(d.dimensions.gripDiameter/d.dimensions.reelSpoolDiameter<.7,'rod handle is narrower than spinning spool '+width);
      check(Math.abs(d.rotorAngle-d.crankAngle*5.2)<.0001&&d.spoolRotation===0,'rotor follows geared crank while spool stays non-rotating '+width);
      check(d.rightForearmLength>.10&&d.rightForearmLength<.65&&d.leftForearmLength>.10&&d.leftForearmLength<.65,'forearms maintain human dimensions '+width);
      check(d.knob.x<d.grip.x&&d.hub.y>d.grip.y,'reel hangs below the rod with left-side crank '+width);
      await page.screenshot({path:path.join(root,'previews',`tackle-reeling-${width}.png`)});
      if(width===1440) {
        const box=await page.locator('#sceneCanvas').boundingBox();
        await page.screenshot({path:path.join(root,'previews/tackle-detail.png'),clip:{x:box.x+box.width*.55,y:box.y+box.height*.50,width:box.width*.45,height:box.height*.50}});
      }
      await page.evaluate(()=>onUp());await page.waitForTimeout(200);
      const angle=await page.evaluate(()=>TackleRig.diagnostics.crankAngle);await page.waitForTimeout(200);
      check(await page.evaluate(a=>Math.abs(TackleRig.diagnostics.crankAngle-a)<.0001,angle),'release stops the entire crank mechanism '+width);
      for(const ca of [0,Math.PI*.5,Math.PI,Math.PI*1.5]) {
        await page.evaluate(angle=>{Scene.crankAngle=angle;Scene.reelHeld=false;Scene.rodTip();},ca);
        await page.waitForTimeout(80);
        const pose=await page.evaluate(()=>TackleRig.diagnostics);
        check(Number.isFinite(pose.leftWrist.x)&&pose.leftForearmLength<.65,'crank cycle keeps hand and forearm attached '+width+' '+ca.toFixed(2));
        check(pose.leftWristAngle<35&&pose.rightWristAngle<35&&pose.rightPalmFacingCamera>.1&&pose.rightGripAxisAlignment>.999,'crank cycle preserves diagonal grip without wrist reversal '+width+' '+ca.toFixed(2));
        await page.locator('#sceneCanvas').screenshot({path:path.join(root,'previews',`tackle-cycle-${width}-${Math.round(ca*180/Math.PI)}.png`)});
      }
      const snap=await page.evaluate(()=>{
        G.paused=true;Scene.snapFx=null;Scene.rodTip();
        const expected=TackleRig.projectAt((.29+1.72*.48)/(.29+1.72));
        Scene.rodSnapped();
        const actual={x:Scene.snapFx.bx,y:Scene.snapFx.by};
        Scene.draw();
        return {error:Math.hypot(actual.x-expected.x,actual.y-expected.y),points:Scene.snapFx.upperPts};
      });
      check(snap.error<.01&&snap.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)),'broken rod starts at the actual projected blank section '+width);
      const returnGrip=await page.evaluate(()=>{
        Scene.snapFx=null;Scene.catchFx=null;Scene.phase='reel';Scene.t+=1;Scene.rodTip();
        const from=TackleRig.diagnostics.rightGripOffset;
        Scene.phase='wait';Scene.rodTip();const start=TackleRig.diagnostics.rightGripOffset;
        Scene.t+=.06;Scene.rodTip();const middle=TackleRig.diagnostics.rightGripOffset;
        Scene.rodTip();const paused=TackleRig.diagnostics.rightGripOffset;
        Scene.t+=.5;Scene.rodTip();const end=TackleRig.diagnostics.rightGripOffset;
        return {from,start,middle,paused,end};
      });
      check(Math.abs(returnGrip.from-returnGrip.start)<.001 && returnGrip.middle<returnGrip.start && returnGrip.middle>returnGrip.end && returnGrip.end<-.04,'returning to one hand eases toward the rear grip '+width);
      check(returnGrip.middle===returnGrip.paused,'paused rendering does not advance the hand transition '+width);
      await context.close();
    }
    // Compare rendered world-space landmarks after a real canvas resize. A wide
    // viewport must reveal water, not rotate the approved portrait arm pose.
    const context=await browser.newContext({viewport:{width:390,height:844}});
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.join(root,'index.html')).href);
    await page.waitForFunction(()=>TackleRig.ready||TackleRig.error);
    await page.locator('#titleStart').click();await page.locator('#titleOverlay').waitFor({state:'hidden'});
    await page.evaluate(()=>{
      clearTimers();G.target=FISHES.find(f=>f.id==='trout');G.state='bite';startReel();onUp();G.paused=true;
      // Compare settled poses without the intentional grip transition or breathing.
      Scene.reducedMotion=true;
    });
    const baselines=new Map();
    for(const viewport of [{width:390,height:844},{width:320,height:568},{width:768,height:1024},{width:1440,height:1000},{width:1920,height:1080}]) {
      await page.setViewportSize(viewport);
      await page.evaluate(()=>Scene.resize());
      for(const phase of ['idle','charge','reel']) {
        for(const angle of (phase==='reel'?[0,Math.PI*.5,Math.PI,Math.PI*1.5]:[0])) {
          const pose=await page.evaluate(({phase,angle})=>{
            Object.assign(Scene,{t:8,phase,crankAngle:angle,reelHeld:phase==='reel',chargePower:.85,fly:null,catchFx:null,snapFx:null,surgeYank:0});
            Object.assign(Scene.float,{x:Scene.w*.42,y:Scene.yOf(.26),vis:true});
            Object.assign(G.reel,{fishStamina:.8,humanStamina:1,tension:.4,winding:true,surge:0,headshake:0});
            Scene.rodTip();Scene.draw();
            const d=TackleRig.diagnostics,f=d.framing;
            const landmarks=Object.fromEntries(['grip','rightGrip','tip','rightWrist','leftWrist','rightElbow','rightShoulder','leftShoulder','knob','hub'].map(key=>[key,{x:(d[key].x-f.left)/f.width,y:(d[key].y-f.top)/f.height}]));
            return {landmarks,canvas:{width:Scene.w,height:Scene.h},framing:f};
          },{phase,angle});
          const key=phase+'-'+angle;
          if(!baselines.has(key))baselines.set(key,pose.landmarks);
          const baseline=baselines.get(key);
          const drift=Math.max(...Object.entries(pose.landmarks).map(([name,p])=>Math.hypot(p.x-baseline[name].x,p.y-baseline[name].y)));
          check(drift<.0001,`approved portrait grip survives ${viewport.width}px resize, ${phase} ${Math.round(angle*180/Math.PI)} degrees`);
          framingResults.push({viewport,phase,angle,drift,...pose});
        }
      }
      // On short phones the sticky controls can cover a screenshot scrolled only
      // minimally into view. Align the actual canvas above them for visual QA.
      await page.locator('#sceneCanvas').evaluate(canvas=>canvas.scrollIntoView({block:'start'}));
      await page.locator('#sceneCanvas').screenshot({path:path.join(root,'previews',`tackle-framing-${viewport.width}.png`)});
    }
    await context.close();
    check(errors.length===0,'no browser runtime errors');
    fs.writeFileSync(path.join(root,'previews/tackle-validation.json'),JSON.stringify({checks,errors,results,framingResults},null,2));
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
