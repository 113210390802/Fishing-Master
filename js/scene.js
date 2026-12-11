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
  retrieveFx: null,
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
      try { this._observer = new ResizeObserver(() => this.resize()); this._observer.observe(canvas); } catch (_) { /* ignore */ }
    }
    this._onResize = () => this.resize();
    window.addEventListener("resize", this._onResize);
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

  dispose() {
    cancelAnimationFrame(this.raf);
    this._observer?.disconnect();
    window.removeEventListener("resize", this._onResize);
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
      const targetHy = h * 0.40;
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
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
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
      if (this.catchFx?.start) {
        const p = this.catchFx.start;
        p.x *= sx; p.y *= sy; p.length *= Math.min(sx,sy);
        p.hook.x *= sx; p.hook.y *= sy;
      }
      if (this.retrieveFx) { this.retrieveFx.sx *= sx; this.retrieveFx.sy *= sy; }
    }
  },

  /* ---------- 对外接口 ---------- */
  setLoc(id) {
    this.loc = SCENES3[id] ? id : "shimanto";
    this.fly = null;
    this.retrieveFx = null;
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

  skinWearScale(slot, id) {
    if (!id || id === "default" || typeof S === "undefined") return 0;
    const w = S.skinMeta?.[slot]?.[id]?.wear;
    return typeof wearFxScale === "function" ? wearFxScale(w) : (w >= 0.38 ? 0 : 1);
  },

  baitWearScale() {
    if (typeof S === "undefined" || typeof BAITS === "undefined") return 0;
    const idx = S.curBait ?? S.baitLv ?? 0;
    const b = BAITS[idx] || BAITS[0];
    if (!b) return 0;
    const w = S.baitMeta?.[b.id]?.wear;
    return typeof wearFxScale === "function" ? wearFxScale(w) : (w >= 0.38 ? 0 : 1);
  },

  skinFxColor() {
    if (typeof skinById === "function" && typeof S !== "undefined") {
      const rod = skinById("rod", S.curSkin?.rod);
      if (rod && rod.id !== "default" && rod.accent && this.skinWearScale("rod", rod.id) > 0) return rod.accent;
      const fl = skinById("float", S.curSkin?.float);
      if (fl && fl.id !== "default" && fl.accent && this.skinWearScale("float", fl.id) > 0) return fl.accent;
      if (typeof BAITS !== "undefined" && this.baitWearScale() > 0) {
        const b = BAITS[S.curBait ?? S.baitLv ?? 0] || BAITS[0];
        if (b?.fx?.core) return b.fx.core;
      }
    }
    return "#ffe48a";
  },

  initAmbientFx() {
    this.ambientFx = [];
    for (let i = 0; i < 18; i++) {
      this.ambientFx.push({
        x: Math.random(), y: Math.random(),
        r: 1.6 + Math.random() * 2.6,
        vx: (Math.random() - 0.35) * 0.026,
        vy: 0.011 + Math.random() * 0.020,
        ph: Math.random() * Math.PI * 2,
      });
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
    // 让饵落在竿身一侧的远方水域，避开正中竿身；蓄力越足，落点越接近地平线。
    const p = Math.max(0, Math.min(1, power));
    const depth = 0.40 - p * 0.28;
    return { x: this.w * ((this.w < 760 ? 0.34 : 0.42) + p * 0.04), y: this.yOf(depth) };
  },

  castArc(power, start, end, t) {
    const height = Math.min(this.h * 0.28, 42 + 74 * power) * (this.reducedMotion ? 0.4 : 1);
    return {
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t - 4 * t * (1 - t) * height,
    };
  },

  castOrigin() { const tip = this.rodTip(); return { x: tip.x, y: tip.y }; },

  castTo(power, cb) {
    const { x: tx, y: ty } = this.landing(power);
    this.snapFx = null;
    this.retrieveFx = null;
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
    const target = typeof G !== "undefined" ? G.target : null;
    const isBoss = !!target?.boss;
    const isSsr = target?.rarity === "SSR";
    this.spawnPlume(this.float.x, this.float.y, isBoss ? 1.45 : isSsr ? 1.20 : 0.95);
    this.spawnRing(this.float.x, this.float.y, isBoss ? 2.45 : 1.85, isBoss ? "rgba(255,96,76," : "rgba(255,228,158,");
    if (isBoss || isSsr) {
      this.spawnRing(this.float.x, this.float.y, isBoss ? 1.75 : 1.45, isBoss ? "rgba(255,204,112," : "rgba(255,244,180,");
      this.spawnBurst(this.float.x, this.float.y, isBoss ? "#ff684e" : "#ffe68a", isBoss ? 22 : 14);
    }
    this.spawnRing(this.float.x, this.float.y, 1.10);
    this.spawnDrops(this.float.x, this.float.y, isBoss ? 18 : 12);
    if (!this.reducedMotion) this.addShake(isBoss ? 6.5 : isSsr ? 4.2 : 2.5);
  },

  reel(p, held) { this.phase = "reel"; this.progress = p; this.reelHeld = !!held; },

  retrieve({onDone,onSnag}) {
    this.phase = "retrieve";
    this.fly = null;
    this.reelHeld = true;
    this.float.nibT = 0;
    this.wakeTrail = [];
    this.retrieveFx = {
      sx:this.float.x, sy:this.float.y, t:0, dur:2.05,
      snagAt:onSnag ? .32+Math.random()*.16 : null,
      onDone,onSnag,tick:0,
    };
  },

  snagged() {
    this.retrieveFx = null;
    this.float.baseX = this.float.x;
    this.float.baseY = this.float.y;
    this.float.latX = 0; this.float.tugK = 0;
    this.reel(0,false);
    this.onFishSurge(1,"SR");
  },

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
    this.retrieveFx = null;
    this.fly = null;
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
    this.retrieveFx = null;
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
    const c1x = bx + (tip.x - bx) * 0.36;
    const c1y = by - (by - tip.y) * 0.56 - arch * 0.36;
    const c2x = bx + (tip.x - bx) * 0.66;
    const c2y = Math.min(tip.y - arch * 0.52, by - (by - tip.y) * 0.94);
    const pt = (k) => {
      if (typeof TackleRig !== "undefined" && TackleRig.ready) return TackleRig.projectAt(k);
      const a = 1 - k;
      return {
        x: a * a * a * bx + 3 * a * a * k * c1x + 3 * a * k * k * c2x + k * k * k * tip.x,
        y: a * a * a * by + 3 * a * a * k * c1y + 3 * a * k * k * c2y + k * k * k * tip.y,
      };
    };
    const kBreak = (0.29 + 1.72 * 0.48) / (0.29 + 1.72);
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

  caught(rarity, item, encounter = {}, start = null) {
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
    this.catchFx = { item: item || null, rarity, x, y, t: 0, dur: 0.82, start, hookSite:encounter.hookSite || "mouth" };
    this.phase = "catch";
    this.addShake(rarity === "SSR" ? 10 : rarity === "SR" ? 5 : 2.2);
    this.reelHeld = false;
  },

  flash() { this.bolt = null; this.boltBranches = null; this.flashAlpha = this.reducedMotion ? 0 : 0.58; },
  addShake(v) { this.shake = Math.max(this.shake, v); },

  /* ---------- 构建生态元素 ---------- */
  build() {
    const P = SCENES3[this.loc];
    this.fly = null; this.retrieveFx = null; this.phase = "idle"; this.float.vis = false;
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
    const winding = R ? !!R.winding : false;
    const slipping = R ? !winding : false;
    const surge = R ? (R.surge || 0) : 0;
    const headshake = R ? (R.headshake || 0) : 0;
    return { R, fishStam, humStam, tension, winding, slipping, surge, headshake };
  },

  /* ---------- 右侧斜持鱼竿的竿尖目标，交给三维钓具统一投影 ---------- */
  rodTip() {
    const w = this.w, h = this.h;
    const compact = w < 760;
    const view = typeof TackleRig !== "undefined" ? TackleRig.framing(w,h) : null;
    const poseScale = view ? view.height / 420 : 1;
    let bx = view ? view.left + view.width * .98 : w * (compact ? .98 : .88);
    let by = view ? view.top + view.height * 1.08 : h * 1.08;
    const baseTipX = view ? view.tip.x : w * (compact ? .32 : .40);
    let tipX = baseTipX;
    let tipY = view ? view.tip.y : h * (compact ? .24 : .22);
    let arch = 6; // 笔直挺立微弧

    if (this.phase === "charge") {
      // 过顶正抛蓄力: 竿身笔直向后上方微微扬起蓄能
      tipY -= this.chargePower * 42 * poseScale;
      tipX += this.chargePower * 8 * poseScale;
      by += this.chargePower * 12 * poseScale;
      arch = -16 - this.chargePower * 28;
    }
    if (this.fly && this.fly.t < 0) {
      const back = Math.max(0, Math.min(1, 1 + this.fly.t / 0.20));
      const snap = Math.sin((1 - back) * Math.PI);
      tipY += (-this.chargePower * 48 * back + snap * 48) * poseScale;
      arch = (-16 - this.chargePower * 28) * back + snap * 44;
    }
    if (this.phase === "bite") {
      // 咬钩猛顿竿梢: 竿尖直朝水面狠狠下压!
      tipY += (58 + Math.sin(this.t * 30) * 9) * poseScale;
      by -= 14 * poseScale;
      arch = 72 + Math.sin(this.t * 30) * 12;
    }
    if (this.phase === "retrieve") {
      tipY += (9+Math.sin(this.t*6)*2)*poseScale;
      arch = 14;
    }
    if (this.phase === "reel") {
      const { R, fishStam, humStam, tension, winding, slipping, surge, headshake } = this.rodState();
      const rarityLoad = R ? ({ T: 0.45, N: 0.68, R: 0.85, SR: 1.04, SSR: 1.25, BOSS: 1.38 }[R.rarity] || 0.78) : 0.75;
      const load = rarityLoad * (0.42 + 0.58 * fishStam);
      const swayX = (this.float.x / w - .42) * (view ? view.width : w) * .20;
      tipX += R ? (R.aimX - 0.5) * 12 * poseScale : 0;
      const pumpWave = Math.sin(this.t * 4.8);
      const yank = Math.max(surge, this.surgeYank || 0);
      const dangerVib = (!this.reducedMotion && tension > 0.68)
        ? Math.sin(this.t * 62) * (tension - 0.65) * 16
        : 0;

      // 手柄保持在右侧，竿尖随鱼的拉力和收线节奏起伏。
      by = h * 1.08 - (this.reelHeld ? pumpWave * 7 : 0);

      if ((humStam < 0.32 || tension > 0.78) && !this.reducedMotion) {
        bx += Math.sin(this.t * 42) * (tension > 0.78 ? 3.8 : 2.6);
        by += Math.cos(this.t * 47) * (tension > 0.78 ? 3.2 : 2.4);
      }

      const pumpY = winding
        ? -pumpWave * 14 + yank * 22 + headshake * 6.5
        : (slipping ? 26 + Math.sin(this.t * 34) * 9 + yank * 24 : Math.sin(this.t * 22) * 6 + yank * 16);
      const jitterX = !this.reducedMotion
        ? (slipping
            ? Math.cos(this.t * 37) * 7.5 + (this.surgeYankDir || 1) * yank * 12
            : headshake * (4.5 + load * 3) + (this.surgeYankDir || 1) * yank * 9)
        : 0;

      // 张力越高竿尖下压弯弓越狠，直逼爆竿极限!
      tipX = baseTipX + swayX + (jitterX + dangerVib) * poseScale;
      tipY = (view ? view.top + view.height * .18 : h * .18) + (load * 28 + tension * 48 + pumpY) * poseScale;
      arch = 48 + load * 44 + tension * 72 + yank * 22 + (slipping ? 18 : 0);
    }
    if (this.catchFx) {
      const k = Math.min(1, this.catchFx.t / this.catchFx.dur);
      const whip = Math.sin(Math.PI * Math.min(1, k * 1.15));
      by -= 18 * (1 - k * 0.5);
      tipY -= whip * (this.reducedMotion ? 16 : 62) * poseScale;
      arch = (1 - k) * 64 + whip * 22;
    }
    if (this.snapFx) {
      const sf = this.snapFx;
      const damp = Math.exp(-sf.t * 4.6);
      const osc = Math.sin(sf.t * 28) * damp;
      if (sf.kind === "line") {
        // 切线瞬间弹性剧烈向后上方弹回抖动!
        tipY -= (68 * damp + osc * 34) * poseScale;
        tipX += osc * 22 * poseScale;
        arch = -38 * damp + osc * 24;
      } else {
        // 爆竿瞬间断杆下半截骤然回弹震颤
        tipY -= (32 * damp + osc * 16) * poseScale;
        tipX += osc * 14 * poseScale;
        arch = -18 * damp + osc * 14;
      }
    }
    if (typeof TackleRig !== "undefined" && TackleRig.ready) {
      return TackleRig.prepare(this, { x: tipX, y: tipY, arch });
    }
    return { x: tipX, y: tipY, bx, by, arch };
  },

  catchPose() {
    const fx = this.catchFx;
    if (!fx) return null;
    const k = Math.min(1, fx.t / fx.dur);
    const lift = 1 - Math.pow(1 - k, 3);
    const scale = this.scaleOf(fx.y);
    const start = fx.start;
    const length0 = start?.length || 76+scale*60;
    const length = Math.min(this.w*.35,length0+36*lift);
    const hook0 = start?.hook || {x:fx.x,y:fx.y};
    const hook = {
      x:hook0.x+(this.w*.50-hook0.x)*lift*.55,
      y:hook0.y-lift*Math.min(this.h*.34,98+60*scale)*(this.reducedMotion?.45:1),
    };
    const heading = start?.options.heading || 1;
    const angle0 = start?.options.angle || 0;
    // Hang from the actual landmark, including curled eel/ribbonfish tails.
    const hang = FishArt.attachmentPoint(fx.item,0,0,length,0,{heading},fx.hookSite);
    const turn = -Math.PI/2-Math.atan2(hang.y,hang.x)-angle0;
    const angle = angle0+Math.atan2(Math.sin(turn),Math.cos(turn))*lift*.78+Math.sin(k*16)*.12*(1-k);
    const phase = (start?.phase || 0)+fx.t*5;
    const options = {heading,angle,scaleY:(start?.options.scaleY || 1)*(1-lift)+lift,
      swim:fx.item?.rarity !== "T",swimAmp:(start?.options.swimAmp || .045)*(1-lift)+.035*lift,natural:true};
    const offset = FishArt.attachmentPoint(fx.item,0,0,length,phase,options,fx.hookSite);
    return {item:fx.item,x:hook.x-offset.x,y:hook.y-offset.y,length,angle,phase,options,hook,hookSite:fx.hookSite};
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
        if (F.trail.length > 13) F.trail.shift();
        if (!this.reducedMotion && F.power >= 0.72 && Math.random() < 0.45) {
          this.spawnBurst(point.x, point.y, this.skinFxColor(), 1);
        }
        if (p >= 1) {
          F.done = true;
          const isDeep = F.power >= 0.72;
          const fxCol = this.skinFxColor();
          this.fly = null;
          this.float.x = F.tx; this.float.y = F.ty;
          this.float.baseX = F.tx; this.float.baseY = F.ty;
          this.float.vis = true;
          this.phase = "wait";
          this.spawnPlume(F.tx, F.ty, isDeep ? 1.25 : 0.88);
          this.spawnDrops(F.tx, F.ty, isDeep ? 16 : 11);
          this.spawnRing(F.tx, F.ty, isDeep ? 1.95 : 1.55, isDeep ? "rgba(255, 228, 138," : undefined);
          this.spawnRing(F.tx, F.ty, 0.85);
          if (isDeep) this.spawnBurst(F.tx, F.ty, fxCol, 16);
          if (F.cb) F.cb();
        }
      }
    }

    // 等待/咬钩涟漪与水底气泡
    if (this.retrieveFx && this.phase === "retrieve" && !(typeof G !== "undefined" && G.paused)) {
      const F = this.retrieveFx;
      F.t += clockDt;
      const p = Math.min(1,F.t/F.dur);
      const tip = this.rodTip();
      const near = {x:Math.min(w*.62,tip.x-24),y:Math.min(h*.69,F.sy+(h-F.sy)*.30)};
      const onWater = p < .72;
      const k = onWater ? p/.72 : (p-.72)/.28;
      const from = onWater ? {x:F.sx,y:F.sy} : near;
      const to = onWater ? near : {x:tip.x+5,y:tip.y+52};
      this.float.x = from.x+(to.x-from.x)*k;
      this.float.y = from.y+(to.y-from.y)*k;
      this.crankAngle += dt*7.4;
      this.reelSpin = this.crankAngle*5.2;
      F.tick += clockDt;
      if (F.tick >= .09) { F.tick = 0; AudioFX.reelTick(); }
      if (onWater) {
        this.wakeTrail.push({x:this.float.x,y:this.float.y,life:0});
        if (this.wakeTrail.length>24) this.wakeTrail.shift();
      }
      if (F.onSnag && p >= F.snagAt) {
        this.retrieveFx = null;
        F.onSnag();
      } else if (p >= 1) {
        this.retrieveFx = null;
        F.onDone();
      }
    }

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
      const { R, winding, slipping, surge, headshake } = this.rodState();
      const fishPos = R ? R.fishX : 0.5;

      // 双向拔河拉锯: 扬竿摇轮把鱼往岸边拽(+pumpPull)，大鱼发力/失位把鱼线往深水猛扯(-fishYank)!
      const pumpPull = this.reelHeld ? Math.max(0, Math.sin(this.t * 4.8)) * 0.055 : 0;
      const fishYank = (R ? (R.tugOffset || 0) * 0.85 + surge * 0.13 : 0) + (slipping ? 0.08 : 0);
      const wantK = Math.max(-0.06, Math.min(0.98, baseK + pumpPull - fishYank));
      this.float.tugK = (this.float.tugK || 0) + (wantK - (this.float.tugK || 0)) * Math.min(1, 9.5 * dt);
      const k = this.float.tugK;

      // 鱼在横向条偏左(<0.5)则水面落点向左猛窜，偏右(>0.5)则向右猛窜 + 摇头摆尾拉扯!
      const targetLat = (fishPos - 0.5) * w * 0.28 * (1 - Math.max(0, k) * 0.30)
        + headshake * (w < 760 ? 4 : 8)
        + Math.sin(this.t * 7.6) * 4 * (1 - Math.max(0, k) * 0.25);
      this.float.latX = (this.float.latX || 0) + (targetLat - (this.float.latX || 0)) * Math.min(1, 8.2 * dt);
      const nx = Math.max(w * 0.16, Math.min(w * 0.59, this.float.baseX + (w * 0.43 - this.float.baseX) * Math.max(0, k) * 0.45 + this.float.latX));
      // 保持水面挣扎真鱼清晰呈现在居中圆弧仪表盘正上方的开阔水面，完全不与仪表胶囊重叠!
      const clearBottomY = Math.max(this.yOf(0.16), h - (w < 760 ? 160 : 218));
      const reelStartY = Math.min(this.float.baseY, clearBottomY - 14);
      const reelNearY = Math.min(this.yOf(0.52), clearBottomY - 4);
      const ny = Math.max(this.yOf(0.05), Math.min(clearBottomY, reelStartY + (reelNearY - reelStartY) * k));
      this.float.x = nx;
      this.float.y = ny;

      this.wakeTrail.push({ x: nx, y: ny, life: 0 });
      if (this.wakeTrail.length > 32) this.wakeTrail.shift();

      // 曲柄约每秒一圈；止逆结构在松手或鱼冲刺时锁住摇柄。
      const crankVel = this.reelHeld
        ? (6.2 + Math.max(0, -Math.sin(this.t * 4.8)) * 1.5)
        : 0;
      this.crankAngle = (this.crankAngle || 0) + dt * crankVel;
      this.reelSpin = this.crankAngle * 5.2;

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
              kind: "burst", x: tip.bx * 0.84 + tip.x * 0.16, y: this.h * 0.80,
              vx: (Math.random() - 0.5) * 95, vy: -35 - Math.random() * 75,
              ttl: 0.34, life: 0, color: tens >= 0.80 ? "#ff4e32" : "#ffb35c", r: 2.0 + tens * 0.8, star: tens >= 0.78,
            });
          } else if (winding && Math.random() < 0.55) {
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

    /* 12. 柔和电影暗角 (复用预缓存渐变) + 区域氛围微粒 + BOSS警戒与高张力边缘脉动 */
    if (this._vignetteGrad) {
      ctx.fillStyle = this._vignetteGrad;
      ctx.fillRect(0, 0, w, h);
    }
    this.drawActionOverlays(ctx);
  },

  drawActionOverlays(ctx) {
    const w = this.w, h = this.h;
    if (!this.ambientFx) this.initAmbientFx();

    // 1. 七大水域专属动态氛围微粒（樱花瓣 / 萤火 / 龙宫星泡 / 海面碎光）
    if (!this.reducedMotion) {
      ctx.save();
      const loc = this.loc;
      for (const p of this.ambientFx) {
        if (loc === "ryugu") {
          p.y -= p.vy * 0.016;
          p.x += Math.sin(this.t * 1.4 + p.ph) * 0.0005;
          if (p.y < 0) { p.y = 1.02; p.x = Math.random(); }
          const px = p.x * w, py = p.y * h;
          const alpha = 0.25 + 0.25 * Math.sin(this.t * 2.5 + p.ph);
          ctx.strokeStyle = `rgba(130, 245, 232, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(px, py, p.r, 0, Math.PI * 2); ctx.stroke();
        } else if (loc === "shimanto") {
          p.y += p.vy * 0.014;
          p.x += (p.vx + Math.sin(this.t * 1.2 + p.ph) * 0.018) * 0.016;
          if (p.y > 0.92 || p.x < -0.05 || p.x > 1.05) { p.y = -0.03; p.x = Math.random(); }
          const px = p.x * w, py = p.y * h;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(this.t * 0.9 + p.ph);
          ctx.fillStyle = "rgba(255, 206, 222, 0.45)";
          ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.45, p.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (loc === "amazon" || loc === "mekong") {
          p.x += Math.sin(this.t * 0.7 + p.ph) * 0.0007;
          p.y += Math.cos(this.t * 0.9 + p.ph) * 0.0005;
          const px = ((p.x % 1) + 1) % 1 * w, py = (0.18 + (((p.y % 1) + 1) % 1) * 0.62) * h;
          const a = 0.14 + 0.34 * Math.max(0, Math.sin(this.t * 2.6 + p.ph));
          ctx.fillStyle = `rgba(218, 255, 148, ${a.toFixed(3)})`;
          ctx.beginPath(); ctx.arc(px, py, p.r * 0.85, 0, Math.PI * 2); ctx.fill();
        } else {
          p.x += (p.vx * 0.5) * 0.016;
          p.y += Math.sin(this.t + p.ph) * 0.0003;
          if (p.x < 0) p.x = 1; if (p.x > 1) p.x = 0;
          const px = p.x * w, py = (0.20 + (((p.y % 1) + 1) % 1) * 0.60) * h;
          const a = 0.10 + 0.20 * Math.max(0, Math.sin(this.t * 2.2 + p.ph));
          ctx.fillStyle = loc === "lochness"
            ? `rgba(182, 214, 245, ${a.toFixed(3)})`
            : `rgba(255, 244, 198, ${a.toFixed(3)})`;
          ctx.beginPath(); ctx.arc(px, py, p.r * 0.75, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    // 2. 高张力危险红光脉动 / 悬赏红鱼 BOSS 咬钩警戒红晕
    const target = typeof G !== "undefined" ? G.target : null;
    const tension = (this.phase === "reel" && typeof G !== "undefined" && G.reel) ? (G.reel.tension || 0) : 0;
    const dangerK = tension >= 0.72 ? Math.min(1, (tension - 0.72) / 0.26) : 0;
    const bossBite = this.phase === "bite" && !!target?.boss;
    const ssrBite = this.phase === "bite" && !bossBite && target?.rarity === "SSR";
    if (!this.reducedMotion && (dangerK > 0 || bossBite || ssrBite)) {
      const pulse = 0.65 + 0.35 * Math.sin(this.t * (bossBite ? 14 : 11));
      const alpha = bossBite ? 0.30 * pulse : ssrBite ? 0.20 * pulse : (0.12 + 0.26 * dangerK) * pulse;
      const rgb = ssrBite ? "248, 206, 92" : "235, 58, 42";
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      g.addColorStop(0, `rgba(${rgb}, 0)`);
      g.addColorStop(1, `rgba(${rgb}, ${alpha.toFixed(3)})`);
      ctx.fillStyle = g;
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
        ctx.drawImage(bgCanvas, 0, sy0, dw, srcH, Math.round((dx + shiftX) * 2) * 0.5, y0i, dw, dstH);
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
  strugglingFishPose() {
    if (this.phase !== "reel" || this.catchFx || !this.float.vis) return null;
    const item = typeof G !== "undefined" ? G.target : null;
    if (!item) return null;
    const { R, winding, slipping, surge, fishStam, headshake } = this.rodState();
    const s = this.scaleOf(this.float.y);
    const dir = R ? (R.fishDir || 1) : 1;
    const motion = R?.profile || fishMotionProfile(item);
    const sizeMul = item.rarity === "T" ? 0.78 : Math.min(1.65, 0.72 + Math.log2(1 + (item.wMax || 1)) * 0.11);
    const length = Math.max(30,(48+44*s)*sizeMul)*(item.rarity === "T" ? .8 : 1);
    const jump = motion.leap && surge > 0.35 ? Math.sin((surge - 0.35) / 0.65 * Math.PI) * 20 * s : 0;
    const pumpTurn = winding ? Math.max(0,Math.sin(this.t*4.8))*.35 : 0;
    const exhausted = fishStam < .22 ? 1-fishStam/.22 : 0;
    const tailHook = R?.hookSite === "tail";
    const angle = dir*(-.10+pumpTurn*.22+Math.sin(this.t*(4+surge*4))*(.05+surge*.08)-exhausted*.3-jump*.012)
      + (tailHook ? Math.sin(this.t*16)*.12*fishStam : 0);
    const phase = this.t*motion.swimRate*(exhausted ? .6 : 1+surge*.6);
    const options = {heading:dir,angle,scaleY:.74+exhausted*.048,
      swim:item.rarity !== "T",swimAmp:motion.tail*(exhausted ? .65 : 1+surge*.8)*(tailHook ? 1.3 : 1),natural:true};
    const hookSite = tailHook ? "tail" : "mouth";
    const hook = {x:this.float.x+headshake*3*s,y:this.float.y+(2+motion.depth*4)*s-jump};
    const offset = FishArt.attachmentPoint(item,0,0,length,phase,options,hookSite);
    const x = hook.x-offset.x, y = hook.y-offset.y;
    const tail = FishArt.attachmentPoint(item,x,y,length,phase,options,"tail");
    return {item,x,y,length,phase,options,hook,hookSite,tail,s,dir,surge,slipping,motion};
  },

  drawStrugglingFish(ctx) {
    const pose = this.strugglingFishPose();
    if (!pose) return;
    const {item,x:fx,y:fy,length:fishLen,s,dir,surge,slipping,motion} = pose;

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
    ctx.rect(fx - fishLen, fy - fishLen, fishLen * 2, this.float.y + 14 * s - (fy - fishLen));
    ctx.clip();
    ctx.globalAlpha = item.rarity === "T" ? .78 : .90-motion.depth*.22;
    FishArt.draw(ctx,item,fx,fy,fishLen,pose.phase,pose.options);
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
    const tailX = pose.tail.x;
    const tailSplash = Math.abs(Math.sin(this.t * 22));
    ctx.fillStyle = `rgba(245, 253, 255, ${(0.50 + tailSplash * 0.38).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(tailX, pose.tail.y, (7 + surge * 9) * s, (3.2 + tailSplash * 4.5) * s, dir * -0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawHook(ctx,point,toward,length) {
    const r = Math.max(1.5,Math.min(2.8,length*.018));
    ctx.save();
    ctx.translate(point.x,point.y);
    ctx.rotate(Math.atan2(toward.y-point.y,toward.x-point.x)+Math.PI/2);
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(230,239,231,.92)";
    ctx.lineWidth = .9;
    ctx.beginPath();
    ctx.moveTo(0,-r*2.4);ctx.lineTo(0,-r);
    ctx.quadraticCurveTo(0,r*1.1,r,r*.6);
    ctx.quadraticCurveTo(r*1.8,0,r*.8,-r*.35);
    ctx.stroke();
    ctx.restore();
  },

  /* ---------- 钓线与中式立漂 ---------- */
  drawLineAndFloat(ctx) {
    const tip = this.rodTip();
    const caught = this.catchPose();
    const fish = this.strugglingFishPose();
    const showFloat = !caught && (this.float.vis || (this.fly && this.fly.t >= 0));
    // 远处浮漂保留最低可读尺寸，避免落点缩成无法辨认的一点。
    const s = Math.max(0.72, this.scaleOf(this.float.y));
    const { R, slipping, surge } = this.rodState();
    let fx = this.float.x;

    const nibDip = this.float.nibT > 0 && !this.fly ? Math.sin(Math.min(1, this.float.nibT / 0.58) * Math.PI) * 6.5 * s : 0;
    const dip = this.phase === "bite"
      ? (11 + Math.sin(this.t * 22) * 2.8) * s
      : this.phase === "reel"
        ? (8.5 + surge * 5.5) * s
        : this.phase === "wait"
          ? Math.sin(this.t * 2.1) * 1.6 * s
          : 0;
    let fy = this.float.y + dip + nibDip;
    if (fish) {
      const dx = tip.x-fish.hook.x, dy = tip.y-fish.hook.y, dist = Math.max(1,Math.hypot(dx,dy));
      fx = fish.hook.x+dx/dist*22*s;
      fy = fish.hook.y+dy/dist*22*s;
    }

    if (this.fly && this.fly.trail?.length > 1) {
      ctx.save();
      const fxCol = this.skinFxColor();
      for (let i = 1; i < this.fly.trail.length; i++) {
        const a = this.fly.trail[i - 1], b = this.fly.trail[i];
        const ratio = i / this.fly.trail.length;
        ctx.strokeStyle = fxCol;
        ctx.globalAlpha = ratio * 0.65;
        ctx.lineWidth = (this.fly.power >= 0.72 ? 3.2 : 2.3) * ratio;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.restore();
    }

    const end = caught
      ? caught.hook
      : showFloat
        ? { x: fx, y: fy }
        : null;

    if (end) {
      // 搏鱼全程(含轻松拖动模式!)鱼线均处于紧绷高频震颤拉扯态!
      const tight = caught || this.phase === "bite" || this.phase === "reel" || this.phase === "retrieve";
      const sag = tight ? (slipping ? 0.3 : 1.0) : this.phase === "fly" ? 7 : 15;
      const vibAmp = this.phase === "reel" ? (1.8 + surge * 2.8 + (slipping ? 1.8 : 0)) : 1.5;
      const vib = tight && !this.reducedMotion ? Math.sin(this.t * 52) * vibAmp : 0;
      const mx = (tip.x + end.x) * 0.5 + vib, my = (tip.y + end.y) * 0.5 + sag;

      // 水下子线直连挣扎中的鱼嘴
      if (fish && !caught) {
        ctx.save();
        ctx.strokeStyle = "rgba(220, 248, 245, 0.58)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(fish.hook.x,fish.hook.y);
        ctx.stroke();
        ctx.restore();
        this.drawHook(ctx,fish.hook,tip,fish.length);
      }

      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(mx, my, end.x, end.y);
      ctx.strokeStyle = "rgba(12, 26, 30, 0.44)";
      ctx.lineWidth = 2.3;
      ctx.stroke();

      const tens = R ? (R.tension || 0) : 0;
      if (this.phase === "reel" && tens >= 0.75 && !this.reducedMotion && Math.random() < 0.32) {
        this.spawnBurst(mx, my, tens >= 0.88 ? "#ff684a" : "#ffe28a", 2);
      }
      ctx.strokeStyle = tens >= 0.78
        ? "rgba(255, 86, 62, 0.98)"
        : slipping || tens >= 0.58
          ? "rgba(255, 176, 118, 0.95)"
          : (LINES[S.lineLv || 0] || LINES[0]).screenColor;
      ctx.lineWidth = tens >= 0.78 ? 1.85 : tight ? 1.35 : 0.9;
      ctx.stroke();

      if (this.phase === "retrieve") {
        const bait = { x: fx - 4 * s, y: fy + 16 * s };
        ctx.strokeStyle = "rgba(220,242,232,.66)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(bait.x, bait.y); ctx.stroke();
        this.drawHook(ctx, bait, end, 80 * s);
        this.drawBaitOnHook(ctx, bait.x, bait.y, Math.max(0.75, s * 0.95), false);
      } else if (this.phase === "fly") {
        const bait = { x: fx - 3 * s, y: fy + 14 * s };
        ctx.strokeStyle = "rgba(220,242,232,.56)"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(bait.x, bait.y); ctx.stroke();
        this.drawHook(ctx, bait, end, 70 * s);
        this.drawBaitOnHook(ctx, bait.x, bait.y, Math.max(0.65, s * 0.85), false);
      } else if (this.phase === "wait") {
        const swayW = this.reducedMotion ? 0 : Math.sin(this.t * 2.3) * 3.5 * s;
        const bait = { x: fx + swayW, y: fy + 19 * s };
        ctx.save();
        ctx.globalAlpha = 0.58;
        ctx.strokeStyle = "rgba(204, 240, 236, 0.52)"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(fx, fy + 4 * s); ctx.quadraticCurveTo(fx + swayW * 0.5, fy + 12 * s, bait.x, bait.y); ctx.stroke();
        this.drawHook(ctx, bait, end, 70 * s);
        this.drawBaitOnHook(ctx, bait.x, bait.y, Math.max(0.72, s * 0.9), true);
        ctx.restore();
      }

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
      const hookX = tip.x + sway;
      const hookY = tip.y + 56;
      ctx.strokeStyle = (typeof LINES !== "undefined" && typeof S !== "undefined" ? (LINES[S.lineLv || 0] || LINES[0]).screenColor : null) || "rgba(232, 245, 240, 0.72)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(tip.x + sway * 0.45, tip.y + 30, hookX, hookY);
      ctx.stroke();
      ctx.strokeStyle = "#e8c878";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(hookX + 2.5, hookY + 4, 3.4, Math.PI * 0.15, Math.PI * 1.25);
      ctx.stroke();
      this.drawBaitOnHook(ctx, hookX + 1.5, hookY + 5.5, 1.05, false);
    }

    if (!showFloat) return;

    ctx.save();
    const waterY = this.float.y;
    const airborne = this.phase === "fly" || (this.retrieveFx && this.retrieveFx.t/this.retrieveFx.dur >= .72);
    const tilt = this.phase === "fly" ? -0.55 : this.phase === "reel" || this.phase === "retrieve" ? -0.32 : Math.sin(this.t * 1.9) * 0.04;

    if (!airborne) {
      ctx.save();
      ctx.translate(fx, waterY);
      ctx.scale(1, -0.55);
      ctx.globalAlpha = 0.28;
      this.paintQuillFloat(ctx, s, 0);
      ctx.restore();
    }

    if (!airborne) {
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

    if (!airborne) {
      ctx.save();
      ctx.strokeStyle = this.phase === "bite" ? "rgba(255, 215, 130, 0.78)" : "rgba(235, 248, 250, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(fx, waterY, 7.5 * s, 2.3 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(232, 248, 244, 0.26)";
      ctx.beginPath();
      ctx.ellipse(fx, waterY, 14 * s, 3.6 * s, 0, 0, Math.PI * 2);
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
    const fSkin = typeof skinById === "function" && typeof S !== "undefined" ? skinById("float", S.curSkin?.float) : null;
    const fid = fSkin?.id || "default";
    const bodyColors = fSkin?.body || ["#d4cbb4", "#fffcf0", "#9c927a"];
    const bodyW = 4.6 * s, bodyH = 10.5 * s;
    const segColors = fSkin?.segs || ["#ff4633", "#ffe159", "#55f29b", "#ff5938", "#ff3b28"];
    const segLen = 4.2 * s;
    const t = this.t || 0;
    const floatFx = this.skinWearScale("float", fid);

    // 0. 鱼饵水下/水面专属微特效（按鱼饵磨损品相控制：破损不堪/战痕累累不显示）
    const curBait = typeof BAITS !== "undefined" && typeof S !== "undefined" ? (BAITS[S.curBait ?? S.baitLv ?? 0] || BAITS[0]) : null;
    const baitFx = curBait?.fx ? this.baitWearScale() : 0;
    if (baitFx > 0 && curBait?.fx) {
      const bf = curBait.fx;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const baseY = bodyH * 0.72;
      const bPulse = this.reducedMotion ? 1 : 0.78 + 0.22 * Math.sin(t * 3.2);
      const bGlowR = (13 + 5 * baitFx) * s;
      const bgAura = ctx.createRadialGradient(0, baseY, 0, 0, baseY, bGlowR);
      bgAura.addColorStop(0, `rgba(${bf.rgb}, ${(0.28 * baitFx * bPulse).toFixed(3)})`);
      bgAura.addColorStop(1, `rgba(${bf.rgb}, 0)`);
      ctx.fillStyle = bgAura;
      ctx.beginPath(); ctx.ellipse(0, baseY, bGlowR, bGlowR * 0.36, 0, 0, Math.PI * 2); ctx.fill();

      if (!this.reducedMotion) {
        const bCount = baitFx >= 0.9 ? 4 : baitFx >= 0.65 ? 3 : 2;
        if (bf.kind === "ripple") {
          const rp = (t * 0.85) % 1;
          ctx.strokeStyle = `rgba(${bf.rgb}, ${(0.48 * baitFx * (1 - rp)).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.8, 1.05 * s);
          ctx.beginPath();
          ctx.ellipse(0, baseY, (6 + rp * 15) * s, (2 + rp * 4.8) * s, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let i = 0; i < bCount; i++) {
          const p = (t * (0.48 + (i % 2) * 0.16) + i / bCount) % 1;
          const a = Math.sin(p * Math.PI) * 0.72 * baitFx;
          const ang = t * 1.4 + i * 2.1;
          if (bf.kind === "prism") {
            const hue = (t * 90 + i * 72) % 360;
            const px = Math.cos(ang) * (5 + p * 9) * s;
            const py = baseY - p * 12 * s + Math.sin(ang) * 2.2 * s;
            const sr = (1.6 + (1 - p) * 1.6) * s;
            ctx.fillStyle = `hsla(${hue.toFixed(0)}, 92%, 76%, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(px, py - sr); ctx.lineTo(px + sr * 0.38, py - sr * 0.38);
            ctx.lineTo(px + sr, py); ctx.lineTo(px + sr * 0.38, py + sr * 0.38);
            ctx.lineTo(px, py + sr); ctx.lineTo(px - sr * 0.38, py + sr * 0.38);
            ctx.lineTo(px - sr, py); ctx.lineTo(px - sr * 0.38, py - sr * 0.38);
            ctx.closePath(); ctx.fill();
          } else if (bf.kind === "scent" || bf.kind === "chum") {
            const px = Math.sin(t * 2.1 + i * 2.3) * (4 + p * 8) * s;
            const py = baseY + (bf.kind === "chum" ? p * 6 : -p * 9) * s;
            ctx.fillStyle = `rgba(${bf.rgb}, ${(a * 0.85).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(px, py, (1.1 + (1 - p) * 1.3) * s, 0, Math.PI * 2); ctx.fill();
          } else {
            const px = Math.cos(ang) * (5 + p * 8) * s;
            const py = baseY - p * 10 * s;
            ctx.fillStyle = `rgba(${bf.rgb}, ${a.toFixed(3)})`;
            ctx.beginPath(); ctx.arc(px, py, (1.0 + (1 - p) * 1.1) * s, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    // 1. 专属水面光晕底座与动态涟漪（高级皮肤，按磨损品相控制）
    if (fid !== "default" && floatFx > 0) {
      ctx.save();
      const pulse = this.reducedMotion ? 1 : 0.78 + 0.25 * Math.sin(t * 3.8);
      const auraCol = fid === "sakura" ? "255, 160, 198" : fid === "cyber_blue" ? "48, 224, 255" : fid === "imperial_gold" ? "255, 214, 96" : "80, 245, 212";
      const auraR = (16 + 6 * floatFx) * s;
      const aura = ctx.createRadialGradient(0, bodyH * 0.45, 0, 0, bodyH * 0.45, auraR);
      aura.addColorStop(0, `rgba(${auraCol}, ${(0.42 * floatFx * pulse).toFixed(3)})`);
      aura.addColorStop(1, `rgba(${auraCol}, 0)`);
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.ellipse(0, bodyH * 0.45, auraR, auraR * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      if (!this.reducedMotion && floatFx >= 0.65) {
        const ringPhase = (t * 0.9) % 1;
        ctx.strokeStyle = `rgba(${auraCol}, ${(0.5 * floatFx * (1 - ringPhase)).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.9, 1.15 * s);
        ctx.beginPath();
        ctx.ellipse(0, bodyH * 0.45, (8 + ringPhase * 16) * s, (2.6 + ringPhase * 5.2) * s, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. 按皮肤绘制专属浮漂形态（非千篇一律的椭圆）
    const bg = ctx.createLinearGradient(-bodyW, 0, bodyW, 0);
    bg.addColorStop(0, bodyColors[0]);
    bg.addColorStop(0.45, bodyColors[1]);
    bg.addColorStop(1, bodyColors[2]);

    if (fid === "sakura") {
      // 樱花夜光漂：水面五瓣樱花浮托 + 水滴花蕾身 + 顶部发光花苞
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + (this.reducedMotion ? 0 : Math.sin(t * 1.4) * 0.12);
        ctx.fillStyle = i % 2 === 0 ? "rgba(255, 206, 224, 0.92)" : "rgba(244, 152, 186, 0.9)";
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 7.8 * s, bodyH * 0.42 + Math.sin(a) * 2.6 * s, 5.2 * s, 2.3 * s, a * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(0, -bodyH * 1.05);
      ctx.bezierCurveTo(bodyW * 1.3, -bodyH * 0.35, bodyW * 1.15, bodyH * 0.72, 0, bodyH * 0.92);
      ctx.bezierCurveTo(-bodyW * 1.15, bodyH * 0.72, -bodyW * 1.3, -bodyH * 0.35, 0, -bodyH * 1.05);
      ctx.fill();
      ctx.strokeStyle = "rgba(130, 52, 82, 0.55)"; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.restore();
    } else if (fid === "cyber_blue") {
      // 深海荧光蓝漂：菱形八面体科技浮标 + 双侧发光翼 + 旋转扫描环
      ctx.save();
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(0, -bodyH * 1.12);
      ctx.lineTo(bodyW * 1.28, -bodyH * 0.12);
      ctx.lineTo(bodyW * 0.85, bodyH * 0.65);
      ctx.lineTo(0, bodyH * 1.02);
      ctx.lineTo(-bodyW * 0.85, bodyH * 0.65);
      ctx.lineTo(-bodyW * 1.28, -bodyH * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#80f8ff"; ctx.lineWidth = 1.1; ctx.stroke();
      // 两侧悬浮科技翼片
      ctx.fillStyle = "rgba(0, 229, 255, 0.82)";
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sign * bodyW * 1.35, -bodyH * 0.3);
        ctx.lineTo(sign * bodyW * 2.25, -bodyH * 0.65);
        ctx.lineTo(sign * bodyW * 1.95, bodyH * 0.15);
        ctx.closePath();
        ctx.fill();
      }
      // 环绕倾斜全息光环
      ctx.strokeStyle = "rgba(128, 248, 255, 0.88)";
      ctx.lineWidth = Math.max(1, 1.3 * s);
      ctx.beginPath();
      ctx.ellipse(0, -bodyH * 0.08, bodyW * 2.2, bodyW * 0.65, this.reducedMotion ? 0.25 : Math.sin(t * 2.2) * 0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (fid === "imperial_gold") {
      // 黄金皇冠漂：宝瓶金身 + 三尖镂空皇冠浮座 + 顶部琥珀宝石
      ctx.save();
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(0, -bodyH * 1.02);
      ctx.bezierCurveTo(bodyW * 1.35, -bodyH * 0.55, bodyW * 1.45, bodyH * 0.55, 0, bodyH * 0.96);
      ctx.bezierCurveTo(-bodyW * 1.45, bodyH * 0.55, -bodyW * 1.35, -bodyH * 0.55, 0, -bodyH * 1.02);
      ctx.fill();
      ctx.strokeStyle = "#8a5a10"; ctx.lineWidth = 1; ctx.stroke();
      // 三尖黄金皇冠底座
      ctx.fillStyle = "#ffd54f";
      ctx.strokeStyle = "#9e6808"; ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-bodyW * 1.55, bodyH * 0.22);
      ctx.lineTo(-bodyW * 1.85, -bodyH * 0.45);
      ctx.lineTo(-bodyW * 0.72, -bodyH * 0.05);
      ctx.lineTo(0, -bodyH * 0.65);
      ctx.lineTo(bodyW * 0.72, -bodyH * 0.05);
      ctx.lineTo(bodyW * 1.85, -bodyH * 0.45);
      ctx.lineTo(bodyW * 1.55, bodyH * 0.22);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (fid === "dragon_jade") {
      // 龙宫碧玉漂：祥云翡翠宝葫芦身 + 卷云金翼 + 环绕水泡
      ctx.save();
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(0, -bodyH * 0.42, bodyW * 0.86, bodyH * 0.55, 0, 0, Math.PI * 2);
      ctx.ellipse(0, bodyH * 0.34, bodyW * 1.24, bodyH * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#a7ffeb"; ctx.lineWidth = 1; ctx.stroke();
      // 两侧金纹祥云翼
      ctx.strokeStyle = "#f5d67b"; ctx.lineWidth = Math.max(1.2, 1.5 * s);
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sign * bodyW * 1.05, 0);
        ctx.quadraticCurveTo(sign * bodyW * 2.1, -bodyH * 0.52, sign * bodyW * 1.65, -bodyH * 0.12);
        ctx.quadraticCurveTo(sign * bodyW * 2.25, bodyH * 0.28, sign * bodyW * 1.15, bodyH * 0.46);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(0, 0, bodyW, bodyH, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(24, 38, 38, 0.55)";
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.fillStyle = fSkin?.band1 || "#d94432";
      ctx.fillRect(-bodyW * 0.72, -bodyH * 0.55, bodyW * 1.44, bodyH * 0.28);
      ctx.fillStyle = fSkin?.band2 || "#f2cf78";
      ctx.fillRect(-bodyW * 0.78, -bodyH * 0.28, bodyW * 1.56, bodyH * 0.14);
    }

    // 3. 漂尾目数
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

    // 4. 漂顶专属饰件与实时动态微粒（按磨损品相逐档递减，破损/战痕不显示）
    const topY = -bodyH - segLen * 4.8;
    if (fid !== "default" && floatFx > 0) {
      ctx.save();
      ctx.globalAlpha = floatFx;
      const bob = this.reducedMotion ? 0 : Math.sin(t * 4.2) * 2.2 * s;
      const pCount = floatFx >= 0.9 ? 3 : floatFx >= 0.65 ? 2 : 1;
      if (fid === "sakura") {
        // 樱花顶灯 + 飘落微花瓣
        const gl = ctx.createRadialGradient(0, topY, 0, 0, topY, (10 + 3 * floatFx) * s);
        gl.addColorStop(0, "rgba(255, 168, 206, 0.9)");
        gl.addColorStop(1, "rgba(255, 168, 206, 0)");
        ctx.fillStyle = gl;
        ctx.beginPath(); ctx.arc(0, topY, (10 + 3 * floatFx) * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffe6f0";
        ctx.beginPath(); ctx.arc(0, topY, 2.5 * s, 0, Math.PI * 2); ctx.fill();
        if (!this.reducedMotion) {
          for (let i = 0; i < pCount; i++) {
            const p = (t * 0.55 + i * (1 / pCount)) % 1;
            const px = Math.sin(t * 2 + i * 2.4) * (9 + p * 8) * s;
            const py = topY + p * (bodyH + segLen * 5.2);
            ctx.fillStyle = `rgba(255, 194, 218, ${(0.85 * (1 - p)).toFixed(2)})`;
            ctx.beginPath(); ctx.ellipse(px, py, 2.2 * s, 1.15 * s, t * 2 + i, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else if (fid === "cyber_blue") {
        // 双环能量顶灯 + 扫描光圈
        const gl = ctx.createRadialGradient(0, topY, 0, 0, topY, (11 + 4 * floatFx) * s);
        gl.addColorStop(0, "rgba(80, 244, 255, 0.92)");
        gl.addColorStop(1, "rgba(80, 244, 255, 0)");
        ctx.fillStyle = gl;
        ctx.beginPath(); ctx.arc(0, topY, (11 + 4 * floatFx) * s, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#84ffff"; ctx.lineWidth = Math.max(0.9, 1.1 * s);
        ctx.beginPath(); ctx.arc(0, topY, (4.0 + Math.sin(t * 6) * 0.8) * s, 0, Math.PI * 2); ctx.stroke();
      } else if (fid === "imperial_gold") {
        // 旋转十字金芒星光 + 琥珀红顶珠
        const gl = ctx.createRadialGradient(0, topY, 0, 0, topY, (11 + 4 * floatFx) * s);
        gl.addColorStop(0, "rgba(255, 230, 128, 0.92)");
        gl.addColorStop(1, "rgba(255, 200, 64, 0)");
        ctx.fillStyle = gl;
        ctx.beginPath(); ctx.arc(0, topY, (11 + 4 * floatFx) * s, 0, Math.PI * 2); ctx.fill();
        ctx.translate(0, topY);
        ctx.rotate(this.reducedMotion ? 0 : t * 1.4);
        ctx.fillStyle = "#fff8d6";
        const arm = (6.2 + 2.2 * floatFx) * s;
        for (let r = 0; r < 2; r++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, -arm); ctx.lineTo(1.3 * s, 0); ctx.lineTo(0, arm); ctx.lineTo(-1.3 * s, 0);
          ctx.closePath(); ctx.fill();
        }
      } else if (fid === "dragon_jade") {
        // 悬浮青金灵珠 + 上浮龙宫水泡
        const orbY = topY - 4 * s + bob;
        const gl = ctx.createRadialGradient(0, orbY, 0, 0, orbY, (10 + 4 * floatFx) * s);
        gl.addColorStop(0, "rgba(100, 255, 218, 0.92)");
        gl.addColorStop(1, "rgba(100, 255, 218, 0)");
        ctx.fillStyle = gl;
        ctx.beginPath(); ctx.arc(0, orbY, (10 + 4 * floatFx) * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#d8fff5";
        ctx.beginPath(); ctx.arc(0, orbY, 2.8 * s, 0, Math.PI * 2); ctx.fill();
        if (!this.reducedMotion) {
          for (let i = 0; i < pCount; i++) {
            const p = (t * 0.7 + i * (1 / pCount)) % 1;
            const bx = Math.sin(t * 3 + i * 2.1) * 7 * s;
            const by = bodyH * 0.4 - p * (bodyH + segLen * 5.6);
            ctx.strokeStyle = `rgba(140, 255, 232, ${(0.8 * (1 - p)).toFixed(2)})`;
            ctx.lineWidth = Math.max(0.85, 1.05 * s);
            ctx.beginPath(); ctx.arc(bx, by, (1.4 + p * 1.5) * s, 0, Math.PI * 2); ctx.stroke();
          }
        }
      }
      ctx.restore();
    } else if (glowBoost || SCENES3[this.loc].night) {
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
    const { x, y, length } = pose;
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

      if (fx.rarity === "SSR" || fx.item.boss) {
        const isBoss = !!fx.item.boss;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.t * (isBoss ? 1.25 : 0.9));
        const rayCount = isBoss ? 12 : 8;
        for (let r = 0; r < rayCount; r++) {
          ctx.rotate((Math.PI * 2) / rayCount);
          const ray = ctx.createLinearGradient(0, 0, length * (isBoss ? 1.05 : 0.85), 0);
          const cStr = isBoss && r % 2 === 0 ? "255, 102, 76" : "255, 236, 158";
          ray.addColorStop(0, `rgba(${cStr}, ${((isBoss ? 0.44 : 0.34) * (1 - k * 0.4)).toFixed(3)})`);
          ray.addColorStop(1, `rgba(${cStr}, 0)`);
          ctx.fillStyle = ray;
          ctx.beginPath();
          ctx.moveTo(0, -3); ctx.lineTo(length * (isBoss ? 1.05 : 0.85), -14); ctx.lineTo(length * (isBoss ? 1.05 : 0.85), 14); ctx.lineTo(0, 3);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (typeof FishArt !== "undefined" && FishArt.draw) {
      FishArt.draw(ctx,fx.item,x,y,length,pose.phase,pose.options);
      const tip = this.rodTip(), dx = tip.x-pose.hook.x, dy = tip.y-pose.hook.y;
      const dist = Math.max(1,Math.hypot(dx,dy));
      ctx.strokeStyle = (LINES[S.lineLv || 0] || LINES[0]).screenColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();ctx.moveTo(pose.hook.x+dx/dist*14,pose.hook.y+dy/dist*14);
      ctx.lineTo(pose.hook.x,pose.hook.y);ctx.stroke();
      this.drawHook(ctx,pose.hook,tip,length);
    }
    ctx.restore();
  },

  /* ---------- 统一透视的手臂、双手、鱼竿与纺车轮，以及断梢演出 ---------- */
  drawRod(ctx) {
    const tip = this.rodTip();
    if (typeof TackleRig === "undefined" || !TackleRig.draw(ctx, this)) {
      // Lightweight loading / unsupported-WebGL fallback, without fabricated anatomy.
      ctx.save(); ctx.strokeStyle = "#283b35"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tip.bx, tip.by); ctx.lineTo(tip.x, tip.y); ctx.stroke(); ctx.restore();
    }
    this.drawRodAndGloveSkinFx(ctx, tip);
    const broken = this.snapFx;
    if (broken?.kind === "rod" && !broken.splashed) {
      ctx.save();ctx.translate(broken.bx, broken.by);ctx.rotate(broken.rot);
      ctx.globalAlpha = Math.max(0, 1 - broken.t / broken.dur);
      ctx.strokeStyle = "#293f39";ctx.lineWidth = 2;ctx.lineCap = "round";
      ctx.beginPath();broken.upperPts.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));ctx.stroke();
      ctx.restore();
    }
  },

  /* ---------- 挂在鱼钩上的实时鱼饵绘制（按当前鱼饵形态 + 磨损品相微特效） ---------- */
  drawBaitOnHook(ctx, x, y, sc = 1, underwater = false) {
    if (typeof BAITS === "undefined" || typeof S === "undefined") return;
    const b = BAITS[S.curBait ?? S.baitLv ?? 0] || BAITS[0];
    if (!b) return;
    const t = this.t || 0;
    const baitFx = this.baitWearScale();
    const wiggle = this.reducedMotion ? 0 : Math.sin(t * 4.2) * 0.16;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(wiggle);
    ctx.scale(sc, sc);

    if (b.id === "worm") {
      // 红蚯蚓：盘绕在钩上的肉粉色分节虫体 + 细微反光
      const wBend = this.reducedMotion ? 0 : Math.sin(t * 5.2) * 1.6;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#7a2c24";
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.bezierCurveTo(-1, 2.5, 4, -1.5, 2.5, 4.5);
      ctx.bezierCurveTo(1, 8.5, -2.5 + wBend, 10.5, 0.5 + wBend, 13.5);
      ctx.stroke();
      ctx.strokeStyle = "#e67367";
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 214, 200, 0.72)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-3.2, -2.2);
      ctx.bezierCurveTo(-0.5, 1.8, 3.2, -1.5, 2.2, 4.2);
      ctx.stroke();
    } else if (b.id === "shrimp") {
      // 活南极磷虾：晶莹弯曲虾身 + 尾扇 + 黑眼与长须
      ctx.fillStyle = "rgba(255, 148, 126, 0.92)";
      ctx.strokeStyle = "#9c3e32";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-3.5, -2);
      ctx.quadraticCurveTo(5.5, -1, 4.8, 5.5);
      ctx.quadraticCurveTo(3.2, 10.5, -2.2, 11.5);
      ctx.quadraticCurveTo(1.2, 6.5, 0.5, 2.5);
      ctx.quadraticCurveTo(-2.5, 1.5, -3.5, -2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // 虾尾扇
      ctx.fillStyle = "#ff8570";
      ctx.beginPath();
      ctx.moveTo(-2.2, 11.2); ctx.lineTo(-5.5, 13.2); ctx.lineTo(-2.8, 14.5); ctx.closePath();
      ctx.fill();
      // 虾眼与触须
      ctx.fillStyle = "#181d22";
      ctx.beginPath(); ctx.arc(-1.8, -0.5, 1.0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255, 216, 204, 0.8)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(-2.8, -1.2); ctx.quadraticCurveTo(-7, -3.5, -9, 1.5);
      ctx.moveTo(-2.4, -0.4); ctx.quadraticCurveTo(-6.5, 0.5, -8, 4.5);
      ctx.stroke();
    } else if (b.id === "frog") {
      // 雷蛙拟饵：翠绿圆润蛙身 + 淡黄腹 + 双眼 + 飘动橡胶须腿
      ctx.fillStyle = "#2ea852";
      ctx.strokeStyle = "#174d28";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(0, 3.5, 4.4, 5.6, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d8f29e";
      ctx.beginPath(); ctx.ellipse(0, 4.5, 2.4, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      // 双眼
      for (const sx of [-2.1, 2.1]) {
        ctx.fillStyle = "#ffe868";
        ctx.beginPath(); ctx.arc(sx, -0.6, 1.35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#111";
        ctx.beginPath(); ctx.arc(sx, -0.6, 0.65, 0, Math.PI * 2); ctx.fill();
      }
      // 橡胶须尾
      const legSway = this.reducedMotion ? 0 : Math.sin(t * 6) * 1.5;
      ctx.strokeStyle = "#62df84";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-2, 8.5); ctx.quadraticCurveTo(-4 + legSway, 12.5, -2.5 + legSway, 15.5);
      ctx.moveTo(2, 8.5); ctx.quadraticCurveTo(4 - legSway, 12.5, 2.5 - legSway, 15.5);
      ctx.stroke();
    } else if (b.id === "meat") {
      // 特制鲜肉块：厚实深红切块 + 乳白大理石油花
      ctx.fillStyle = "#b8282e";
      ctx.strokeStyle = "#5c1216";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(-4.2, -1);
      ctx.lineTo(3.8, -2.2);
      ctx.lineTo(5.2, 4.5);
      ctx.lineTo(1.8, 9.2);
      ctx.lineTo(-4.6, 6.8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(255, 232, 224, 0.82)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2.5, 1.2); ctx.quadraticCurveTo(0.8, 2.5, 3.2, 0.6);
      ctx.moveTo(-3.0, 4.6); ctx.quadraticCurveTo(0.5, 4.0, 2.4, 6.8);
      ctx.stroke();
    } else {
      // 大师幻彩路亚：流线型金属米诺假饵 + 彩虹折光 + 亮眼 + 导水舌板
      const hue = this.reducedMotion ? 210 : (t * 70) % 360;
      const lg = ctx.createLinearGradient(-4, -2, 4, 12);
      lg.addColorStop(0, `hsl(${hue.toFixed(0)}, 88%, 72%)`);
      lg.addColorStop(0.5, "#fff6d8");
      lg.addColorStop(1, `hsl(${((hue + 110) % 360).toFixed(0)}, 90%, 64%)`);
      ctx.fillStyle = lg;
      ctx.strokeStyle = "rgba(42, 48, 62, 0.72)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -3.2);
      ctx.bezierCurveTo(4.2, 0.5, 3.6, 8.5, 0, 13.8);
      ctx.bezierCurveTo(-3.6, 8.5, -4.2, 0.5, 0, -3.2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // 透明压水舌板
      ctx.strokeStyle = "rgba(220, 248, 255, 0.85)";
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-2, -2.2); ctx.lineTo(-4.5, -5.2); ctx.stroke();
      // 亮红仿真鱼眼
      ctx.fillStyle = "#ff4252";
      ctx.beginPath(); ctx.arc(1.3, 0.6, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#111";
      ctx.beginPath(); ctx.arc(1.3, 0.6, 0.45, 0, Math.PI * 2); ctx.fill();
    }

    // 空中挂钩时的精致磨损品相微光（破损不堪/战痕累累不显示）
    if (!underwater && baitFx > 0 && b.fx) {
      const bf = b.fx;
      ctx.globalCompositeOperation = "lighter";
      const glowR = (8 + 4 * baitFx);
      const gg = ctx.createRadialGradient(0, 4.5, 0, 0, 4.5, glowR);
      gg.addColorStop(0, `rgba(${bf.rgb}, ${(0.34 * baitFx).toFixed(3)})`);
      gg.addColorStop(1, `rgba(${bf.rgb}, 0)`);
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(0, 4.5, glowR, 0, Math.PI * 2); ctx.fill();
      if (!this.reducedMotion && baitFx >= 0.65) {
        const tw = 0.55 + 0.45 * Math.sin(t * 4.5);
        this.drawStarFlare(ctx, 2.2, 2.8, (3.2 + 2.2 * baitFx) * tw, t * 1.1, `rgba(${bf.rgb}, 0.9)`, bf.core, 0.85 * baitFx * tw);
      }
    }
    ctx.restore();
  },

  /* ---------- 精致四芒星光学高光辅助 ---------- */
  drawStarFlare(ctx, x, y, r, rot, rgbaStr, coreColor, alpha) {
    if (alpha <= 0.01 || r <= 0.5) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const thin = r * 0.16;
    ctx.fillStyle = rgbaStr;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.quadraticCurveTo(thin, -thin, r, 0);
    ctx.quadraticCurveTo(thin, thin, 0, r); ctx.quadraticCurveTo(-thin, thin, -r, 0);
    ctx.quadraticCurveTo(-thin, -thin, 0, -r);
    ctx.closePath();
    ctx.fill();
    // 锐利白金光核
    const cr = r * 0.52, ct = cr * 0.14;
    ctx.fillStyle = coreColor || "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, -cr); ctx.quadraticCurveTo(ct, -ct, cr, 0);
    ctx.quadraticCurveTo(ct, ct, 0, cr); ctx.quadraticCurveTo(-ct, ct, -cr, 0);
    ctx.quadraticCurveTo(-ct, -ct, 0, -cr);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  /* ---------- 鱼竿皮肤沿竿流光/粒子 + 手套皮肤腕部精致特效（严格按磨损品相控制） ---------- */
  drawRodAndGloveSkinFx(ctx, tip) {
    if (typeof S === "undefined" || typeof TackleRig === "undefined" || !TackleRig.ready || this.snapFx?.kind === "rod") return;
    const rodId = S.curSkin?.rod || "default";
    const gloveId = S.curSkin?.glove || "default";
    const rodFx = this.skinWearScale("rod", rodId);
    const gloveFx = this.skinWearScale("glove", gloveId);
    if (rodFx <= 0 && gloveFx <= 0) return;
    const t = this.t || 0;
    const tension = this.rodState().tension || 0;

    ctx.save();
    // 1. 鱼竿皮肤：双层丝带流光 + 导环折射星芒 + 竿尖光学星辉 + 主题精细微粒
    if (rodFx > 0 && typeof TackleRig.projectAt === "function") {
      const themes = {
        sakura:        { rgb: "255, 182, 212", core: "#fff4f8", accent: "#f8d48c", kind: "petal" },
        cobalt:        { rgb: "78, 216, 255",  core: "#e8fbff", accent: "#62cbf5", kind: "spark" },
        obsidian_gold: { rgb: "248, 212, 108", core: "#fff9e0", accent: "#ecc464", kind: "diamond" },
        jade_palace:   { rgb: "96, 245, 208",  core: "#ecfff9", accent: "#f5d67b", kind: "bubble" },
        crimson_boss:  { rgb: "255, 96, 62",   core: "#ffecd0", accent: "#ff6e4a", kind: "ember" },
        doppler_p2:    { rgb: "255, 118, 228", core: "#fff0fd", accent: "#c858ff", kind: "crystal", gem: true },
        case_hardened: { rgb: "98, 174, 255",  core: "#fff5dc", accent: "#e8b44c", kind: "spark" },
        fade:          { rgb: "255, 152, 184", core: "#fff9e0", accent: "#ffd452", kind: "prism", gem: true },
        gem_ruby:      { rgb: "255, 62, 92",   core: "#ffe8ec", accent: "#ff3b52", kind: "crystal", gem: true },
        gem_sapphire:  { rgb: "72, 158, 255",  core: "#e8f3ff", accent: "#3b9eff", kind: "crystal", gem: true },
        gem_emerald:   { rgb: "48, 244, 162",  core: "#e6fff4", accent: "#2ef09c", kind: "crystal", gem: true },
      };
      const th = themes[rodId];
      if (th) {
        const segs = 12;
        const pts = [];
        for (let i = 0; i <= segs; i++) pts.push(TackleRig.projectAt(0.22 + (i / segs) * 0.78));

        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        // (a) 精致双层沿竿丝带光晕：柔雾外晕 + 纤细高光芯线（随竿身渐细）
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = `rgba(${th.rgb}, ${((0.14 + tension * 0.14) * rodFx).toFixed(3)})`;
        ctx.lineWidth = (2.8 + tension * 1.4) * (0.7 + 0.3 * rodFx);
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${((0.24 + tension * 0.16) * rodFx).toFixed(3)})`;
        ctx.lineWidth = 0.95 + tension * 0.35;
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();

        // (b) 沿竿游走的流光折射点（崭新/略磨为双脉冲，久经沙场为单脉冲）
        if (!this.reducedMotion) {
          const pulses = rodFx >= 0.65 ? 2 : 1;
          for (let pIdx = 0; pIdx < pulses; pIdx++) {
            const phase = (t * (0.46 + tension * 0.55) + pIdx * 0.5) % 1;
            const flowK = 0.24 + phase * 0.76;
            const fp = TackleRig.projectAt(flowK);
            const env = Math.sin(phase * Math.PI);
            const rGlow = (10 + 5 * rodFx + tension * 5) * (0.75 + 0.25 * env);
            const fg = ctx.createRadialGradient(fp.x, fp.y, 0, fp.x, fp.y, rGlow);
            fg.addColorStop(0, th.core);
            fg.addColorStop(0.35, `rgba(${th.rgb}, ${(0.45 * rodFx * env).toFixed(3)})`);
            fg.addColorStop(1, `rgba(${th.rgb}, 0)`);
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(fp.x, fp.y, rGlow, 0, Math.PI * 2); ctx.fill();

            if (rodFx >= 0.65) {
              this.drawStarFlare(ctx, fp.x, fp.y, (5.5 + 3.5 * rodFx) * env, t * 1.6 + pIdx * 1.2, `rgba(${th.rgb}, 0.92)`, th.core, 0.85 * rodFx * env);
            }
          }

          // (c) 崭新出厂专属：沿导环位置闪烁的微缩棱镜星芒
          if (rodFx >= 0.9) {
            const glintKs = [0.38, 0.62, 0.84];
            for (let g = 0; g < glintKs.length; g++) {
              const tw = Math.max(0, Math.sin(t * 2.8 + g * 2.15));
              if (tw > 0.45) {
                const gp = TackleRig.projectAt(glintKs[g]);
                const k = (tw - 0.45) / 0.55;
                this.drawStarFlare(ctx, gp.x, gp.y, (th.gem ? 7.5 : 5.5) * k, t * 0.8 + g, `rgba(${th.rgb}, 0.88)`, th.core, 0.78 * k);
              }
            }
          }
        }

        // (d) 竿尖光学柔晕 + 锐利四芒星辉
        const tipBreath = this.reducedMotion ? 1 : (0.88 + 0.16 * Math.sin(t * 3.6));
        const tipR = (10 + 6 * rodFx + tension * 6) * tipBreath;
        const tg = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, tipR);
        tg.addColorStop(0, th.core);
        tg.addColorStop(0.32, `rgba(${th.rgb}, ${(0.46 * rodFx).toFixed(3)})`);
        tg.addColorStop(1, `rgba(${th.rgb}, 0)`);
        ctx.fillStyle = tg;
        ctx.beginPath(); ctx.arc(tip.x, tip.y, tipR, 0, Math.PI * 2); ctx.fill();

        const starR = (7.5 + 5.5 * rodFx + tension * 4) * tipBreath;
        this.drawStarFlare(ctx, tip.x, tip.y, starR, this.reducedMotion ? 0 : t * 0.65, `rgba(${th.rgb}, 0.92)`, th.core, 0.9 * rodFx);
        if (th.gem && rodFx >= 0.7) {
          this.drawStarFlare(ctx, tip.x, tip.y, starR * 0.68, (this.reducedMotion ? 0 : -t * 0.5) + Math.PI / 4, `rgba(${th.rgb}, 0.68)`, th.core, 0.58 * rodFx);
        }

        // (e) 竿身专属精细飘散微粒（按磨损品相缩放数量与精致度）
        if (!this.reducedMotion) {
          const baseCount = th.kind === "ember" ? 11 : th.gem ? 10 : 8;
          const count = Math.max(2, Math.round(baseCount * rodFx));
          for (let i = 0; i < count; i++) {
            const life = (t * (0.42 + (i % 3) * 0.12 + tension * 0.3) + i * 0.193) % 1;
            const anchorK = 0.28 + ((i * 0.37) % 0.70);
            const base = TackleRig.projectAt(anchorK);
            const a = Math.sin(life * Math.PI) * (0.76 + tension * 0.18) * rodFx;
            if (th.kind === "petal") {
              // 精致带缺口樱花花瓣
              const px = base.x + life * 22 + Math.sin(t * 2.2 + i * 1.7) * 9;
              const py = base.y + life * 30;
              const sc = 0.75 + 0.35 * Math.sin(i * 1.9 + life * Math.PI);
              ctx.save();
              ctx.translate(px, py); ctx.rotate(t * 1.6 + i * 1.3); ctx.scale(sc, sc);
              ctx.fillStyle = `rgba(${th.rgb}, ${a.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(-3.8, 0);
              ctx.bezierCurveTo(-2.2, -2.6, 1.8, -2.4, 3.6, -0.7);
              ctx.lineTo(2.4, 0);
              ctx.lineTo(3.6, 0.7);
              ctx.bezierCurveTo(1.8, 2.4, -2.2, 2.6, -3.8, 0);
              ctx.closePath(); ctx.fill();
              ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.55).toFixed(3)})`;
              ctx.beginPath(); ctx.ellipse(-0.6, 0, 1.6, 0.55, 0, 0, Math.PI * 2); ctx.fill();
              ctx.restore();
            } else if (th.kind === "spark") {
              // 纤细电弧微丝 + 亮核
              const px = base.x + Math.sin(t * 7.5 + i * 3.1) * (8 + life * 13);
              const py = base.y - life * 20 + Math.cos(t * 6.8 + i) * 5;
              ctx.strokeStyle = `rgba(${th.rgb}, ${a.toFixed(3)})`;
              ctx.lineWidth = 1.05;
              ctx.beginPath(); ctx.moveTo(px - 3.2, py - 1.5); ctx.lineTo(px, py + 0.8); ctx.lineTo(px + 2.6, py - 2.2); ctx.stroke();
              ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.85).toFixed(3)})`;
              ctx.beginPath(); ctx.arc(px, py + 0.8, 1.05, 0, Math.PI * 2); ctx.fill();
            } else if (th.kind === "crystal" || th.kind === "prism" || th.kind === "diamond") {
              // 宝石/大师微缩棱镜星芒
              const px = base.x + Math.sin(t * 1.8 + i * 2.1) * (10 + life * 8);
              const py = base.y - life * 28;
              const sz = (2.6 + (1 - life) * 2.6) * (th.gem ? 1.15 : 0.95);
              const col = th.kind === "prism"
                ? `hsla(${((t * 80 + i * 48) % 360).toFixed(0)}, 92%, 74%, 0.92)`
                : `rgba(${th.rgb}, 0.92)`;
              this.drawStarFlare(ctx, px, py, sz, t * 1.2 + i, col, th.core, a);
            } else if (th.kind === "bubble") {
              // 翡翠琉璃灵珠（带高光月牙）
              const px = base.x + Math.sin(t * 2.2 + i * 1.9) * 11;
              const py = base.y - life * 34;
              const r = 1.8 + (1 - life * 0.4) * 1.8;
              ctx.strokeStyle = `rgba(${th.rgb}, ${a.toFixed(3)})`;
              ctx.lineWidth = 1.0;
              ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
              ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.72).toFixed(3)})`;
              ctx.beginPath(); ctx.arc(px - r * 0.34, py - r * 0.34, r * 0.3, 0, Math.PI * 2); ctx.fill();
            } else if (th.kind === "ember") {
              // 锻造火星拖尾 + 白热核心
              const sway = Math.sin(t * 3.8 + i * 2.3) * (6 + life * 11);
              const px = base.x + sway;
              const py = base.y - life * (36 + tension * 18);
              const r = (1 - life * 0.65) * 2.2;
              ctx.strokeStyle = `rgba(255, 118, 56, ${(a * 0.65).toFixed(3)})`;
              ctx.lineWidth = Math.max(0.7, r * 0.85);
              ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - sway * 0.14, py + 5.5); ctx.stroke();
              ctx.fillStyle = `rgba(255, 240, 188, ${a.toFixed(3)})`;
              ctx.beginPath(); ctx.arc(px, py, r * 0.75, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
        ctx.restore();
      }
    }

    // 2. 手套皮肤腕部精致光晕与微粒（按磨损品相控制：破损/战痕完全不显示）
    if (gloveFx > 0 && typeof TackleRig.wrists === "function") {
      const gThemes = {
        frost:          { rgb: "160, 232, 255", core: "#eefaff", shape: "snow" },
        stealth:        { rgb: "54, 240, 192",  core: "#e0fff7", shape: "pulse" },
        navy:           { rgb: "102, 184, 255", core: "#eaf4ff", shape: "star" },
        crimson:        { rgb: "255, 96, 68",   core: "#ffead8", shape: "ember" },
        champagne:      { rgb: "255, 224, 128", core: "#fff9e0", shape: "star" },
        sport_hedge:    { rgb: "50, 232, 120",  core: "#e6fff0", shape: "pulse" },
        sport_omega:    { rgb: "255, 212, 59",  core: "#fff9d8", shape: "star" },
        sport_slingshot:{ rgb: "255, 72, 64",   core: "#ffe8e6", shape: "ember" },
        sport_pandora:  { rgb: "184, 124, 255", core: "#f5ecff", shape: "star" },
        sport_vice:     { rgb: "255, 88, 178",  core: "#ffe8f5", shape: "pulse" },
      };
      const gt = gThemes[gloveId];
      const wrists = TackleRig.wrists();
      if (gt && wrists) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const pCount = gloveFx >= 0.9 ? 4 : gloveFx >= 0.65 ? 3 : 2;
        for (const wPos of [wrists.right, wrists.left]) {
          if (!wPos) continue;
          const r = (14 + 5 * gloveFx) + (this.reducedMotion ? 0 : Math.sin(t * 3.2) * 2.2);
          const wg = ctx.createRadialGradient(wPos.x, wPos.y, 0, wPos.x, wPos.y, r);
          wg.addColorStop(0, `rgba(${gt.rgb}, ${(0.24 * gloveFx).toFixed(3)})`);
          wg.addColorStop(1, `rgba(${gt.rgb}, 0)`);
          ctx.fillStyle = wg;
          ctx.beginPath(); ctx.arc(wPos.x, wPos.y, r, 0, Math.PI * 2); ctx.fill();
          if (!this.reducedMotion) {
            for (let i = 0; i < pCount; i++) {
              const p = (t * 0.58 + i / pCount) % 1;
              const a = Math.sin(p * Math.PI) * 0.74 * gloveFx;
              const px = wPos.x + Math.cos(t * 1.6 + i * 1.7) * (8 + p * 10);
              const py = wPos.y - p * 20;
              if (gt.shape === "star") {
                this.drawStarFlare(ctx, px, py, 2.4 + (1 - p) * 1.6, t + i, `rgba(${gt.rgb}, 0.92)`, gt.core, a);
              } else if (gt.shape === "pulse") {
                ctx.fillStyle = `rgba(${gt.rgb}, ${a.toFixed(3)})`;
                ctx.fillRect(px - 2.6, py - 0.6, 5.2, 1.2);
              } else if (gt.shape === "snow") {
                this.drawStarFlare(ctx, px, py, 2.2 + (1 - p) * 1.3, t * 0.7 + i, `rgba(${gt.rgb}, 0.88)`, gt.core, a);
              } else {
                ctx.fillStyle = `rgba(${gt.rgb}, ${a.toFixed(3)})`;
                ctx.beginPath(); ctx.arc(px, py, 1.3 + (1 - p) * 1.1, 0, Math.PI * 2); ctx.fill();
              }
            }
          }
        }
        ctx.restore();
      }
    }
    ctx.restore();
  },
};
