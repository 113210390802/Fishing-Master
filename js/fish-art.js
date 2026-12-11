"use strict";
/* ===== 钓鱼佬 · 自然博物水彩图鉴与匠心钓具插画引擎 =====
 * 复用本地预打包高精水彩标本 (ART_BUNDLE) + 动态游弋切片渲染 + 7 款专属钓具精绘 */
const FishArt = (() => {
  const spriteImgs = new Map();
  const sceneImgs = new Map();
  const equipCache = new Map();
  const imageCache = new Map();
  const shadowCache = new Map();
  const decodeTasks = [];
  function artworkURL(canvas, type, quality) {
    const uri = canvas.toDataURL(type, quality);
    return typeof GameHost !== "undefined" ? GameHost.imageURL(uri) : uri;
  }

  const bundle = typeof ART_BUNDLE !== "undefined" ? ART_BUNDLE : { scenes: {}, specimens: {}, dims: {} };
  const lazyPromises = new Map();
  const procPalettes = {
    silver: [65, 87, 91], gold: [169, 135, 45], olive: [91, 105, 58], blue: [46, 102, 148],
    red: [156, 62, 47], pink: [163, 102, 113], teal: [35, 135, 126], black: [44, 51, 57],
    copper: [132, 87, 53], sand: [147, 132, 95],
  };
  function isAssetPath(val) { return typeof val === "string" && val.startsWith("images/"); }

  // Decode already-resolved local sprites; lazy virtual paths ("images/...") load on demand.
  for (const [id, uri] of Object.entries(bundle.specimens || {})) {
    if (typeof Image !== "undefined" && uri && !isAssetPath(uri)) {
      const im = new Image();
      im.decoding = "sync";
      im.src = uri;
      spriteImgs.set(id, im);
      if (im.decode) decodeTasks.push(im.decode().catch(() => {}));
    }
  }
  for (const [id, uri] of Object.entries(bundle.scenes || {})) {
    if (typeof Image !== "undefined" && uri && !isAssetPath(uri)) {
      const im = new Image();
      im.decoding = "sync";
      im.src = uri;
      sceneImgs.set(id, im);
      if (im.decode) decodeTasks.push(im.decode().catch(() => {}));
    }
  }
  const readyPromise = Promise.all(decodeTasks);

  function loadRawSpecimen(id) {
    const existing = spriteImgs.get(id);
    if (existing && existing.complete && existing.naturalWidth > 0) return Promise.resolve(existing);
    if (lazyPromises.has(id)) return lazyPromises.get(id);
    const val = bundle.specimens?.[id];
    if (!val || typeof Image === "undefined") return Promise.resolve(null);
    const p = (async () => {
      const url = isAssetPath(val) && typeof GameHost !== "undefined" && GameHost.loadAssetImage
        ? await GameHost.loadAssetImage(val)
        : val;
      if (isAssetPath(val)) bundle.specimens[id] = url;
      const im = new Image();
      im.decoding = "async";
      im.src = url;
      await (im.decode ? im.decode().catch(() => {}) : new Promise(r => { im.onload = r; im.onerror = r; }));
      if (im.naturalWidth > 0) spriteImgs.set(id, im);
      return im.naturalWidth > 0 ? im : null;
    })().catch(() => null).finally(() => lazyPromises.delete(id));
    lazyPromises.set(id, p);
    return p;
  }

  function buildProceduralSpecimen(item, baseImg) {
    if (!baseImg || !baseImg.naturalWidth || typeof document === "undefined") return null;
    const family = typeof FISH_ART_FAMILIES !== "undefined" && FISH_ART_FAMILIES[item.art?.family];
    const rgb = procPalettes[item.art?.palette] || procPalettes.silver;
    const c = document.createElement("canvas");
    c.width = Math.min(360, baseImg.naturalWidth);
    c.height = Math.max(72, Math.min(320, Math.round(c.width * baseImg.naturalHeight / baseImg.naturalWidth * (family?.height || 1))));
    const g = c.getContext("2d");
    if (!g) return null;
    g.drawImage(baseImg, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height), d = px.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const l = (d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722) / 255;
      for (let ch = 0; ch < 3; ch++) {
        const val = l < 0.52 ? rgb[ch] * Math.pow(l / 0.52, 0.82) : rgb[ch] + (245 - rgb[ch]) * Math.pow((l - 0.52) / 0.48, 0.85);
        d[i + ch] = d[i + ch] * 0.20 + val * 0.80;
      }
    }
    g.putImageData(px, 0, 0);
    const url = artworkURL(c, "image/webp", 0.88);
    bundle.specimens[item.id] = url;
    const im = new Image();
    im.src = url;
    spriteImgs.set(item.id, im);
    return im;
  }

  function preload(item) {
    if (!item) return Promise.resolve(null);
    if (item.id && bundle.specimens?.[item.id]) return loadRawSpecimen(item.id);
    if (item.id && item.art?.family && typeof FISH_ART_FAMILIES !== "undefined") {
      const fam = FISH_ART_FAMILIES[item.art.family];
      if (fam?.source && bundle.specimens?.[fam.source]) {
        return loadRawSpecimen(fam.source).then((baseImg) => {
          if (!baseImg) return null;
          return spriteImgs.get(item.id) || buildProceduralSpecimen(item, baseImg);
        });
      }
    }
    return loadRawSpecimen(resolveId(item));
  }

  const byName = [
    [/香鱼|ayu/i, "ayu"], [/樱鳟|sakura/i, "sakura_king"], [/金龙|arowana/i, "arowana"],
    [/红尾|redtail/i, "redtail"], [/巨鲶|mekong_cat/i, "mekong_cat"], [/食人鱼|piranha/i, "piranha"],
    [/神仙鱼|angelfish/i, "angelfish"], [/黄金河虎|dorado/i, "dorado"], [/巨骨舌|海象|pirarucu/i, "pirarucu"],
    [/河鲈|perch/i, "perch"], [/欧鳇|欧洲鳇|sturgeon/i, "sturgeon"], [/公主鳟|princess/i, "princess_trout"],
    [/怪鱼|dinofish/i, "dinofish"], [/鹦嘴|parrotfish/i, "parrotfish"], [/鬼头刀|鲯鳅|mahimahi/i, "mahimahi"],
    [/梭鱼|barracuda/i, "barracuda"], [/蓝枪|旗鱼|marlin/i, "marlin"], [/浪人鲹|\bgt\b/i, "gt"],
    [/电鳗|eleceel/i, "eleceel"], [/竹荚|horsemack/i, "horsemack"], [/锯齿鲨|sawshark/i, "sawshark"],
    [/巨口鲨|megamouth/i, "megamouth"], [/腔棘|coelacanth/i, "coelacanth"], [/水母|jellyfish/i, "jellyfish"],
    [/皇带鱼|oarfish/i, "oarfish"], [/黄金神鲷|goldfish_boss/i, "goldfish_boss"], [/魔神鱼|fiendfish/i, "fiendfish"],
    [/锦鲤|koi/i, "koi"], [/青虾|巨虾|shrimp/i, "shrimp"], [/鳄雀鳝|gar/i, "gar"],
    [/白条|溪哥|minnow/i, "minnow"], [/胡子鲶|黄颡|yellow/i, "yellow"], [/河豚|puffer/i, "puffer"],
    [/枯叶龟|河鳖|softshell/i, "softshell"], [/山椒鱼|大鲵|giant/i, "giant"], [/高地鳟|虹鳟|trout/i, "trout"],
    [/狗鱼|pike/i, "pike"], [/玄武|百年老鳖|turtleking/i, "turtleking"], [/哲罗|huchen/i, "huchen"],
    [/沙丁|sardine/i, "sardine"], [/太刀鱼|带鱼|hairtail/i, "hairtail"], [/乌贼|鱿鱼|^squid$/i, "squid"],
    [/金枪|tuna/i, "tuna"], [/龙虾|lobster/i, "lobster"], [/海龟|seaturtle/i, "seaturtle"],
    [/白鲨|鲨|greatwhite|shark/i, "greatwhite"], [/翻车|mola/i, "mola"], [/大王乌贼|kraken/i, "kraken"],
    [/草鞋|strawshoe/i, "strawshoe"], [/轮胎|tire/i, "tire"], [/铁罐|罐头|can/i, "can"],
    [/旧钓竿|oldrod/i, "oldrod"], [/深潜镜|潜水镜|goggles/i, "goggles"], [/靴|boot/i, "boot"],
    [/宝箱|chest/i, "chest"], [/斧|axe/i, "axe"]
  ];

  function resolveId(item) {
    if (!item) return "minnow";
    if (item.id && (bundle.specimens?.[item.id] || spriteImgs.has(item.id))) return item.id;
    if (item.art?.family && typeof FISH_ART_FAMILIES !== "undefined") {
      const fam = FISH_ART_FAMILIES[item.art.family];
      if (fam?.source && (bundle.specimens?.[fam.source] || spriteImgs.has(fam.source))) return fam.source;
    }
    const text = `${item.id || ""} ${item.name || ""}`;
    const hit = byName.find(([re]) => re.test(text));
    return hit ? hit[1] : "minnow";
  }

  function getSceneImage(locId) {
    const im = sceneImgs.get(locId);
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  // Landmarks in each original, trimmed specimen image: [head direction, mouth x/y, tail x/y].
  // Billfish/sharks attach at the mouth, behind the bill/rostrum; curled tails need their own points.
  const specimenRig = {
    minnow: [1,.98,.56,.13,.52], ayu: [-1,.045,.64,.89,.50],
    puffer: [1,.95,.41,.10,.36], koi: [1,.96,.60,.14,.48],
    giant: [1,.95,.38,.22,.91], sakura_king: [-1,.065,.61,.89,.45],
    shrimp: [1,.67,.49,.09,.67], yellow: [1,.95,.60,.12,.48],
    redtail: [-1,.065,.58,.88,.41], arowana: [-1,.055,.47,.89,.37],
    huchen: [1,.96,.55,.12,.48], mekong_cat: [-1,.05,.61,.89,.44],
    angelfish: [-1,.04,.455,.72,.49], piranha: [-1,.05,.63,.90,.46],
    eleceel: [-1,.04,.35,.35,.88], softshell: [1,.95,.40,.025,.48],
    gar: [1,.96,.45,.13,.43], dorado: [-1,.065,.62,.90,.43],
    pirarucu: [-1,.055,.62,.91,.48], trout: [1,.96,.55,.12,.48],
    perch: [-1,.05,.63,.88,.55], pike: [1,.96,.54,.14,.43],
    princess_trout: [-1,.04,.61,.89,.52], sturgeon: [-1,.17,.62,.83,.43],
    dinofish: [-1,.02,.61,.84,.53], sardine: [1,.97,.57,.12,.48],
    parrotfish: [-1,.03,.54,.89,.49], mahimahi: [-1,.045,.62,.86,.51],
    barracuda: [-1,.065,.57,.88,.47], tuna: [1,.95,.59,.15,.52],
    seaturtle: [1,.96,.18,.06,.66], marlin: [-1,.25,.64,.88,.55],
    greatwhite: [1,.91,.56,.14,.52], horsemack: [-1,.045,.60,.89,.49],
    squid: [1,.65,.68,.02,.50], sawshark: [-1,.42,.63,.86,.55],
    gt: [-1,.04,.68,.87,.55], mola: [1,.95,.50,.08,.51],
    kraken: [1,.56,.55,.04,.05], megamouth: [-1,.05,.64,.86,.48],
    coelacanth: [-1,.04,.61,.89,.52], jellyfish: [1,.29,.53,.95,.70],
    hairtail: [1,.95,.31,.84,.96], lobster: [1,.67,.52,.08,.61],
    oarfish: [-1,.08,.49,.66,.97], turtleking: [1,.95,.47,.035,.53],
    goldfish_boss: [-1,.04,.64,.86,.53], fiendfish: [-1,.18,.67,.89,.57],
  };

  function geometry(item) {
    const family = typeof FISH_ART_FAMILIES !== "undefined" && FISH_ART_FAMILIES[item?.art?.family];
    const source = family?.source || resolveId(item);
    const a = bundle.rigs?.[source] || specimenRig[source] || [1,.90,.50,.10,.50];
    return { head: a[0], mouth: {x:a[1],y:a[2]}, tail: {x:a[3],y:a[4]} };
  }

  function spriteSize(item, length) {
    const im = spriteImgs.get(resolveId(item));
    if (!im?.naturalWidth) return {dw:length,dh:length*.4};
    const scale = Math.min(length*1.04/im.naturalWidth, length*.78/im.naturalHeight);
    return {dw:im.naturalWidth*scale,dh:im.naturalHeight*scale};
  }

  function spriteFlip(item, options) {
    return options.heading ? options.heading * geometry(item).head : (options.flip || options.facing === -1 ? -1 : 1);
  }

  function swimOffset(item, u, dh, phase, options) {
    if (!options.swim || item.rarity === "T") return 0;
    const slice = Math.max(0, Math.min(17, Math.floor(u*18)));
    const tailDistance = geometry(item).head === 1 ? 1-slice/17 : slice/17;
    return Math.sin(phase*2.6-tailDistance*4.2) * dh * (options.swimAmp ?? .075) * Math.pow(tailDistance,1.45);
  }

  // Same fit, slice deformation, reflection, squash and rotation as draw().
  function attachmentPoint(item, x, y, length, phase = 0, options = {}, site = "mouth") {
    const point = geometry(item)[site === "tail" ? "tail" : "mouth"];
    const {dw,dh} = spriteSize(item,length);
    const sliceOverlap = options.swim && item.rarity !== "T" ? (point.x*18 % 1)-.5 : 0;
    const px = ((point.x-.5)*dw+sliceOverlap)*spriteFlip(item,options);
    const py = ((point.y-.5)*dh+swimOffset(item,point.x,dh,phase,options))*(options.scaleY ?? 1);
    const a = options.angle || 0, c = Math.cos(a), s = Math.sin(a);
    return {x:x+px*c-py*s,y:y+px*s+py*c};
  }

  function drawFallbackSilhouette(ctx, item, length) {
    const r = length * 0.42;
    ctx.save();
    ctx.fillStyle = item?.rarity === "SSR" ? "#d6a94e" : "#6c8c82";
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.82, 0);
    ctx.lineTo(-r * 1.24, -r * 0.34);
    ctx.lineTo(-r * 1.12, 0);
    ctx.lineTo(-r * 1.24, r * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws a naturalist specimen centered at (x, y) fit cleanly inside `length`.
   * Supports optional `options.swim` (undulating aquatic spine motion), `options.tint` (underwater silhouette),
   * `options.flip` / `options.facing`, `options.angle`, and `options.alpha`.
   */
  function draw(ctx, item, x, y, length, phase = 0, options = {}) {
    if (!ctx || !item || !(length > 0)) return;
    const id = resolveId(item);
    let im = spriteImgs.get(item.id) || spriteImgs.get(id);
    if (!im || !im.complete || !im.naturalWidth) preload(item);
    else if (item.id && item.art?.family && !spriteImgs.has(item.id) && !bundle.specimens?.[item.id]) {
      const proc = buildProceduralSpecimen(item, im);
      if (proc) im = proc;
    }
    ctx.save();
    try {
      ctx.translate(x, y);
      if (options.angle) ctx.rotate(options.angle);
      ctx.scale(spriteFlip(item,options), options.scaleY ?? 1);
      if (Number.isFinite(options.alpha)) ctx.globalAlpha *= Math.max(0, Math.min(1, options.alpha));

      if (!im || !im.complete || !im.naturalWidth) {
        drawFallbackSilhouette(ctx, item, length);
        return;
      }

      const iw = im.naturalWidth, ih = im.naturalHeight;
      // Fit naturally: wide fish fill `length`, tall/round items (mola, can, boot, tire) cap height proportionally
      const maxW = length * 1.04;
      const maxH = length * 0.78;
      const scale = Math.min(maxW / iw, maxH / ih);
      const dw = iw * scale;
      const dh = ih * scale;

      // Subtle museum aura for BOSS (crimson-rainbow) / SSR / SR
      if (!options.underwater && !options.natural && (item.boss || item.rarity === "SSR" || item.rarity === "SR")) {
        const g = ctx.createRadialGradient(0, 0, dw * 0.05, 0, 0, Math.max(dw, dh) * 0.66);
        if (item.boss) {
          g.addColorStop(0, "rgba(255, 108, 92, 0.42)");
          g.addColorStop(0.45, "rgba(255, 206, 98, 0.20)");
        } else if (item.rarity === "SSR") {
          g.addColorStop(0, "rgba(255, 226, 138, 0.34)");
          g.addColorStop(0.55, "rgba(240, 190, 88, 0.10)");
        } else {
          g.addColorStop(0, "rgba(186, 162, 245, 0.22)");
          g.addColorStop(0.55, "rgba(130, 185, 235, 0.07)");
        }
        g.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, dw * 0.64, dh * 0.64, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (options.swim && item.rarity !== "T") {
        // Keep the native head steady, whether the source illustration faces left or right.
        const slices = 18;
        const sw = iw / slices;
        const dsw = dw / slices;
        for (let s = 0; s < slices; s++) {
          const wy = swimOffset(item,(s+.5)/slices,dh,phase,options);
          ctx.drawImage(
            im,
            s * sw, 0, sw, ih,
            -dw / 2 + s * dsw - 0.5, -dh / 2 + wy, dsw + 1.0, dh
          );
        }
      } else {
        ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh);
      }
    } finally {
      ctx.restore();
    }
  }

  /**
   * Pre-baked offscreen underwater silhouette sprite (zero runtime ctx.filter!).
   * Tones: "dark" (ambient fish shadow), "gold" (uncaught species hint), "boss" (Red Boss fish).
   */
  function shadowCanvas(item, tone = "dark") {
    if (!item || typeof document === "undefined") return null;
    const id = resolveId(item);
    const key = `${id}|${tone}`;
    if (shadowCache.has(key)) return shadowCache.get(key);
    const im = spriteImgs.get(id);
    if (!im || !im.complete || !im.naturalWidth) return null;

    const W = 136, H = 88;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const sctx = c.getContext("2d");
    if (!sctx) return null;

    const iw = im.naturalWidth, ih = im.naturalHeight;
    const sc = Math.min((W * 0.92) / iw, (H * 0.88) / ih);
    const dw = iw * sc, dh = ih * sc;
    sctx.save();
    sctx.translate(W*.5,H*.5);
    sctx.scale(geometry(item).head,1);
    sctx.drawImage(im,-dw*.5,-dh*.5,dw,dh);
    sctx.restore();

    sctx.globalCompositeOperation = "source-atop";
    if (tone === "boss") {
      const g = sctx.createRadialGradient(W * 0.52, H * 0.5, 4, W * 0.5, H * 0.5, W * 0.52);
      g.addColorStop(0, "rgba(255, 108, 66, 0.88)");
      g.addColorStop(0.65, "rgba(206, 42, 28, 0.90)");
      g.addColorStop(1, "rgba(128, 18, 14, 0.94)");
      sctx.fillStyle = g;
    } else if (tone === "gold") {
      const g = sctx.createRadialGradient(W * 0.52, H * 0.5, 4, W * 0.5, H * 0.5, W * 0.52);
      g.addColorStop(0, "rgba(255, 232, 126, 0.86)");
      g.addColorStop(0.7, "rgba(218, 162, 42, 0.88)");
      g.addColorStop(1, "rgba(154, 104, 18, 0.92)");
      sctx.fillStyle = g;
    } else {
      const g = sctx.createLinearGradient(0, H * 0.15, 0, H * 0.85);
      g.addColorStop(0, "rgba(18, 52, 62, 0.86)");
      g.addColorStop(1, "rgba(6, 24, 34, 0.92)");
      sctx.fillStyle = g;
    }
    sctx.fillRect(0, 0, W, H);
    sctx.globalCompositeOperation = "source-over";
    shadowCache.set(key, c);
    return c;
  }

  function drawShadow(ctx, item, x, y, length, phase = 0, options = {}) {
    if (!ctx || !item || !(length > 0)) return;
    const scv = shadowCanvas(item, options.tone || "dark");
    ctx.save();
    ctx.translate(x, y);
    if (options.facing === -1) ctx.scale(-1, 1);
    if (Number.isFinite(options.alpha)) ctx.globalAlpha *= Math.max(0, Math.min(1, options.alpha));
    if (!scv) {
      drawFallbackSilhouette(ctx, item, length);
      ctx.restore();
      return;
    }
    const dw = length * 1.08;
    const dh = dw * (scv.height / scv.width);
    if (item.rarity !== "T") {
      // Lightweight 3-slice tail-to-head undulation (16x faster than filtered 8-slice draw!)
      const sw = scv.width / 3;
      const dsw = dw / 3;
      const amp = dh * 0.075;
      for (let s = 0; s < 3; s++) {
        const tailFactor = s === 0 ? 1.0 : s === 1 ? 0.36 : 0.0;
        const wy = Math.sin(phase * 2.6 - s * 1.2) * amp * tailFactor;
        ctx.drawImage(scv, s * sw, 0, sw, scv.height, -dw * 0.5 + s * dsw - 0.5, -dh * 0.5 + wy, dsw + 1.0, dh);
      }
    } else {
      ctx.drawImage(scv, -dw * 0.5, -dh * 0.5, dw, dh);
    }
    ctx.restore();
  }

  function image(item, options = {}) {
    if (!item) return "";
    // Procedural variant for newly added species without pre-baked WebP
    if (item.id && item.art?.family && !bundle.specimens?.[item.id]) {
      const fam = typeof FISH_ART_FAMILIES !== "undefined" && FISH_ART_FAMILIES[item.art.family];
      const baseImg = fam?.source ? spriteImgs.get(fam.source) : null;
      if (baseImg && baseImg.complete && baseImg.naturalWidth > 0) buildProceduralSpecimen(item, baseImg);
    }
    const id = resolveId(item);
    const directUri = bundle.specimens?.[id];
    if (isAssetPath(directUri)) {
      preload(item);
      return "";
    }
    // Fast path: direct crisp full-resolution WebP data URI / Blob URL for standard UI cards/modals
    if (directUri && !options.angle && !options.flip && options.facing !== -1 && (options.alpha == null || options.alpha === 1)) {
      return directUri;
    }
    const width = Math.max(96, Math.min(960, Math.round(options.width || 420)));
    const height = Math.max(72, Math.min(640, Math.round(options.height || width * 0.68)));
    const phase = Number.isFinite(options.phase) ? options.phase : -0.3;
    const key = [id, width, height, phase, options.angle || 0, !!options.flip, options.facing || 1, options.alpha ?? 1].join("|");
    if (imageCache.has(key)) return imageCache.get(key);
    if (typeof document !== "undefined") {
      const c = document.createElement("canvas");
      c.width = width; c.height = height;
      const ctx = c.getContext("2d");
      if (ctx) {
        draw(ctx, item, width / 2, height / 2, Math.min(width * 0.88, height * 1.32), phase, options);
        const out = artworkURL(c, "image/png");
        imageCache.set(key, out);
        return out;
      }
    }
    return directUri || "";
  }

  /* ---------- 7 款专属匠心钓具精绘 (4 鱼竿 + 3 鱼饵) ---------- */
  function equipmentImage(type, idx) {
    const key = `${type}-${idx}`;
    if (equipCache.has(key)) return equipCache.get(key);
    if (typeof document === "undefined") return "";
    const S = 192;
    const c = document.createElement("canvas");
    c.width = S; c.height = S;
    const ctx = c.getContext("2d");
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Soft warm backing halo
    const bg = ctx.createRadialGradient(S * 0.5, S * 0.5, 8, S * 0.5, S * 0.5, S * 0.46);
    if (type === "rod" && idx === 3) {
      bg.addColorStop(0, "rgba(246, 208, 118, 0.28)");
      bg.addColorStop(1, "rgba(246, 208, 118, 0)");
    } else if ((type === "rod" && idx === 2) || (type === "bait" && idx === 2)) {
      bg.addColorStop(0, "rgba(165, 212, 198, 0.20)");
      bg.addColorStop(1, "rgba(165, 212, 198, 0)");
    } else {
      bg.addColorStop(0, "rgba(225, 214, 178, 0.14)");
      bg.addColorStop(1, "rgba(225, 214, 178, 0)");
    }
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.46, 0, Math.PI * 2); ctx.fill();

    if (type === "rod") {
      drawShopRod(ctx, idx, S);
    } else {
      drawShopBait(ctx, idx, S);
    }

    const uri = artworkURL(c, "image/webp", 0.9);
    equipCache.set(key, uri);
    return uri;
  }

  function drawShopRod(ctx, idx, S) {
    const rodThemes = [
      // 0: 竹制溪流竿 — golden bamboo with nodes & vintage brass reel
      { blank: ["#705128", "#caa258", "#e8cb82"], grip: ["#5c4328", "#8f6d43"], reel: ["#8e6e3a", "#d9b773"], line: "#d8e4dc", bamboo: true },
      // 1: 碳纤路亚竿 — matte cross-weave carbon & crimson anodized reel
      { blank: ["#191e24", "#38434f", "#6d7b8c"], grip: ["#1c2026", "#a8383b"], reel: ["#2b333d", "#c94b4b"], line: "#e3eef7", carbon: true },
      // 2: 亚马逊重型雷强竿 — jungle emerald-camo heavy power blank & bronze baitcaster
      { blank: ["#174232", "#358562", "#9be2b8"], grip: ["#3b2c1e", "#749e54"], reel: ["#465947", "#d8c278"], line: "#c8f5d4" },
      // 3: 远洋深海船钓竿 — cobalt-sapphire offshore boat blank & heavy silver-gold saltwater reel
      { blank: ["#142e5c", "#2d6ec4", "#9ad0ff"], grip: ["#192336", "#d9a84e"], reel: ["#3b5984", "#f0d488"], line: "#cce8ff" },
      // 4: 世界名人·龙宫神竿 — radiant dragon-gold & coral vermilion master rod
      { blank: ["#6e3b1c", "#e5ad4c", "#fff3c4"], grip: ["#521d1a", "#f2c66d"], reel: ["#9c382b", "#ffe89c"], line: "#fff5c8", titanium: true },
    ];
    const styles = rodThemes[idx] || rodThemes[0];

    const x0 = 26, y0 = 164, x1 = 162, y1 = 24;
    const cx = 86, cy = 84; // slight graceful flex

    const pt = (t) => {
      const a = 1 - t;
      return { x: a * a * x0 + 2 * a * t * cx + t * t * x1, y: a * a * y0 + 2 * a * t * cy + t * t * y1 };
    };

    // Delicate fishing line & tiny painted float hanging from rod tip
    ctx.strokeStyle = styles.line;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(168, 66, 152, 108);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Stand-up quill float on line
    ctx.save();
    ctx.translate(152, 114);
    ctx.rotate(0.08);
    ctx.strokeStyle = "#ff5c42"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, -4); ctx.stroke();
    ctx.strokeStyle = "#ffd86b";
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 2); ctx.stroke();
    ctx.fillStyle = "#f4efe2";
    ctx.beginPath(); ctx.ellipse(0, 7, 3.6, 8.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#2b3d3a"; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.restore();

    // Guides along upper shaft
    [0.36, 0.54, 0.72, 0.88].forEach((t, gi) => {
      const p = pt(t);
      const r = 5.4 - gi * 0.9;
      ctx.strokeStyle = idx === 3 ? "#ffd97d" : idx === 2 ? "#d45959" : "#b8c7cc";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(p.x + 4.5, p.y + 4.5, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Tapered rod blank
    const N = 28;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N;
      const p0 = pt(t0), p1 = pt(t1);
      const w = 9.5 * (1 - t0) + 2.1;
      const g = ctx.createLinearGradient(p0.x - 4, p0.y - 4, p0.x + 4, p0.y + 4);
      g.addColorStop(0, styles.blank[2]);
      g.addColorStop(0.5, styles.blank[1]);
      g.addColorStop(1, styles.blank[0]);
      ctx.strokeStyle = g;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }

    // Bamboo nodes or Carbon weave or Titanium shimmer
    if (styles.bamboo) {
      [0.28, 0.48, 0.67, 0.84].forEach((t) => {
        const p = pt(t);
        ctx.strokeStyle = "#593d1c"; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(p.x - 3.5, p.y - 3.5); ctx.lineTo(p.x + 3.5, p.y + 3.5); ctx.stroke();
        ctx.strokeStyle = "#f4dca0"; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(p.x - 2.5, p.y - 4.5); ctx.lineTo(p.x + 4.5, p.y + 2.5); ctx.stroke();
      });
    } else if (styles.carbon) {
      for (let i = 5; i < 22; i += 2) {
        const p = pt(i / 28);
        ctx.strokeStyle = "rgba(220,75,75,0.55)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(p.x - 2, p.y + 2); ctx.lineTo(p.x + 2, p.y - 2); ctx.stroke();
      }
    } else if (styles.titanium) {
      // Sparkle stars on titanium master rod
      [[108, 66, 6], [142, 34, 5], [74, 108, 4.5]].forEach(([sx, sy, sr]) => {
        ctx.fillStyle = "#fff7d1";
        ctx.beginPath();
        ctx.moveTo(sx - sr, sy); ctx.quadraticCurveTo(sx, sy, sx, sy - sr);
        ctx.quadraticCurveTo(sx, sy, sx + sr, sy); ctx.quadraticCurveTo(sx, sy, sx, sy + sr);
        ctx.quadraticCurveTo(sx, sy, sx - sr, sy);
        ctx.fill();
      });
    }

    // Handle grip (0..0.24)
    const g0 = pt(0.01), g1 = pt(0.23);
    const gripGrad = ctx.createLinearGradient(g0.x - 6, g0.y - 6, g1.x + 6, g1.y + 6);
    gripGrad.addColorStop(0, styles.grip[0]);
    gripGrad.addColorStop(0.5, styles.grip[1]);
    gripGrad.addColorStop(1, styles.grip[0]);
    ctx.strokeStyle = gripGrad;
    ctx.lineWidth = 13.5;
    ctx.beginPath(); ctx.moveTo(g0.x, g0.y); ctx.lineTo(g1.x, g1.y); ctx.stroke();
    // Ferrule rings
    [0.02, 0.16, 0.23].forEach((t) => {
      const p = pt(t);
      ctx.strokeStyle = idx === 3 ? "#ffe291" : idx === 2 ? "#e05252" : "#e6cfa3";
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(p.x - 5, p.y - 5); ctx.lineTo(p.x + 5, p.y + 5); ctx.stroke();
    });

    // Precision Reel at t=0.22
    const rp = pt(0.22);
    const rx = rp.x + 15, ry = rp.y + 16;
    ctx.strokeStyle = styles.reel[0]; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(rp.x, rp.y); ctx.lineTo(rx - 4, ry - 4); ctx.stroke();

    const rg = ctx.createRadialGradient(rx - 4, ry - 5, 2, rx, ry, 17);
    rg.addColorStop(0, styles.reel[1]);
    rg.addColorStop(0.65, styles.reel[0]);
    rg.addColorStop(1, "#1a2228");
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(rx, ry, 15.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#182426"; ctx.lineWidth = 1.6; ctx.stroke();

    ctx.fillStyle = "#1c262b";
    ctx.beginPath(); ctx.arc(rx, ry, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = styles.reel[1]; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(rx, ry, 10.5, -0.6, 2.2); ctx.stroke();
    // Crank handle
    ctx.strokeStyle = styles.reel[1]; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 12, ry + 10); ctx.stroke();
    ctx.fillStyle = "#2b1f16";
    ctx.beginPath(); ctx.arc(rx + 14, ry + 11, 3.8, 0, Math.PI * 2); ctx.fill();
  }

  function drawShopBait(ctx, idx, S) {
    if (idx === 0) {
      // 0: 蚯蚓 — rustic wooden/tin bait cup with rich dark soil & lively red earthworms
      const cup = ctx.createLinearGradient(44, 78, 148, 156);
      cup.addColorStop(0, "#7b5b3e"); cup.addColorStop(0.5, "#a88259"); cup.addColorStop(1, "#59402a");
      ctx.fillStyle = cup;
      ctx.beginPath();
      ctx.moveTo(46, 80); ctx.lineTo(56, 150);
      ctx.quadraticCurveTo(96, 168, 136, 150);
      ctx.lineTo(146, 80); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#36271a"; ctx.lineWidth = 2.2; ctx.stroke();
      // Metal hoops
      ctx.strokeStyle = "#cbb286"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(50, 108); ctx.quadraticCurveTo(96, 122, 142, 108); ctx.stroke();

      // Rim & dark soil
      ctx.fillStyle = "#3c2b1f";
      ctx.beginPath(); ctx.ellipse(96, 80, 50, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#caa977"; ctx.lineWidth = 2.4; ctx.stroke();
      // Soil granules
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = i % 2 ? "#543d2c" : "#2a1d14";
        ctx.beginPath();
        ctx.arc(62 + (i * 19) % 68, 74 + (i * 11) % 14, 2.2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      // Wiggling pink-crimson earthworms
      const worms = [
        "M 66 82 Q 56 54 78 48 Q 98 44 92 68 Q 88 82 104 78",
        "M 98 84 Q 112 52 132 58 Q 148 64 126 84",
        "M 76 86 Q 92 68 112 76",
      ];
      worms.forEach((d, wi) => {
        const p = new Path2D(d);
        ctx.strokeStyle = "#5c1f24"; ctx.lineWidth = 9.5 - wi; ctx.stroke(p);
        ctx.strokeStyle = wi === 1 ? "#e06c68" : "#d95b58"; ctx.lineWidth = 6.8 - wi; ctx.stroke(p);
        ctx.strokeStyle = "rgba(255,215,205,0.55)"; ctx.lineWidth = 1.8; ctx.stroke(p);
      });
    } else if (idx === 1) {
      // 1: 活南极磷虾 — glowing translucent coral-pink krill shrimp on golden sea hook
      ctx.strokeStyle = "#d8be78"; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(96, 26); ctx.lineTo(96, 68); ctx.arc(84, 72, 12, 0, Math.PI * 0.85); ctx.stroke();

      ctx.save();
      ctx.translate(96, 106);
      ctx.rotate(-0.18);
      const sg = ctx.createLinearGradient(-46, -24, 44, 28);
      sg.addColorStop(0, "#ffd2c2"); sg.addColorStop(0.5, "#ff7e66"); sg.addColorStop(1, "#c93e32");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(-42, -4);
      ctx.quadraticCurveTo(-10, -34, 34, -8);
      ctx.quadraticCurveTo(48, 12, 24, 30);
      ctx.quadraticCurveTo(6, 16, -6, 12);
      ctx.quadraticCurveTo(-28, 12, -42, -4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#8c2820"; ctx.lineWidth = 2; ctx.stroke();
      // Segments, eye & long antennae
      ctx.strokeStyle = "rgba(255,245,235,0.65)"; ctx.lineWidth = 1.6;
      [-14, 0, 14, 26].forEach((sx) => { ctx.beginPath(); ctx.moveTo(sx, -16); ctx.quadraticCurveTo(sx + 6, 0, sx - 2, 14); ctx.stroke(); });
      ctx.fillStyle = "#191c24"; ctx.beginPath(); ctx.arc(-28, -6, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ff9d82"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-40, -6); ctx.quadraticCurveTo(-68, -22, -74, 8); ctx.moveTo(-40, -2); ctx.quadraticCurveTo(-64, 14, -68, 34); ctx.stroke();
      ctx.restore();
    } else if (idx === 2) {
      // 2: 雷蛙拟饵 — emerald-green spotted Amazon topwater frog lure with double silicone tassels
      ctx.save();
      ctx.translate(96, 98);
      ctx.rotate(-0.24);
      // Silicone tail tassels
      ctx.strokeStyle = "#f2cf5b"; ctx.lineWidth = 3;
      [-8, -2, 4, 10].forEach((ty, i) => {
        ctx.beginPath(); ctx.moveTo(30, ty); ctx.quadraticCurveTo(52, ty + (i - 1.5) * 8, 68, ty + (i - 1.5) * 14); ctx.stroke();
      });
      // Twin upturned weedless hooks
      ctx.strokeStyle = "#cfd8dc"; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(22, -6); ctx.arc(36, -12, 10, Math.PI * 0.7, Math.PI * 1.85); ctx.stroke();
      // Frog body
      const fg = ctx.createRadialGradient(-8, -10, 4, 0, 0, 42);
      fg.addColorStop(0, "#b8f57a"); fg.addColorStop(0.55, "#3fa84d"); fg.addColorStop(1, "#185228");
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.ellipse(-4, 0, 38, 25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#12381c"; ctx.lineWidth = 2.2; ctx.stroke();
      // Jungle spots & golden frog eyes
      ctx.fillStyle = "#163d20";
      [[-8, -8, 5], [8, -10, 4.5], [14, 6, 5.5], [-4, 10, 4]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); });
      [[-22, -16], [-22, 14]].forEach(([ex, ey]) => {
        ctx.fillStyle = "#ffd84d"; ctx.beginPath(); ctx.arc(ex, ey, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#15181c"; ctx.beginPath(); ctx.arc(ex - 1.5, ey, 3.5, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    } else if (idx === 3) {
      // 3: 特制鲜肉块 — thick marbled prime red meat cut rigged on heavy monster-shark hook
      ctx.strokeStyle = "#b8c4cc"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(98, 22); ctx.lineTo(98, 62); ctx.stroke();
      // 3D steak side
      ctx.fillStyle = "#7a1f24";
      ctx.beginPath(); ctx.roundRect(44, 72, 104, 68, 22); ctx.fill();
      // Top marbled cut
      const mg = ctx.createLinearGradient(44, 58, 148, 126);
      mg.addColorStop(0, "#ff7870"); mg.addColorStop(0.55, "#d63838"); mg.addColorStop(1, "#9c2226");
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.roundRect(44, 58, 104, 64, 22); ctx.fill();
      ctx.strokeStyle = "#fff0e2"; ctx.lineWidth = 4.5; ctx.stroke();
      // Bone & marbling veins
      ctx.fillStyle = "#fff8ee";
      ctx.beginPath(); ctx.arc(76, 90, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d9b89c";
      ctx.beginPath(); ctx.arc(76, 90, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,238,225,0.75)"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(92, 74); ctx.quadraticCurveTo(114, 88, 134, 78); ctx.moveTo(96, 104); ctx.quadraticCurveTo(116, 96, 132, 110); ctx.stroke();
      // Hook point emerging below
      ctx.strokeStyle = "#dce6ec"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(98, 140, 16, Math.PI * 0.1, Math.PI * 0.95); ctx.stroke();
    } else {
      // 4: 大师幻彩路亚 — holographic rainbow minnow crankbait with diving lip & twin treble hooks
      ctx.save();
      ctx.translate(96, 94);
      ctx.rotate(-0.22);
      // Translucent diving lip
      ctx.fillStyle = "rgba(210, 245, 255, 0.65)";
      ctx.strokeStyle = "#9ad4e8"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-42, 4); ctx.lineTo(-64, 20); ctx.lineTo(-48, 24); ctx.lineTo(-34, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Treble hooks
      ctx.strokeStyle = "#e2ebf0"; ctx.lineWidth = 2.2;
      [[0, 16], [42, 8]].forEach(([hx, hy]) => {
        ctx.beginPath();
        ctx.moveTo(hx, hy); ctx.lineTo(hx, hy + 16);
        ctx.arc(hx - 6, hy + 16, 6, 0, Math.PI * 0.9);
        ctx.moveTo(hx, hy + 16);
        ctx.arc(hx + 6, hy + 16, 6, Math.PI, Math.PI * 0.1, true);
        ctx.stroke();
      });
      // Holographic minnow body
      const lg = ctx.createLinearGradient(-48, -18, 48, 18);
      lg.addColorStop(0, "#4ce8d8"); lg.addColorStop(0.35, "#ffe46b"); lg.addColorStop(0.7, "#ff7eb6"); lg.addColorStop(1, "#6b9dff");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(-48, 2);
      ctx.quadraticCurveTo(-12, -24, 46, 0);
      ctx.quadraticCurveTo(-10, 24, -48, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#1b3244"; ctx.lineWidth = 2; ctx.stroke();
      // Scale crosshatch + 3D ruby eye
      ctx.strokeStyle = "rgba(255,255,255,0.48)"; ctx.lineWidth = 1.1;
      for (let x = -24; x <= 24; x += 10) { ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x + 6, 10); ctx.stroke(); }
      ctx.fillStyle = "#ff4252"; ctx.beginPath(); ctx.arc(-30, -2, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#11161c"; ctx.beginPath(); ctx.arc(-30, -2, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  /* ---------- 原创品牌徽章，与 assets/brand 的 SVG 原稿保持一致 ---------- */
  let cachedCrest = "";
  function crestImage() {
    if (cachedCrest) return cachedCrest;
    if (typeof document === "undefined" || typeof BRAND_MARK === "undefined") return "";
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.scale(c.width / BRAND_MARK.size, c.height / BRAND_MARK.size);
    for (const shape of BRAND_MARK.shapes) {
      const p = new Path2D(shape.d || "");
      if (shape.type === "circle") p.arc(+shape.cx, +shape.cy, +shape.r, 0, Math.PI * 2);
      if (shape.fill && shape.fill !== "none") { ctx.fillStyle = shape.fill; ctx.fill(p); }
      if (shape.stroke) {
        ctx.strokeStyle = shape.stroke;
        ctx.lineWidth = +shape["stroke-width"] || 1;
        ctx.lineCap = shape["stroke-linecap"] || "butt";
        ctx.lineJoin = shape["stroke-linejoin"] || "miter";
        ctx.stroke(p);
      }
    }
    cachedCrest = artworkURL(c, "image/png");
    return cachedCrest;
  }

  /* ---------- 钓场微缩水彩圆章预览 ---------- */
  const locThumbCache = new Map();
  function locationThumb(locId) {
    if (locThumbCache.has(locId)) return locThumbCache.get(locId);
    const direct = bundle.scenes?.[locId];
    if (!direct) return "";
    const im = getSceneImage(locId);
    if (!im || typeof document === "undefined") return direct;
    const S = 96;
    const c = document.createElement("canvas");
    c.width = S; c.height = S;
    const ctx = c.getContext("2d");
    const side = Math.min(im.naturalWidth, im.naturalHeight);
    const focusX = (locId === "capetown" || locId === "lochness")
      ? im.naturalWidth * 0.08
      : (im.naturalWidth - side) * 0.5;
    ctx.drawImage(im, Math.max(0, focusX), 0, side, side, 0, 0, S, S);
    const uri = artworkURL(c, "image/webp", 0.86);
    locThumbCache.set(locId, uri);
    return uri;
  }

  /* ---------- 12 枚专属博物成就纹章 ---------- */
  const achCache = new Map();
  function achievementImage(achId, done) {
    const key = `${achId}-${done ? 1 : 0}`;
    if (achCache.has(key)) return achCache.get(key);
    if (typeof document === "undefined") return "";
    const S = 128;
    const c = document.createElement("canvas");
    c.width = S; c.height = S;
    const ctx = c.getContext("2d");
    const cx = S / 2, cy = S / 2;

    // Outer scalloped / beveled seal ring
    const outer = ctx.createLinearGradient(12, 12, 116, 116);
    if (done) {
      outer.addColorStop(0, "#fff3c4"); outer.addColorStop(0.48, "#dfb968"); outer.addColorStop(1, "#7d5a20");
    } else {
      outer.addColorStop(0, "#5e756d"); outer.addColorStop(0.5, "#384c46"); outer.addColorStop(1, "#1c2b28");
    }
    ctx.fillStyle = outer;
    ctx.beginPath(); ctx.arc(cx, cy, 56, 0, Math.PI * 2); ctx.fill();

    const plate = ctx.createRadialGradient(cx - 12, cy - 14, 4, cx, cy, 50);
    if (done) {
      plate.addColorStop(0, "#2f5e4d"); plate.addColorStop(0.75, "#19382f"); plate.addColorStop(1, "#0f241f");
    } else {
      plate.addColorStop(0, "#1c332e"); plate.addColorStop(1, "#10201d");
    }
    ctx.fillStyle = plate;
    ctx.beginPath(); ctx.arc(cx, cy, 49, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = done ? "rgba(255, 232, 168, 0.55)" : "rgba(142, 172, 162, 0.25)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash(done ? [] : [4, 4]);
    ctx.beginPath(); ctx.arc(cx, cy, 43, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    const fg = done ? "#ffe49c" : "#6d887f";
    const accent = done ? "#ff7a59" : "#4b635c";
    ctx.strokeStyle = fg;
    ctx.fillStyle = fg;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Unique motif per achievement
    if (achId === "first") {
      // Quill float + ripple
      ctx.beginPath(); ctx.ellipse(cx, cy + 16, 22, 6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = accent; ctx.fillRect(cx - 3, cy - 28, 6, 14);
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.ellipse(cx, cy + 2, 7, 15, 0, 0, Math.PI * 2); ctx.fill();
    } else if (achId === "hundred") {
      // Crossed twin rods + fish silhouette
      ctx.beginPath(); ctx.moveTo(38, 88); ctx.lineTo(90, 36); ctx.moveTo(90, 88); ctx.lineTo(38, 36); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy + 16, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
    } else if (achId === "cast300") {
      // Spinning reel & casting arc
      ctx.beginPath(); ctx.arc(cx, cy + 4, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy + 4, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy + 4, 28, -Math.PI * 0.85, -Math.PI * 0.15); ctx.stroke();
    } else if (achId === "legend") {
      // Three-pointed crown + star
      ctx.beginPath();
      ctx.moveTo(38, 80); ctx.lineTo(34, 48); ctx.lineTo(52, 62); ctx.lineTo(cx, 38);
      ctx.lineTo(76, 62); ctx.lineTo(94, 48); ctx.lineTo(90, 80); ctx.closePath();
      ctx.fill();
    } else if (achId === "hot") {
      // Stylized flame crest
      ctx.fillStyle = done ? "#ff9248" : fg;
      ctx.beginPath();
      ctx.moveTo(cx, 32);
      ctx.bezierCurveTo(88, 52, 90, 82, cx, 92);
      ctx.bezierCurveTo(38, 82, 42, 54, cx, 32);
      ctx.fill();
      ctx.fillStyle = done ? "#fff0a6" : "#243b35";
      ctx.beginPath();
      ctx.moveTo(cx, 54);
      ctx.bezierCurveTo(75, 66, 74, 82, cx, 88);
      ctx.bezierCurveTo(54, 82, 53, 66, cx, 54);
      ctx.fill();
    } else if (achId === "sniper") {
      // Bullseye target + distant star
      ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 30, cy); ctx.lineTo(cx + 30, cy); ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy + 30); ctx.stroke();
    } else if (achId === "locmaster") {
      // Open naturalist field-book + laurel
      ctx.beginPath();
      ctx.moveTo(cx, 46); ctx.quadraticCurveTo(46, 40, 34, 48); ctx.lineTo(34, 82); ctx.quadraticCurveTo(46, 76, cx, 82);
      ctx.quadraticCurveTo(82, 76, 94, 82); ctx.lineTo(94, 48); ctx.quadraticCurveTo(82, 40, cx, 46);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, 46); ctx.lineTo(cx, 82); ctx.stroke();
    } else if (achId === "boss3") {
      // Crimson Boss Fish & Globe ring
      ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = done ? "#ff6852" : fg;
      ctx.beginPath(); ctx.ellipse(cx + 2, cy, 15, 8, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 10, cy + 2); ctx.lineTo(cx - 22, cy - 7); ctx.lineTo(cx - 20, cy + 10); ctx.closePath(); ctx.fill();
    } else if (achId === "scavenger") {
      // Vintage salvage anchor
      ctx.beginPath();
      ctx.arc(cx, 42, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, 48); ctx.lineTo(cx, 88);
      ctx.moveTo(46, 58); ctx.lineTo(82, 58);
      ctx.arc(cx, 66, 22, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    } else if (achId === "rich") {
      // Ancient Chinese square-hole gold coin (铜钱金铢)
      ctx.beginPath(); ctx.arc(cx, cy, 25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = done ? "#19382f" : "#142622";
      ctx.fillRect(cx - 8, cy - 8, 16, 16);
    } else if (achId === "turtle") {
      // Hexagonal sea-turtle carapace + wave
      ctx.beginPath();
      ctx.ellipse(cx, cy, 20, 25, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, 33, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(40, 50); ctx.lineTo(32, 42); ctx.moveTo(88, 50); ctx.lineTo(96, 42);
      ctx.moveTo(42, 78); ctx.lineTo(35, 86); ctx.moveTo(86, 78); ctx.lineTo(93, 86);
      ctx.stroke();
    } else if (achId === "axe") {
      // River God's Golden Axe
      ctx.beginPath(); ctx.moveTo(42, 86); ctx.lineTo(82, 40); ctx.lineWidth = 5; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(74, 38); ctx.quadraticCurveTo(98, 50, 84, 72); ctx.quadraticCurveTo(72, 58, 66, 52);
      ctx.closePath(); ctx.fill();
    } else {
      // "soul" — Grand 8-pointed compass star & jade seal
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 28 : 16;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
    }

    const uri = artworkURL(c, "image/webp", 0.9);
    achCache.set(key, uri);
    return uri;
  }

  /* ---------- Bounded page export; at most 50 specimens per image ---------- */
  function renderCollectionPoster(save, items = locFishAll(save.curLoc), title = "水域图鉴") {
    if (typeof document === "undefined" || typeof FISHES === "undefined") return "";
    const all = items.slice(0,50);
    if (!all.length) return "";
    const W = 1360, H = 242 + Math.ceil(all.length/8)*208 + 128;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f8f4e6"); bg.addColorStop(0.5, "#f2ecda"); bg.addColorStop(1, "#ebe3cc");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "#b8ae8e"; ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, W - 64, H - 64);
    ctx.strokeStyle = "#d3cbb0"; ctx.lineWidth = 1;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    const got = all.filter(item=>(item.rarity === "T" ? save.junk : save.fish)[item.id]?.n>0).length;
    ctx.fillStyle = "#6c7b65";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FISHING MASTER : WORLD TOUR · 挑战世界篇博物图鉴珍藏手记", W / 2, 90);

    ctx.fillStyle = "#223c30";
    ctx.font = "600 44px 'Songti SC', 'SimSun', serif";
    ctx.fillText("钓鱼大师 · " + title, W / 2, 148, W-150);

    const gearName = `${RODS[save.rodLv]?.name || RODS[0].name} · ${BAITS[save.curBait ?? save.baitLv]?.name || BAITS[0].name}`;
    ctx.fillStyle = "#5d6d58";
    ctx.font = "17px 'Microsoft YaHei', sans-serif";
    ctx.fillText(`本页收录 ${got} / ${all.length}   |   称号「${save.rankTitle || "见习钓手"}」   |   当前钓具 ${gearName}   |   累计渔获 ${save.totals.catches} 尾`, W / 2, 194, W-150);

    ctx.strokeStyle = "#cbc3a8"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(76, 220); ctx.lineTo(W - 76, 220); ctx.stroke();

    // Rows fit the current page, including the last partial row.
    const cols = 8, cellW = 152, cellH = 208, startX = 72, startY = 242;
    all.forEach((item, i) => {
      const col = i % cols, row = (i / cols) | 0;
      const x = startX + col * cellW, y = startY + row * cellH;
      const rec = (item.rarity === "T" ? save.junk : save.fish)[item.id];
      const owned = !!(rec && rec.n > 0);

      ctx.fillStyle = owned ? (item.boss ? "#fff5ef" : "#fcf9ef") : "#e8e2cf";
      ctx.fillRect(x + 4, y + 4, cellW - 8, cellH - 8);
      ctx.strokeStyle = owned && item.boss ? "#d95b43" : owned && item.rarity === "SSR" ? "#d6af54" : owned ? "#cfc6a8" : "#c4beaa";
      ctx.lineWidth = owned && (item.boss || item.rarity === "SSR") ? 2 : 1;
      ctx.strokeRect(x + 4, y + 4, cellW - 8, cellH - 8);

      ctx.save();
      if (owned) draw(ctx, item, x + cellW / 2, y + 86, 114, -0.3);
      else {
        // 未收录只导出剪影；source-in 合成兼容不支持 ctx.filter 的浏览器
        const off = document.createElement("canvas");
        off.width = cellW; off.height = 150;
        const o = off.getContext("2d");
        draw(o, item, cellW / 2, 75, 114, -0.3);
        o.globalCompositeOperation = "source-in";
        o.fillStyle = "rgba(38, 46, 38, 0.34)";
        o.fillRect(0, 0, off.width, off.height);
        ctx.drawImage(off, x, y + 11);
      }
      ctx.restore();

      const state = typeof discoveryState === "function" ? discoveryState(save, item) : (owned ? "caught" : "unknown");
      ctx.fillStyle = owned ? (item.boss ? "#8f281d" : "#243d30") : "#7b8270";
      ctx.font = "600 14.5px 'Microsoft YaHei', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(state === "unknown" ? "？？？" : item.name, x + cellW / 2, y + 162, cellW-14);

      ctx.fillStyle = owned ? "#5a7558" : "#8f9482";
      ctx.font = "11.5px system-ui, sans-serif";
      const sub = owned
        ? (rec.maxW ? `最重 ${rec.maxW} kg` : `已收录 ×${rec.n}`)
        : (state === "spotted" ? "待发现" : "未发现");
      ctx.fillText(sub, x + cellW / 2, y + 184);
    });

    ctx.fillStyle = "#6c7864";
    ctx.font = "15px 'Microsoft YaHei', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`WORLD TOUR · ${FISHES.length} 种水域收藏与 ${JUNKS.length} 件远洋秘宝 · 本页 ${all.length} 项`, 76, H - 68);

    ctx.save();
    ctx.translate(W - 140, H - 78);
    ctx.rotate(-0.08);
    ctx.strokeStyle = "#b53b2e"; ctx.lineWidth = 2.6;
    ctx.strokeRect(-52, -22, 104, 44);
    ctx.fillStyle = "#b53b2e";
    ctx.font = "bold 15px 'Songti SC', serif";
    ctx.textAlign = "center";
    ctx.fillText("世界钓鱼大师", 0, -2);
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText(`${got}/${all.length} MASTER`, 0, 14);
    ctx.restore();

    return c.toDataURL("image/png");
  }

  function bindImage(imgEl, item, options = {}) {
    if (!imgEl || !item) return imgEl;
    const immediate = image(item, options);
    if (immediate) {
      imgEl.src = immediate;
      return imgEl;
    }
    preload(item).then(() => {
      if (!imgEl.isConnected && imgEl.src) return;
      const resolved = image(item, options);
      if (resolved) imgEl.src = resolved;
    });
    return imgEl;
  }

  return {
    draw, attachmentPoint, geometry, drawShadow, shadowCanvas, image, bindImage, preload, equipmentImage, crestImage, locationThumb,
    achievementImage, renderCollectionPoster, getSceneImage, ready: () => readyPromise,
  };
})();
