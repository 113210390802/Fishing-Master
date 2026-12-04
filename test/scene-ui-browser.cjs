const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const errors = [], layouts = [];
  let checks = 0;
  const check = (value, label) => { assert(value, label); checks++; console.log('PASS ' + label); };
  try {
    for (const viewport of [{width:1440,height:1000},{width:390,height:844},{width:320,height:568},{width:768,height:1024},{width:1920,height:1080},{width:844,height:390}]) {
      const context = await browser.newContext({ viewport, hasTouch: viewport.width <= 900 });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
      await page.locator('#titleStart').click();
      await page.locator('#titleOverlay').waitFor({state:'hidden'});
      await page.waitForFunction(() => TackleRig.ready && TackleRig.diagnostics);
      const layout = await page.evaluate(() => {
        const scene = document.querySelector('#sceneWrap').getBoundingClientRect();
        const controls = ['actionBtn','locationToggle','baitToggle','settingsToggle','fullscreenBtn'].map(id => {
          const r = document.getElementById(id).getBoundingClientRect();
          return {id,inside:r.left>=scene.left && r.top>=scene.top && r.right<=scene.right && r.bottom<=scene.bottom};
        });
        return {scene:scene.toJSON(), controls, width:innerWidth, height:innerHeight, landscape:Scene.w>Scene.h, mobile:GameViewport.mobile, rotated:GameViewport.rotated, overflow:document.documentElement.scrollWidth>innerWidth, scroll:document.documentElement.scrollHeight>innerHeight+1};
      });
      layouts.push(layout);
      check(!layout.overflow && !layout.scroll && layout.scene.bottom <= viewport.height, `game fits ${viewport.width}x${viewport.height} without page scrolling`);
      check(layout.scene.width*layout.scene.height > viewport.width*viewport.height*.77 && layout.controls.every(c=>c.inside), `scene fills screen with controls inside ${viewport.width}`);
      check(!layout.mobile || layout.landscape, `touch device uses landscape game surface ${viewport.width}`);
      await page.screenshot({path:path.join(root,'previews',`compact-fishing-${viewport.width}.png`)});

      await page.locator('#baitToggle').click();
      check(await page.evaluate(() => G.paused && G.state==='idle' && S.totals.casts===0), `opening bait menu pauses without casting ${viewport.width}`);
      check(await page.locator('#baitMenu').isVisible() && await page.locator('#baitBar button').count()===5, `five baits available in collapsed menu ${viewport.width}`);
      if (viewport.width===1440 || viewport.width===390) await page.screenshot({path:path.join(root,'previews',`compact-bait-menu-${viewport.width}.png`)});
      await page.keyboard.press('Escape');
      check(await page.evaluate(() => !G.paused && document.activeElement.id==='baitToggle'), `Escape restores menu focus ${viewport.width}`);
      await page.locator('#locationToggle').click();
      const menuInside = await page.locator('#locationMenu').evaluate(el => {
        const r=el.getBoundingClientRect(),s=el.closest('#sceneWrap').getBoundingClientRect();
        return r.left>=s.left && r.top>=s.top && r.right<=s.right && r.bottom<=s.bottom;
      });
      check(menuInside && await page.locator('#locbar button').count()===7, `all seven locations fit in scene menu ${viewport.width}`);
      if (viewport.width===1440 || viewport.width===390) await page.screenshot({path:path.join(root,'previews',`compact-location-menu-${viewport.width}.png`)});
      await page.keyboard.press('Escape');

      if (viewport.width===1440 || viewport.width===390) {
        await page.evaluate(() => { S.coins=1000; ui.renderBaitBar(S); ui.renderLocbar(S); });
        await page.locator('#baitToggle').click();
        await page.locator('[data-bait="1"]').click();
        check(await page.evaluate(() => S.curBait===1 && S.coins===650 && !ui._sceneMenu && loadSave().curBait===1), `buying bait equips, saves and closes menu ${viewport.width}`);
        await page.locator('#baitToggle').click();await page.locator('[data-bait="0"]').click();
        check(await page.locator('#currentBaitIcon').textContent()===await page.evaluate(()=>BAITS[0].emoji), `bait icon follows selected bait ${viewport.width}`);
        await page.locator('#locationToggle').click();await page.locator('[data-location="mekong"]').click();
        check(await page.evaluate(() => S.curLoc==='mekong' && S.coins===50 && S.unlocked.mekong && !G.paused && !ui._sceneMenu), `buying location deducts once, travels and resumes ${viewport.width}`);
        await page.locator('#locationToggle').click();await page.locator('[data-location="shimanto"]').click();
        await page.locator('#settingsToggle').click();
        check(await page.locator('[data-reel-mode]').count()===0, `settings no longer exposes tracking modes ${viewport.width}`);
        await page.locator('#reduceMotionBtn').click();
        check(await page.locator('#reduceMotionBtn').getAttribute('aria-pressed')==='true', `comfort setting remains available ${viewport.width}`);
        await page.keyboard.press('Escape');

        const action=await page.locator('#actionBtn').boundingBox();
        await page.mouse.move(action.x+action.width/2,action.y+action.height/2);await page.mouse.down();
        await page.waitForFunction(()=>G.state==='charge' && G.power>.35);await page.mouse.up();
        await page.waitForFunction(()=>G.state==='wait');
        check(await page.evaluate(()=>S.totals.casts===1),'in-scene hold and release casts '+viewport.width);
        await page.evaluate(()=>{ globalThis.originalSnagRoll=rollSnagCatch;rollSnagCatch=()=>null; });
        await page.locator('#actionBtn').click();
        check(await page.evaluate(()=>G.state==='retrieve' && !!Scene.retrieveFx),'in-scene button starts visible retrieval '+viewport.width);
        await page.waitForFunction(()=>G.state==='idle');
        await page.evaluate(()=>{rollSnagCatch=globalThis.originalSnagRoll;delete globalThis.originalSnagRoll;});
        await page.evaluate(()=>{
          clearTimers();G.target=FISHES.find(f=>f.id==='trout');G.state='bite';
          const p=Scene.landing(.92);Object.assign(Scene.float,{x:p.x,y:p.y,baseX:p.x,baseY:p.y,vis:true});startReel();onUp();
        });
        await page.mouse.move(action.x+action.width/2,action.y+action.height/2);await page.mouse.down();
        await page.waitForFunction(()=>G.reel.winding);
        check(await page.evaluate(()=>G.held && G.reel.winding),'in-scene button winds reel '+viewport.width);
        await page.screenshot({path:path.join(root,'previews',`compact-reeling-${viewport.width}.png`)});
        await page.mouse.up();
        await page.locator('#baitToggle').click();
        const angle=await page.evaluate(()=>Scene.crankAngle);await page.waitForTimeout(120);
        check(await page.evaluate(a=>G.paused && !G.held && Math.abs(Scene.crankAngle-a)<.001,angle),'opening menu pauses live fight '+viewport.width);
        check(await page.locator('#baitBar button:disabled').count()===5,'active cast cannot change bait '+viewport.width);
        const scene=await page.locator('#sceneWrap').boundingBox();
        await page.mouse.click(scene.x+scene.width-8,scene.y+scene.height-8);
        check(await page.evaluate(()=>!G.paused && !G.held && G.state==='reel'),'dismissing menu does not also reel '+viewport.width);
        if (viewport.width===390) {
          const rect=await page.locator('#sceneCanvas').boundingBox();
          await page.mouse.move(rect.x+rect.width*.55,rect.y+rect.height*.35);await page.mouse.down();
          await page.mouse.move(rect.x+rect.width*.55,rect.y+rect.height*.70);
          check(await page.evaluate(()=>Math.abs(G.reel.dragX-.70)<.02),'portrait-locked screen maps landscape drag correctly');
          await page.setViewportSize({width:844,height:390});
          await page.waitForFunction(()=>!GameViewport.rotated && Scene.w>Scene.h);
          await page.mouse.up();
          check(await page.evaluate(()=>!G.held && G.reel.dragX===null),'physical rotation cancels held reel input');
          await page.screenshot({path:path.join(root,'previews','mobile-landscape-reeling.png')});
          await page.locator('#locationToggle').click();await page.locator('#openWorldMapBtn').click();
          check(await page.evaluate(()=>G.paused) && await page.locator('#worldMask').isVisible(),'landscape world map opens and pauses fight');
          await page.keyboard.press('Escape');
        }
      }
      await context.close();
    }
    check(errors.length===0,'no browser runtime errors: '+errors.join('; '));
    fs.writeFileSync(path.join(root,'previews/scene-ui-validation.json'),JSON.stringify({checks,errors,layouts},null,2));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
