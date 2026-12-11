"use strict";
/* ===== 目标！钓鱼大师：挑战世界篇 · 存档(localStorage 兼容升级) ===== */

const SAVE_KEY = "fishing-laole-save-v1";

function defaultSave() {
  return {
    coins: 0,
    rodLv: 0,
    lineLv: 0,
    baitLv: 0,
    curBait: 0,               // 当前挂钩鱼饵索引(0..4)
    ownedBaits: { 0: true },  // 已解锁进饵盒的鱼饵
    curLoc: "shimanto",
    unlocked: { shimanto: true },
    letters: {},              // 已领取奖励的爷爷挑战信件 id -> true
    collectionRewards: {},    // 水域收集里程碑 loc:count -> true；旧档可领取新奖励
    ownedSkins: { rod: { default: true }, glove: { default: true }, float: { default: true } },
    curSkin: { rod: "default", glove: "default", float: "default" },
    skinMeta: { rod: {}, glove: {}, float: {} }, // 皮肤磨损值、暗金计数与淬火/渐变模板
    baitMeta: { worm: { wear: 0.12 } },           // 鱼饵磨损值(id -> { wear })
    weatherCards: { sunny: 0, rain: 0, fog: 0, storm: 0 }, // 一次性天气切换卡库存
    rankTitle: "见习钓手",
    fish: {},                 // 鱼图鉴 id -> { n: 捕获次数, maxW: 最重记录 }
    junk: {},                 // 遗物柜 id -> { n: 捡到次数 }
    seen: {},                 // 交手过但未钓上(脱钩) id -> true，图鉴显示为「待发现」
    ach: {},                  // 成就 id -> true
    totals: {
      casts: 0, catches: 0, ssr: 0, turtleFreed: 0, axes: 0,
      coinsEarned: 0, escapes: 0, maxCombo: 0, deepCatches: 0, casesOpened: 0,
    },
    updatedAt: 0,
  };
}

function normalizeSave(s) {
  const def = defaultSave();
  s.totals = Object.assign(def.totals, s.totals || {});
  s.unlocked = Object.assign({ shimanto: true }, s.unlocked || {});
  // 兼容旧版乡野存档钓点映射
  const legacyMap = { pond: "shimanto", river: "mekong", lake: "lochness", sea: "capetown" };
  if (legacyMap[s.curLoc]) s.curLoc = legacyMap[s.curLoc];
  for (const [oldId, newId] of Object.entries(legacyMap)) {
    if (s.unlocked[oldId]) s.unlocked[newId] = true;
  }
  if (typeof LOCATIONS !== "undefined" && !LOCATIONS.some((l) => l.id === s.curLoc)) {
    s.curLoc = "shimanto";
  }
  if (typeof RODS !== "undefined") {
    s.rodLv = Math.max(0, Math.min(RODS.length - 1, Number.isFinite(s.rodLv) ? Math.floor(s.rodLv) : 0));
  }
  if (typeof LINES !== "undefined") {
    s.lineLv = Math.max(0, Math.min(LINES.length - 1, Number.isFinite(s.lineLv) ? Math.floor(s.lineLv) : 0));
  }
  s.ownedBaits = Object.assign({ 0: true }, s.ownedBaits || {});
  for (let i = 0; i <= (s.baitLv || 0); i++) s.ownedBaits[i] = true;
  s.baitMeta = s.baitMeta && typeof s.baitMeta === "object" && !Array.isArray(s.baitMeta) ? s.baitMeta : {};
  s.weatherCards = Object.assign({ sunny: 0, rain: 0, fog: 0, storm: 0 }, s.weatherCards && typeof s.weatherCards === "object" && !Array.isArray(s.weatherCards) ? s.weatherCards : {});
  for (const k of ["sunny", "rain", "fog", "storm"]) {
    s.weatherCards[k] = Math.max(0, Math.floor(Number(s.weatherCards[k]) || 0));
  }
  if (typeof BAITS !== "undefined") {
    s.baitLv = Math.max(0, Math.min(BAITS.length - 1, s.baitLv || 0));
    if (!s.ownedBaits[s.curBait]) s.curBait = s.baitLv;
    BAITS.forEach((b, idx) => {
      if (s.ownedBaits[idx] && (!s.baitMeta[b.id] || !Number.isFinite(s.baitMeta[b.id].wear))) {
        s.baitMeta[b.id] = { wear: 0.12 };
      }
    });
  }
  s.letters = s.letters || {};
  s.seen = s.seen && typeof s.seen === "object" && !Array.isArray(s.seen) ? s.seen : {};
  s.collectionRewards = s.collectionRewards && typeof s.collectionRewards === "object" && !Array.isArray(s.collectionRewards) ? s.collectionRewards : {};
  const skinSlots = ["rod", "glove", "float"];
  s.ownedSkins = s.ownedSkins && typeof s.ownedSkins === "object" && !Array.isArray(s.ownedSkins) ? s.ownedSkins : {};
  s.curSkin = s.curSkin && typeof s.curSkin === "object" && !Array.isArray(s.curSkin) ? s.curSkin : {};
  s.skinMeta = s.skinMeta && typeof s.skinMeta === "object" && !Array.isArray(s.skinMeta) ? s.skinMeta : {};
  for (const slot of skinSlots) {
    s.ownedSkins[slot] = Object.assign({ default: true }, s.ownedSkins[slot] && typeof s.ownedSkins[slot] === "object" ? s.ownedSkins[slot] : {});
    if (!s.curSkin[slot] || !s.ownedSkins[slot][s.curSkin[slot]]) s.curSkin[slot] = "default";
    s.skinMeta[slot] = s.skinMeta[slot] && typeof s.skinMeta[slot] === "object" && !Array.isArray(s.skinMeta[slot]) ? s.skinMeta[slot] : {};
  }
  s.rankTitle = s.rankTitle || "见习钓手";
  s.updatedAt = Number.isFinite(s.updatedAt) ? s.updatedAt : 0;
  return s;
}

