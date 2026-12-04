const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { createHash } = require("node:crypto");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = path.resolve(__dirname, "..");
const saveKey = "fishing-laole-save-v1";
let checks = 0;
function check(value, label) { assert(value, label); checks++; console.log("PASS " + label); }

// Local contract double only: this is not the platform sandbox or its security runtime.
function installHost() {
  const fixture = globalThis.__fixture;
  const state = globalThis.__host = { ready: 0, readyWhileLoading: false, reads: [], writes: [], saves: [], fullscreen: [], unsubscribed: false, violations: [], textureUploads: 0 };
  addEventListener("securitypolicyviolation", event => state.violations.push(event.violatedDirective + ":" + event.blockedURI));
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const grants = new Set(fixture.permissions);
  let themeListener;
  state.changeTheme = (value, mode = "light") => themeListener?.({ mode, reducedMotion: value, locale: "zh_CN", viewport: { width: innerWidth, height: innerHeight } });
  const getAsset = async name => {
    state.reads.push(name);
    if (fixture.failAssets) throw Object.assign(new Error("asset unavailable"), { code: "ASSET_NOT_FOUND" });
    return await globalThis.__readAsset(name);
  };
  const nativeGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const context = nativeGetContext.apply(this, args);
    if (context && /webgl/.test(args[0]) && !context.__observed) {
      context.__observed = true;
      const upload = context.texImage2D;
      context.texImage2D = function (...values) { state.textureUploads++; return upload.apply(this, values); };
    }
    return context;
  };
  const sdk = {
    ready: Promise.resolve(),
    permissions: { has: name => grants.has(name) },
    lifecycle: { ready: async () => { state.ready++; state.readyWhileLoading = !!document.getElementById("mappLoading"); } },
    assets: {
      readJson: async name => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(await getAsset(name)), ch => ch.charCodeAt(0)))),
      readBytes: async name => Uint8Array.from(atob(await getAsset(name)), ch => ch.charCodeAt(0)),
    },
    localStorage: {
      getItem: async key => { await delay(120); if (fixture.failRead) throw new Error("storage unavailable"); return fixture.saved[key] ?? null; },
      setItem: async (key, value) => { await delay(20); state.writes.push({ key, value }); await globalThis.__writeSave(key, value); },
    },
    theme: {
      get: async () => ({ mode: "light", reducedMotion: false, locale: "zh_CN", viewport: { width: innerWidth, height: innerHeight } }),
      onChange: listener => { themeListener = listener; return () => { themeListener = null; state.unsubscribed = true; }; },
    },
    fullscreen: {
      request: async () => { state.fullscreen.push("request"); if (state.cancelFullscreen) throw Object.assign(new Error("cancelled"), { code: "USER_CANCELLED" }); return { active: true }; },
      exit: async () => { state.fullscreen.push("exit"); return { active: false }; },
    },
    files: { save: async (name, bytes) => { if (state.cancelExport) throw Object.assign(new Error("cancelled"), { code: "USER_CANCELLED" }); state.saves.push({ name, size: bytes.length, signature: [...bytes.slice(0, 8)] }); } },
  };
  Object.defineProperty(globalThis, "miniApp", { value: Object.freeze(sdk), configurable: false, writable: false });
  Object.defineProperty(globalThis, "localStorage", { get() { throw new Error("Native storage forbidden in platform mode"); } });
  document.documentElement.requestFullscreen = () => { throw new Error("Native fullscreen forbidden"); };
  document.exitFullscreen = () => { throw new Error("Native fullscreen forbidden"); };
  HTMLAnchorElement.prototype.click = () => { throw new Error("Native download forbidden"); };
}

