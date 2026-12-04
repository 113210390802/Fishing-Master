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
    rankTitle: "见习钓手",
    fish: {},                 // 鱼图鉴 id -> { n: 捕获次数, maxW: 最重记录 }
    junk: {},                 // 遗物柜 id -> { n: 捡到次数 }
    ach: {},                  // 成就 id -> true
    totals: {
      casts: 0, catches: 0, ssr: 0, turtleFreed: 0, axes: 0,
      coinsEarned: 0, escapes: 0, maxCombo: 0, deepCatches: 0,
    },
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
  if (typeof BAITS !== "undefined") {
    s.baitLv = Math.max(0, Math.min(BAITS.length - 1, s.baitLv || 0));
    if (!s.ownedBaits[s.curBait]) s.curBait = s.baitLv;
  }
  s.letters = s.letters || {};
  s.collectionRewards = s.collectionRewards && typeof s.collectionRewards === "object" && !Array.isArray(s.collectionRewards) ? s.collectionRewards : {};
  s.rankTitle = s.rankTitle || "见习钓手";
  return s;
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

function saveNow(st) {
  try {
    const snapshot = JSON.stringify(st);
    if (typeof GameHost !== "undefined") return GameHost.storage.setItem(SAVE_KEY, snapshot);
    localStorage.setItem(SAVE_KEY, snapshot);
  } catch (e) { /* 隐私模式等场景忽略 */ }
}
