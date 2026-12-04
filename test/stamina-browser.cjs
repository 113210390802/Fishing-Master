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
    for (const [width, height] of [[1440,900],[844,390],[568,320],[667,375],[390,844],[320,568]]) {
      const context = await browser.newContext({viewport:{width,height}, hasTouch:width<1000});
      const p = await context.newPage();
      p.on('pageerror', error => errors.push(error.message));
      await p.addInitScript(() => {
        if (!localStorage.getItem('fishing-laole-save-v1')) {
          localStorage.setItem('fishing-laole-save-v1', JSON.stringify({coins:3000,rodLv:0,fish:{ayu:{n:2,maxW:.25}}}));
          localStorage.setItem('fishing-reel-mode','guided');
        }
      });
      await p.goto(pathToFileURL(path.join(root,'index.html')).href);
      await p.locator('#titleStart').click();
      await p.locator('#titleOverlay').waitFor({state:'hidden'});
      await p.waitForFunction(() => TackleRig.ready && !G.paused);
      check(await p.evaluate(() => G.reelMode==='realistic' && S.fish.ayu.n===2 && S.coins===3000), `old tracking preference migrates without losing save ${width}x${height}`);
      await p.evaluate(() => {
        clearTimers();G.target=FISHES.find(f=>f.id==='mekong_cat');G.state='bite';
        const landing=Scene.landing(.92);Object.assign(Scene.float,{x:landing.x,y:landing.y,baseX:landing.x,baseY:landing.y,vis:true});
        startReel();onUp();
        G.reel.weight=150;G.reel.isHuge=false;G.reel.fishMaxStamina=fishStrength('BOSS',150,G.reel.profile);
        ui.showReel(G.target,G.reel);
      });
      const geometry = await p.evaluate(() => {
        const rect = id => document.getElementById(id).getBoundingClientRect();
        const hud=rect('fightbar'), scene=rect('sceneWrap'), action=rect('actionBtn'), location=rect('locationToggle');
        const inside = r => r.left>=scene.left && r.top>=scene.top && r.right<=scene.right && r.bottom<=scene.bottom;
        const separate = (a,b) => a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top;
        return {width:innerWidth,height:innerHeight,hud:hud.toJSON(),inside:inside(hud),separate:separate(hud,action)&&separate(hud,location),meters:['fishStamMeter','humanStamMeter','tensionMeter'].every(id=>inside(rect(id)))};
      });
      layouts.push(geometry);
      check(geometry.inside && geometry.separate && geometry.meters, `stamina HUD fits without overlapping controls ${width}x${height}: ${JSON.stringify(geometry)}`);
      check(await p.locator('#fishStamMeter').getAttribute('aria-valuemax')==='382' && await p.locator('#humanStamMeter').getAttribute('aria-valuemax')==='100', `fish strength exceeds player endurance ${width}x${height}`);
      check(await p.locator('#fightMeta').textContent()==='鱼力超过耐力 · 建议升级鱼竿' && await p.locator('#fightZone').count()===0, `outmatched encounter explains rod upgrade ${width}x${height}`);
      await p.screenshot({path:path.join(root,'previews',`stamina-${width}x${height}.png`)});
      if (width===1440) {
        await p.evaluate(() => { G.reel.humanStamina=.001; });
        await p.waitForFunction(() => G.state==='idle');
        check(await p.evaluate(() => S.totals.escapes===1 && !S.fish.mekong_cat && S.coins===3000 && G.pendingResult===null), 'player exhaustion escapes without awarding a catch');
        check(await p.locator('#statusTip').textContent()==='耐力耗尽，鱼挣脱了。升级鱼竿增加耐力，再来挑战！', 'exhaustion shows the equipment upgrade hint');
        await p.locator('[data-tab="shop"]').click();
        await p.locator('[data-type="rod"][data-idx="1"]').click();
        await p.reload();await p.locator('#titleStart').click();await p.locator('#titleOverlay').waitFor({state:'hidden'});
        check(await p.evaluate(() => S.rodLv===1 && S.coins===2550 && S.fish.ayu.n===2), 'rod upgrade, coins and previous catches survive full page reload');
        await p.evaluate(() => { G.target=FISHES.find(f=>f.id==='tuna'); G.state='bite';startReel();onUp(); });
        check(await p.locator('#humanStamMeter').getAttribute('aria-valuemax')==='200', 'new encounter uses upgraded endurance after reloading');
      }
      await context.close();
    }
    check(errors.length===0, 'no runtime errors: '+errors.join('; '));
    fs.writeFileSync(path.join(root,'previews/stamina-validation.json'), JSON.stringify({checks,errors,layouts},null,2));
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
