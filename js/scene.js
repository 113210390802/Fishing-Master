"use strict";
/* ===== 钓鱼佬 · 第一人称手绘水岸场景引擎 V6 =====
 * 实时水体折射倒影波纹着色(60fps 扫描带液态扰动) + 四季手绘水彩底图
 * 抛投水柱皇冠/远投金环 + 搏鱼横向走水V字尾迹/切水雾气 + 四阶拟真鱼竿 + 立式荧光浮漂 */

const SCENES3 = {
  shimanto: {
    sky: ["#7eb4ce", "#bae0ec", "#eef8fa"],
    celestial: { x: 0.24, y: 0.34, r: 22, core: "rgba(255,255,245,.9)", glow: "rgba(255,252,228,.36)" },
    waterTop: "#6ab4b0", waterBot: "#0f333e",
    haze: "rgba(225,246,242,.36)",
    imgHorizon: 0.495, anchorX: 0.58,
    scenery: "hills", bank: "grass", pads: false, night: false, jumps: true, dragonfly: true, current: true, sunbeams: true, sakura: true,
  },
  mekong: {
    sky: ["#c2a5c8", "#f3be8d", "#ffe5be"],
    celestial: { x: 0.68, y: 0.54, r: 26, core: "rgba(255,249,226,.92)", glow: "rgba(255,208,132,.42)" },
    waterTop: "#8da07d", waterBot: "#14383b",
    haze: "rgba(255,222,182,.38)",
    imgHorizon: 0.485, anchorX: 0.52,
    scenery: "trees", bank: "grass", pads: true, night: false, jumps: true, dragonfly: true, sunbeams: true,
  },
  amazon: {
    sky: ["#9fd2c4", "#efe0a8", "#fff3cb"],
    celestial: { x: 0.50, y: 0.38, r: 26, core: "rgba(255,252,228,.9)", glow: "rgba(255,224,142,.42)" },
    waterTop: "#4b7b56", waterBot: "#132f24",
    haze: "rgba(246,232,175,.34)",
    imgHorizon: 0.492, anchorX: 0.50,
    scenery: "trees", bank: "grass", pads: true, night: false, jumps: true, dragonfly: true, sunbeams: true,
  },
  lochness: {
    sky: ["#89a5b8", "#c2d4de", "#dce7ed"],
    celestial: { x: 0.76, y: 0.28, r: 18, core: "rgba(244,250,255,.82)", glow: "rgba(210,232,248,.30)" },
    waterTop: "#3c5e69", waterBot: "#0b1f29",
    haze: "rgba(215,232,240,.38)",
    imgHorizon: 0.530, anchorX: 0.46,
    scenery: "mountains", bank: "grass", pads: false, night: false, jumps: true, dragonfly: false,
  },
  hawaii: {
    sky: ["#2c9be3", "#7ecdf6", "#def5ff"],
    celestial: { x: 0.38, y: 0.28, r: 24, core: "rgba(255,255,245,.95)", glow: "rgba(255,248,195,.38)" },
    waterTop: "#1da8c8", waterBot: "#083e66",
    haze: "rgba(215,248,255,.26)",
    imgHorizon: 0.525, anchorX: 0.50,
    scenery: "hills", bank: "none", pads: false, night: false, jumps: true, dragonfly: false, sunbeams: true,
  },
  capetown: {
    sky: ["#16193b", "#544174", "#e38958"],
    celestial: { x: 0.646, y: 0.60, r: 22, core: "rgba(248,250,255,.94)", glow: "rgba(205,222,255,.36)" },
    waterTop: "#364872", waterBot: "#050b1a",
    haze: "rgba(155,120,145,.28)",
    imgHorizon: 0.478, anchorX: 0.44,
    scenery: "lighthouse", bank: "dock", pads: false, night: true, jumps: false, dragonfly: false,
  },
  ryugu: {
    sky: ["#1b2458", "#2d6d88", "#6be2d8"],
    celestial: { x: 0.72, y: 0.24, r: 20, core: "rgba(225,255,252,.92)", glow: "rgba(128,242,235,.40)" },
    waterTop: "#1f788c", waterBot: "#071d33",
    haze: "rgba(116,232,226,.25)",
    imgHorizon: 0.525, anchorX: 0.50,
    scenery: "mountains", bank: "none", pads: false, night: true, jumps: true, dragonfly: false,
  },
};
// 兼容旧版场景别名
SCENES3.pond = SCENES3.mekong;
SCENES3.river = SCENES3.shimanto;
SCENES3.lake = SCENES3.lochness;
SCENES3.sea = SCENES3.capetown;

const SPOT_META = {
  shimanto: ["日本·四万十川", "樱瓣随清流轻淌，香鱼与幻之樱鳟王潜游在碧波深处。"],
  mekong:   ["东南亚·湄公大河", "热带暮色洒满金色河湾，深潭潜伏着数百斤的湄公巨鲶。"],
  amazon:   ["南美·亚马逊秘境", "藤蔓巨木与王莲交织的翡翠洪流，巨骨舌鱼在此称霸。"],
  lochness: ["欧洲·尼斯湖古堡", "苏格兰高地残堡笼罩冷雾，冰湖深处流传着水怪传说。"],
  hawaii:   ["北美·夏威夷碧海", "火山椰影映衬琉璃珊瑚礁，外海断层是蓝枪鱼的猎场。"],
  capetown: ["非洲·开普敦深洋", "灯塔划破好望角暮色怒涛，深渊海沟藏着活化石腔棘鱼。"],
  ryugu:    ["幻境·海底龙宫", "珊瑚琉璃宫阙映照星海，黄金神鲷与深渊魔神鱼在此镇守！"],
};