(async () => {
  const { buildMapp, sdkPack } = await import(pathToFileURL(path.join(root, "tools/build-mapp.mjs")));
  const releaseMode = process.argv.includes("--release");
  let build, release;
  if (releaseMode) {
    release = JSON.parse(await fs.readFile(path.join(root, "mapp/release.json"), "utf8"));
    const directory = path.join(root, "dist/mapp-release");
    const manifest = JSON.parse(await fs.readFile(path.join(directory, "manifest.json"), "utf8"));
    const report = JSON.parse(await fs.readFile(path.join(directory, "build-report.json"), "utf8"));
    const names = ["index.html", "app.js", "app.css", "strings.json", ...manifest.assets];
    const files = Object.fromEntries(await Promise.all(names.map(async name => [name, await fs.readFile(path.join(directory, "web", name))])));
    build = { manifest, report, files };
    check(manifest.id === release.appId && manifest.version === release.version, "upload package uses the assigned application ID and configured version");
    check(report.profile === "compact" && report.optimization.collectibles === 358, "compact package retains all 350 fish and eight relics");
  } else {
    build = await buildMapp({ appId: "" });
    check(build.manifest.id === "", "release build never invents an application ID");
  }
  check(build.report.images >= 367 && build.report.uncompressedBytes < 20 * 1024 ** 2, "expanded runtime art is extracted within the 20 MiB project budget");
  check(!/data:image\//.test(build.files["app.js"]), "runtime entry has no embedded image data");
  const pack = await sdkPack();
  const output = path.join(root, releaseMode ? ".test-artifacts/mapp-release" : ".test-artifacts/mapp");
  // Test-only UUIDv7, never written into a release manifest or offered for upload.
  const packed = await pack({ manifest: releaseMode ? build.manifest : { ...build.manifest, id: "00000000-0000-7000-8000-000000000001" }, files: build.files, outputDirectory: path.join(output, "test-only-package") });
  check(packed.size < (releaseMode ? release.maxZipKiB * 1024 : 32 * 1024 ** 2), "official SDK validates package within the upload budget");
  if (releaseMode) {
    const uploaded = await fs.readFile(path.join(root, "dist/mapp-release/package/app.zip"));
    check(uploaded.equals(await fs.readFile(packed.file)) && createHash("sha256").update(uploaded).digest("hex") === build.report.package.zipSha256,
      "tested assets reproduce the exact upload ZIP and SHA-256");
  }
  const index = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/app.css"></head><body>${build.files["index.html"]}<script src="/host-fixture.js"></script><script src="/app.js"></script></body></html>`;
  const forum = '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/forum.css"></head><body><header>Forum</header><iframe id="app-frame" name="mini-app" src="/" title="Game"></iframe><footer>End of app</footer></body></html>';
  const server = http.createServer((request, response) => {
    const file = request.url.slice(1);
    const data = file === "forum" ? forum : file === "forum.css" ? 'body { margin:0; } header, footer { height:40px; } iframe { display:block; width:100%; height:640px; border:0; }' : file === "" ? index : file === "host-fixture.js" ? `(${installHost})();` : ["app.js", "app.css"].includes(file) ? build.files[file] : null;
    if (!data) { response.writeHead(404); response.end(); return; }
    response.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'none'; img-src blob:; connect-src 'none'; object-src 'none'; frame-src " + (file === "forum" ? "'self'" : "'none'") + "; base-uri 'none'; require-trusted-types-for 'script'; trusted-types 'none'");
    response.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : file.endsWith(".css") ? "text/css" : "text/html; charset=utf-8");
    response.end(data);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const results = [];
  async function openCase(name, options = {}) {
    const context = await browser.newContext({ viewport: options.mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: !!options.mobile });
    const errors = [];
    const saved = options.saved || { [saveKey]: JSON.stringify({ coins: 4000, rodLv: 1, fish: { minnow: { n: 1, maxW: .1 } } }) };
    const permissions = options.permissions || build.manifest.permissions;
    await context.exposeBinding("__readAsset", (_, file) => {
      assert(build.manifest.assets.includes(file), "undeclared asset: " + file);
      return Buffer.from(build.files[file]).toString("base64");
    });
    await context.exposeBinding("__writeSave", (_, key, value) => { saved[key] = value; });
    await context.addInitScript(value => { globalThis.__fixture = value; }, { saved, permissions, failRead: !!options.failRead, failAssets: !!options.failAssets });
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(url + (options.embedded ? "forum" : ""));
    const game = options.embedded ? page.frame({ name: "mini-app" }) : page;
    if (!options.failAssets) {
      await game.waitForFunction(() => !document.getElementById("mappLoading") || document.getElementById("mappLoading").getAttribute("role") === "alert");
      assert(await game.locator("#mappLoading").count() === 0, name + " startup failed: " + errors.join("\n"));
    }
    return { name, context, page, game, errors, saved };
  }
  async function enter(page) { await page.locator("#titleStart").click(); await page.locator("#titleOverlay").waitFor({ state: "hidden" }); }
  async function finish(test) {
    const state = await test.game.evaluate(() => ({ violations: __host.violations, ready: __host.ready, reads: __host.reads.length }));
    check(state.ready === 1, test.name + ": lifecycle signaled exactly once");
    check(!state.violations.length && !test.errors.length, test.name + ": no CSP or runtime errors " + JSON.stringify({ violations: state.violations, errors: test.errors }));
    results.push({ name: test.name, ...state, errors: test.errors });
    await test.context.close();
  }
  async function checkViewport(test, label) {
    const game = test.game;
    const measure = () => game.evaluate(() => {
      const shell = document.getElementById("gameShell"), view = document.querySelector(".view.active");
      const rect = shell.getBoundingClientRect(), nav = document.getElementById("topbar").getBoundingClientRect();
      return {
        width: innerWidth, height: innerHeight, documentHeight: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
        documentWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        x: rect.x, y: rect.y, shellWidth: rect.width, shellHeight: rect.height,
        navX: nav.x, navY: nav.y, navWidth: nav.width, navHeight: nav.height,
        viewHeight: view.clientHeight, viewWidth: view.clientWidth,
      };
    });
    const baseline = await measure();
    check(baseline.documentHeight <= baseline.height + 1 && baseline.documentWidth <= baseline.width + 1,
      label + ": initial document fits its viewport");
    for (const tab of ["book", "shop", "ach", "fish", "book", "shop", "ach", "fish"]) {
      await game.locator(`[data-tab="${tab}"]`).click();
      await game.locator(".view.active img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
      if (test.page !== game) {
        // Model a content-measuring host that feeds document height back into its iframe.
        for (let pass = 0; pass < 3; pass++) {
          await test.page.evaluate(() => {
            const frame = document.getElementById("app-frame"), doc = frame.contentDocument;
            frame.style.height = Math.max(640, doc.documentElement.scrollHeight, doc.body.scrollHeight) + "px";
          });
          await game.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        }
      }
      assert.deepEqual(await measure(), baseline, label + ": " + tab + " must not resize the app or its host");
      if (tab !== "fish") {
        const scroll = await game.locator(".view.active").evaluate(view => {
          const overflow = getComputedStyle(view).overflowY;
          view.scrollTop = view.scrollHeight;
          const bottom = view.scrollTop, maximum = view.scrollHeight - view.clientHeight;
          view.scrollTop = 0;
          return { overflow, bottom, maximum };
        });
        assert(scroll.overflow === "auto" && scroll.maximum > 0 && Math.abs(scroll.bottom - scroll.maximum) <= 1,
          label + ": " + tab + " content must scroll to the bottom inside its own panel");
        assert.deepEqual(await measure(), baseline, label + ": scrolling must leave navigation in place");
      }
    }
    check(true, label + ": repeated tab changes and internal scrolling keep the document, navigation and game height stable");
    check(await game.locator("#actionBtn").evaluate(button => {
      const bounds = document.getElementById("sceneWrap").getBoundingClientRect(), rect = button.getBoundingClientRect();
      return rect.x >= bounds.x && rect.y >= bounds.y && rect.right <= bounds.right && rect.bottom <= bounds.bottom;
    }), label + ": cast control stays inside the fishing scene after returning");
    await game.locator('[data-tab="book"]').click();
    await game.locator("#view-book").evaluate(view => { view.scrollTop = 0; });
    await game.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const panel = await game.locator("#view-book").boundingBox();
    const input = await game.evaluate(() => ({ touch: matchMedia("(pointer: coarse)").matches, rotated: document.getElementById("gameShell").classList.contains("is-rotated") }));
    if (input.touch) {
      const session = await test.context.newCDPSession(test.page);
      try {
        const x = panel.x + panel.width / 2, y = panel.y + panel.height / 2;
        await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        for (let step = 1; step <= 10; step++) {
          await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (input.rotated ? step * 10 : 0), y: y - (input.rotated ? 0 : step * 10) }] });
          await test.page.waitForTimeout(20);
        }
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } finally { await session.detach(); }
    } else {
      await test.page.mouse.move(panel.x + panel.width / 2, panel.y + panel.height / 2);
      await test.page.mouse.wheel(0, 300);
    }
    await game.waitForFunction(() => document.getElementById("view-book").scrollTop > 50, null, { timeout: 3000 });
    assert(await game.locator("#specimenMask").isHidden(), label + ": scrolling must not open fish details");
    assert.deepEqual(await measure(), baseline, label + ": scroll input must not resize the app");
    check(true, label + ": " + (input.touch ? "touch swipe" : "mouse wheel") + " scrolls the collection inside the app");
    await game.locator('[data-tab="fish"]').click();
    // Showing the tab resizes and clears its canvas; wait for the next painted frame.
    await game.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await game.waitForFunction(() => {
      const canvas = document.getElementById("sceneCanvas");
      if (canvas.width < 100 || canvas.height < 100) return false;
      const pixel = canvas.getContext("2d").getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 4), 1, 1).data;
      return pixel[0] + pixel[1] + pixel[2] > 30;
    }, null, { timeout: 5000 });
  }
  try {
    const embedded = await openCase("auto-height embed", { embedded: true });
    await enter(embedded.game);
    await checkViewport(embedded, "auto-height embed");
    await embedded.game.locator('[data-tab="book"]').click();
    await embedded.page.screenshot({ path: path.join(output, "embedded-book.png") });
    await finish(embedded);

    const desktop = await openCase("desktop");
    const page = desktop.page;
    check(await page.evaluate(expected => __host.readyWhileLoading && __host.reads.length === expected,build.report.images+2), "loading screen releases host before asynchronous asset loads");
    await page.waitForFunction(() => document.getElementById("coinText").textContent === "4,000");
    check(await page.locator("#coinText").textContent() === "4,000", "slow platform storage restores coins before title controls unlock");
    await enter(page);
    await checkViewport(desktop, "desktop");
    await page.setViewportSize({ width: 1024, height: 500 });
    await page.waitForFunction(() => document.getElementById("gameShell").clientHeight === 500);
    await checkViewport(desktop, "short desktop window");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForFunction(() => document.getElementById("gameShell").clientHeight === 800);
    const navigationColors = () => page.evaluate(async () => {
      await Promise.all(document.getElementById("topbar").getAnimations({ subtree: true }).map(animation => animation.finished.catch(() => {})));
      return ["#topbar", "#topbar .tab.active", "#topbar .res"].map(selector => {
        const style = getComputedStyle(document.querySelector(selector));
        return [style.backgroundColor, style.color];
      });
    });
    const lightHostColors = await navigationColors();
    check(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme === "dark" && getComputedStyle(document.getElementById("topbar")).backgroundColor === "rgba(0, 0, 0, 0)"), "light host preserves the game's dark background and transparent navigation");
    await page.evaluate(() => __host.changeTheme(false, "dark"));
    assert.deepEqual(await navigationColors(), lightHostColors, "host appearance must not recolor game navigation");
    await page.evaluate(() => __host.changeTheme(false, "light"));
    assert.deepEqual(await navigationColors(), lightHostColors, "returning to a light host must not recolor game navigation");
    check(true, "changing host theme leaves game colors unchanged");
    await page.waitForFunction(() => __host.textureUploads > 4);
    check(await page.evaluate(() => [...document.images].every(image => image.complete && image.naturalWidth > 0)), "scene and interface images load from Blob URLs");
    if (releaseMode) {
      const specimenPaths = Object.values(JSON.parse(build.files["data/art.json"]).specimens);
      const decoded = await page.evaluate(async paths => {
        const failed = [];
        for (const file of paths) {
          const bytes = await miniApp.assets.readBytes(file);
          const uri = URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
          try { const im = new Image(); im.src = uri; await im.decode(); if (im.naturalWidth < 100 || im.naturalHeight < 25) failed.push(file); }
          catch { failed.push(file); }
          finally { URL.revokeObjectURL(uri); }
        }
        return failed;
      }, specimenPaths);
      check(specimenPaths.length === 358 && decoded.length === 0, "all compressed fish and relic images decode at usable dimensions: " + decoded.join(","));
    }
    await page.screenshot({ path: path.join(output, "desktop.png") });
    await page.locator('[data-tab="shop"]').click();
    await page.locator('[data-type="rod"][data-idx="2"]').click();
    await page.waitForFunction(() => __host.writes.some(write => write.key === "fishing-laole-save-v1" && JSON.parse(write.value).rodLv === 2));
    check(JSON.parse(desktop.saved[saveKey]).rodLv === 2, "rod purchase persists via SDK storage");
    await page.locator('[data-tab="fish"]').click();
    await page.evaluate(() => __host.changeTheme(true));
    check(await page.locator("body").evaluate(el => el.classList.contains("reduce-motion")), "platform reduced-motion changes update the game");
    await page.evaluate(() => __host.changeTheme(false));
    await page.locator("#fullscreenBtn").click();
    check(await page.locator("#fullscreenBtn").getAttribute("aria-pressed") === "true", "fullscreen enters through the SDK");
    await page.locator("#fullscreenBtn").click();
    check(await page.locator("#fullscreenBtn").getAttribute("aria-pressed") === "false", "fullscreen exits through the SDK");
    await page.locator("#fullscreenBtn").click();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.getElementById("fullscreenBtn").getAttribute("aria-pressed") === "false");
    check(await page.evaluate(() => __host.fullscreen.at(-1) === "exit"), "Escape waits for SDK exit before updating fullscreen state");
    await page.evaluate(() => { __host.cancelFullscreen = true; });
    await page.locator("#fullscreenBtn").click();
    check(await page.locator("#fullscreenBtn").getAttribute("aria-pressed") === "false", "cancelled fullscreen request does not report success");
    await page.locator("#locationToggle").click();
    await page.locator("#openWorldMapBtn").click();
    check(await page.locator(".wmap-pin").evaluateAll(pins => pins.length === 7 && pins.every(pin => pin.style.left && pin.style.top)), "world map positions survive inline-style restrictions");
    await page.keyboard.press("Escape");
    await page.locator('[data-tab="book"]').click();
    await page.locator("#exportPosterBtn").click();
    await page.waitForFunction(() => __host.saves.length === 1);
    check(await page.evaluate(() => __host.saves[0].size > 100000 && __host.saves[0].signature.join(",") === "137,80,78,71,13,10,26,10"), "poster exports valid PNG bytes through SDK files.save");
    await page.evaluate(() => { __host.cancelExport = true; });
    await page.locator("#exportPosterBtn").click();
    await page.waitForFunction(() => !document.getElementById("exportPosterBtn").disabled);
    check(await page.evaluate(() => __host.saves.length === 1), "cancelled export leaves the previous export count intact");
    await page.locator('[data-specimen="minnow"]').click();
    check(await page.locator(".wr-normal").evaluate(el => !!el.style.width), "specimen size ruler is laid out under strict CSP");
    await page.keyboard.press("Escape");
    await page.locator('[data-tab="ach"]').click();
    check(await page.locator(".ach-fill").evaluateAll(bars => bars.every(bar => !!bar.style.width)), "achievement progress bars use permitted CSSOM updates");
    await page.locator('[data-tab="fish"]').click();
    const action = await page.locator("#actionBtn").boundingBox();
    await page.mouse.move(action.x + action.width / 2, action.y + action.height / 2); await page.mouse.down();
    await page.waitForTimeout(380); await page.mouse.up();
    await page.waitForFunction(() => document.getElementById("sceneWrap").dataset.phase === "wait");
    await page.locator("#actionBtn").click();
    await page.waitForFunction(() => document.getElementById("sceneWrap").dataset.phase === "retrieve");
    check(true, "cast and visible line retrieval work in the built IIFE");
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    check(await page.locator("#pauseOverlay").isVisible(), "host focus loss pauses active retrieval");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false })));
    check(await page.evaluate(() => __host.unsubscribed), "leaving the game cancels its platform theme subscription");
    await finish(desktop);

    const mobile = await openCase("mobile", { mobile: true });
    await enter(mobile.page);
    await checkViewport(mobile, "portrait phone");
    check(await mobile.page.evaluate(() => document.getElementById("gameShell").classList.contains("is-rotated") && document.documentElement.scrollWidth <= innerWidth), "portrait phone still renders a landscape game without page overflow");
    await mobile.page.screenshot({ path: path.join(output, "mobile-landscape.png") });
    await mobile.page.setViewportSize({ width: 844, height: 390 });
    await mobile.page.waitForFunction(() => !document.getElementById("gameShell").classList.contains("is-rotated"));
    await checkViewport(mobile, "landscape phone");
    await mobile.page.setViewportSize({ width: 390, height: 844 });
    await mobile.page.waitForFunction(() => document.getElementById("gameShell").classList.contains("is-rotated"));
    await checkViewport(mobile, "phone rotated back");
    await finish(mobile);

    for (const option of [
      { name: "denied permissions", permissions: [] },
      { name: "failed storage read", failRead: true },
      { name: "corrupt save", saved: { [saveKey]: "broken JSON" } },
    ]) {
      const test = await openCase(option.name, option);
      await enter(test.page);
      await test.page.locator("#settingsToggle").click();
      check(await test.page.locator("#hostStorageStatus").isVisible(), option.name + ": storage status is visible in settings");
      await test.page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false })));
      await test.page.waitForTimeout(70);
      check(await test.page.evaluate(() => __host.writes.every(write => write.key !== "fishing-laole-save-v1")), option.name + ": no default save overwrites previous progress");
      await finish(test);
    }
    const failure = await openCase("asset failure", { failAssets: true });
    await failure.page.waitForFunction(() => document.getElementById("mappLoading").getAttribute("role") === "alert");
    check(await failure.page.locator("#mappLoading > p").textContent() === "游戏加载失败，请重新打开。", "asset failure replaces loading with a readable error");
    await failure.page.locator("#mappLoading summary").click();
    check(await failure.page.locator("#mappLoading pre").isVisible() && (await failure.page.locator("#mappLoading pre").textContent()).includes("ASSET_NOT_FOUND: asset unavailable"), "startup failure exposes the actual diagnostic without HTML parsing");
    check(await failure.page.evaluate(() => __host.violations.length === 0), "failure screen also works under Trusted Types enforcement");
    check(await failure.page.evaluate(() => __host.ready === 1), "asset failure still releases the platform loading state");
    await failure.context.close();
    await fs.writeFile(path.join(output, "verification.json"), JSON.stringify({ checks, testZipBytes: packed.size, actualPlatformSandbox: false, results }, null, 2));
    console.log(`MAPP BROWSER: ${checks} checks passed; test ZIP ${packed.size} bytes. Real platform sandbox not tested.`);
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