/* 跨设备云存档合并：保留双方解锁进度、图鉴与最重纪录，避免覆盖任意一端进度 */
function mergeSaves(localRaw, cloudRaw) {
  const local = normalizeSave(Object.assign(defaultSave(), localRaw || {}));
  const cloud = normalizeSave(Object.assign(defaultSave(), cloudRaw || {}));
  const localHasProgress = (local.totals.casts || 0) > 0 || (local.coins || 0) > 0 || Object.keys(local.fish || {}).length > 0;
  const cloudHasProgress = (cloud.totals.casts || 0) > 0 || (cloud.coins || 0) > 0 || Object.keys(cloud.fish || {}).length > 0;
  if (!localHasProgress && cloudHasProgress) return cloud;
  if (!cloudHasProgress) return local;

  const preferCloud = (cloud.updatedAt || 0) > (local.updatedAt || 0) ||
    ((cloud.updatedAt || 0) === (local.updatedAt || 0) && (cloud.totals.casts || 0) > (local.totals.casts || 0));
  const primary = preferCloud ? cloud : local;
  const merged = defaultSave();

  merged.coins = primary.coins;
  merged.curLoc = primary.curLoc;
  merged.curBait = primary.curBait;
  merged.rankTitle = primary.rankTitle;
  merged.rodLv = Math.max(local.rodLv || 0, cloud.rodLv || 0);
  merged.lineLv = Math.max(local.lineLv || 0, cloud.lineLv || 0);
  merged.baitLv = Math.max(local.baitLv || 0, cloud.baitLv || 0);
  merged.ownedBaits = Object.assign({}, local.ownedBaits, cloud.ownedBaits);
  merged.unlocked = Object.assign({ shimanto: true }, local.unlocked, cloud.unlocked);
  merged.letters = Object.assign({}, local.letters, cloud.letters);
  merged.collectionRewards = Object.assign({}, local.collectionRewards, cloud.collectionRewards);
  merged.ownedSkins = {
    rod: Object.assign({ default: true }, local.ownedSkins?.rod, cloud.ownedSkins?.rod),
    glove: Object.assign({ default: true }, local.ownedSkins?.glove, cloud.ownedSkins?.glove),
    float: Object.assign({ default: true }, local.ownedSkins?.float, cloud.ownedSkins?.float),
  };
  merged.curSkin = Object.assign({ rod: "default", glove: "default", float: "default" }, primary.curSkin);
  merged.skinMeta = { rod: {}, glove: {}, float: {} };
  for (const slot of ["rod", "glove", "float"]) {
    const ids = new Set([...Object.keys(local.skinMeta?.[slot] || {}), ...Object.keys(cloud.skinMeta?.[slot] || {})]);
    for (const id of ids) {
      const a = local.skinMeta?.[slot]?.[id], b = cloud.skinMeta?.[slot]?.[id];
      if (!a) { merged.skinMeta[slot][id] = Object.assign({}, b); continue; }
      if (!b) { merged.skinMeta[slot][id] = Object.assign({}, a); continue; }
      const best = (a.wear ?? 1) <= (b.wear ?? 1) ? a : b;
      merged.skinMeta[slot][id] = Object.assign({}, best, {
        statTrak: !!(a.statTrak || b.statTrak),
        catches: Math.max(a.catches || 0, b.catches || 0),
      });
    }
  }
  merged.baitMeta = {};
  const baitIds = new Set([...Object.keys(local.baitMeta || {}), ...Object.keys(cloud.baitMeta || {})]);
  for (const id of baitIds) {
    const a = local.baitMeta?.[id], b = cloud.baitMeta?.[id];
    if (!a) { merged.baitMeta[id] = Object.assign({}, b); continue; }
    if (!b) { merged.baitMeta[id] = Object.assign({}, a); continue; }
    merged.baitMeta[id] = { wear: Math.min(a.wear ?? 1, b.wear ?? 1) };
  }
  merged.weatherCards = {};
  for (const k of ["sunny", "rain", "fog", "storm"]) {
    merged.weatherCards[k] = Math.max(local.weatherCards?.[k] || 0, cloud.weatherCards?.[k] || 0);
  }
  merged.ach = Object.assign({}, local.ach, cloud.ach);
  merged.seen = Object.assign({}, local.seen, cloud.seen);

  const fishIds = new Set([...Object.keys(local.fish || {}), ...Object.keys(cloud.fish || {})]);
  for (const id of fishIds) {
    const a = local.fish?.[id], b = cloud.fish?.[id];
    merged.fish[id] = {
      n: Math.max(a?.n || 0, b?.n || 0),
      maxW: Math.max(a?.maxW || 0, b?.maxW || 0),
    };
  }
  const junkIds = new Set([...Object.keys(local.junk || {}), ...Object.keys(cloud.junk || {})]);
  for (const id of junkIds) {
    const a = local.junk?.[id], b = cloud.junk?.[id];
    merged.junk[id] = { n: Math.max(a?.n || 0, b?.n || 0) };
  }
  for (const key of Object.keys(merged.totals)) {
    merged.totals[key] = Math.max(local.totals?.[key] || 0, cloud.totals?.[key] || 0);
  }
  merged.updatedAt = Math.max(local.updatedAt || 0, cloud.updatedAt || 0);
  return normalizeSave(merged);
}

function loadSave() {
  try {
    const raw = typeof GameHost !== "undefined" ? GameHost.storage.getItem(SAVE_KEY) : localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) throw new Error("Invalid save");
    return normalizeSave(Object.assign(defaultSave(), saved));
  } catch (e) {
    if (typeof GameHost !== "undefined") GameHost.storage.blockWrites(SAVE_KEY, "存档格式无法读取，已保留原存档；本次进度暂不保存。");
    return defaultSave();
  }
}

function saveNow(st, opts) {
  try {
    st.updatedAt = Date.now();
    const snapshot = JSON.stringify(st);
    let res;
    if (typeof GameHost !== "undefined") {
      res = GameHost.storage.setItem(SAVE_KEY, snapshot);
      if (!opts?.skipCloud && GameHost.cloud?.canSync) {
        GameHost.cloud.pushSave(st, { immediate: !!opts?.immediate });
      }
      return res;
    }
    localStorage.setItem(SAVE_KEY, snapshot);
  } catch (e) { /* 隐私模式等场景忽略 */ }
}
