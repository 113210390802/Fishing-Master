const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..');
const trustedTypes = process.argv.includes('--trusted-types');
const shots = path.join(root, '.test-artifacts', trustedTypes ? 'trusted-ui' : 'browser');
fs.mkdirSync(shots, { recursive: true });

(async () => {
  let server, entry = pathToFileURL(path.join(root, 'index.html')).href;
  if (trustedTypes) {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const allowed = new Set(['/', '/index.html', ...[...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(match => '/' + match[1])]);
    server = http.createServer((request, response) => {
      const file = new URL(request.url, 'http://localhost').pathname;
      if (!allowed.has(file)) { response.writeHead(404); response.end(); return; }
      response.setHeader('Content-Security-Policy', "require-trusted-types-for 'script'; trusted-types 'none'");
      response.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.svg') ? 'image/svg+xml' : 'text/html; charset=utf-8');
      response.end(file === '/' ? html : fs.readFileSync(path.join(root, file.slice(1))));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    entry = `http://127.0.0.1:${server.address().port}/`;
  }
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const errors = [];
  let checks = 0;
  const check = (condition, label) => { assert(condition, label); checks++; console.log('PASS ' + label); };

  async function open(options = {}) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, ...options });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto(entry);
    await page.locator('#titleStart').click();
    await page.locator('#titleOverlay').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => !G.paused);
    return page;
  }

  try {
    const page = await open();
    await page.screenshot({ path: path.join(shots, 'desktop-fishing.png') });
    check(await page.evaluate(() => G.reelMode === 'realistic'), 'new players start in hold/release fishing mode');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'desktop has no horizontal overflow');
    check(await page.locator('.bait-chip').count() === 5, 'scene bait menu contains all 5 baits');

    // World Tour Map & Grandpa's Challenge Letters modal
    await page.locator('#locationToggle').click();
    await page.locator('#openWorldMapBtn').click();
    check(await page.locator('#worldMask').isVisible(), 'World Tour flight map & Grandpa letters modal opens');
    check(await page.locator('.wmap-pin').count() === 7, 'World Tour map displays all 7 international fishing spots');
    check(await page.locator('.letter-card').count() === 7, 'Grandpa sends 7 regional Red Boss challenge letters');
    check(await page.evaluate(() => G.paused), 'opening World Tour map pauses fishing');
    await page.screenshot({ path: path.join(shots, 'desktop-world-map.png') });
    await page.keyboard.press('Escape');
    check(await page.locator('#worldMask').isHidden() && await page.evaluate(() => !G.paused), 'Escape closes World Tour map and resumes fishing');

    // World collection mounts one bounded page at a time.
    await page.locator('[data-tab="book"]').click();
    check(await page.locator('[data-specimen]').count() === 50 && await page.locator('#bookResultCount').textContent().then(s=>s.includes('358')), '358-entry collection renders 50 cards per page');
    check(await page.evaluate(() => G.paused), 'collection pauses the current fishing session');
    await page.screenshot({ path: path.join(shots, 'desktop-collection.png') });

    await page.locator('#bookSearch').fill('腔棘鱼');
    check(await page.locator('[data-specimen]').count() === 1, 'collection search finds Coelacanth by name');
    await page.locator('#bookSearch').press('Space');
    check(await page.evaluate(() => G.state === 'idle' && document.activeElement.id === 'bookSearch'), 'Space in search does not cast');
    await page.locator('[data-specimen="coelacanth"]').click();
    check(await page.locator('#specimenMask').isVisible(), 'Coelacanth specimen details open with bait strategy');
    await page.screenshot({ path: path.join(shots, 'specimen-detail.png') });
    await page.keyboard.press('Shift+Tab');
    check(await page.evaluate(() => document.activeElement.classList.contains('specimen-close')), 'single-entry specimen dialog keeps keyboard focus inside');
    await page.keyboard.press('Escape');
    check(await page.locator('#specimenMask').isHidden(), 'Escape closes specimen details');

    await page.locator('#bookSearch').fill('不存在的鱼xyz');
    check(await page.locator('#clearBookFilters').isVisible(), 'empty search shows clear action');
    await page.locator('#clearBookFilters').click();
    await page.locator('#bookRank').selectOption('BOSS');
    check(await page.locator('[data-specimen]').count() === 7, 'BOSS rank filter returns all 7 regional Red Boss fish');
    await page.locator('#bookRank').selectOption('SSR');
    check(await page.locator('[data-specimen]').count() === await page.evaluate(() => Math.min(50,FISHES.filter(f => f.rarity === 'SSR').length)), 'SSR rarity filter renders a bounded page');
    await page.locator('#bookRank').selectOption('all');
    await page.locator('[data-habitat="amazon"]').click();
    check(await page.locator('[data-specimen]').count() === 50, 'Amazon habitat has 50 species; relics have their own filter');
    await page.locator('#bookOwned').selectOption('caught');
    check(await page.locator('[data-specimen]').count() === 0, 'uncollected previews never fabricate capture records');

    // Tackle Shop: rods, bait and lines purchased with earned coins.
    await page.locator('[data-tab="shop"]').click();
    check(await page.locator('.shoprow').count() === 15, 'all 5 rods, 5 baits and 5 fishing lines are rendered');
    await page.evaluate(() => { S.coins = 1000; ui.refreshTop(S); ui.renderShop(S); });
    await page.locator('[data-type="line"][data-idx="1"]').click();
    check(await page.evaluate(() => S.lineLv === 1 && S.coins === 740 && loadSave().lineLv === 1), 'coin line purchase equips and persists without double charging');
    check(await page.locator('.rod-endurance').nth(1).textContent() === '耐力 200+100 耐力', 'rod shop displays total endurance and upgrade gain');
    await page.locator('[data-type="rod"][data-idx="1"]').click();
    check(await page.evaluate(() => S.rodLv===1 && S.coins===290 && loadSave().rodLv===1), 'rod purchase equips and saves its endurance tier');
    await page.screenshot({ path: path.join(shots, 'desktop-shop.png') });
    await page.locator('[data-tab="ach"]').click();
    check(await page.locator('.achrow').count() === 13, 'all 13 World Master achievements are rendered');

    // PC cast, strike and hold/release combat without following the fish.
    await page.locator('[data-tab="fish"]').click();
    await page.keyboard.down('Space');
    await page.waitForFunction(() => G.power > .77);
    await page.keyboard.up('Space');
    await page.waitForFunction(() => G.state === 'wait');
    check(await page.evaluate(() => G.deep), 'PC keyboard power cast reaches deep water');
    check(await page.evaluate(() => {
      const tip=Scene.rodTip(),f=Scene.float;
      const frame=TackleRig.diagnostics.framing;
      return tip.bx-tip.x>frame.width*.6 && tip.by-tip.y>frame.height*.5
        && f.x<Scene.w*.52 && f.y>Scene.horizonY && f.y<Scene.yOf(.45);
    }), 'diagonal rod and distant landing keep the float in open water');
    await page.screenshot({ path: path.join(shots, 'desktop-distant-float.png') });
    await page.evaluate(() => { G.target = FISHES.find(f => f.id === 'ayu'); });
    await page.waitForFunction(() => G.state === 'bite', null, { timeout: 12000 });
    check(await page.locator('#biteCountdown').isVisible(), 'bite window has visible countdown');
    await page.locator('#actionBtn').dispatchEvent('pointerdown', { pointerId: 7, isPrimary: true, button: 0, pointerType: 'mouse' });
    await page.locator('#actionBtn').dispatchEvent('pointerup', { pointerId: 7, isPrimary: true, button: 0, pointerType: 'mouse' });
    await page.waitForFunction(() => G.state === 'reel');
    const box = await page.locator('#fightTrack').boundingBox();
    check(box.width > box.height * 1.4 && box.height < 150 && box.x < 100, 'compact stamina meters sit to the left, clear of the rod and hands');
    check(
      await page.locator('#fishStamFill').isVisible()
      && await page.locator('#humanStamFill').isVisible()
      && await page.locator('#tensionFill').isVisible(),
      'fish strength, player endurance, and line tension meters are visible'
    );
    check(await page.locator('#fightZone').count()===0 && await page.locator('#humanStamMeter').getAttribute('aria-valuemax')==='200', 'green zone removed and purchased endurance applied to live fight');
    await page.mouse.move(box.x + box.width * .1, box.y + box.height * .5);
    await page.mouse.down();
    let shotTaken = false, pressing = true;
    for (let i = 0; i < 400; i++) {
      const tension = await page.evaluate(() => G.state === 'reel' ? G.reel.tension : null);
      if (tension === null) break;
      if (tension>.72 && pressing) { await page.mouse.up(); pressing=false; }
      else if (tension<.25 && !pressing) { await page.mouse.down(); pressing=true; }
      if (!shotTaken && i === 10) {
        await page.screenshot({ path: path.join(shots, 'desktop-reeling.png') });
        shotTaken = true;
      }
      await page.waitForTimeout(22);
    }
    await page.mouse.up();
    check(await page.evaluate(() => G.state === 'result'), 'PC hold/release at a fixed position lands Ayu sweetfish');
    await page.locator('#resultOk').waitFor({ state: 'visible', timeout: 8000 });
    await page.screenshot({ path: path.join(shots, 'catch-result.png') });
    await page.locator('#resultOk').press('Enter');
    check(await page.evaluate(() => G.state === 'idle' && S.coins > 0 && S.fish.ayu.n === 1), 'catch awards coins and updates World Tour collection');

    // Showcase World Tour scenes
    await page.evaluate(() => { Scene.setLoc('amazon'); Scene.setWeather('sunny'); });
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(shots, 'scene-amazon.png') });
    await page.evaluate(() => { Scene.setLoc('hawaii'); Scene.setWeather('sunny'); });
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(shots, 'scene-hawaii.png') });
    await page.evaluate(() => { Scene.setLoc('ryugu'); Scene.setWeather('sunny'); });
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(shots, 'scene-ryugu.png') });

    // Exercise every result badge and keep dynamic text literal under Trusted Types.
    await page.evaluate(() => {
      Scene.reducedMotion = true;
      ui.showResult({ item: FISHES.find(f => f.boss), isNew: true, isHuge: true, w: 123.45, mult: 2,
        title: '<img data-injected="true"> & 渔获', flavor: '鱼 "<b> & 笔记', gain: 300, btn: '收入鱼护' });
    });
    await page.locator('#resultOk').waitFor({ state: 'visible' });
    check(await page.locator('#resultTitle').textContent() === '<img data-injected="true"> & 渔获' && await page.locator('[data-injected]').count() === 0, 'result text stays literal and never becomes markup');
    check(await page.locator('#resultCard .badge').count() === 4 && await page.locator('#rWeight').textContent() === '123.45', 'boss, new, huge, rarity and weight render in the result dialog');
    await page.evaluate(() => {
      ui.hideResult();
      S.rankTitle = '<span data-injected="true">钓手 & 王</span>';
      ui.switchTab('ach');
    });
    check(await page.locator('#view-ach h1').textContent() === '当前段位：「<span data-injected="true">钓手 & 王</span>」' && await page.locator('[data-injected]').count() === 0, 'saved rank title is displayed as text in the journal');
    check(await page.locator('.jr-fish-img').count() === 1, 'journal renders the best catch after fishing');
    await page.context().close();

    // Mobile 390x844 Full Touch Compatibility Check (Cast + Touch Canvas Drag Reeling + World Map)
    const mobile = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    check(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth && Scene.w>Scene.h), 'landscape mobile fishing has no horizontal overflow');
    await mobile.screenshot({ path: path.join(shots, 'mobile-fishing.png'), fullPage: false });

    await mobile.locator('#locationToggle').tap();
    await mobile.locator('#openWorldMapBtn').tap();
    check(await mobile.locator('#worldMask').isVisible(), 'mobile tap opens World Tour map & letters');
    check(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'landscape mobile World Tour map has no horizontal overflow');
    await mobile.screenshot({ path: path.join(shots, 'mobile-world-map.png'), fullPage: false });
    await mobile.locator('.world-close').tap();

    const cdp = await mobile.context().newCDPSession(mobile);
    await mobile.locator('#actionBtn').scrollIntoViewIfNeeded();
    const action = await mobile.locator('#actionBtn').boundingBox();
    const point = { x: action.x + action.width * .5, y: action.y + action.height * .5 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await mobile.waitForFunction(() => G.state === 'charge' && G.power > .35);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await mobile.waitForFunction(() => G.state === 'wait');
    check(await mobile.evaluate(() => S.totals.casts === 1), 'mobile real touch hold and release casts cleanly');

    // Fast-forward bite and verify mobile single-thumb horizontal touch slide directly on #sceneCanvas lands fish!
    await mobile.evaluate(() => { G.target = FISHES.find(f => f.id === 'ayu'); beginBite(); });
    await mobile.locator('#actionBtn').tap();
    await mobile.waitForFunction(() => G.state === 'reel');
    const cBox = await mobile.locator('#sceneCanvas').boundingBox();
    const tBox = await mobile.locator('#fightTrack').boundingBox();
    check(tBox.width > tBox.height * 1.4 && tBox.width <= 232, 'mobile stamina meters leave space for the hands');
    const reelPoint = { x: cBox.x + cBox.width * .4, y: cBox.y + cBox.height * .45 };
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [reelPoint],
    });
    let mobileShot = false, touching = true;
    for (let i = 0; i < 320; i++) {
      const tension = await mobile.evaluate(() => G.state === 'reel' ? G.reel.tension : null);
      if (tension === null) break;
      if (tension>.72 && touching) { await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); touching=false; }
      else if (tension<.25 && !touching) { await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[reelPoint]}); touching=true; }
      if (!mobileShot && i === 10) {
        await mobile.screenshot({ path: path.join(shots, 'mobile-reeling.png') });
        mobileShot = true;
      }
      await mobile.waitForTimeout(22);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check(await mobile.evaluate(() => G.state === 'result'), 'mobile hold/release without dragging lands fish');
    await mobile.context().close();

    for (const width of [320, 768, 1920]) {
      const responsive = await open({ viewport: { width, height: 900 } });
      check(await responsive.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + 'px fishing layout has no horizontal overflow');
      await responsive.locator('[data-tab="book"]').click();
      check(await responsive.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + 'px collection layout has no horizontal overflow');
      await responsive.context().close();
    }

    check(errors.length === 0, 'all tested flows have no JavaScript page errors: ' + errors.join('; '));
    const result = { checks, errors, trustedTypes, screenshots: fs.readdirSync(shots).filter(x => x.endsWith('.png')) };
    fs.writeFileSync(path.join(shots, 'validation.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
