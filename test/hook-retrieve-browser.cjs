const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname,'..');

(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const errors = [];
  let checks = 0;
  const check = (value,label) => { assert(value,label); checks++; console.log('PASS '+label); };
  try {
    for (const [width,height] of [[1440,900],[844,390],[390,844]]) {
      const context = await browser.newContext({viewport:{width,height},hasTouch:width<1000});
      const p = await context.newPage();
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(pathToFileURL(path.join(root,'index.html')).href);
      await p.locator('#titleStart').click();
      await p.locator('#titleOverlay').waitFor({state:'hidden'});
      await p.waitForFunction(()=>TackleRig.ready && !G.paused);
      await p.evaluate(()=>FishArt.ready());

      if (width===1440) {
        const chance = await p.evaluate(()=>{
          const counts = LOCATIONS.map(loc=>{
            let count=0;
            for(let i=0;i<10000;i++) {
              const fish=rollSnagCatch(loc.id,(i+.5)/10000);
              if(fish) {
                if(fish.loc!==loc.id || fish.boss || fish.noTailSnag || NO_TAIL_SNAG.has(fish.id)) throw new Error('invalid snag '+fish.id);
                count++;
              }
            }
            return count;
          });
          return {counts,boundary:rollSnagCatch('shimanto',.02)===null};
        });
        check(chance.counts.every(n=>n===200) && chance.boundary,'2% roll interval in every location; only eligible local fish');

        const geometry = await p.evaluate(()=>{
          const canvas=document.createElement('canvas');canvas.width=500;canvas.height=500;
          const ctx=canvas.getContext('2d'), drawImage=ctx.drawImage.bind(ctx);
          let anchor,rendered,maxError=0,samples=0;
          ctx.drawImage=function(im,...a) {
            if(a.length===8) {
              const [sx,sy,sw,sh,dx,dy,dw,dh]=a;
              const px=anchor.x*im.naturalWidth,py=anchor.y*im.naturalHeight;
              if(px>=sx && px<sx+sw) rendered=new DOMPoint(dx+(px-sx)*dw/sw,dy+(py-sy)*dh/sh).matrixTransform(ctx.getTransform());
            }
            drawImage(im,...a);
          };
          for(const fish of FISHES) for(const heading of [-1,1]) for(const site of ['mouth','tail']) {
            anchor=FishArt.geometry(fish)[site];rendered=null;
            const options={heading,angle:heading*.71,scaleY:.74,swim:true,swimAmp:.09,natural:true};
            FishArt.draw(ctx,fish,250,250,190,1.23,options);
            const point=FishArt.attachmentPoint(fish,250,250,190,1.23,options,site);
            if(!rendered) throw new Error('missing rendered landmark '+fish.id);
            maxError=Math.max(maxError,Math.hypot(rendered.x-point.x,rendered.y-point.y));samples++;
          }
          return {samples,maxError};
        });
        check(geometry.samples===1400 && geometry.maxError<.001,'350 species: attachment agrees with actual rendered sprite slices, reflection and rotation');

        const atlas = await p.evaluate(()=>{
          const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=1520;
          const ctx=canvas.getContext('2d');ctx.fillStyle='#173a35';ctx.fillRect(0,0,canvas.width,canvas.height);
          FISHES.slice(0,48).forEach((fish,i)=>{
            const x=i%6*240+120,y=Math.floor(i/6)*190+80,length=194;
            FishArt.draw(ctx,fish,x,y,length,0,{natural:true});
            for(const [site,color] of [['mouth','#70fff0'],['tail','#ffb24c']]) {
              const point=FishArt.attachmentPoint(fish,x,y,length,0,{},site);
              ctx.strokeStyle=color;ctx.lineWidth=1.7;ctx.beginPath();ctx.arc(point.x,point.y,4,0,Math.PI*2);ctx.stroke();
            }
            ctx.fillStyle='#fff';ctx.font='13px sans-serif';ctx.textAlign='center';ctx.fillText(fish.id,x,y+87);
          });
          return canvas.toDataURL('image/png').split(',')[1];
        });
        fs.writeFileSync(path.join(root,'previews/hook-landmark-review.png'),Buffer.from(atlas,'base64'));
      }

      await p.evaluate(()=>{
        globalThis.originalSnagRoll=rollSnagCatch;rollSnagCatch=()=>null;
        globalThis.setupWait=()=>{
          clearTimers();Scene.idle();G.fightFrame=null;G.reel=null;G.pendingResult=null;G.target=FISHES[0];G.state='wait';G.held=false;
          const point=Scene.landing(.9);Object.assign(Scene.float,{x:point.x,y:point.y,baseX:point.x,baseY:point.y,vis:true});
          Scene.phase='wait';ui.hideReel();ui.setBtn('提前收竿');
        };
        setupWait();
      });
      const before=await p.evaluate(()=>({x:Scene.float.x,y:Scene.float.y,crank:Scene.crankAngle,coins:S.coins,catches:S.totals.catches}));
      await p.locator('#actionBtn').click();
      check(await p.evaluate(()=>G.state==='retrieve' && Scene.phase==='retrieve' && document.getElementById('actionBtn').disabled),'early retrieve enters continuous animation '+width);
      await p.waitForFunction(()=>Scene.retrieveFx?.t>.28);
      check(await p.evaluate(b=>Math.hypot(Scene.float.x-b.x,Scene.float.y-b.y)>5 && Scene.crankAngle>b.crank+.1,before),'bait moves and crank winds '+width);
      check(await p.evaluate(()=>{const f=Scene.retrieveFx,t=G.castToken;onDown();onUp();premature();return f===Scene.retrieveFx && t===G.castToken;}),'repeated input cannot restart or reroll retrieval '+width);
      await p.screenshot({path:path.join(root,`previews/retrieve-${width}x${height}.png`)});
      await p.locator('#settingsToggle').click();
      const paused=await p.evaluate(()=>({t:Scene.retrieveFx.t,x:Scene.float.x,angle:Scene.crankAngle}));
      await p.waitForTimeout(200);
      check(await p.evaluate(a=>G.paused && Scene.retrieveFx.t===a.t && Scene.float.x===a.x && Scene.crankAngle===a.angle,paused),'menu pauses the whole retrieval '+width);
      await p.keyboard.press('Escape');
      await p.waitForFunction(()=>G.state==='idle');
      check(await p.evaluate(b=>!Scene.float.vis && !Scene.retrieveFx && S.coins===b.coins && S.totals.catches===b.catches,before),'empty retrieval completes without a reward '+width);

      await p.evaluate(()=>{setupWait();rollSnagCatch=()=>FISHES.find(f=>f.id==='ayu');});
      await p.locator('#actionBtn').click();
      await p.waitForFunction(()=>G.state==='reel');
      check(await p.evaluate(()=>G.reel.hookSite==='tail' && G.reel.surge>.65 && !G.held && !Scene.retrieveFx && Scene.parts.some(x=>x.kind==='plume')),'rare snag starts tail struggle, splash and stamina fight '+width);
      const struggle=await p.evaluate(()=>({angle:Scene.strugglingFishPose().options.angle,phase:Scene.strugglingFishPose().phase,fish:G.reel.fishX,human:G.reel.humanStamina,coins:S.coins,catches:S.totals.catches}));
      await p.waitForTimeout(200);
      check(await p.evaluate(a=>{
        const pose=Scene.strugglingFishPose();
        return pose.hookSite==='tail' && Math.abs(pose.options.angle-a.angle)>.005 && pose.phase!==a.phase && G.reel.humanStamina<a.human && G.reel.fishStamina===1 && S.coins===a.coins && S.totals.catches===a.catches;
      },struggle),'snag thrashes and costs endurance without auto-catching '+width);
      await p.screenshot({path:path.join(root,`previews/snag-struggle-${width}x${height}.png`)});
      await p.evaluate(()=>{onDown();});
      await p.waitForTimeout(180);
      check(await p.evaluate(()=>G.reel.fishStamina<1 && G.reel.winding),'snag must be reeled to wear fish out '+width);
      await p.evaluate(()=>{
        onUp();G.fightFrame=null;G.reel.fishStamina=0;G.reel.progress=1;
        winCatch();cancelAnimationFrame(Scene.raf);Scene.catchFx.t=.32;Scene.draw();
      });
      check(await p.evaluate(()=>G.state==='result' && Scene.catchFx.hookSite==='tail' && Scene.catchPose().hookSite==='tail' && document.getElementById('statusTip').textContent===''),'tail hook survives landing, clears prompts and awards only after exhaustion '+width);
      await p.screenshot({path:path.join(root,`previews/tail-landing-${width}x${height}.png`)});

      if(width===1440) {
        const normal=await p.evaluate(()=>{
          gameConfirmResult(G.pendingResult);
          const failures=[];
          for(const fish of FISHES) for(const dir of [-1,1]) {
            setupWait();G.target=fish;G.state='bite';strike();G.fightFrame=null;
            G.reel.fishDir=dir;G.reel.surge=.65;G.reel.fishStamina=.15;
            if(G.reel.hookSite!=='mouth') failures.push(fish.id+' bite');
            const start=Scene.strugglingFishPose();
            Scene.caught(fish.rarity,fish,G.reel,start);
            for(const t of [0,.3,.8]) {
              Scene.catchFx.t=t;const pose=Scene.catchPose();
              const mouth=FishArt.attachmentPoint(fish,pose.x,pose.y,pose.length,pose.phase,pose.options,'mouth');
              if(Math.hypot(mouth.x-pose.hook.x,mouth.y-pose.hook.y)>.001) failures.push(fish.id+' landing');
              if(t===0 && Math.hypot(pose.x-start.x,pose.y-start.y)>.001) failures.push(fish.id+' continuity');
            }
          }
          return failures;
        });
        check(!normal.length,'every normal bite and landing attaches at the mouth, in both directions: '+normal.join(','));
        const tails=await p.evaluate(()=>{
          const failures=[];
          for(const fish of FISHES.filter(f=>!f.boss && !f.noTailSnag && !NO_TAIL_SNAG.has(f.id))) for(const dir of [-1,1]) {
            setupWait();G.target=fish;startReel('tail');G.fightFrame=null;G.reel.fishDir=dir;
            Scene.caught(fish.rarity,fish,G.reel,Scene.strugglingFishPose());Scene.catchFx.t=.8;
            const pose=Scene.catchPose();
            if(pose.hook.y>=pose.y)failures.push(fish.id);
          }
          return failures;
        });
        check(!tails.length,'all eligible snagged fish hang from the tail, including curled bodies: '+tails.join(','));
        await p.evaluate(()=>{
          document.getElementById('toastWrap').replaceChildren();document.querySelectorAll('.coin-fly').forEach(el=>el.remove());
          setupWait();G.target=FISHES.find(f=>f.id==='trout');G.state='bite';strike();G.fightFrame=null;
          G.reel.fishDir=1;G.reel.fishStamina=0;G.reel.progress=1;
          Scene.float.x=Scene.w*.46;Scene.float.y=Scene.yOf(.32);Scene.t=3.7;
          winCatch();Scene.catchFx.t=.35;Scene.draw();
        });
        await p.screenshot({path:path.join(root,'previews/mouth-landing-1440x900.png')});

        await p.evaluate(()=>{gameConfirmResult(G.pendingResult);setupWait();rollSnagCatch=()=>null;Scene.setReducedMotion(true);premature();});
        const resizeStart=await p.evaluate(()=>({ratio:Scene.retrieveFx.sx/Scene.w,t:Scene.retrieveFx.t}));
        await p.setViewportSize({width:1100,height:700});
        await p.waitForFunction(()=>Scene.w<1100);
        check(await p.evaluate(a=>Math.abs(Scene.retrieveFx.sx/Scene.w-a.ratio)<.001 && Scene.retrieveFx.t===a.t,resizeStart),'resizing preserves retrieval position and progress');
        check(await p.evaluate(()=>{
          for(let i=0;i<41;i++) Scene.update(.05*.22,.05);
          return G.state==='idle' && !Scene.retrieveFx;
        }),'reduced motion keeps the same real retrieval duration');
        await p.setViewportSize({width:1440,height:900});

        check(await p.evaluate(()=>{
          setupWait();rollSnagCatch=()=>FISHES.find(f=>f.id==='ayu');premature();
          const old=Scene.retrieveFx;S.unlocked.mekong=true;switchLoc('mekong');old.onSnag();old.onDone();
          return G.state==='idle' && !G.target && !Scene.retrieveFx && Scene.loc==='mekong';
        }),'travel discards retrieval and rejects stale callbacks');
      }
      await p.evaluate(()=>{rollSnagCatch=originalSnagRoll;});
      await context.close();
    }
    check(!errors.length,'no runtime errors: '+errors.join('; '));
    fs.writeFileSync(path.join(root,'previews/hook-retrieve-validation.json'),JSON.stringify({checks,errors},null,2));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