const Scene = {
  canvas: null, ctx: null, w: 0, h: 0, dpr: 1, t: 0, last: 0, raf: 0,
  reducedMotion: false,
  loc: "shimanto", weather: "sunny", phase: "idle", horizonY: 0,
  bgRect: null,
  float: { x: 0, y: 0, baseX: 0, baseY: 0, vis: false, nibT: 0, latX: 0, tugK: 0 },
  wakeTrail: [],
  catchFx: null,
  snapFx: null,
  fly: null, progress: 0, reelSpin: 0, crankAngle: 0.6, surgeYank: 0, surgeYankDir: 1, chargePower: 0, reelHeld: false,
  clouds: [], shadows: [], stars: [], pads: [], cattails: [], parts: [], rainDrops: [],
  birds: [], streaks: [], glitters: [], ripples: [], motes: [], shoreTufts: [],
  shake: 0, flashAlpha: 0, bolt: null, boltBranches: null, boltT: 6,
  ringT: 0, bubT: 0, sprayT: 0, thrashT: 0, chirpT: 10, birdT: 8, jumpT: 9,
  dragonfly: null, buoy: null,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");
    if (window.ResizeObserver) {
      try { new ResizeObserver(() => this.resize()).observe(canvas); } catch (_) { /* ignore */ }
    }
    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.last = performance.now();
    const loop = (now) => {
      // Skip expensive 60fps canvas redraw when paused in full-screen modals/tabs after initial frame
      if (typeof G !== "undefined" && G.paused && this._drawnOnce) {
        this.last = now;
        this.raf = requestAnimationFrame(loop);
        return;
      }
      this.frame(now);
      this._drawnOnce = true;
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  },

  computeLayout() {
    const P = SCENES3[this.loc] || SCENES3.pond;
    const w = this.w, h = this.h;
    if (!w || !h) return;
    const im = typeof FishArt !== "undefined" && FishArt.getSceneImage ? FishArt.getSceneImage(this.loc) : null;
    if (im && im.naturalWidth) {
      const iw = im.naturalWidth, ih = im.naturalHeight;
      const bleed = 22;
      const sc = Math.max((w + bleed * 2) / iw, (h + bleed * 2) / ih);
      const dw = Math.ceil(iw * sc), dh = Math.ceil(ih * sc);
      const idealX = w * 0.5 - dw * (P.anchorX ?? 0.5);
      const dx = Math.round(Math.max(w + bleed - dw, Math.min(-bleed, idealX)));
      const targetHy = h * 0.47;
      const idealY = targetHy - dh * P.imgHorizon;
      const dy = Math.round(Math.max(h + bleed - dh, Math.min(-bleed, idealY)));

      // Pre-scale scene backdrop once onto an offscreen canvas (eliminates 55x per-frame bicubic resampling!)
      let bgCanvas = this._bgScaled;
      if (typeof document !== "undefined") {
        const cacheKey = `${this.loc}|${dw}x${dh}`;
        if (!bgCanvas || this._bgScaledKey !== cacheKey) {
          bgCanvas = bgCanvas || document.createElement("canvas");
          bgCanvas.width = dw;
          bgCanvas.height = dh;
          const bctx = bgCanvas.getContext("2d", { alpha: false }) || bgCanvas.getContext("2d");
          if (bctx) bctx.drawImage(im, 0, 0, dw, dh);
          this._bgScaled = bgCanvas;
          this._bgScaledKey = cacheKey;
        }
      }
      this.bgRect = { im, bgCanvas, iw, ih, sc, dx, dy, dw, dh };
      this.horizonY = Math.max(h * 0.34, Math.min(h * 0.56, dy + dh * P.imgHorizon));
    } else {
      this.bgRect = null;
      this.horizonY = h * 0.47;
    }

    // Pre-cache static screen-space gradients
    if (this.ctx) {
      const vg = this.ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.42, w / 2, h * 0.5, Math.max(w, h) * 0.76);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(4,12,18,.28)");
      this._vignetteGrad = vg;

      const dt = this.ctx.createLinearGradient(0, this.horizonY, 0, h);
      dt.addColorStop(0, "rgba(0,0,0,0)");
      dt.addColorStop(0.55, "rgba(4,20,26,.08)");
      dt.addColorStop(1, P.night ? "rgba(2,8,20,.42)" : "rgba(6,26,30,.36)");
      this._deepTintGrad = dt;
    }
  },

  resize() {
    const c = this.canvas;
    if (!c) return;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    const prevW = this.w, prevH = this.h;
    this.dpr = Math.min(1.5, window.devicePixelRatio || 1);
    c.width = Math.round(w * this.dpr);
    c.height = Math.round(h * this.dpr);
    this.w = w; this.h = h;
    this.computeLayout();
    if (prevW && prevH && (w !== prevW || h !== prevH)) {
      const sx = w / prevW, sy = h / prevH;
      this.float.x *= sx; this.float.y *= sy;
      this.float.baseX *= sx; this.float.baseY *= sy;
      if (this.fly) {
        this.fly.sx *= sx; this.fly.tx *= sx;
        this.fly.sy *= sy; this.fly.ty *= sy;
      }
      if (this.catchFx) { this.catchFx.x *= sx; this.catchFx.y *= sy; }
    }
  },

  /* ---------- 对外接口 ---------- */
  setLoc(id) {
    this.loc = SCENES3[id] ? id : "shimanto";
    this.fly = null;
    this.phase = "idle";
    this.float.vis = false;
    this.wakeTrail = [];
    this.catchFx = null;
    this.computeLayout();
    this.build();
    if (typeof document !== "undefined" && SPOT_META[this.loc]) {
      const nameEl = document.getElementById("spotName");
      const descEl = document.getElementById("spotDescription");
      if (nameEl) nameEl.textContent = SPOT_META[this.loc][0];
      if (descEl) descEl.textContent = SPOT_META[this.loc][1];
    }
  },

  setWeather(id) {
    this.weather = id;
    if (id !== "storm") { this.bolt = null; this.boltBranches = null; }
  },

  setReducedMotion(on) {
    this.reducedMotion = !!on;
    if (on) { this.flashAlpha = 0; this.bolt = null; this.boltBranches = null; this.shake = 0; }
  },

  charge(p) {
    this.chargePower = Math.max(0, Math.min(1, p || 0));
    this.phase = this.chargePower ? "charge" : (this.phase === "charge" ? "idle" : this.phase);
  },

  landing(power) {
    // 居中直立鱼竿正前方落点: 笔直抛向正中水域，蓄力越足越贴近远方深水区!
    return { x: this.w * (0.48 + (power - 0.5) * 0.06), y: this.yOf(0.68 - power * 0.46) };
  },

  castArc(power, start, end, t) {
    const height = Math.min(this.h * 0.28, 42 + 74 * power) * (this.reducedMotion ? 0.4 : 1);
    return {
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t - 4 * t * (1 - t) * height,
    };
  },

  castOrigin() { return { x: this.w * 0.50, y: this.h * 0.28 }; },

  castTo(power, cb) {
    const { x: tx, y: ty } = this.landing(power);
    this.snapFx = null;
    const tip = this.rodTip();
    const sx = tip.x, sy = tip.y;
    const duration = this.reducedMotion ? 0.28 : 0.60;
    this.fly = { t: this.reducedMotion ? 0 : -0.20, dur: duration, power, sx, sy, tx, ty, cb, done: false, trail: [] };
    this.phase = "fly";
    this.reelHeld = false;
    this.float.vis = false;
    this.float.latX = 0;
    this.wakeTrail = [];
    this.float.baseX = tx; this.float.baseY = ty;
  },

  nibble() {
    this.float.nibT = 0.58;
    this.spawnRing(this.float.x, this.float.y, 0.78);
    this.spawnDrops(this.float.x, this.float.y, 4);
  },

  bite() {
    this.phase = "bite";
    this.spawnPlume(this.float.x, this.float.y, 0.95);
    this.spawnRing(this.float.x, this.float.y, 1.85, "rgba(255,228,158,");
    this.spawnRing(this.float.x, this.float.y, 1.10);
    this.spawnDrops(this.float.x, this.float.y, 12);
    this.addShake(2.5);
  },

  reel(p, held) { this.phase = "reel"; this.progress = p; this.reelHeld = !!held; },

  onFishSurge(dir, rarity) {
    this.surgeYank = 1.0;
    this.surgeYankDir = dir || 1;
    if (this.float.vis) {
      const sc = rarity === "SSR" ? 1.15 : rarity === "SR" ? 0.95 : 0.78;
      this.spawnPlume(this.float.x, this.float.y, sc);
      this.spawnDrops(this.float.x, this.float.y, rarity === "SSR" ? 12 : 8);
      this.spawnRing(this.float.x, this.float.y, 1.25);
    }
    if (!this.reducedMotion) this.addShake(rarity === "SSR" ? 3.8 : rarity === "SR" ? 2.6 : 1.6);
  },

  idle() {
    this.phase = "idle";
    this.float.vis = false;
    this.float.latX = 0;
    this.float.tugK = 0;
    this.surgeYank = 0;
    this.wakeTrail = [];
    this.reelHeld = false;
    this.chargePower = 0;
    this.catchFx = null;
    this.snapFx = null;
  },

  escaped() {
    if (this.float.vis) {
      this.spawnPlume(this.float.x, this.float.y, 0.85);
      this.spawnDrops(this.float.x, this.float.y, 11);
      this.spawnRing(this.float.x, this.float.y, 1.35);
    }
    this.phase = "idle";
    this.float.vis = false;
    this.wakeTrail = [];
  },

  /* 💥 张力超载直接拉爆鱼竿动画: 竿身中上段咔嚓炸裂、断梢翻滚飞入水中! */
  rodSnapped() {
    const tip = this.rodTip();
    const bx = tip.bx, by = tip.by, arch = tip.arch || 40;
    const c1x = bx + (tip.x - bx) * 0.14;
    const c1y = by - (by - tip.y) * 0.56 - arch * 0.36;
    const c2x = bx + (tip.x - bx) * 0.66;
    const c2y = Math.min(tip.y - arch * 0.52, by - (by - tip.y) * 0.94);
    const pt = (k) => {
      const a = 1 - k;
      return {
        x: a * a * a * bx + 3 * a * a * k * c1x + 3 * a * k * k * c2x + k * k * k * tip.x,
        y: a * a * a * by + 3 * a * a * k * c1y + 3 * a * k * k * c2y + k * k * k * tip.y,
      };
    };
    const kBreak = 0.50;
    const bp = pt(kBreak);
    const upperPts = [];
    for (let i = 0; i <= 10; i++) {
      const p = pt(kBreak + (1 - kBreak) * (i / 10));
      upperPts.push({ x: p.x - bp.x, y: p.y - bp.y });
    }
    const dir = (tip.x >= bx ? 1 : -1);
    this.snapFx = {
      kind: "rod",
      t: 0,
      dur: 1.45,
      kBreak,
      bx: bp.x,
      by: bp.y,
      vx: dir * 68 + (this.float.x - bp.x) * 0.42,
      vy: -135,
      rot: 0,
      vrot: dir * 6.8,
      upperPts,
      splashed: false,
      waterY: this.float.vis ? this.float.y : this.yOf(0.42),
    };
    this.spawnBurst(bp.x, bp.y, "#ffae62", 28);
    this.spawnBurst(bp.x, bp.y, "#fff3cf", 14);
    if (this.float.vis) {
      this.spawnPlume(this.float.x, this.float.y, 1.15);
      this.spawnDrops(this.float.x, this.float.y, 14);
    }
    if (!this.reducedMotion) {
      this.addShake(15);
      this.flashAlpha = 0.48;
    }
    this.phase = "idle";
    this.float.vis = false;
    this.wakeTrail = [];
    this.reelHeld = false;
  },

  /* ✂️ 张力超载直接切线动画: 鱼线半空蹦断、火花炸裂、鱼竿剧烈弹回! */
  lineSnapped() {
    const tip = this.rodTip();
    const fx = this.float.vis ? this.float.x : this.w * 0.50;
    const fy = this.float.vis ? this.float.y : this.yOf(0.42);
    const mx = (tip.x + fx) * 0.5;
    const my = (tip.y + fy) * 0.5;
    this.snapFx = {
      kind: "line",
      t: 0,
      dur: 1.05,
      tipX: tip.x,
      tipY: tip.y,
      mx,
      my,
      fx,
      fy,
    };
    this.spawnBurst(mx, my, "#fff5cc", 22);
    this.spawnBurst(mx, my, "#ff8b52", 14);
    if (this.float.vis) {
      this.spawnPlume(fx, fy, 1.05);
      this.spawnDrops(fx, fy, 12);
      this.spawnRing(fx, fy, 1.6);
    }
    if (!this.reducedMotion) {
      this.addShake(11);
      this.flashAlpha = 0.34;
    }
    this.phase = "idle";
    this.float.vis = false;
    this.wakeTrail = [];
    this.reelHeld = false;
  },

  caught(rarity, item) {
    const x = this.float.x || this.w * 0.52;
    const y = this.float.y || this.yOf(0.72);
    this.float.x = x; this.float.y = y; this.float.vis = true;
    this.wakeTrail = [];
    const big = rarity === "SSR" || rarity === "SR";
    this.spawnPlume(x, y, rarity === "SSR" ? 1.65 : big ? 1.35 : 1.1);
    this.spawnDrops(x, y, rarity === "SSR" ? 32 : 20);
    this.spawnRing(x, y, 2.5, rarity === "SSR" ? "rgba(255,228,132," : undefined);
    this.spawnRing(x, y, 1.45);
    const colors = { T: "#a8b8bc", N: "#98e89b", R: "#7ec4ff", SR: "#d5a6ff", SSR: "#ffe070" };
    this.spawnBurst(x, y, colors[rarity] || "#fff", rarity === "SSR" ? 46 : rarity === "SR" ? 30 : 18);
    this.catchFx = { item: item || null, rarity, x, y, t: 0, dur: 0.82 };
    this.phase = "catch";
    this.addShake(rarity === "SSR" ? 10 : rarity === "SR" ? 5 : 2.2);
    this.reelHeld = false;
  },

  flash() { this.bolt = null; this.boltBranches = null; this.flashAlpha = this.reducedMotion ? 0 : 0.58; },
  addShake(v) { this.shake = Math.max(this.shake, v); },

  /* ---------- 构建生态元素 ---------- */
  build() {
    const P = SCENES3[this.loc];
    this.fly = null; this.phase = "idle"; this.float.vis = false;
    this.wakeTrail = [];
    this.chargePower = 0; this.reelHeld = false; this.flashAlpha = 0;

    this.clouds = [];
    for (let i = 0; i < 4; i++) {
      this.clouds.push({ x: Math.random(), y: 0.06 + Math.random() * 0.24, s: 0.75 + Math.random() * 1.15, v: 0.003 + Math.random() * 0.005 });
    }

    this.shadows = [];
    const fishPool = typeof locFishAll === "function" ? locFishAll(this.loc) : [];
    for (let i = 0; i < 6; i++) {
      const s = {
        x: 0.12 + Math.random() * 0.76,
        nk: 0.14 + Math.random() * 0.56,
        tx: 0, tnk: 0,
        size: 0.68 + Math.random() * 0.65,
        wt: Math.random() * 2,
        wob: Math.random() * 6.28,
        facing: Math.random() < 0.5 ? -1 : 1,
        item: fishPool.length ? fishPool[Math.floor(Math.random() * fishPool.length)] : null,
      };
      s.tx = s.x; s.tnk = s.nk;
      this.shadows.push(s);
    }

    this.stars = [];
    if (P.night) {
      for (let i = 0; i < 38; i++) {
        this.stars.push({ x: Math.random(), y: Math.random() * 0.36, r: 0.6 + Math.random() * 1.3, ph: Math.random() * 6.28 });
      }
    }

    this.pads = [];
    if (P.pads) {
      const spots = [
        [0.14, 0.36, 12, true, "#f6b8c6"],
        [0.22, 0.44, 15, false, null],
        [0.09, 0.52, 17, false, null],
        [0.78, 0.32, 11, true, "#fff3e6"],
        [0.86, 0.42, 15, false, null],
        [0.72, 0.48, 13, false, null],
        [0.31, 0.28, 9.5, false, null],
      ];
      spots.forEach(([x, nk, r, flower, petal]) => {
        this.pads.push({ x, nk, r, flower, petal, ph: Math.random() * 6.28, notch: -0.6 + Math.random() * 1.2 });
      });
    }

    this.streaks = [];
    if (P.current) {
      for (let i = 0; i < 16; i++) {
        this.streaks.push({ x: Math.random(), nk: 0.08 + Math.random() * 0.68, len: 0.04 + Math.random() * 0.09, sp: 0.6 + Math.random() * 0.7 });
      }
    }

    this.glitters = [];
    for (let i = 0; i < 72; i++) {
      this.glitters.push({ dx: (Math.random() * 2 - 1), nk: 0.03 + Math.random() * 0.82, r: 0.6 + Math.random() * 1.6, ph: Math.random() * 6.28 });
    }

    this.ripples = [];
    for (let i = 0; i < 96; i++) {
      const nk = 0.03 + Math.pow(Math.random(), 1.45) * 0.90;
      this.ripples.push({
        x: Math.random(), nk, len: 0.010 + Math.random() * 0.032,
        amp: 0.5 + Math.random() * 2.2, ph: Math.random() * 6.28,
        sp: 0.35 + Math.random() * 1.1, alpha: 0.10 + Math.random() * 0.24, tone: Math.random(),
      });
    }

    this.motes = [];
    for (let i = 0; i < 24; i++) {
      this.motes.push({
        x: Math.random(), y: 0.18 + Math.random() * 0.72,
        r: 0.9 + Math.random() * 1.8, ph: Math.random() * 6.28,
        vx: (Math.random() - 0.5) * 0.012, vy: -0.004 - Math.random() * 0.008,
      });
    }

    this.shoreTufts = [];
    if (P.bank === "grass") {
      for (let i = 0; i < 58; i++) {
        const edgeBias = i < 42 ? (i % 2 === 0 ? Math.random() * 0.32 : 0.68 + Math.random() * 0.32) : Math.random();
        this.shoreTufts.push({
          x: edgeBias, height: 8 + Math.random() * 22, ph: Math.random() * 6.28,
          blades: 3 + Math.floor(Math.random() * 3), tone: Math.random(), flower: Math.random() < 0.16,
        });
      }
    }

    this.cattails = [];
    if (P.bank === "grass") {
      for (let i = 0; i < 11; i++) {
        const side = i < 6 ? 0 : 1;
        this.cattails.push({
          side, x: side ? 0.88 + Math.random() * 0.11 : 0.01 + Math.random() * 0.11,
          len: 76 + Math.random() * 88, ph: Math.random() * 6.28, hasHead: i % 3 !== 2,
        });
      }
    }

    this.buoy = (this.loc === "capetown" || this.loc === "sea") ? { x: 0.20, nk: 0.46 } : null;
    this.parts = []; this.rainDrops = []; this.birds = [];
    this.dragonfly = null;
  },

  /* ---------- 透视几何 ---------- */
  yOf(nk) { return this.horizonY + (this.h - this.horizonY) * nk; },
  scaleOf(y) {
    const nk = Math.max(0, Math.min(1, (y - this.horizonY) / Math.max(1, this.h - this.horizonY)));
    return 0.30 + nk * 0.96;
  },

  rodState() {
    const R = (typeof G !== "undefined" && G.state === "reel" && G.reel) ? G.reel : null;
    const fishStam = R ? R.fishStamina : 0;
    const humStam = R ? R.humanStamina : 1;
    const tension = R ? (R.tension || 0) : 0;
    const inZone = R ? !!R.inZone : true;
    const slipping = R ? (!inZone && (!R.guided || R.outside > R.grace)) : false;
    const surge = R ? (R.surge || 0) : 0;
    const headshake = R ? (R.headshake || 0) : 0;
    return { R, fishStam, humStam, tension, inZone, slipping, surge, headshake };
  },

  /* ---------- 第一人称居中直立鱼竿几何 (笔直朝前透视 + 随鱼左右动态满弓 + 爆竿/切线弹回!) ---------- */
  rodTip() {
    const w = this.w, h = this.h;
    const compact = w < 760;
    let bx = w * 0.515;
    let by = h * (compact ? 1.04 : 1.05);
    let tipX = w * 0.50;
    let tipY = h * (compact ? 0.34 : 0.30);
    let arch = 6; // 笔直挺立微弧

    if (this.phase === "charge") {
      // 过顶正抛蓄力: 竿身笔直向后上方微微扬起蓄能
      tipY -= this.chargePower * (compact ? 42 : 54);
      tipX += this.chargePower * 8;
      by += this.chargePower * 12;
      arch = -16 - this.chargePower * 28;
    }
    if (this.fly && this.fly.t < 0) {
      const back = Math.max(0, Math.min(1, 1 + this.fly.t / 0.20));
      const snap = Math.sin((1 - back) * Math.PI);
      tipY = tipY - this.chargePower * 48 * back + snap * 48;
      arch = (-16 - this.chargePower * 28) * back + snap * 44;
    }
    if (this.phase === "bite") {
      // 咬钩猛顿竿梢: 竿尖直朝水面狠狠下压!
      tipY += 58 + Math.sin(this.t * 30) * 9;
      by -= 14;
      arch = 72 + Math.sin(this.t * 30) * 12;
    }
    if (this.phase === "reel") {
      const { R, fishStam, humStam, tension, inZone, slipping, surge, headshake } = this.rodState();
      const rarityLoad = R ? ({ T: 0.45, N: 0.68, R: 0.85, SR: 1.04, SSR: 1.25, BOSS: 1.38 }[R.rarity] || 0.78) : 0.75;
      const load = rarityLoad * (0.42 + 0.58 * fishStam);
      const swayX = (this.float.x - w * 0.50) * 0.56;
      const pumpWave = Math.sin(this.t * 4.8);
      const yank = Math.max(surge, this.surgeYank || 0);
      const dangerVib = (!this.reducedMotion && tension > 0.68)
        ? Math.sin(this.t * 62) * (tension - 0.65) * 16
        : 0;

      // 居中稳握扬竿: 握把与纺车轮居中稳立在圆弧仪表盘正中空区，随抽竿轻微起伏
      by = h * (compact ? 1.02 : 1.055) - (inZone ? pumpWave * 7 : 0);

      if ((humStam < 0.32 || tension > 0.78) && !this.reducedMotion) {
        bx += Math.sin(this.t * 42) * (tension > 0.78 ? 3.8 : 2.6);
        by += Math.cos(this.t * 47) * (tension > 0.78 ? 3.2 : 2.4);
      }

      const pumpY = inZone
        ? -pumpWave * 14 + yank * 22 + headshake * 6.5
        : (slipping ? 26 + Math.sin(this.t * 34) * 9 + yank * 24 : Math.sin(this.t * 22) * 6 + yank * 16);
      const jitterX = !this.reducedMotion
        ? (slipping
            ? Math.cos(this.t * 37) * 7.5 + (this.surgeYankDir || 1) * yank * 12
            : headshake * (4.5 + load * 3) + (this.surgeYankDir || 1) * yank * 9)
        : 0;

      // 张力越高竿尖下压弯弓越狠，直逼爆竿极限!
      tipX = w * 0.50 + swayX + jitterX + dangerVib;
      tipY = h * (compact ? 0.25 : 0.27) + load * 36 + tension * (compact ? 64 : 84) + pumpY;
      arch = 48 + load * 44 + tension * 72 + yank * 22 + (slipping ? 18 : 0);
    }
    if (this.catchFx) {
      const k = Math.min(1, this.catchFx.t / this.catchFx.dur);
      const whip = Math.sin(Math.PI * Math.min(1, k * 1.15));
      by -= 18 * (1 - k * 0.5);
      tipY -= whip * (this.reducedMotion ? 16 : 62);
      arch = (1 - k) * 64 + whip * 22;
    }
    if (this.snapFx) {
      const sf = this.snapFx;
      const damp = Math.exp(-sf.t * 4.6);
      const osc = Math.sin(sf.t * 28) * damp;
      if (sf.kind === "line") {
        // 切线瞬间弹性剧烈向后上方弹回抖动!
        tipY -= 68 * damp + osc * 34;
        tipX += osc * 22;
        arch = -38 * damp + osc * 24;
      } else {
        // 爆竿瞬间断杆下半截骤然回弹震颤
        tipY -= 32 * damp + osc * 16;
        tipX += osc * 14;
        arch = -18 * damp + osc * 14;
      }
    }
    return { x: tipX, y: tipY, bx, by, arch };
  },

  catchPose() {
    const fx = this.catchFx;
    if (!fx) return null;
    const k = Math.min(1, fx.t / fx.dur);
    const lift = 1 - Math.pow(1 - k, 3);
    const scale = this.scaleOf(fx.y);
    const length = Math.min(this.w * 0.35, 76 + scale * 60 + 36 * lift);
    const x = fx.x + (this.w * 0.50 - fx.x) * lift * 0.55;
    const y = fx.y - lift * Math.min(this.h * 0.34, 98 + 60 * scale) * (this.reducedMotion ? 0.45 : 1);
    const angle = -0.42 + Math.sin(k * 16) * 0.24 * (1 - k);
    return {
      x, y, length, angle,
      mouthX: x + Math.cos(angle) * length * 0.40,
      mouthY: y + Math.sin(angle) * length * 0.40,
    };
  },

  /* ---------- 粒子与水柱特效 ---------- */
  spawnRing(x, y, scale, rgbaPrefix) {
    this.parts.push({ kind: "ring", x, y, r: 3, ttl: 1.15, life: 0, sp: 48 * (scale || 1), col: rgbaPrefix || "rgba(242, 250, 252," });
  },
  spawnPlume(x, y, scale = 1) {
    const sc = this.scaleOf(y) * scale;
    this.parts.push({ kind: "plume", x, y, sc, ttl: 0.48, life: 0 });
  },
  spawnDrops(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.05;
      const sp = 90 + Math.random() * 225;
      this.parts.push({
        kind: "drop", x, y, waterY: y + (Math.random() - 0.3) * 14,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        ttl: 0.72 + Math.random() * 0.24, life: 0, r: 1.5 + Math.random() * 1.8, splashed: false,
      });
    }
  },
  spawnBurst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 55 + Math.random() * 275;
      this.parts.push({
        kind: "burst", x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 85,
        ttl: 0.95 + Math.random() * 0.55, life: 0, color, r: 2 + Math.random() * 3.4, star: i % 3 === 0,
      });
    }
  },

  buildLightning() {
    const w = this.w, hy = this.horizonY;
    let x = w * (0.22 + Math.random() * 0.56), y = -4;
    this.bolt = [{ x, y }];
    this.boltBranches = [];
    while (y < hy * 0.96) {
      const ny = y + 18 + Math.random() * 24;
      const nx = x + (Math.random() - 0.5) * 44;
      this.bolt.push({ x: nx, y: ny });
      if (Math.random() < 0.42 && y > hy * 0.15) {
        const br = [{ x: nx, y: ny }];
        let bx = nx, by = ny;
        const dir = Math.random() < 0.5 ? -1 : 1;
        for (let s = 0; s < 3; s++) {
          bx += dir * (12 + Math.random() * 22);
          by += 14 + Math.random() * 18;
          br.push({ x: bx, y: by });
        }
        this.boltBranches.push(br);
      }
      x = nx; y = ny;
    }
  },

  /* ---------- 主循环 ---------- */
  frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    if (this.w && this.h) {
      if (!this.bgRect && typeof FishArt !== "undefined" && FishArt.getSceneImage?.(this.loc)) {
        this.computeLayout();
      }
      const motionScale = this.reducedMotion ? 0.22 : 1;
      this.t += dt * motionScale;
      this.update(dt * motionScale, dt);
      this.draw();
    }
  },

  update(dt, realDt) {
    const clockDt = realDt || dt;
    const w = this.w, h = this.h;
    const windMul = this.weather === "storm" ? 2.1 : this.weather === "rain" ? 1.4 : 1;

    if (this.catchFx) {
      this.catchFx.t += clockDt;
      if (Math.random() < 0.65 && !this.reducedMotion) {
        const pose = this.catchPose();
        if (pose) {
          this.parts.push({
            kind: "drop", x: pose.x + (Math.random() - 0.5) * 28, y: pose.y + 8, waterY: this.catchFx.y,
            vx: (Math.random() - 0.5) * 48, vy: 18 + Math.random() * 42, ttl: 0.5, life: 0, r: 1.6, splashed: true,
          });
        }
      }
      if (this.catchFx.t >= this.catchFx.dur) {
        this.catchFx = null;
        this.phase = "idle";
        this.float.vis = false;
      }
    }

    if (this.snapFx) {
      const sf = this.snapFx;
      sf.t += clockDt;
      if (sf.kind === "rod") {
        sf.bx += sf.vx * clockDt;
        sf.by += sf.vy * clockDt;
        sf.vy += 430 * clockDt;
        sf.rot += sf.vrot * clockDt;
        if (!sf.splashed && sf.by >= sf.waterY) {
          sf.splashed = true;
          this.spawnPlume(sf.bx, sf.waterY, 0.95);
          this.spawnDrops(sf.bx, sf.waterY, 10);
          this.spawnRing(sf.bx, sf.waterY, 1.35);
        }
      }
      if (sf.t >= sf.dur) this.snapFx = null;
    }

    this.clouds.forEach((c) => {
      c.x += c.v * windMul * dt;
      if (c.x > 1.25) c.x = -0.3;
    });

    this.motes.forEach((m) => {
      m.x = (m.x + m.vx * dt + 1) % 1;
      m.y += m.vy * dt;
      if (m.y < 0.12) { m.y = 0.88; m.x = Math.random(); }
    });

    // 水下鱼影游弋 + 趋近浮漂
    this.shadows.forEach((s, idx) => {
      s.wt -= dt;
      if (s.wt <= 0) {
        s.wt = 1.8 + Math.random() * 2.8;
        s.tx = 0.10 + Math.random() * 0.80;
        s.tnk = 0.12 + Math.random() * 0.58;
        if ((this.phase === "wait" || this.phase === "bite") && this.float.vis && idx === 0) {
          s.tx = this.float.x / w + (Math.random() - 0.5) * 0.035;
          s.tnk = Math.max(0.06, (this.float.y - this.horizonY) / Math.max(1, h - this.horizonY) + 0.03);
        }
      }
      const prevX = s.x;
      s.x += (s.tx - s.x) * Math.min(1, 1.15 * dt);
      s.nk += (s.tnk - s.nk) * Math.min(1, 0.85 * dt);
      if (Math.abs(s.x - prevX) > 0.00015) s.facing = s.x >= prevX ? 1 : -1;
      if (this.phase === "reel" && idx === 0 && this.float.vis) {
        s.tx = this.float.x / w + Math.sin(this.t * 9) * 0.015;
        s.tnk = Math.max(0.05, (this.float.y - this.horizonY) / Math.max(1, h - this.horizonY) - 0.015);
      }
    });

    // 抛竿飞行弧线与落水皇冠水柱
    if (this.fly && !this.fly.done) {
      this.fly.t += (typeof G !== "undefined" && G.paused) ? 0 : clockDt;
      if (this.fly.t >= 0) {
        const F = this.fly;
        const p = Math.min(1, F.t / F.dur);
        const point = this.castArc(F.power, { x: F.sx, y: F.sy }, { x: F.tx, y: F.ty }, p);
        this.float.x = point.x;
        this.float.y = point.y;
        F.trail.push({ x: point.x, y: point.y });
        if (F.trail.length > 11) F.trail.shift();
        if (p >= 1) {
          F.done = true;
          const isDeep = F.power >= 0.72;
          this.fly = null;
          this.float.x = F.tx; this.float.y = F.ty;
          this.float.baseX = F.tx; this.float.baseY = F.ty;
          this.float.vis = true;
          this.phase = "wait";
          this.spawnPlume(F.tx, F.ty, isDeep ? 1.25 : 0.88);
          this.spawnDrops(F.tx, F.ty, isDeep ? 16 : 11);
          this.spawnRing(F.tx, F.ty, isDeep ? 1.95 : 1.55, isDeep ? "rgba(255, 228, 138," : undefined);
          this.spawnRing(F.tx, F.ty, 0.85);
          if (isDeep) this.spawnBurst(F.tx, F.ty, "#ffe48a", 12);
          if (F.cb) F.cb();
        }
      }
    }

    // 等待/咬钩涟漪与水底气泡
    if (this.float.vis && (this.phase === "wait" || this.phase === "bite")) {
      this.ringT -= dt;
      if (this.ringT <= 0) {
        this.ringT = this.phase === "bite" ? 0.48 : 1.85;
        this.spawnRing(this.float.x, this.float.y, this.phase === "bite" ? 1.25 : 0.72);
      }
      this.bubT -= dt;
      if (this.bubT <= 0) {
        this.bubT = 1.0 + Math.random() * 1.5;
        this.parts.push({
          kind: "bub", x: this.float.x + (Math.random() - 0.5) * 28, y: this.float.y + 18,
          ttl: 2.1, life: 0, r: 1.5 + Math.random() * 1.9, ph: Math.random() * 6.28,
        });
      }
    }

    // 收线拉扯: 双向距离拔河拉锯 + 1:1 横向窜逃 + 左手摇轮曲柄与飞轮齿轮联动!
    if (this.surgeYank > 0) this.surgeYank = Math.max(0, this.surgeYank - dt * 2.5);
    if (this.phase === "reel") {
      const baseK = Math.max(0, Math.min(1, this.progress));
      const { R, inZone, slipping, surge, headshake } = this.rodState();
      const fishPos = R ? R.fishX : 0.5;

      // 双向拔河拉锯: 扬竿摇轮把鱼往岸边拽(+pumpPull)，大鱼发力/失位把鱼线往深水猛扯(-fishYank)!
      const pumpPull = inZone ? Math.max(0, Math.sin(this.t * 4.8)) * 0.075 : 0;
      const fishYank = (R ? (R.tugOffset || 0) * 0.85 + surge * 0.13 : 0) + (slipping ? 0.08 : 0);
      const wantK = Math.max(-0.06, Math.min(0.98, baseK + pumpPull - fishYank));
      this.float.tugK = (this.float.tugK || 0) + (wantK - (this.float.tugK || 0)) * Math.min(1, 9.5 * dt);
      const k = this.float.tugK;

      // 鱼在横向条偏左(<0.5)则水面落点向左猛窜，偏右(>0.5)则向右猛窜 + 摇头摆尾拉扯!
      const targetLat = (fishPos - 0.5) * w * 0.38 * (1 - Math.max(0, k) * 0.30)
        + headshake * 14
        + Math.sin(this.t * 7.6) * 9 * (1 - Math.max(0, k) * 0.25);
      this.float.latX = (this.float.latX || 0) + (targetLat - (this.float.latX || 0)) * Math.min(1, 8.2 * dt);
      const nx = Math.max(w * 0.14, Math.min(w * 0.86, this.float.baseX + (this.w * 0.50 - this.float.baseX) * Math.max(0, k) * 0.72 + this.float.latX));
      // 保持水面挣扎真鱼清晰呈现在居中圆弧仪表盘正上方的开阔水面，完全不与仪表胶囊重叠!
      const clearBottomY = Math.max(this.yOf(0.07), h - (w < 760 ? 216 : 268));
      const reelStartY = Math.min(this.float.baseY, clearBottomY - 14);
      const reelNearY = Math.min(this.yOf(0.22), clearBottomY - 4);
      const ny = Math.max(this.yOf(0.05), Math.min(clearBottomY, reelStartY + (reelNearY - reelStartY) * k));
      this.float.x = nx;
      this.float.y = ny;

      this.wakeTrail.push({ x: nx, y: ny, life: 0 });
      if (this.wakeTrail.length > 32) this.wakeTrail.shift();

      // 手摇曲柄角速度(约 1.5~2.2 圈/秒清晰圆周摇轮；压竿瞬间快摇收虚线；跑鱼时被猛拽倒转!)
      const crankVel = inZone
        ? (8.8 + Math.max(0, -Math.sin(this.t * 4.8)) * 5.4)
        : slipping
          ? -7.2
          : 3.8;
      this.crankAngle = (this.crankAngle || 0) + dt * crankVel;
      // 纺车轮飞轮线壳按 ~4.2:1 齿比高速旋转!
      this.reelSpin += dt * crankVel * 4.2;

      this.sprayT -= dt;
      if (this.sprayT <= 0) {
        this.sprayT = (surge > 0.3 || slipping) ? 0.055 : 0.085;
        this.parts.push({
          kind: "drop", x: nx + (Math.random() - 0.5) * 18, y: ny, waterY: ny + 4,
          vx: (Math.random() - 0.5) * (115 + surge * 70), vy: -65 - Math.random() * (105 + surge * 60),
          ttl: 0.48, life: 0, r: 1.6 + surge * 0.6, splashed: true,
        });
        if (Math.random() < 0.55) this.spawnRing(nx, ny, 0.72 + surge * 0.45);

        // 竿梢与渔轮在高张力/失位角力时甩出晶莹水珠与爆竿警戒火星!
        if (!this.reducedMotion) {
          const tip = this.rodTip();
          const tens = R ? (R.tension || 0) : 0;
          if (slipping || tens >= 0.72) {
            this.parts.push({
              kind: "burst", x: w * 0.49, y: this.h * (w < 760 ? 0.78 : 0.83),
              vx: (Math.random() - 0.5) * 95, vy: -35 - Math.random() * 75,
              ttl: 0.34, life: 0, color: tens >= 0.80 ? "#ff4e32" : "#ffb35c", r: 2.0 + tens * 0.8, star: tens >= 0.78,
            });
          } else if (inZone && Math.random() < 0.55) {
            this.parts.push({
              kind: "drop", x: tip.x + (Math.random() - 0.5) * 14, y: tip.y + 4, waterY: this.h + 20,
              vx: (Math.random() - 0.5) * 45, vy: -25 - Math.random() * 45, ttl: 0.42, life: 0, r: 1.3, splashed: true,
            });
          }
        }
      }

      // 史诗/传说大鱼中途翻身炸水演出
      const rarity = R ? R.rarity : "N";
      if (rarity === "SSR" || rarity === "SR") {
        this.thrashT -= dt;
        if (this.thrashT <= 0) {
          this.thrashT = rarity === "SSR" ? 1.1 + Math.random() * 0.9 : 1.6 + Math.random() * 1.2;
          this.spawnPlume(nx, ny, rarity === "SSR" ? 1.1 : 0.85);
          this.spawnDrops(nx, ny, 9);
          this.addShake(rarity === "SSR" ? 3.5 : 2.0);
        }
      }
    }
    for (let i = this.wakeTrail.length - 1; i >= 0; i--) {
      this.wakeTrail[i].life += dt;
      if (this.wakeTrail[i].life > 0.65) this.wakeTrail.splice(i, 1);
    }

    if (this.float.nibT > 0) this.float.nibT = Math.max(0, this.float.nibT - dt);

    // 粒子物理更新 (含落水二次微涟漪!)
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life += dt;
      if (p.kind === "drop" || p.kind === "burst") {
        p.vy += 490 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === "drop" && !p.splashed && p.vy > 0 && p.y >= p.waterY) {
          p.splashed = true;
          if (Math.random() < 0.45 && this.parts.length < 200) {
            this.parts.push({ kind: "ring", x: p.x, y: p.waterY, r: 1, ttl: 0.35, life: 0, sp: 16, col: "rgba(242, 250, 252," });
          }
        }
      } else if (p.kind === "ring") {
        p.r += p.sp * dt;
      } else if (p.kind === "bub") {
        p.y -= (22 + p.r * 7) * dt;
        p.x += Math.sin(this.t * 4.2 + p.ph) * 8 * dt;
      }
      if (p.life >= p.ttl) this.parts.splice(i, 1);
    }

    if (this.streaks.length) {
      this.streaks.forEach((st) => {
        st.x += (0.04 + st.nk * 0.08) * st.sp * dt;
        if (st.x > 1.12) st.x = -st.len;
      });
    }

    // 真实透视雨幕: 雨滴落在全水面激起透视涟漪
    if (this.weather === "rain" || this.weather === "storm") {
      const want = this.weather === "storm" ? 135 : 78;
      while (this.rainDrops.length < want) {
        const hitNk = 0.05 + Math.pow(Math.random(), 1.15) * 0.86;
        this.rainDrops.push({
          x: Math.random() * (w + 140) - 70,
          y: Math.random() * h,
          hitY: this.yOf(hitNk),
          nk: hitNk,
          v: 680 + Math.random() * 240,
        });
      }
      const windX = this.weather === "storm" ? 165 : 42;
      this.rainDrops.forEach((d) => {
        d.y += d.v * dt;
        d.x += windX * dt;
        if (d.y >= d.hitY) {
          if (d.x >= 0 && d.x <= w && Math.random() < 0.42 && this.parts.length < 190) {
            const sc = this.scaleOf(d.hitY);
            this.parts.push({ kind: "ring", x: d.x, y: d.hitY, r: 1.2 * sc, ttl: 0.45 + sc * 0.25, life: 0, sp: 18 * sc, col: "rgba(236, 248, 255," });
          }
          const hitNk = 0.05 + Math.pow(Math.random(), 1.15) * 0.86;
          d.hitY = this.yOf(hitNk);
          d.y = -15 - Math.random() * 90;
          d.x = Math.random() * (w + 160) - 120;
        }
      });
    } else if (this.rainDrops.length) {
      this.rainDrops.length = 0;
    }

    if (this.weather === "storm") {
      this.boltT -= dt;
      if (this.boltT <= 0) {
        this.boltT = 4 + Math.random() * 6;
        AudioFX.thunder();
        if (!this.reducedMotion) {
          this.flashAlpha = 0.72;
          this.addShake(6);
          this.buildLightning();
        }
      }
    }

    if (this.weather === "sunny") {
      this.chirpT -= dt;
      if (this.chirpT <= 0) { this.chirpT = 14 + Math.random() * 18; AudioFX.chirp(); }
      const P = SCENES3[this.loc];
      if (P.dragonfly && !this.dragonfly) this.dragonfly = { x: 0.36 + Math.random() * 0.32, y: 0.72, t: 0 };
    }
    if (this.dragonfly) {
      const f = this.dragonfly;
      f.t += dt;
      f.x += Math.sin(f.t * 2.1) * 0.065 * dt;
      f.y += Math.cos(f.t * 1.7) * 0.036 * dt;
      f.x = Math.max(0.18, Math.min(0.84, f.x));
      f.y = Math.max(0.58, Math.min(0.86, f.y));
      if (this.weather !== "sunny") this.dragonfly = null;
    }

    this.birdT -= dt;
    if (this.birdT <= 0) {
      this.birdT = 15 + Math.random() * 18;
      const by = (0.10 + Math.random() * 0.22) * this.horizonY;
      for (let i = 0; i < 4; i++) {
        this.birds.push({ x: -30 - i * 24, y: by + Math.abs(i - 1.5) * 7, v: 44 + Math.random() * 18, ph: Math.random() * 6.28 });
      }
    }
    this.birds.forEach((b) => { b.x += b.v * dt; });
    this.birds = this.birds.filter((b) => b.x < w + 40);

    if (SCENES3[this.loc].jumps && this.weather !== "storm") {
      this.jumpT -= dt;
      if (this.jumpT <= 0) {
        this.jumpT = 7 + Math.random() * 10;
        const jx = w * (0.16 + Math.random() * 0.68), jy = this.yOf(0.22 + Math.random() * 0.28);
        this.spawnPlume(jx, jy, 0.72);
        this.spawnDrops(jx, jy, 8);
        this.spawnRing(jx, jy, 1.2);
      }
    }

    if (this.shake > 0) this.shake = Math.max(0, this.shake - 26 * dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - 3.2 * dt);
  },

  /* ---------- 主渲染管线 ---------- */
  draw() {
    const ctx = this.ctx, w = this.w, h = this.h, P = SCENES3[this.loc];
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.save();

    const swayA = this.reducedMotion ? 0 : this.phase === "reel" ? 1.2 : 2.0;
    const shake = this.reducedMotion ? 0 : this.shake;
    const sway = Math.sin(this.t * 0.48) * swayA + (shake ? (Math.random() - 0.5) * shake : 0);
    const swayY = Math.cos(this.t * 0.40) * swayA * 0.65 + (shake ? (Math.random() - 0.5) * shake : 0);
    ctx.translate(sway, swayY);

    /* 1. 手绘远景天空 + 实时液态折射波纹水体底图 */
    this.drawBackdropAndRefraction(ctx, P);

    /* 2. 天空动态生态: 星辰 / 丁达尔光束 / 浮云 / 飞鸟 / 灯塔旋转光柱 */
    this.drawSkyAtmosphere(ctx, P);

    /* 3. 动态水面层: 透视涟漪 / 溪流丝带 / 碎金光路 / 海港白浪 */
    this.drawWaterSurface(ctx, P);

    /* 4. 水下生态鱼影 (预烘焙零滤镜剪影游弋) */
    this.drawUnderwaterShadows(ctx);

    /* 5. 水面睡莲与荷花 / 航标浮筒 */
    this.drawSurfaceProps(ctx);

    /* 6. 蓄力抛物线瞄准预览 */
    this.drawCastPreview(ctx);

    /* 7. 搏鱼破浪尾迹 + 水面半潜挣扎真鱼 + 钓线切水雾 + 立漂 + 水柱粒子 */
    this.drawWakeTrail(ctx);
    this.drawStrugglingFish(ctx);
    this.drawLineAndFloat(ctx);
    this.drawParticles(ctx);

    /* 8. 天气氛围特效: 雨丝 / 柔边体积山雾 / 暴风雨分叉闪电 / 晴空萤火浮尘 */
    this.drawWeatherAndMotes(ctx, P);

    /* 9. 近景蜻蜓 + 岸线草木芦苇 / 木质海港栈桥与马灯 */
    this.drawDragonfly(ctx);
    this.drawForeground(ctx, P);

    /* 10. 跃水起鱼高光演出 */
    this.drawCatchFx(ctx);

    /* 11. 第一人称匠心精绘鱼竿、纺车轮与双手 */
    this.drawRod(ctx);

    ctx.restore();

    /* 12. 柔和电影暗角 (复用预缓存渐变) */
    if (this._vignetteGrad) {
      ctx.fillStyle = this._vignetteGrad;
      ctx.fillRect(0, 0, w, h);
    }
  },

  /* ---------- 实时液态波纹折射渲染 (1:1 预缩放切片高速渲染) ---------- */
  drawBackdropAndRefraction(ctx, P) {
    const w = this.w, h = this.h, hy = this.horizonY;
    if (!this.bgRect || !this.bgRect.im) {
      const sky = ctx.createLinearGradient(0, 0, 0, hy);
      sky.addColorStop(0, P.sky[0]); sky.addColorStop(0.55, P.sky[1]); sky.addColorStop(1, P.sky[2]);
      ctx.fillStyle = sky;
      ctx.fillRect(-18, -18, w + 36, hy + 22);
      const water = ctx.createLinearGradient(0, hy, 0, h);
      water.addColorStop(0, P.waterTop); water.addColorStop(1, P.waterBot);
      ctx.fillStyle = water;
      ctx.fillRect(-18, hy, w + 36, h - hy + 18);
      return;
    }

    const { im, bgCanvas, iw, ih, sc, dx, dy, dw, dh } = this.bgRect;
    const src = bgCanvas || im;
    if (this.reducedMotion) {
      ctx.drawImage(src, dx, dy, dw, dh);
      return;
    }

    // 1) 岸线以上天空与远山直接按 1:1 源矩形高速绘制(省去 clip() 开销!)
    const skyBottom = Math.min(dh, Math.max(1, Math.ceil(hy + 2 - dy)));
    if (bgCanvas) {
      ctx.drawImage(bgCanvas, 0, 0, dw, skyBottom, dx, dy, dw, skyBottom);
    } else {
      ctx.drawImage(im, 0, 0, iw, skyBottom / sc, dx, dy, dw, skyBottom);
    }

    // 2) 水面以下按透视梯度切分为 28 条 1:1 水平扫描带，倒影丝滑荡漾且零重采样开销!
    const bands = 28;
    const waterH = (h + 16) - hy;
    const chop = this.weather === "storm" ? 2.2 : this.weather === "rain" ? 1.4 : (this.loc === "shimanto" || this.loc === "river") ? 1.2 : 1.0;

    for (let i = 0; i < bands; i++) {
      const k0 = Math.pow(i / bands, 1.28);
      const k1 = Math.pow((i + 1) / bands, 1.28);
      const y0 = hy + k0 * waterH;
      const y1 = hy + k1 * waterH;
      const nk = ((y0 + y1) * 0.5 - hy) / Math.max(1, waterH);

      const amp = (0.7 + nk * 4.8) * chop;
      const shiftX = Math.sin(nk * 36 - this.t * 2.2) * amp + Math.sin(nk * 70 + this.t * 1.55) * amp * 0.35;
      const rippleY = Math.cos(nk * 42 - this.t * 2.0) * (0.4 + nk * 2.0) * chop;
      const bandH = (y1 - y0) + 1.0;

      if (bgCanvas) {
        const y0i = Math.floor(y0);
        const y1i = Math.ceil(y1);
        const dstH = Math.max(1, y1i - y0i);
        let sy0 = Math.round(y0i + rippleY - dy);
        if (sy0 < 0) sy0 = 0;
        if (sy0 + dstH > dh) sy0 = Math.max(0, dh - dstH);
        const srcH = Math.max(1, Math.min(dh - sy0, dstH));
        ctx.drawImage(bgCanvas, 0, sy0, dw, srcH, Math.round(dx + shiftX * 2) * 0.5, y0i, dw, dstH);
      } else {
        let sy0 = (y0 + rippleY - dy) / sc;
        let sh = (y1 - y0) / sc;
        if (sy0 < 0) sy0 = 0;
        if (sy0 + sh > ih) sy0 = Math.max(0, ih - sh);
        sh = Math.max(0.5, Math.min(ih - sy0, sh));
        ctx.drawImage(im, 0, sy0, iw, sh, dx + shiftX, y0 - 0.5, dw, bandH);
      }
    }
  },

  drawSkyAtmosphere(ctx, P) {
    const w = this.w, hy = this.horizonY;

    if (P.night && this.weather !== "storm") {
      this.stars.forEach((st) => {
        ctx.globalAlpha = 0.22 + 0.68 * Math.abs(Math.sin(this.t * 0.75 + st.ph));
        ctx.fillStyle = "#fff8e8";
        ctx.beginPath(); ctx.arc(st.x * w, st.y * hy, st.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    if (P.sunbeams && this.weather === "sunny") {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const sx = P.celestial.x * w, sy = P.celestial.y * hy * 0.62;
      for (let i = 0; i < 3; i++) {
        const spread = (i - 1) * w * 0.16 + Math.sin(this.t * 0.22 + i) * 18;
        const beam = ctx.createLinearGradient(sx, sy, sx + spread - w * 0.18, this.h * 0.88);
        beam.addColorStop(0, "rgba(255,240,200,0)");
        beam.addColorStop(0.18, this.loc === "pond" ? "rgba(255,222,162,.095)" : "rgba(235,252,240,.085)");
        beam.addColorStop(0.68, "rgba(255,240,200,.025)");
        beam.addColorStop(1, "rgba(255,240,200,0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy);
        ctx.lineTo(sx + 8, sy);
        ctx.lineTo(sx + spread + 95, this.h * 0.90);
        ctx.lineTo(sx + spread - 105, this.h * 0.90);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    this.clouds.forEach((c) => {
      const ccx = c.x * w, ccy = c.y * hy, s = c.s;
      ctx.fillStyle = this.weather === "storm"
        ? "rgba(38,44,68,.42)"
        : P.night
          ? "rgba(120,115,165,.14)"
          : "rgba(255,252,244,.22)";
      ctx.beginPath();
      ctx.ellipse(ccx, ccy, 52 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(ccx + 32 * s, ccy + 4 * s, 34 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(ccx - 34 * s, ccy + 4 * s, 30 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    if (this.loc === "sea") {
      const { x: lx, y: ly } = this.lighthouseBeaconPos();
      const sweep = Math.sin(this.t * 0.55);
      const beamAlpha = this.reducedMotion ? 0.22 : 0.14 + 0.16 * Math.abs(sweep);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const reachX = lx + 260 + sweep * 220;
      const reachY = hy * 0.52 + sweep * 28;
      const cone = ctx.createLinearGradient(lx, ly, reachX, reachY);
      cone.addColorStop(0, `rgba(255, 224, 148, ${(beamAlpha * 1.6).toFixed(3)})`);
      cone.addColorStop(0.45, `rgba(255, 206, 120, ${(beamAlpha * 0.55).toFixed(3)})`);
      cone.addColorStop(1, "rgba(255, 206, 120, 0)");
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(reachX, reachY - 38);
      ctx.lineTo(reachX, reachY + 42);
      ctx.closePath();
      ctx.fill();

      const halo = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26);
      halo.addColorStop(0, "rgba(255, 244, 195, 0.92)");
      halo.addColorStop(0.35, "rgba(255, 202, 108, 0.38)");
      halo.addColorStop(1, "rgba(255, 190, 90, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(lx, ly, 26, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = P.night ? "rgba(225,228,245,.58)" : "rgba(42,58,68,.55)";
    ctx.lineWidth = 1.5;
    this.birds.forEach((b) => {
      const flap = Math.sin(this.t * 8.5 + b.ph) * 3.5;
      ctx.beginPath();
      ctx.moveTo(b.x - 6, b.y - flap);
      ctx.quadraticCurveTo(b.x - 2, b.y + 2, b.x, b.y);
      ctx.quadraticCurveTo(b.x + 2, b.y + 2, b.x + 6, b.y - flap);
      ctx.stroke();
    });
  },

  lighthouseBeaconPos() {
    if (this.bgRect) {
      return {
        x: this.bgRect.dx + this.bgRect.dw * 0.187,
        y: this.bgRect.dy + this.bgRect.dh * 0.316,
      };
    }
    return { x: this.w * 0.18, y: this.horizonY * 0.66 };
  },

  drawWaterSurface(ctx, P) {
    const w = this.w, h = this.h, hy = this.horizonY;
    const weatherScale = this.weather === "storm" ? 1.85 : this.weather === "rain" ? 1.35 : this.weather === "fog" ? 0.7 : 1;

    if (this._deepTintGrad) {
      ctx.fillStyle = this._deepTintGrad;
      ctx.fillRect(-14, hy, w + 28, h - hy + 14);
    }

    if (this.streaks.length) {
      ctx.strokeStyle = "rgba(235, 255, 250, 0.18)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < this.streaks.length; i++) {
        const st = this.streaks[i];
        const y = this.yOf(st.nk);
        const sc = this.scaleOf(y);
        const len = st.len * w * sc * 0.65;
        const x = st.x * w;
        ctx.moveTo(x - len * 0.5, y);
        ctx.bezierCurveTo(x - len * 0.15, y - 1.5 * sc, x + len * 0.15, y + 1.5 * sc, x + len * 0.5, y);
      }
      ctx.stroke();
    }

    // Batched ripple rendering: 3 grouped stroke passes instead of 96 separate stroke() calls!
    const drift = (this.loc === "shimanto" || this.loc === "river") ? 0.015 : (this.loc === "capetown" || this.loc === "hawaii" || this.loc === "sea") ? 0.006 : 0.003;
    const fogMul = this.weather === "fog" ? 0.55 : 1;
    const buckets = [
      { col: "rgba(8, 28, 38, 0.48)", alpha: 0.22 * fogMul, lw: 0.95 },
      { col: P.night ? "#9db8e8" : "#d8f2ea", alpha: 0.20 * fogMul, lw: 1.05 },
      { col: P.night ? "#dce8ff" : "#fff4d6", alpha: 0.26 * fogMul, lw: 1.15 },
    ];
    for (let bIdx = 0; bIdx < 3; bIdx++) {
      const bk = buckets[bIdx];
      ctx.globalAlpha = bk.alpha;
      ctx.strokeStyle = bk.col;
      ctx.lineWidth = bk.lw;
      ctx.beginPath();
      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i];
        const rBucket = r.tone > 0.72 ? 2 : r.tone < 0.25 ? 0 : 1;
        if (rBucket !== bIdx) continue;
        const x = ((r.x + this.t * r.sp * drift) % 1) * w;
        const baseY = this.yOf(r.nk);
        const sc = this.scaleOf(baseY);
        const phase = this.t * (0.9 + r.nk * 1.6) + r.ph;
        const y = baseY + Math.sin(phase) * r.amp * sc * weatherScale;
        const len = Math.max(3, r.len * w * (0.45 + r.nk * 1.9));
        const crest = Math.sin(phase * 0.8) * (0.5 + r.nk * 1.8) * weatherScale;
        ctx.moveTo(x - len * 0.5, y + crest * 0.4);
        ctx.quadraticCurveTo(x, y - crest, x + len * 0.5, y + crest * 0.35);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (this.weather !== "fog" && this.weather !== "storm") {
      const cx = P.celestial.x * w;
      ctx.fillStyle = P.night ? "#e2eeff" : "#fff3c8";
      ctx.globalAlpha = P.night ? 0.38 : 0.46;
      ctx.beginPath();
      const sparkles = [];
      for (let i = 0; i < this.glitters.length; i++) {
        const g = this.glitters[i];
        const tw = Math.sin(this.t * (1.6 + g.nk) + g.ph);
        if (tw < 0.22) continue;
        const ry = this.yOf(g.nk);
        const sc = this.scaleOf(ry);
        const spread = 16 + g.nk * 155;
        const gx = cx + g.dx * spread + Math.sin(this.t * 1.3 + g.ph) * 4 * sc;
        ctx.moveTo(gx + g.r * sc * 2.4 * tw, ry);
        ctx.ellipse(gx, ry, g.r * sc * 2.4 * tw, Math.max(0.6, g.r * sc * 0.5 * tw), 0, 0, Math.PI * 2);
        if (tw > 0.86) sparkles.push({ gx, ry, sc });
      }
      ctx.fill();

      if (sparkles.length) {
        ctx.strokeStyle = P.night ? "rgba(230,242,255,.65)" : "rgba(255,248,218,.72)";
        ctx.lineWidth = 0.85;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        for (let i = 0; i < sparkles.length; i++) {
          const sp = sparkles[i];
          ctx.moveTo(sp.gx - 5 * sp.sc, sp.ry); ctx.lineTo(sp.gx + 5 * sp.sc, sp.ry);
          ctx.moveTo(sp.gx, sp.ry - 2.2 * sp.sc); ctx.lineTo(sp.gx, sp.ry + 2.2 * sp.sc);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    if (this.loc === "sea" || this.loc === "capetown" || this.loc === "hawaii") {
      const foamMul = this.weather === "storm" ? 1.8 : 1;
      ctx.fillStyle = "#e8f2ff";
      ctx.globalAlpha = 0.16 * foamMul;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const nk = 0.36 + i * 0.055;
        const baseY = this.yOf(nk);
        const sc = this.scaleOf(baseY);
        const y = baseY + Math.sin(this.t * 1.6 + i * 2.1) * 3 * sc * foamMul;
        const x = ((this.t * (0.025 + nk * 0.035) * foamMul + i * 0.193) % 1) * w;
        const rx = (12 + (i % 3) * 6) * sc;
        ctx.moveTo(x + rx, y);
        ctx.ellipse(x, y, rx, 1.4 * sc, -0.03, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  },

  drawUnderwaterShadows(ctx) {
    const w = this.w;
    for (let idx = 0; idx < this.shadows.length; idx++) {
      const s = this.shadows[idx];
      const y = this.yOf(s.nk);
      const sc = this.scaleOf(y);
      const active = idx === 0 && (this.phase === "wait" || this.phase === "bite" || this.phase === "reel");
      const targetItem = active && typeof G !== "undefined" && G.target ? G.target : null;
      const isBossTarget = !!(targetItem && targetItem.boss);
      const isUncaughtFish = !!(targetItem && targetItem.rarity !== "T" && typeof S !== "undefined" && !(S.fish?.[targetItem.id]?.n > 0));
      const drawItem = targetItem || s.item;

      ctx.save();
      ctx.translate(s.x * w, y);
      ctx.scale(1, 0.58);
      ctx.rotate(Math.sin(this.t * 2.2 + s.wob) * 0.06);

      // 致敬《挑战世界篇》经典提示: 未收录鱼种泛金色水影，悬赏红鱼 BOSS 泛赤红金芒巨影!
      if (active && (isBossTarget || isUncaughtFish)) {
        const auraR = (isBossTarget ? 42 : 30) * sc;
        const ag = ctx.createRadialGradient(0, 0, 2, 0, 0, auraR);
        if (isBossTarget) {
          ag.addColorStop(0, "rgba(255, 92, 68, 0.52)");
          ag.addColorStop(1, "rgba(255, 180, 72, 0)");
        } else {
          ag.addColorStop(0, "rgba(255, 224, 102, 0.44)");
          ag.addColorStop(1, "rgba(255, 210, 82, 0)");
        }
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.arc(0, 0, auraR, 0, Math.PI * 2); ctx.fill();
      }

      if (drawItem && typeof FishArt !== "undefined" && FishArt.drawShadow) {
        const tone = isBossTarget ? "boss" : isUncaughtFish ? "gold" : "dark";
        FishArt.drawShadow(
          ctx, drawItem, 0, 0,
          Math.max(20, (active ? (isBossTarget ? 68 : 52) : 38) * s.size * sc),
          this.t * (active ? 3.2 : 1.9) + s.wob,
          { facing: s.facing, alpha: active ? (isBossTarget ? 0.68 : 0.54) : 0.26, tone }
        );
      } else {
        const rx = 18 * s.size * sc;
        ctx.fillStyle = active ? "rgba(6,22,32,.42)" : "rgba(8,28,38,.25)";
        ctx.beginPath(); ctx.ellipse(0, 0, rx, rx * 0.36, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  },

  drawSurfaceProps(ctx) {
    const w = this.w;

    if (this.buoy) {
      const byy = this.yOf(this.buoy.nk) + Math.sin(this.t * 1.7) * 2.6;
      const sc = this.scaleOf(byy);
      const bx = this.buoy.x * w;
      const tilt = Math.sin(this.t * 1.4) * 0.10;
      ctx.save();
      ctx.translate(bx, byy);
      ctx.rotate(tilt);
      ctx.strokeStyle = "rgba(210,230,255,.3)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, 2 * sc, 11 * sc, 3 * sc, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#b83b32";
      ctx.beginPath();
      ctx.moveTo(-7 * sc, 1 * sc); ctx.lineTo(7 * sc, 1 * sc);
      ctx.lineTo(4 * sc, -9 * sc); ctx.lineTo(-4 * sc, -9 * sc); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#d9d8d2"; ctx.lineWidth = 1.2 * sc;
      ctx.beginPath(); ctx.moveTo(-2.5 * sc, -9 * sc); ctx.lineTo(0, -16 * sc); ctx.lineTo(2.5 * sc, -9 * sc); ctx.stroke();
      const blink = Math.sin(this.t * 3.4) > 0.2;
      if (blink) {
        const g = ctx.createRadialGradient(0, -17 * sc, 0, 0, -17 * sc, 11 * sc);
        g.addColorStop(0, "rgba(255,110,85,.95)"); g.addColorStop(1, "rgba(255,90,70,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, -17 * sc, 11 * sc, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    this.pads.forEach((pd) => {
      const y = this.yOf(pd.nk) + Math.sin(this.t * 0.9 + pd.ph) * 1.4;
      const sc = this.scaleOf(y);
      const rx = pd.r * sc * 1.35, ry = rx * 0.38;
      const px = pd.x * w;

      ctx.save();
      ctx.translate(px, y);
      ctx.fillStyle = "rgba(8, 28, 22, 0.32)";
      ctx.beginPath(); ctx.ellipse(1, 2.2 * sc, rx * 1.02, ry * 1.05, 0, 0, Math.PI * 2); ctx.fill();

      const leafGrad = ctx.createRadialGradient(-rx * 0.2, -ry * 0.2, 1, 0, 0, rx);
      leafGrad.addColorStop(0, "#5e8f58");
      leafGrad.addColorStop(0.7, "#3a6942");
      leafGrad.addColorStop(1, "#264b31");
      ctx.fillStyle = leafGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.ellipse(0, 0, rx, ry, 0, pd.notch + 0.24, pd.notch + Math.PI * 2 - 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(198, 226, 175, 0.32)";
      ctx.lineWidth = 0.85;
      ctx.stroke();

      ctx.fillStyle = "rgba(235, 252, 245, 0.72)";
      ctx.beginPath(); ctx.ellipse(-rx * 0.28, -ry * 0.12, 1.8 * sc, 1.1 * sc, 0, 0, Math.PI * 2); ctx.fill();

      if (pd.flower) {
        const fx = rx * 0.25, fy = -ry * 0.55;
        const petals = [[-0.5, 0.85], [-0.22, 1.0], [0.22, 1.0], [0.5, 0.85], [0, 1.08]];
        petals.forEach(([ang, ht]) => {
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(ang);
          ctx.fillStyle = pd.petal;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(-4 * sc, -6 * sc * ht, 0, -11 * sc * ht);
          ctx.quadraticCurveTo(4 * sc, -6 * sc * ht, 0, 0);
          ctx.fill();
          ctx.restore();
        });
        ctx.fillStyle = "#f5d36c";
        ctx.beginPath(); ctx.arc(fx, fy - 3 * sc, 2.1 * sc, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });
  },

  drawCastPreview(ctx) {
    if (this.phase !== "charge" || this.chargePower <= 0.06) return;
    const p = this.chargePower;
    const { x: ax, y: ay } = this.landing(p);
    const tip = this.rodTip();
    const isDeep = p >= 0.72;
    const pulse = 1 + Math.sin(this.t * 8) * 0.10;
    const col = isDeep ? "#ffe07d" : "#dff5ff";

    ctx.save();
    ctx.globalAlpha = 0.52 + p * 0.34;
    ctx.strokeStyle = col;
    ctx.lineWidth = isDeep ? 2.0 : 1.4;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    for (let i = 1; i <= 22; i++) {
      const pt = this.castArc(p, tip, { x: ax, y: ay }, i / 22);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath(); ctx.ellipse(ax, ay, 16 * pulse, 5.2 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    if (isDeep) {
      ctx.globalAlpha *= 0.65;
      ctx.beginPath(); ctx.ellipse(ax, ay, 27 * pulse, 8.6 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(ax, ay, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  /* ---------- 搏鱼横向破浪 V 字白沫尾迹 ---------- */
  drawWakeTrail(ctx) {
    if (this.wakeTrail.length < 2) return;
    ctx.save();
    for (let i = 1; i < this.wakeTrail.length; i++) {
      const a = this.wakeTrail[i - 1], b = this.wakeTrail[i];
      const k = i / this.wakeTrail.length;
      const spread = (1 - k) * 18 + 3;
      ctx.strokeStyle = `rgba(235, 250, 255, ${(k * 0.42).toFixed(3)})`;
      ctx.lineWidth = 1.6 * k + 0.6;
      ctx.beginPath();
      ctx.moveTo(a.x - spread, a.y + spread * 0.22);
      ctx.lineTo(b.x - spread * 0.6, b.y + spread * 0.14);
      ctx.moveTo(a.x + spread, a.y + spread * 0.22);
      ctx.lineTo(b.x + spread * 0.6, b.y + spread * 0.14);
      ctx.stroke();
    }
    ctx.restore();
  },

  /* ---------- 水面半潜挣扎真鱼与翻滚水花 (直观呈现鱼的拉拉扯扯!) ---------- */
  drawStrugglingFish(ctx) {
    if (this.phase !== "reel" || this.catchFx || !this.float.vis) return;
    const item = (typeof G !== "undefined" && G && G.target) ? G.target : null;
    if (!item || typeof FishArt === "undefined" || !FishArt.draw) return;

    const { R, inZone, slipping, surge, fishStam, headshake } = this.rodState();
    const s = this.scaleOf(this.float.y);
    const dir = R ? (R.fishDir || 1) : 1;
    const rarityMul = { T: 0.78, N: 0.90, R: 1.04, SR: 1.20, SSR: 1.38 }[item.rarity] || 1;
    const fishLen = Math.max(34, (48 + 44 * s) * rarityMul);

    // 挣扎鱼位于浮漂后下方水层，随发力猛拽与摇头剧烈摆动!
    const fx = this.float.x + dir * (12 + surge * 10) * s + headshake * 6 * s;
    const fy = this.float.y + (6 + (1 - surge) * 3) * s;

    ctx.save();
    // 1) 水面透视暗影(柔和融水，不画生硬深色椭圆底板)
    const shadowGrad = ctx.createRadialGradient(fx, fy + 4 * s, 2, fx, fy + 4 * s, fishLen * 0.55);
    shadowGrad.addColorStop(0, "rgba(8, 28, 32, 0.36)");
    shadowGrad.addColorStop(1, "rgba(8, 28, 32, 0)");
    ctx.save();
    ctx.translate(fx, fy + 4 * s);
    ctx.scale(1, 0.30);
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, fishLen * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2) 半潜挣扎真鱼本体: 仅裁剪露出水面及浅表水层部分，逃窜时朝外猛拽，抽竿时被拽回!
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx - fishLen, fy - fishLen * 0.8, fishLen * 2, fishLen * 0.92);
    ctx.clip();
    ctx.translate(fx, fy + 2 * s);
    const pumpTurn = inZone ? Math.max(0, Math.sin(this.t * 4.8)) * 0.35 : 0;
    const exhaustedRoll = fishStam < 0.22 ? (1 - fishStam / 0.22) * 0.30 : 0;
    if (item.rarity === "T") {
      ctx.rotate(Math.sin(this.t * 4) * 0.18);
      ctx.globalAlpha = 0.78;
      FishArt.draw(ctx, item, 0, 0, fishLen * 0.80, this.t * 4, { swim: false });
    } else {
      const faceSign = dir >= 0 ? -1 : 1;
      ctx.scale(faceSign, 0.74 + exhaustedRoll * 0.16);
      const struggleAngle = -0.14 + pumpTurn * 0.42 + Math.sin(this.t * (18 + surge * 14)) * (0.14 + surge * 0.12) - exhaustedRoll;
      ctx.rotate(struggleAngle);
      ctx.globalAlpha = 0.88;
      const swimPhase = this.t * (fishStam < 0.22 ? 10 : 21 + surge * 16 + (slipping ? 8 : 0));
      const swimAmp = fishStam < 0.22 ? 0.06 : (0.13 + surge * 0.075 + (slipping ? 0.04 : 0));
      FishArt.draw(ctx, item, 0, 0, fishLen, swimPhase, { swim: true, swimAmp });
    }
    ctx.restore();

    // 3) 贴合水面透视平面的水平椭圆涟漪与白沫浪花 (绝不竖直画圆!)
    const boil = 0.72 + surge * 0.55 + (slipping ? 0.30 : 0);
    ctx.strokeStyle = `rgba(240, 252, 255, ${(0.55 + surge * 0.28).toFixed(3)})`;
    ctx.lineWidth = (1.4 + surge * 0.9) * s;
    for (let b = 0; b < 2; b++) {
      const ph = (this.t * 4.2 + b * 1.7) % (Math.PI * 2);
      const rx = fishLen * (0.38 + b * 0.18) * (0.92 + 0.12 * Math.sin(ph)) * boil;
      const ry = rx * 0.26;
      ctx.beginPath();
      ctx.ellipse(fx, fy + 3 * s, rx, ry, 0, ph, ph + Math.PI * 1.3);
      ctx.stroke();
    }

    // 4) 鱼身入水交界处的横向翻滚白沫水花带 + 甩尾飞沫
    ctx.fillStyle = `rgba(242, 252, 255, ${(0.52 + surge * 0.30).toFixed(3)})`;
    for (let fIdx = -2; fIdx <= 2; fIdx++) {
      const bx = fx + fIdx * fishLen * 0.13 + Math.sin(this.t * 19 + fIdx * 1.9) * 3 * s;
      const by = fy + (3.5 + Math.cos(this.t * 17 + fIdx) * 1.5) * s;
      const br = (4.2 + (2 - Math.abs(fIdx)) * 2.0 + surge * 3.2) * s;
      ctx.beginPath();
      ctx.ellipse(bx, by, br * 1.35, br * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const tailX = fx - dir * fishLen * 0.36;
    const tailSplash = Math.abs(Math.sin(this.t * 22));
    ctx.fillStyle = `rgba(245, 253, 255, ${(0.50 + tailSplash * 0.38).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(tailX, fy - 1 * s, (7 + surge * 9) * s, (3.2 + tailSplash * 4.5) * s, dir * -0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  /* ---------- 钓线与中式立漂 ---------- */
  drawLineAndFloat(ctx) {
    const tip = this.rodTip();
    const caught = this.catchPose();
    const showFloat = !caught && (this.float.vis || (this.fly && this.fly.t >= 0));
    const s = this.phase === "fly" ? Math.max(0.6, this.scaleOf(this.float.y)) : this.scaleOf(this.float.y);
    const { R, slipping, surge, headshake } = this.rodState();
    const fx = this.float.x + (this.phase === "reel" ? (Math.sin(this.t * 24) * 2.8 + headshake * 4.5) * s : 0);

    const nibDip = this.float.nibT > 0 && !this.fly ? Math.sin(Math.min(1, this.float.nibT / 0.58) * Math.PI) * 6.5 * s : 0;
    const dip = this.phase === "bite"
      ? (11 + Math.sin(this.t * 22) * 2.8) * s
      : this.phase === "reel"
        ? (8.5 + surge * 5.5) * s
        : this.phase === "wait"
          ? Math.sin(this.t * 2.1) * 1.6 * s
          : 0;
    const fy = this.float.y + dip + nibDip;

    if (this.fly && this.fly.trail?.length > 1) {
      ctx.save();
      for (let i = 1; i < this.fly.trail.length; i++) {
        const a = this.fly.trail[i - 1], b = this.fly.trail[i];
        ctx.strokeStyle = `rgba(255, 244, 196, ${(i / this.fly.trail.length * 0.5).toFixed(3)})`;
        ctx.lineWidth = 2.4 * (i / this.fly.trail.length);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.restore();
    }

    const end = caught
      ? { x: caught.mouthX, y: caught.mouthY }
      : showFloat
        ? { x: fx, y: fy + 2 * s }
        : null;

    if (end) {
      // 搏鱼全程(含轻松拖动模式!)鱼线均处于紧绷高频震颤拉扯态!
      const tight = caught || this.phase === "bite" || this.phase === "reel";
      const sag = tight ? (slipping ? 0.3 : 1.0) : this.phase === "fly" ? 7 : 15;
      const vibAmp = this.phase === "reel" ? (1.8 + surge * 2.8 + (slipping ? 1.8 : 0)) : 1.5;
      const vib = tight && !this.reducedMotion ? Math.sin(this.t * 52) * vibAmp : 0;
      const mx = (tip.x + end.x) * 0.5 + vib, my = (tip.y + end.y) * 0.5 + sag;

      // 水下子线直连挣扎中的鱼嘴
      if (this.phase === "reel" && !caught) {
        const dir = R ? (R.fishDir || 1) : 1;
        ctx.save();
        ctx.strokeStyle = "rgba(220, 248, 245, 0.58)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(this.float.x + dir * (10 + surge * 8) * s, this.float.y + 7 * s);
        ctx.stroke();
        ctx.restore();
      }

      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(mx, my, end.x, end.y);
      ctx.strokeStyle = "rgba(12, 26, 30, 0.44)";
      ctx.lineWidth = 2.3;
      ctx.stroke();

      const tens = R ? (R.tension || 0) : 0;
      ctx.strokeStyle = tens >= 0.78
        ? "rgba(255, 86, 62, 0.98)"
        : slipping || tens >= 0.58
          ? "rgba(255, 176, 118, 0.95)"
          : tight
            ? "rgba(255, 250, 222, 0.94)"
            : "rgba(232, 246, 242, 0.82)";
      ctx.lineWidth = tens >= 0.78 ? 1.85 : tight ? 1.35 : 0.9;
      ctx.stroke();

      // 紧绷鱼线切开水面激起斜向水雾白线!
      if (this.phase === "reel" && !this.reducedMotion) {
        ctx.save();
        ctx.strokeStyle = `rgba(238, 252, 255, ${(0.46 + surge * 0.28).toFixed(3)})`;
        ctx.lineWidth = 2.8 + surge * 1.4;
        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(end.x + (tip.x - end.x) * 0.12, end.y + (tip.y - end.y) * 0.12);
        ctx.stroke();
        ctx.restore();
      }
    } else if (this.snapFx && this.snapFx.kind === "line") {
      // ✂️ 切线瞬间: 两条断线卷曲回弹甩飞 + 断点迸发金白火花!
      const sf = this.snapFx;
      const k = Math.min(1, sf.t / sf.dur);
      const a = Math.max(0, 1 - k * 1.15);
      const curl = Math.sin(sf.t * 36) * 18 * (1 - k);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 244, 212, ${(0.92 * a).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      // 上段断线弹回竿梢
      const upEndX = sf.mx + (tip.x - sf.mx) * Math.min(1, k * 1.55);
      const upEndY = sf.my + (tip.y - sf.my) * Math.min(1, k * 1.55);
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + upEndX) * 0.5 + curl, (tip.y + upEndY) * 0.5 - Math.abs(curl) * 0.5, upEndX, upEndY);
      ctx.stroke();
      // 下段断线甩回水面
      const loEndX = sf.mx + (sf.fx - sf.mx) * Math.min(1, k * 1.4);
      const loEndY = sf.my + (sf.fy - sf.my) * Math.min(1, k * 1.4);
      ctx.beginPath();
      ctx.moveTo(sf.fx, sf.fy);
      ctx.quadraticCurveTo((sf.fx + loEndX) * 0.5 - curl, (sf.fy + loEndY) * 0.5 + 14 * k, loEndX, loEndY);
      ctx.stroke();
      if (k < 0.35) {
        const sp = 1 - k / 0.35;
        ctx.fillStyle = `rgba(255, 240, 192, ${sp.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sf.mx, sf.my, 12 * sp, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (!(this.snapFx && this.snapFx.kind === "rod")) {
      const sway = Math.sin(this.t * 1.8) * 6.5;
      ctx.strokeStyle = "rgba(232, 245, 240, 0.72)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(tip.x + sway * 0.45, tip.y + 30, tip.x + sway, tip.y + 56);
      ctx.stroke();
      ctx.strokeStyle = "#e8c878";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(tip.x + sway + 2.5, tip.y + 60, 3.4, Math.PI * 0.15, Math.PI * 1.25);
      ctx.stroke();
    }

    if (!showFloat) return;

    ctx.save();
    const waterY = this.float.y;
    const tilt = this.phase === "fly" ? -0.55 : this.phase === "reel" ? -0.32 : Math.sin(this.t * 1.9) * 0.04;

    if (this.phase !== "fly") {
      ctx.save();
      ctx.translate(fx, waterY);
      ctx.scale(1, -0.55);
      ctx.globalAlpha = 0.28;
      this.paintQuillFloat(ctx, s, 0);
      ctx.restore();
    }

    if (this.phase !== "fly") {
      ctx.beginPath();
      ctx.rect(fx - 40 * s, waterY - 80 * s, 80 * s, 82 * s);
      ctx.clip();
    }

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(tilt);
    this.paintQuillFloat(ctx, s, this.phase === "bite" ? 1 : 0);
    ctx.restore();
    ctx.restore();

    if (this.phase !== "fly") {
      ctx.save();
      ctx.strokeStyle = this.phase === "bite" ? "rgba(255, 215, 130, 0.78)" : "rgba(235, 248, 250, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(fx, waterY, 7.5 * s, 2.3 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.phase === "bite") {
      ctx.save();
      ctx.translate(fx, waterY - 34 * s - 10);
      const pop = 1 + Math.sin(this.t * 14) * 0.14;
      ctx.scale(pop, pop);
      const badgeR = Math.max(13, 15 * s);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, badgeR * 1.65);
      g.addColorStop(0, "rgba(255, 92, 58, 0.95)");
      g.addColorStop(0.65, "rgba(230, 48, 34, 0.85)");
      g.addColorStop(1, "rgba(230, 48, 34, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, badgeR * 1.65, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = "#fff8e6";
      ctx.strokeStyle = "#9e1c14";
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, badgeR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d92b1e";
      ctx.font = `900 ${Math.round(badgeR * 1.35)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", 0, 1);
      ctx.restore();
    }
  },

  paintQuillFloat(ctx, s, glowBoost) {
    const bodyW = 4.6 * s, bodyH = 10.5 * s;
    const bg = ctx.createLinearGradient(-bodyW, 0, bodyW, 0);
    bg.addColorStop(0, "#d4cbb4");
    bg.addColorStop(0.45, "#fffcf0");
    bg.addColorStop(1, "#9c927a");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyW, bodyH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(24, 38, 38, 0.55)";
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.fillStyle = "#d94432";
    ctx.fillRect(-bodyW * 0.72, -bodyH * 0.55, bodyW * 1.44, bodyH * 0.28);
    ctx.fillStyle = "#f2cf78";
    ctx.fillRect(-bodyW * 0.78, -bodyH * 0.28, bodyW * 1.56, bodyH * 0.14);

    const segColors = ["#ff4633", "#ffe159", "#55f29b", "#ff5938", "#ff3b28"];
    const segLen = 4.2 * s;
    ctx.lineCap = "butt";
    segColors.forEach((col, i) => {
      const y0 = -bodyH - i * segLen;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.5, (2.5 - i * 0.16) * s);
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(0, y0 - segLen * 0.86);
      ctx.stroke();
    });
    if (glowBoost || SCENES3[this.loc].night) {
      const topY = -bodyH - segLen * 4.5;
      const gl = ctx.createRadialGradient(0, topY, 0, 0, topY, 12 * s);
      gl.addColorStop(0, "rgba(255, 120, 72, 0.75)");
      gl.addColorStop(1, "rgba(255, 120, 72, 0)");
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(0, topY, 12 * s, 0, Math.PI * 2); ctx.fill();
    }
  },

  drawParticles(ctx) {
    this.parts.forEach((p) => {
      const k = p.life / p.ttl;
      const a = Math.max(0, 1 - k);
      if (p.kind === "ring") {
        const rr = Math.max(0.2, p.r);
        ctx.strokeStyle = `${p.col || "rgba(242, 250, 252,"} ${(0.55 * a).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rr, rr * 0.30, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === "plume") {
        // 跃水皇冠水花柱
        const rise = Math.sin(Math.min(1, k * 1.35) * Math.PI);
        const w = (12 + k * 24) * p.sc;
        const h = (24 + 14 * rise) * p.sc * rise;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = `rgba(236, 250, 255, ${(0.72 * a).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(-w, 0);
        ctx.quadraticCurveTo(-w * 0.65, -h * 0.9, -w * 0.32, -h * 0.45);
        ctx.quadraticCurveTo(0, -h * 1.25, w * 0.32, -h * 0.45);
        ctx.quadraticCurveTo(w * 0.65, -h * 0.9, w, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === "drop") {
        ctx.fillStyle = `rgba(226, 246, 255, ${(0.88 * a).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r || 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "burst") {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        if (p.star) {
          const r = p.r * 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x - r, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
          ctx.quadraticCurveTo(p.x, p.y, p.x + r, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
          ctx.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
          ctx.fill();
        } else {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      } else if (p.kind === "bub") {
        ctx.strokeStyle = `rgba(225, 245, 255, ${(0.48 * a).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
      }
    });
  },

  drawWeatherAndMotes(ctx, P) {
    const w = this.w, h = this.h;

    if (this.weather === "sunny") {
      this.motes.forEach((m) => {
        const pulse = 0.25 + 0.75 * Math.abs(Math.sin(this.t * 1.8 + m.ph));
        ctx.globalAlpha = pulse * (P.night ? 0.75 : 0.42);
        ctx.fillStyle = P.night ? "#d8ff96" : (P.sakura ? "#ffc4d6" : "#fff4c6");
        ctx.beginPath();
        ctx.ellipse(m.x * w, m.y * h, P.sakura ? m.r * 1.9 : m.r, m.r, this.t + m.ph, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    if (this.rainDrops.length) {
      const dx = this.weather === "storm" ? -5.5 : -1.8;
      const dy = this.weather === "storm" ? -18 : -14;
      ctx.strokeStyle = this.weather === "storm" ? "rgba(215, 232, 250, 0.52)" : "rgba(210, 235, 248, 0.44)";
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      this.rainDrops.forEach((d) => {
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + dx, d.y + dy);
      });
      ctx.stroke();
    }

    if (this.weather === "fog") {
      ctx.fillStyle = "rgba(232, 240, 238, 0.12)";
      ctx.fillRect(-14, -14, w + 28, h + 28);
      for (let i = 0; i < 4; i++) {
        const fy = this.horizonY - 24 + i * 42 + Math.sin(this.t * 0.35 + i * 1.7) * 9;
        const fx = ((this.t * (10 + i * 4) + i * w * 0.38) % (w + 420)) - 210;
        const rx = w * 0.44, ry = 46 + i * 8;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(1, ry / rx);
        const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        fg.addColorStop(0, "rgba(244, 248, 246, 0.28)");
        fg.addColorStop(0.55, "rgba(244, 248, 246, 0.11)");
        fg.addColorStop(1, "rgba(244, 248, 246, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (this.weather === "rain") {
      ctx.fillStyle = "rgba(26, 48, 68, 0.16)";
      ctx.fillRect(-14, -14, w + 28, h + 28);
    }
    if (this.weather === "storm") {
      ctx.fillStyle = "rgba(12, 18, 38, 0.28)";
      ctx.fillRect(-14, -14, w + 28, h + 28);
    }

    if (this.flashAlpha > 0) {
      ctx.fillStyle = `rgba(235, 244, 255, ${(this.flashAlpha * 0.42).toFixed(3)})`;
      ctx.fillRect(-14, -14, w + 28, h + 28);
      if (this.bolt && this.flashAlpha > 0.32) {
        ctx.save();
        // Dual-stroke glow instead of expensive per-frame shadowBlur
        ctx.strokeStyle = "rgba(156, 210, 255, 0.36)";
        ctx.lineWidth = 9.0;
        ctx.beginPath();
        this.bolt.forEach((b, i) => { if (i === 0) ctx.moveTo(b.x, b.y); else ctx.lineTo(b.x, b.y); });
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        if (this.boltBranches) {
          ctx.lineWidth = 1.3;
          ctx.strokeStyle = "rgba(218, 236, 255, 0.82)";
          ctx.beginPath();
          this.boltBranches.forEach((br) => {
            br.forEach((b, i) => { if (i === 0) ctx.moveTo(b.x, b.y); else ctx.lineTo(b.x, b.y); });
          });
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  },

  drawDragonfly(ctx) {
    if (!this.dragonfly) return;
    const fx = this.dragonfly.x * this.w, fy = this.dragonfly.y * this.h;
    const wig = Math.sin(this.t * 46) * 3.2;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.fillStyle = "rgba(195, 238, 255, 0.58)";
    ctx.beginPath();
    ctx.ellipse(-5, -2 + wig * 0.5, 7, 1.8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(5, -2 - wig * 0.5, 7, 1.8, 0.35, 0, Math.PI * 2);
    ctx.ellipse(-4, 1 - wig * 0.5, 6, 1.5, 0.25, 0, Math.PI * 2);
    ctx.ellipse(4, 1 + wig * 0.5, 6, 1.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2b9e8f"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(0, 9); ctx.stroke();
    ctx.fillStyle = "#17695d";
    ctx.beginPath(); ctx.arc(0, -4, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  drawForeground(ctx, P) {
    const w = this.w, h = this.h;
    const wind = this.weather === "storm" ? 9 : this.weather === "rain" ? 4 : 1.5;

    if (P.bank === "grass") {
      const shoreY = (nx) => h * (0.915 + 0.055 * Math.sin(Math.PI * nx) + 0.005 * Math.sin(nx * 21));
      const bank = ctx.createLinearGradient(0, h * 0.89, 0, h);
      bank.addColorStop(0, "rgba(52, 76, 48, 0.92)");
      bank.addColorStop(0.35, "#233826");
      bank.addColorStop(1, "#0f1b16");
      ctx.fillStyle = bank;
      ctx.beginPath();
      ctx.moveTo(-8, shoreY(0));
      for (let i = 1; i <= 36; i++) {
        const nx = i / 36;
        ctx.lineTo(nx * w, shoreY(nx));
      }
      ctx.lineTo(w + 8, h + 8);
      ctx.lineTo(-8, h + 8);
      ctx.closePath();
      ctx.fill();

      // Batched shore grass tufts (2 stroke passes instead of 58!)
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0 ? "rgba(62, 98, 58, 0.92)" : "rgba(104, 138, 78, 0.88)";
        ctx.lineWidth = pass === 0 ? 1.25 : 1.55;
        ctx.beginPath();
        for (let i = 0; i < this.shoreTufts.length; i++) {
          const tuft = this.shoreTufts[i];
          if ((tuft.tone > 0.5 ? 1 : 0) !== pass) continue;
          const x = tuft.x * w;
          const y = shoreY(tuft.x) + 3;
          const sway = Math.sin(this.t * 1.5 + tuft.ph) * (2.2 + wind * 0.85);
          for (let b = 0; b < tuft.blades; b++) {
            const side = b - (tuft.blades - 1) * 0.5;
            const reach = tuft.height * (0.65 + 0.22 * ((b + tuft.blades) % 3));
            ctx.moveTo(x + side * 2, y);
            ctx.quadraticCurveTo(x + side * 3 + sway * 0.45, y - reach * 0.52, x + side * 4.2 + sway, y - reach);
          }
        }
        ctx.stroke();
      }
      ctx.fillStyle = (this.loc === "mekong" || this.loc === "pond") ? "#f5d78c" : "#e8f2f5";
      ctx.beginPath();
      for (let i = 0; i < this.shoreTufts.length; i++) {
        const tuft = this.shoreTufts[i];
        if (!tuft.flower) continue;
        const x = tuft.x * w;
        const y = shoreY(tuft.x) + 3;
        const sway = Math.sin(this.t * 1.5 + tuft.ph) * (2.2 + wind * 0.85);
        const fx = x + sway, fy = y - tuft.height * 0.88;
        ctx.moveTo(fx + 1.9, fy);
        ctx.arc(fx, fy, 1.9, 0, Math.PI * 2);
      }
      ctx.fill();

      this.cattails.forEach((ct) => {
        const bx = ct.x * w;
        const sway = Math.sin(this.t * 1.35 + ct.ph) * (3.2 + wind * 1.6);
        ctx.strokeStyle = "#365432";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx, h + 4);
        ctx.quadraticCurveTo(bx + sway * 0.42, h - ct.len * 0.58, bx + sway, h - ct.len);
        ctx.stroke();
        if (ct.hasHead) {
          ctx.fillStyle = "#543c24";
          ctx.beginPath();
          ctx.ellipse(bx + sway, h - ct.len - 9, 3.6, 11.5, sway * 0.018, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#8a6d46";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx + sway, h - ct.len - 20);
          ctx.lineTo(bx + sway + sway * 0.06, h - ct.len - 27);
          ctx.stroke();
        }
      });
    } else if (P.bank === "dock") {
      const topY = h * 0.895;
      const deck = ctx.createLinearGradient(0, topY, 0, h);
      deck.addColorStop(0, "#6d5239");
      deck.addColorStop(0.2, "#543d2a");
      deck.addColorStop(1, "#2a1d14");
      ctx.fillStyle = deck;
      ctx.fillRect(-8, topY, w + 16, h - topY + 12);

      ctx.strokeStyle = "rgba(255, 206, 148, 0.36)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-8, topY + 1); ctx.lineTo(w + 8, topY + 1); ctx.stroke();

      const planks = 9;
      for (let i = 0; i <= planks; i++) {
        const bx = (i / planks) * w;
        const tx = w * 0.5 + (bx - w * 0.5) * 0.58;
        ctx.strokeStyle = "rgba(18, 11, 7, 0.68)";
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(bx, h + 4); ctx.lineTo(tx, topY); ctx.stroke();
      }

      [0.055, 0.945].forEach((px, idx) => {
        const x = px * w;
        const postTop = h * 0.775;
        const pg = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
        pg.addColorStop(0, "#2c1e13"); pg.addColorStop(0.45, "#694c33"); pg.addColorStop(1, "#24180f");
        ctx.fillStyle = pg;
        ctx.fillRect(x - 9, postTop, 18, topY - postTop + 8);
        ctx.fillStyle = "#7d5b3d";
        ctx.beginPath(); ctx.ellipse(x, postTop, 11, 3.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#bfa06f"; ctx.lineWidth = 2.8;
        for (let r = 0; r < 3; r++) {
          const ry = postTop + 16 + r * 5.5;
          ctx.beginPath(); ctx.moveTo(x - 10, ry); ctx.quadraticCurveTo(x, ry + 3, x + 10, ry); ctx.stroke();
        }
        if (idx === 0) {
          const lx = x + 14, ly = postTop + 18;
          const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 48);
          glow.addColorStop(0, "rgba(255, 224, 145, 0.85)");
          glow.addColorStop(0.4, "rgba(255, 176, 82, 0.24)");
          glow.addColorStop(1, "rgba(255, 160, 60, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(lx, ly, 48, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#3b2c1e"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x + 8, postTop + 6); ctx.lineTo(lx, postTop + 8); ctx.lineTo(lx, ly - 6); ctx.stroke();
          ctx.fillStyle = "#ffe8a3";
          ctx.fillRect(lx - 4, ly - 5, 8, 10);
          ctx.strokeStyle = "#5c4226"; ctx.lineWidth = 1.5;
          ctx.strokeRect(lx - 4.5, ly - 5.5, 9, 11);
        }
      });
    }
  },

  drawCatchFx(ctx) {
    const fx = this.catchFx;
    if (!fx || !fx.item) return;
    const pose = this.catchPose();
    const { x, y, length, angle } = pose;
    const scale = this.scaleOf(fx.y);
    const k = Math.min(1, fx.t / fx.dur);

    ctx.save();
    // 破水白沫光环
    ctx.fillStyle = `rgba(225, 246, 252, ${(0.42 * (1 - k * 0.55)).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y + 2, (18 + scale * 20) * (0.7 + k * 0.65), (4.5 + scale * 4.5) * (0.7 + k * 0.5), 0, 0, Math.PI * 2);
    ctx.fill();

    // 稀有/史诗/传说跃水圣光柱与放射芒线
    if (fx.rarity === "SSR" || fx.rarity === "SR" || fx.rarity === "R") {
      const col = fx.rarity === "SSR" ? "255, 224, 118" : fx.rarity === "SR" ? "198, 162, 255" : "136, 206, 255";
      const alpha = (fx.rarity === "SSR" ? 0.50 : fx.rarity === "SR" ? 0.36 : 0.22) * (1 - k * 0.45);
      const pillar = ctx.createLinearGradient(fx.x, fx.y, fx.x, y - 110);
      pillar.addColorStop(0, `rgba(${col}, ${alpha.toFixed(3)})`);
      pillar.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = pillar;
      ctx.fillRect(fx.x - 34 * scale, y - 110, 68 * scale, fx.y - y + 114);

      if (fx.rarity === "SSR") {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.t * 0.9);
        for (let r = 0; r < 8; r++) {
          ctx.rotate(Math.PI / 4);
          const ray = ctx.createLinearGradient(0, 0, length * 0.85, 0);
          ray.addColorStop(0, `rgba(255, 236, 158, ${(0.34 * (1 - k * 0.4)).toFixed(3)})`);
          ray.addColorStop(1, "rgba(255, 236, 158, 0)");
          ctx.fillStyle = ray;
          ctx.beginPath();
          ctx.moveTo(0, -3); ctx.lineTo(length * 0.85, -12); ctx.lineTo(length * 0.85, 12); ctx.lineTo(0, 3);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (typeof FishArt !== "undefined" && FishArt.draw) {
      FishArt.draw(ctx, fx.item, x, y, length, fx.t * 15, { angle, swim: true, swimAmp: 0.095 });
    }
    ctx.restore();
  },

  /* ---------- 吉卜力写实动漫风：中空立体翻折亚麻袖口与户外猎装小臂 ---------- */
  drawCuffAndSleeve(ctx, cuffX, cuffY, elbowX, elbowY, cuffR, elbowR, u) {
    const dx = elbowX - cuffX, dy = elbowY - cuffY;
    const len = Math.hypot(dx, dy) || 1;
    const ax = dx / len, ay = dy / len; // points down arm toward elbow
    // Perpendicular vector pointing toward upper/sunlit side (py <= 0)
    let px = -ay, py = ax;
    if (py > 0) { px = -px; py = -py; }

    // 1) 袖口投射在手腕皮肤上的柔和环状接触暗影 (塑造手腕从袖筒内穿出的立体感!)
    ctx.fillStyle = "rgba(68, 34, 20, 0.28)";
    ctx.beginPath();
    ctx.ellipse(
      cuffX - ax * 2.4 * u,
      cuffY - ay * 2.4 * u,
      cuffR * 0.96,
      3.8 * u,
      Math.atan2(py, px),
      0,
      Math.PI * 2
    );
    ctx.fill();

    // 2) 户外森系猎装小臂衣袖 (带布料自然垂坠弧度、受光面与衣褶暗纹)
    const slvStartX = cuffX + ax * 5.8 * u, slvStartY = cuffY + ay * 5.8 * u;
    const slvR0 = cuffR * 1.15;
    const slvG = ctx.createLinearGradient(
      slvStartX + px * slvR0, slvStartY + py * slvR0,
      slvStartX - px * slvR0, slvStartY - py * slvR0
    );
    slvG.addColorStop(0, "#55745f");
    slvG.addColorStop(0.36, "#395242");
    slvG.addColorStop(0.80, "#23352a");
    slvG.addColorStop(1, "#17241c");

    const midX = (slvStartX + elbowX) * 0.5, midY = (slvStartY + elbowY) * 0.5;
    const midR = (slvR0 + elbowR) * 0.53;
    ctx.fillStyle = slvG;
    ctx.beginPath();
    ctx.moveTo(slvStartX + px * slvR0, slvStartY + py * slvR0);
    ctx.quadraticCurveTo(
      midX + px * (midR + 2.2 * u),
      midY + py * (midR + 2.2 * u),
      elbowX + px * elbowR,
      elbowY + py * elbowR
    );
    ctx.lineTo(elbowX - px * elbowR, elbowY - py * elbowR);
    ctx.quadraticCurveTo(
      midX - px * (midR + 3.6 * u),
      midY - py * (midR + 3.6 * u),
      slvStartX - px * slvR0,
      slvStartY - py * slvR0
    );
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(16, 26, 20, 0.84)";
    ctx.lineWidth = 1.25 * u;
    ctx.stroke();

    // 衣袖受光高光带与自然斜向布料折痕
    ctx.strokeStyle = "rgba(138, 174, 146, 0.34)";
    ctx.lineWidth = 1.3 * u;
    ctx.beginPath();
    ctx.moveTo(slvStartX + px * (slvR0 * 0.72), slvStartY + py * (slvR0 * 0.72));
    ctx.quadraticCurveTo(
      midX + px * (midR * 0.76),
      midY + py * (midR * 0.76),
      elbowX + px * (elbowR * 0.74),
      elbowY + py * (elbowR * 0.74)
    );
    ctx.stroke();

    ctx.strokeStyle = "rgba(12, 22, 16, 0.44)";
    ctx.lineWidth = 1.2 * u;
    ctx.beginPath();
    for (let f = 0; f < 3; f++) {
      const ft = 0.16 + f * 0.25;
      const fx0 = slvStartX + (elbowX - slvStartX) * ft;
      const fy0 = slvStartY + (elbowY - slvStartY) * ft;
      const fr = slvR0 + (elbowR - slvR0) * ft;
      ctx.moveTo(fx0 - px * (fr * 0.74), fy0 - py * (fr * 0.74));
      ctx.quadraticCurveTo(
        fx0 + ax * 8 * u - px * (fr * 0.10),
        fy0 + ay * 8 * u - py * (fr * 0.10),
        fx0 + ax * 4 * u + px * (fr * 0.42),
        fy0 + ay * 4 * u + py * (fr * 0.42)
      );
    }
    ctx.stroke();

    // 3) 3D 弧形翻折亚麻米白内衬袖口 (自然包裹圆柱手腕，带内壁暗缘与纽扣!)
    const cuffW = 8.4 * u;
    const c2x = cuffX + ax * cuffW, c2y = cuffY + ay * cuffW;
    const bow = 3.2 * u;
    const rC = cuffR * 1.18;
    const cuffG = ctx.createLinearGradient(
      cuffX + px * rC, cuffY + py * rC,
      cuffX - px * rC, cuffY - py * rC
    );
    cuffG.addColorStop(0, "#f6eedc");
    cuffG.addColorStop(0.50, "#dfd3bc");
    cuffG.addColorStop(1, "#a69980");

    ctx.fillStyle = cuffG;
    ctx.beginPath();
    ctx.moveTo(cuffX + px * rC, cuffY + py * rC);
    ctx.quadraticCurveTo(cuffX - ax * bow, cuffY - ay * bow, cuffX - px * rC, cuffY - py * rC);
    ctx.quadraticCurveTo(
      (cuffX + c2x) * 0.5 - px * (rC * 1.05),
      (cuffY + c2y) * 0.5 - py * (rC * 1.05),
      c2x - px * rC, c2y - py * rC
    );
    ctx.quadraticCurveTo(c2x - ax * bow, c2y - ay * bow, c2x + px * rC, c2y + py * rC);
    ctx.quadraticCurveTo(
      (cuffX + c2x) * 0.5 + px * (rC * 1.05),
      (cuffY + c2y) * 0.5 + py * (rC * 1.05),
      cuffX + px * rC, cuffY + py * rC
    );
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(52, 44, 32, 0.76)";
    ctx.lineWidth = 1.15 * u;
    ctx.stroke();

    // 翻袖车缝明线与木纹袖扣
    const midCx = (cuffX + c2x) * 0.5, midCy = (cuffY + c2y) * 0.5;
    ctx.strokeStyle = "rgba(128, 112, 88, 0.48)";
    ctx.lineWidth = 0.82 * u;
    ctx.beginPath();
    ctx.moveTo(midCx + px * (rC * 0.88), midCy + py * (rC * 0.88));
    ctx.quadraticCurveTo(midCx - ax * bow, midCy - ay * bow, midCx - px * (rC * 0.88), midCy - py * (rC * 0.88));
    ctx.stroke();

    ctx.fillStyle = "#594028";
    ctx.strokeStyle = "rgba(255, 240, 214, 0.45)";
    ctx.lineWidth = 0.65 * u;
    ctx.beginPath();
    ctx.arc(midCx + px * (rC * 0.44), midCy + py * (rC * 0.44), 1.95 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },

  /* ---------- 第一人称居中直立五阶匠心鱼竿、正前透视 K 型导环、居中纺车轮、爆竿断梢演出与 3× 手绘双手 ---------- */
  drawRod(ctx) {
    const tip = this.rodTip();
    const bx = tip.bx, by = tip.by;
    const arch = tip.arch || 6;
    const lv = (typeof S !== "undefined" && S && Number.isFinite(S.rodLv)) ? S.rodLv : 0;
    const { inZone, slipping, fishStam, tension } = this.rodState();
    const isRodBroken = !!(this.snapFx && this.snapFx.kind === "rod");
    const maxK = isRodBroken ? this.snapFx.kBreak : 1.0;

    const themes = [
      { c0: "#4c3316", c1: "#b88a3e", c2: "#f3daa0", rim: "#8ec5b8", grip: ["#5c3e22", "#9d7648", "#cfa876"], seat: "#362b22", reel: ["#8c6d38", "#e5c883", "#47371d"], ring: "#dfbe78", bamboo: true },
      { c0: "#12171d", c1: "#303b47", c2: "#8293a6", rim: "#72a2ba", grip: ["#181c22", "#343b46", "#c63c3e"], seat: "#1f252e", reel: ["#2b333e", "#8e9dad", "#161b22"], ring: "#e04f4f", carbon: true },
      { c0: "#0f3324", c1: "#2c7a57", c2: "#a6ecc0", rim: "#8ef0c8", grip: ["#2d2218", "#5e4630", "#8ab661"], seat: "#24362c", reel: ["#365242", "#c8dca0", "#1a2b22"], ring: "#d4ee9e", jungle: true },
      { c0: "#0e234a", c1: "#2563ba", c2: "#add9ff", rim: "#8ce2ff", grip: ["#141d2e", "#283956", "#e4b254"], seat: "#1a2842", reel: ["#2c4c78", "#f2d68a", "#15253d"], ring: "#ffe08e", ocean: true },
      { c0: "#542210", c1: "#cf8f2e", c2: "#fff4c8", rim: "#ffd88a", grip: ["#421614", "#7c2822", "#f6cb6e"], seat: "#3d1816", reel: ["#8e2c22", "#ffe89e", "#461410"], ring: "#ffe88a", dragon: true },
    ][Math.max(0, Math.min(4, lv))];

    // 居中直立一点透视曲线: 下段握把挺拔垂直稳立，上段随张力与鱼向左右大幅度动态满弓!
    const c1x = bx + (tip.x - bx) * 0.14;
    const c1y = by - (by - tip.y) * 0.56 - arch * 0.36;
    const c2x = bx + (tip.x - bx) * 0.66;
    const c2y = Math.min(tip.y - arch * 0.52, by - (by - tip.y) * 0.94);

    const pt = (k) => {
      const a = 1 - k;
      return {
        x: a * a * a * bx + 3 * a * a * k * c1x + 3 * a * k * k * c2x + k * k * k * tip.x,
        y: a * a * a * by + 3 * a * a * k * c1y + 3 * a * k * k * c2y + k * k * k * tip.y,
      };
    };
    const frameAt = (k) => {
      const e = 0.005;
      const p0 = pt(Math.max(0, k - e)), p1 = pt(Math.min(1, k + e));
      const dx = p1.x - p0.x, dy = p1.y - p0.y;
      const l = Math.hypot(dx, dy) || 1;
      const tx = dx / l, ty = dy / l; // 沿竿身向上指向竿尖 (ty < 0)
      // 右侧法向量 rx > 0 (垂直向上的杆身左侧为 -rx, 右侧为 +rx!)
      let rx = -ty, ry = tx;
      if (rx < 0) { rx = -rx; ry = -ry; }
      return { tx, ty, rx, ry, uprightAng: Math.atan2(tx, -ty) };
    };

    const u = Math.max(0.80, Math.min(1.24, this.w / 1060));
    const handScale = u * 1.08;
    const compactView = this.w < 760;

    // 1) 搏鱼/高张力挥竿残影与爆竿警戒红光辉
    if ((this.phase === "reel" || this.catchFx || (this.fly && this.fly.t < 0)) && !this.reducedMotion && !isRodBroken) {
      ctx.save();
      const hotDanger = tension >= 0.72;
      const ghostShift = this.catchFx ? 12 : hotDanger ? Math.sin(this.t * 48) * 6.5 : slipping ? -6 : 5;
      ctx.strokeStyle = hotDanger
        ? `rgba(255, 76, 48, ${(0.24 + (tension - 0.72) * 0.95).toFixed(3)})`
        : slipping
          ? "rgba(255, 134, 72, 0.22)"
          : inZone && this.phase === "reel"
            ? "rgba(162, 245, 198, 0.18)"
            : "rgba(255, 238, 178, 0.16)";
      for (let g = 1; g <= 2; g++) {
        ctx.lineWidth = (hotDanger ? 8.5 - g * 2.0 : 6.2 - g * 1.6) * u;
        ctx.beginPath();
        for (let i = 0; i <= 16; i++) {
          const k = i / 16;
          const p = pt(k);
          const ox = p.x + g * ghostShift * k * 0.7;
          const oy = p.y + g * Math.abs(ghostShift) * k * 0.4;
          if (i === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 预计算第一人称正前方一点透视竿身粗细: 近景握把饱满 -> 中段挺拔 -> 远端竿尖纤敏
    const blankHalfW = (k) => (8.4 * Math.pow(1 - k, 1.12) + 1.05) * u;
    const gripExtra = (k) => {
      if (k <= 0.15) {
        if (k < 0.03) return 3.4 * u;
        const t = (k - 0.03) / 0.12;
        return (2.2 + Math.sin(t * Math.PI) * 1.6) * u;
      }
      if (k > 0.15 && k < 0.25) return 2.2 * u;
      if (k >= 0.25 && k <= 0.32) {
        const t = (k - 0.25) / 0.07;
        return Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85) * 2.0 * u * (1 - t * 0.45);
      }
      return 0;
    };

    const hGrip = pt(0.198), hf = frameAt(0.198);
    const rp = pt(0.215), rf = frameAt(0.215);
    // 居中前左挂式纺车轮定位 (轮脚从直立轮座向左前方探出，方便左手自然在左侧手摇!)
    const rcx = rp.x - rf.rx * 25 * u + rf.tx * 2 * u;
    const rcy = rp.y - rf.ry * 25 * u + rf.ty * 2 * u;

    // 2) 右手背面掌托层 (直立竿后方)
    if (typeof HandArt !== "undefined" && HandArt.drawRightBack) {
      HandArt.drawRightBack(ctx, hGrip.x, hGrip.y, hf.uprightAng, handScale);
    }

    // 3) 正前方 3/4 透视直立纺车轮 (线杯沿竿身垂直朝上对齐，PE 鱼线笔直穿入导环!)
    const spoolAng = Math.atan2(-rf.ty, -rf.tx); // local -X 沿竿身朝上指向竿尖!
    const spinS = Math.sin(this.reelSpin), spinC = Math.cos(this.reelSpin);
    const spCx = rcx + rf.tx * 12 * u + rf.rx * 4 * u;
    const spCy = rcy + rf.ty * 12 * u + rf.ry * 4 * u;

    const rollerLocalX = -2.2 * u;
    const rollerLocalY = spinS * 12.2 * u;
    const cosB = Math.cos(spoolAng), sinB = Math.sin(spoolAng);
    const lineOriginX = spCx + rollerLocalX * cosB - rollerLocalY * sinB;
    const lineOriginY = spCy + rollerLocalX * sinB + rollerLocalY * cosB;

    const drawBailHalf = (frontPass) => {
      const isFront = spinC >= 0;
      if (isFront !== frontPass) return;
      ctx.save();
      ctx.translate(spCx, spCy);
      ctx.rotate(spoolAng);
      ctx.strokeStyle = "#1c222a";
      ctx.lineWidth = 3.4 * u;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(10 * u, rollerLocalY * 0.55);
      ctx.quadraticCurveTo(3 * u, rollerLocalY * 1.05, rollerLocalX, rollerLocalY);
      ctx.stroke();
      ctx.strokeStyle = themes.reel[1];
      ctx.lineWidth = 1.9 * u;
      ctx.stroke();

      ctx.strokeStyle = "rgba(245, 248, 255, 0.88)";
      ctx.lineWidth = 1.3 * u;
      ctx.beginPath();
      ctx.moveTo(rollerLocalX, rollerLocalY);
      ctx.bezierCurveTo(-14 * u, rollerLocalY * 0.9, -14 * u, -rollerLocalY * 0.85, -1.5 * u, -rollerLocalY * 0.92);
      ctx.stroke();

      ctx.fillStyle = themes.ring;
      ctx.strokeStyle = "#261d12";
      ctx.lineWidth = 1.0 * u;
      ctx.beginPath();
      ctx.arc(rollerLocalX, rollerLocalY, 2.7 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    drawBailHalf(false);

    // 精密金属线杯 (垂直朝上正对第一枚导环)
    ctx.save();
    ctx.translate(spCx, spCy);
    ctx.rotate(spoolAng);

    const skirtG = ctx.createLinearGradient(0, -11 * u, 0, 11 * u);
    skirtG.addColorStop(0, themes.reel[1]);
    skirtG.addColorStop(0.45, themes.reel[0]);
    skirtG.addColorStop(0.85, themes.reel[2]);
    skirtG.addColorStop(1, "#12171d");
    ctx.fillStyle = skirtG;
    ctx.strokeStyle = "#181e24";
    ctx.lineWidth = 1.2 * u;
    ctx.beginPath();
    ctx.roundRect(1.5 * u, -10.5 * u, 10.8 * u, 21 * u, 3.0 * u);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "rgba(12, 16, 22, 0.68)";
    [-5.8, 0, 5.8].forEach((hyOff) => {
      ctx.beginPath();
      ctx.ellipse(6.8 * u, hyOff * u, 2.2 * u, 1.35 * u, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    const lineCoreG = ctx.createLinearGradient(0, -8.8 * u, 0, 8.8 * u);
    if (slipping || tension >= 0.72) {
      lineCoreG.addColorStop(0, "#ffd29e");
      lineCoreG.addColorStop(0.5, tension >= 0.8 ? "#ff4e32" : "#ff7d42");
      lineCoreG.addColorStop(1, "#a63518");
    } else {
      lineCoreG.addColorStop(0, "#fff0ba");
      lineCoreG.addColorStop(0.5, "#d8b866");
      lineCoreG.addColorStop(1, "#7d642c");
    }
    ctx.fillStyle = lineCoreG;
    ctx.fillRect(-6.8 * u, -8.6 * u, 8.8 * u, 17.2 * u);
    ctx.strokeStyle = "rgba(42, 30, 14, 0.28)";
    ctx.lineWidth = 0.72 * u;
    ctx.beginPath();
    for (let lx = -5.6; lx <= 1; lx += 1.7) {
      ctx.moveTo(lx * u, -8.4 * u);
      ctx.lineTo(lx * u, 8.4 * u);
    }
    ctx.stroke();

    ctx.fillStyle = themes.ring;
    ctx.strokeStyle = "#221c14";
    ctx.lineWidth = 1.05 * u;
    ctx.beginPath();
    ctx.roundRect(-9.6 * u, -10.2 * u, 3.2 * u, 20.4 * u, 1.6 * u);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#242c36";
    ctx.beginPath();
    ctx.moveTo(-9.6 * u, -6.2 * u);
    ctx.lineTo(-12.6 * u, -3.6 * u);
    ctx.lineTo(-12.6 * u, 3.6 * u);
    ctx.lineTo(-9.6 * u, 6.2 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawBailHalf(true);

    if (this.phase === "reel" && !this.reducedMotion) {
      ctx.save();
      ctx.translate(spCx, spCy);
      ctx.rotate(spoolAng);
      ctx.strokeStyle = tension >= 0.72
        ? "rgba(255, 86, 56, 0.68)"
        : slipping
          ? "rgba(255, 134, 68, 0.56)"
          : "rgba(182, 250, 212, 0.44)";
      ctx.lineWidth = 2.1 * u;
      ctx.beginPath();
      ctx.ellipse(-2 * u, 0, 5.2 * u, 13.0 * u, 0, this.reelSpin, this.reelSpin + 1.9);
      ctx.stroke();
      ctx.restore();
    }

    // 4) 居中直立一点透视 5 枚富士陶瓷 K 型导环 (沿竿身正前方逐级收缩!)
    const guideSpecs = [
      { k: 0.35, r: 5.5, off: 5.8 },
      { k: 0.50, r: 4.4, off: 4.5 },
      { k: 0.65, r: 3.5, off: 3.5 },
      { k: 0.79, r: 2.8, off: 2.7 },
      { k: 0.91, r: 2.2, off: 2.0 },
    ].filter((gs) => gs.k <= maxK - 0.02);

    const guides = guideSpecs.map((gs) => {
      const gp = pt(gs.k), gf = frameAt(gs.k);
      const bw = blankHalfW(gs.k);
      // 导环挂在直立竿身略偏左前侧 (顺接左侧纺车轮出线轨迹!)
      const gx = gp.x - gf.rx * (bw + gs.off * u * 0.75);
      const gy = gp.y - gf.ry * (bw + gs.off * u * 0.75) + gf.ty * (gs.off * 0.25 * u);
      return { ...gs, gp, gf, bw, gx, gy, rr: gs.r * u };
    });

    if (!isRodBroken && !(this.snapFx && this.snapFx.kind === "line")) {
      ctx.save();
      ctx.strokeStyle = tension >= 0.76
        ? "rgba(255, 92, 62, 0.96)"
        : slipping
          ? "rgba(255, 168, 108, 0.95)"
          : this.phase === "reel"
            ? "rgba(255, 250, 222, 0.92)"
            : "rgba(230, 244, 240, 0.74)";
      ctx.lineWidth = (tension >= 0.76 ? 1.65 : this.phase === "reel" || this.phase === "bite" ? 1.3 : 0.95) * u;
      ctx.beginPath();
      ctx.moveTo(lineOriginX, lineOriginY);
      guides.forEach((g) => ctx.lineTo(g.gx, g.gy));
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      ctx.restore();
    }

    // 5) 居中直立鱼竿主体 (高光圆柱漆面 + 碳布/竹节纹理 + 分体握把与轮座; 爆竿时仅画断裂下半截!)
    const N = isRodBroken ? 18 : 34;
    const rightPts = [], leftPts = [];
    for (let i = 0; i <= N; i++) {
      const k = (i / N) * maxK;
      const p = pt(k), f = frameAt(k);
      const hw = blankHalfW(k);
      rightPts.push({ x: p.x + f.rx * hw, y: p.y + f.ry * hw, k, p, f, hw });
      leftPts.push({ x: p.x - f.rx * hw, y: p.y - f.ry * hw });
    }

    const fMid = frameAt(Math.min(0.42, maxK * 0.7)), pMid = pt(Math.min(0.42, maxK * 0.7));
    const rg = ctx.createLinearGradient(
      pMid.x - fMid.rx * 8 * u, pMid.y - fMid.ry * 8 * u,
      pMid.x + fMid.rx * 8 * u, pMid.y + fMid.ry * 8 * u
    );
    rg.addColorStop(0, themes.c2);
    rg.addColorStop(0.36, themes.c1);
    rg.addColorStop(0.80, themes.c0);
    rg.addColorStop(1, themes.rim);

    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i <= N; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
    if (isRodBroken) {
      // 💥 爆竿锯齿状断裂截面!
      const bp = pt(maxK), bf = frameAt(maxK), bhw = blankHalfW(maxK);
      ctx.lineTo(bp.x - bf.rx * bhw * 0.35 + bf.tx * 7 * u, bp.y - bf.ry * bhw * 0.35 + bf.ty * 7 * u);
      ctx.lineTo(bp.x + bf.rx * bhw * 0.15 - bf.tx * 3 * u, bp.y + bf.ry * bhw * 0.15 - bf.ty * 3 * u);
      ctx.lineTo(bp.x + bf.rx * bhw * 0.65 + bf.tx * 5 * u, bp.y + bf.ry * bhw * 0.65 + bf.ty * 5 * u);
    }
    for (let i = N; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = tension >= 0.76 ? "rgba(255, 86, 56, 0.88)" : "rgba(24, 30, 36, 0.72)";
    ctx.lineWidth = (tension >= 0.76 ? 1.45 : 0.92) * u;
    ctx.stroke();

    // 竿身左上高光镜面线
    ctx.strokeStyle = tension >= 0.76
      ? "rgba(255, 168, 128, 0.86)"
      : slipping
        ? "rgba(255, 196, 138, 0.78)"
        : "rgba(255, 255, 248, 0.56)";
    ctx.lineWidth = (tension >= 0.76 ? 1.55 : 1.05) * u;
    ctx.beginPath();
    const hiStart = Math.min(N - 1, Math.round(N * 0.28));
    for (let i = hiStart; i <= N - 1; i++) {
      const rp0 = rightPts[i];
      const lx = rp0.p.x - rp0.f.rx * rp0.hw * 0.48;
      const ly = rp0.p.y - rp0.f.ry * rp0.hw * 0.48;
      if (i === hiStart) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
    }
    ctx.stroke();

    if (themes.bamboo) {
      [0.33, 0.48, 0.62, 0.76, 0.88].filter((k) => k < maxK - 0.02).forEach((k) => {
        const p = pt(k), f = frameAt(k), hw = blankHalfW(k) * 1.14;
        ctx.strokeStyle = "#3f2910";
        ctx.lineWidth = 2.5 * u;
        ctx.beginPath();
        ctx.moveTo(p.x - f.rx * hw, p.y - f.ry * hw);
        ctx.lineTo(p.x + f.rx * hw, p.y + f.ry * hw);
        ctx.stroke();
        ctx.strokeStyle = "#fae4a8";
        ctx.lineWidth = 0.95 * u;
        ctx.beginPath();
        ctx.moveTo(p.x + f.tx * 1.3 * u - f.rx * hw, p.y + f.ty * 1.3 * u - f.ry * hw);
        ctx.lineTo(p.x + f.tx * 1.3 * u + f.rx * hw, p.y + f.ty * 1.3 * u + f.ry * hw);
        ctx.stroke();
      });
    } else {
      ctx.strokeStyle = themes.carbon
        ? "rgba(225, 84, 84, 0.34)"
        : themes.dragon
          ? "rgba(255, 238, 168, 0.42)"
          : "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 0.85 * u;
      ctx.beginPath();
      const wStart = Math.min(N - 2, Math.round(N * 0.32));
      for (let i = wStart; i < N - 2; i += 2) {
        ctx.moveTo(leftPts[i].x, leftPts[i].y);
        ctx.lineTo(rightPts[i + 1].x, rightPts[i + 1].y);
        ctx.moveTo(rightPts[i].x, rightPts[i].y);
        ctx.lineTo(leftPts[i + 1].x, leftPts[i + 1].y);
      }
      ctx.stroke();
    }

    // 导环绑线漆环与斜透视陶瓷导环本体
    guides.forEach((g) => {
      const { gp, gf, bw, gx, gy, rr } = g;
      const k0 = Math.max(0.32, g.k - 0.013), k1 = Math.min(maxK - 0.02, g.k + 0.013);
      const a0 = pt(k0), a1 = pt(k1), f0 = frameAt(k0), f1 = frameAt(k1);
      const w0 = blankHalfW(k0) * 1.12, w1 = blankHalfW(k1) * 1.12;
      ctx.fillStyle = themes.c0;
      ctx.beginPath();
      ctx.moveTo(a0.x - f0.rx * w0, a0.y - f0.ry * w0);
      ctx.lineTo(a1.x - f1.rx * w1, a1.y - f1.ry * w1);
      ctx.lineTo(a1.x + f1.rx * w1, a1.y + f1.ry * w1);
      ctx.lineTo(a0.x + f0.rx * w0, a0.y + f0.ry * w0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = themes.ring;
      ctx.lineWidth = 0.9 * u;
      ctx.beginPath();
      ctx.moveTo(a0.x - f0.rx * w0, a0.y - f0.ry * w0);
      ctx.lineTo(a0.x + f0.rx * w0, a0.y + f0.ry * w0);
      ctx.stroke();

      const footRearX = gp.x - gf.tx * rr * 0.85 - gf.rx * bw * 0.78;
      const footRearY = gp.y - gf.ty * rr * 0.85 - gf.ry * bw * 0.78;
      const footFrontX = gp.x + gf.tx * rr * 0.75 - gf.rx * bw * 0.78;
      const footFrontY = gp.y + gf.ty * rr * 0.75 - gf.ry * bw * 0.78;

      ctx.strokeStyle = "#182028";
      ctx.lineWidth = 2.2 * u;
      ctx.beginPath();
      ctx.moveTo(footRearX, footRearY); ctx.lineTo(gx, gy);
      ctx.moveTo(footFrontX, footFrontY); ctx.lineTo(gx + gf.tx * rr * 0.2, gy + gf.ty * rr * 0.2);
      ctx.stroke();
      ctx.strokeStyle = themes.ring;
      ctx.lineWidth = 1.15 * u;
      ctx.stroke();

      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(gf.uprightAng + 0.15);
      ctx.strokeStyle = themes.ring;
      ctx.lineWidth = 1.55 * u;
      ctx.beginPath();
      ctx.ellipse(0, 0, rr, rr * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#141a22";
      ctx.lineWidth = 1.05 * u;
      ctx.beginPath();
      ctx.ellipse(0, 0, rr * 0.72, rr * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 高可见度荧光竿稍 (未爆竿时)
    if (!isRodBroken) {
      const p88 = pt(0.88), p93 = pt(0.93);
      ctx.lineCap = "round";
      ctx.strokeStyle = "#f7f9f6";
      ctx.lineWidth = 3.0 * u;
      ctx.beginPath(); ctx.moveTo(p88.x, p88.y); ctx.lineTo(p93.x, p93.y); ctx.stroke();
      ctx.strokeStyle = tension >= 0.74
        ? "#ff3b28"
        : slipping
          ? "#ff6238"
          : (this.phase === "reel" && fishStam < 0.25 ? "#7cf5a8" : "#ff783a");
      ctx.lineWidth = 2.6 * u;
      ctx.beginPath(); ctx.moveTo(p93.x, p93.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
      ctx.fillStyle = themes.ring;
      ctx.beginPath(); ctx.arc(tip.x, tip.y, 2.2 * u, 0, Math.PI * 2); ctx.fill();
    } else {
      // 💥 翻滚飞入水中的断掉上半截鱼竿!
      const sf = this.snapFx;
      const a = Math.max(0, 1 - Math.max(0, (sf.t - 0.85) / 0.6));
      if (a > 0.02) {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(sf.bx, sf.by);
        ctx.rotate(sf.rot);
        ctx.strokeStyle = "#182028";
        ctx.lineWidth = 5.4 * u;
        ctx.lineCap = "round";
        ctx.beginPath();
        sf.upperPts.forEach((p, idx) => { if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
        ctx.stroke();
        ctx.strokeStyle = themes.c1;
        ctx.lineWidth = 3.6 * u;
        ctx.stroke();
        // 荧光断稍尖端
        const lastP = sf.upperPts[sf.upperPts.length - 1];
        const prevP = sf.upperPts[sf.upperPts.length - 2];
        ctx.strokeStyle = "#ff5b36";
        ctx.lineWidth = 2.6 * u;
        ctx.beginPath(); ctx.moveTo(prevP.x, prevP.y); ctx.lineTo(lastP.x, lastP.y); ctx.stroke();
        ctx.restore();
      }
    }

    // 分体式防滑握把 + 枪灰富士轮座 + 金属装饰环
    const drawContouredSection = (kStart, kEnd, steps, cTop, cMid, cBot) => {
      const lArr = [], rArr = [];
      for (let s = 0; s <= steps; s++) {
        const k = kStart + (kEnd - kStart) * (s / steps);
        const p = pt(k), f = frameAt(k);
        const hw = blankHalfW(k) + gripExtra(k);
        lArr.push({ x: p.x - f.rx * hw, y: p.y - f.ry * hw });
        rArr.push({ x: p.x + f.rx * hw, y: p.y + f.ry * hw });
      }
      const km = (kStart + kEnd) * 0.5, pm = pt(km), fm = frameAt(km);
      const hwm = blankHalfW(km) + gripExtra(km);
      const gg = ctx.createLinearGradient(pm.x - fm.rx * hwm, pm.y - fm.ry * hwm, pm.x + fm.rx * hwm, pm.y + fm.ry * hwm);
      gg.addColorStop(0, cTop);
      gg.addColorStop(0.52, cMid);
      gg.addColorStop(1, cBot);
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.moveTo(lArr[0].x, lArr[0].y);
      for (let i = 1; i < lArr.length; i++) ctx.lineTo(lArr[i].x, lArr[i].y);
      for (let i = rArr.length - 1; i >= 0; i--) ctx.lineTo(rArr[i].x, rArr[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(20, 16, 14, 0.76)";
      ctx.lineWidth = 1.0 * u;
      ctx.stroke();
    };

    drawContouredSection(0.005, 0.15, 8, themes.grip[2], themes.grip[1], themes.grip[0]);
    drawContouredSection(0.15, 0.25, 6, "#66707c", themes.seat, "#14181e");
    drawContouredSection(0.25, 0.32, 6, themes.grip[2], themes.grip[1], themes.grip[0]);

    [0.03, 0.15, 0.25, 0.32].forEach((ck) => {
      const cp = pt(ck), cf = frameAt(ck);
      const chw = blankHalfW(ck) + gripExtra(ck) + 0.5 * u;
      ctx.strokeStyle = themes.ring;
      ctx.lineWidth = 1.85 * u;
      ctx.beginPath();
      ctx.moveTo(cp.x - cf.rx * chw, cp.y - cf.ry * chw);
      ctx.lineTo(cp.x + cf.rx * chw, cp.y + cf.ry * chw);
      ctx.stroke();
    });

    // 6) 居中纺车轮金属齿轮箱与弧形轮脚 (嵌入直立轮座左侧!)
    ctx.save();
    ctx.fillStyle = themes.reel[0];
    ctx.strokeStyle = "#161c22";
    ctx.lineWidth = 1.2 * u;
    ctx.beginPath();
    ctx.moveTo(rp.x - rf.rx * 5 * u + rf.tx * 5 * u, rp.y - rf.ry * 5 * u + rf.ty * 5 * u);
    ctx.quadraticCurveTo((rp.x + rcx) * 0.5, (rp.y + rcy) * 0.5 - 3 * u, rcx + rf.rx * 4 * u + rf.tx * 8 * u, rcy + rf.ry * 4 * u + rf.ty * 8 * u);
    ctx.lineTo(rcx + rf.rx * 6 * u - rf.tx * 7 * u, rcy + rf.ry * 6 * u - rf.ty * 7 * u);
    ctx.quadraticCurveTo((rp.x + rcx) * 0.5, (rp.y + rcy) * 0.5 + 3 * u, rp.x - rf.rx * 5 * u - rf.tx * 5 * u, rp.y - rf.ry * 5 * u - rf.ty * 5 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(rcx, rcy);
    ctx.rotate(spoolAng);

    ctx.fillStyle = "rgba(6, 14, 20, 0.32)";
    ctx.beginPath();
    ctx.ellipse(2 * u, 5 * u, 20 * u, 14 * u, 0.10, 0, Math.PI * 2);
    ctx.fill();

    const bodyG = ctx.createRadialGradient(-4 * u, -5 * u, 2 * u, 1 * u, 1 * u, 22 * u);
    bodyG.addColorStop(0, themes.reel[1]);
    bodyG.addColorStop(0.52, themes.reel[0]);
    bodyG.addColorStop(0.88, themes.reel[2]);
    bodyG.addColorStop(1, "#121820");

    ctx.fillStyle = bodyG;
    ctx.strokeStyle = "#141a22";
    ctx.lineWidth = 1.35 * u;
    ctx.beginPath();
    ctx.moveTo(-10 * u, -10 * u);
    ctx.bezierCurveTo(-1 * u, -15 * u, 14 * u, -12 * u, 20 * u, -2 * u);
    ctx.bezierCurveTo(22 * u, 4.5 * u, 14 * u, 12.5 * u, 2 * u, 13.5 * u);
    ctx.bezierCurveTo(-9 * u, 14 * u, -15 * u, 7 * u, -13.5 * u, -2 * u);
    ctx.quadraticCurveTo(-13 * u, -7 * u, -10 * u, -10 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const plateG = ctx.createLinearGradient(-9 * u, -9 * u, 9 * u, 9 * u);
    plateG.addColorStop(0, "#2f3946");
    plateG.addColorStop(0.55, "#1d242e");
    plateG.addColorStop(1, "#3f4c5c");
    ctx.fillStyle = plateG;
    ctx.strokeStyle = themes.ring;
    ctx.lineWidth = 1.2 * u;
    ctx.beginPath();
    ctx.ellipse(0.5 * u, 0.5 * u, 10.0 * u, 8.6 * u, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = themes.ring;
    [[-6.8, -4.5], [7.6, -3.5], [1.4, 6.8]].forEach(([sx, sy]) => {
      ctx.beginPath(); ctx.arc(sx * u, sy * u, 1.05 * u, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    ctx.restore();

    // 7) 居中直立鱼竿·右手正手包握 (3× 超采样手绘半指手套右手 + 柔褶猎装右小臂从右下自然伸入!)
    ctx.save();
    const rAng = hf.uprightAng;
    const cosR = Math.cos(rAng), sinR = Math.sin(rAng);
    const rWristX = hGrip.x + (28.5 * cosR - 12.2 * sinR) * handScale;
    const rWristY = hGrip.y + (28.5 * sinR + 12.2 * cosR) * handScale;
    const rElbowX = rWristX + (compactView ? 128 : 196) * handScale;
    const rElbowY = Math.max(rWristY + (compactView ? 105 : 122) * handScale, this.h + 46);
    if (typeof HandArt !== "undefined" && HandArt.drawRightFront) {
      HandArt.drawSleeve(ctx, false, rWristX, rWristY, rElbowX, rElbowY, handScale);
      HandArt.drawRightFront(ctx, hGrip.x, hGrip.y, rAng, handScale);
    }
    ctx.restore();

    // 8) 左侧 CNC 折弯手摇曲柄与玫瑰木 T 字握丸 (居中纺车轮左侧圆周旋转!)
    const ca = this.phase === "reel" || this.catchFx ? (this.crankAngle || 0) : 2.35;
    const hubX = rcx - 8 * u, hubY = rcy + 3 * u;
    const orbitRx = 22.5 * u, orbitRy = 17.5 * u;
    const kx = hubX + Math.cos(ca) * orbitRx;
    const ky = hubY + Math.sin(ca) * orbitRy;
    const elbowCrankX = hubX + Math.cos(ca - 0.42) * (orbitRx * 0.56);
    const elbowCrankY = hubY + Math.sin(ca - 0.42) * (orbitRy * 0.56);

    if (this.phase === "reel" && !this.reducedMotion) {
      ctx.save();
      const span = slipping ? 1.25 : 1.55;
      const startA = slipping ? ca : ca - span;
      const endA = slipping ? ca + span : ca;
      const arcG = ctx.createLinearGradient(hubX - orbitRx, hubY, hubX + orbitRx, hubY);
      if (tension >= 0.72 || slipping) {
        arcG.addColorStop(0, "rgba(255, 102, 56, 0.58)");
        arcG.addColorStop(1, "rgba(255, 196, 118, 0.12)");
      } else {
        arcG.addColorStop(0, "rgba(255, 244, 190, 0.42)");
        arcG.addColorStop(1, "rgba(166, 245, 206, 0.12)");
      }
      ctx.strokeStyle = arcG;
      ctx.lineWidth = 5.0 * u;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let sIdx = 0; sIdx <= 14; sIdx++) {
        const a = startA + (endA - startA) * (sIdx / 14);
        const px = hubX + Math.cos(a) * orbitRx;
        const py = hubY + Math.sin(a) * orbitRy;
        if (sIdx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#182028";
    ctx.lineWidth = 5.2 * u;
    ctx.beginPath();
    ctx.moveTo(rcx, rcy); ctx.lineTo(elbowCrankX, elbowCrankY); ctx.lineTo(kx, ky);
    ctx.stroke();
    ctx.strokeStyle = themes.reel[1];
    ctx.lineWidth = 3.0 * u;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 0.95 * u;
    ctx.stroke();

    ctx.fillStyle = themes.ring;
    ctx.strokeStyle = "#1a2028";
    ctx.lineWidth = 1.15 * u;
    ctx.beginPath(); ctx.arc(rcx, rcy, 4.1 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#262e38";
    ctx.beginPath(); ctx.arc(rcx, rcy, 1.7 * u, 0, Math.PI * 2); ctx.fill();

    const drawTKnob = () => {
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(0.18 + Math.sin(ca) * 0.08);
      const knobG = ctx.createLinearGradient(0, -5.2 * u, 0, 5.2 * u);
      knobG.addColorStop(0, "#76543b");
      knobG.addColorStop(0.48, "#3a281c");
      knobG.addColorStop(1, "#1a130e");
      ctx.fillStyle = knobG;
      ctx.strokeStyle = "#1a1410";
      ctx.lineWidth = 1.15 * u;
      ctx.beginPath();
      ctx.roundRect(-8.2 * u, -4.8 * u, 16.4 * u, 9.6 * u, 4.0 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = themes.ring;
      ctx.beginPath();
      ctx.ellipse(-6.4 * u, 0, 1.3 * u, 3.2 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    if (!(this.phase === "reel" || this.catchFx)) {
      drawTKnob();
    } else {
      // 9) 收杆/起鱼阶段: 居中纺车轮左侧 3× 手绘左手 + 复古腕表二段腕关节圆周摇轮!
      const recoilX = slipping ? (-16 + Math.sin(this.t * 44) * 2.4) * u : 0;
      const recoilY = slipping ? (10 + Math.cos(this.t * 48) * 2.4) * u : 0;
      const hx = kx + recoilX;
      const hy = ky + recoilY;

      const baseLeftX = hubX - (compactView ? 128 : 186) * handScale;
      const baseLeftY = Math.max(hy + (compactView ? 105 : 124) * handScale, this.h + 44);
      const armFwdAng = Math.atan2(hy - baseLeftY, hx - baseLeftX);
      const lHandAng = armFwdAng * 0.44 - 0.10 + Math.sin(ca) * 0.10;
      const cosL = Math.cos(lHandAng), sinL = Math.sin(lHandAng);
      const lWristX = hx + (-34.5 * cosL - 2.0 * sinL) * handScale;
      const lWristY = hy + (-34.5 * sinL + 2.0 * cosL) * handScale;

      if (typeof HandArt !== "undefined" && HandArt.drawLeftFront) {
        if (!slipping) {
          HandArt.drawLeftBack(ctx, hx, hy, lHandAng, handScale);
          drawTKnob();
          HandArt.drawSleeve(ctx, true, lWristX, lWristY, baseLeftX, baseLeftY, handScale);
          HandArt.drawLeftFront(ctx, hx, hy, lHandAng, handScale, false);
        } else {
          drawTKnob();
          if (!this.reducedMotion) {
            ctx.strokeStyle = "rgba(255, 162, 92, 0.88)";
            ctx.lineWidth = 1.6 * u;
            ctx.beginPath();
            ctx.arc(kx, ky, 13 * u, -2.5, -0.7);
            ctx.stroke();
          }
          HandArt.drawSleeve(ctx, true, lWristX, lWristY, baseLeftX, baseLeftY, handScale);
          HandArt.drawLeftFront(ctx, hx, hy, lHandAng, handScale, true);
        }
      } else {
        drawTKnob();
      }
    }
    ctx.restore();
  },
};
