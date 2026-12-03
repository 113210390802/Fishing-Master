"use strict";
/* ===== 目标！钓鱼大师：挑战世界篇 · 冒烟与数值回归测试 ===== */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ctx = {
  console, setTimeout, clearTimeout, Math, Date, Number, Object, Array, String,
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0,
  localStorage: {
    _d: {},
    getItem(k) { return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; },
    setItem(k, v) { this._d[k] = String(v); },
  },
};
vm.createContext(ctx);

["data.js", "storage.js", "game.js"].forEach((f) => {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8"), ctx, { filename: f });
});

vm.runInContext(String.raw`
  const ui = {
    setBtn(){}, setTip(){}, showCharge(){}, updateCharge(){}, hideCharge(){},
    showWeather(){}, toast(){}, updateCombo(){}, nibble(){},
    showReel(){}, updateReel(){}, hideReel(){},
    showResult(p){ globalThis.__r = p; }, hideResult(){},
    refreshTop(){}, playCoinFly(){}, renderLocbar(){}, renderBaitBar(){}, refreshLetterBadge(){},
    renderShop(){}, renderBook(){}, renderAch(){}, switchTab(){}, init(){},
  };
  const Scene = { setLoc(){}, setWeather(){}, castTo(p,cb){ if(cb) cb(); }, nibble(){},
    bite(){}, reel(){}, idle(){}, escaped(){}, rodSnapped(){}, lineSnapped(){}, caught(){}, flash(){}, addShake(){}, onFishSurge(){} };
  const AudioFX = new Proxy({}, { get: () => () => {} });
  const navigator = { vibrate(){} };
  initGame();
`, ctx);

let failed = false;
function assert(cond, msg) {
  if (cond) console.log("PASS ", msg);
  else { failed = true; console.error("FAIL ", msg); }
}

/* ---- 1) 世界水域抽取分布 + 天气/远投 + 对口鱼饵红鱼BOSS加成 ---- */
vm.runInContext(String.raw`
  globalThis.__dist = function(locId, deep, weather, n, baitIdx = 0) {
    const c = {}, byId = {};
    for (let i = 0; i < n; i++) {
      const it = rollCatch(locId, deep, weather, baitIdx);
      c[it.rarity] = (c[it.rarity] || 0) + 1;
      byId[it.id] = (byId[it.id] || 0) + 1;
      if (it.rarity !== "T" && it.loc !== locId) throw new Error("wrong loc: " + it.id + " @" + locId);
    }
    return { c, byId };
  };
`, ctx);
const dist = vm.runInContext("globalThis.__dist", ctx);
const sunny = dist("shimanto", false, "sunny", 30000, 0).c;
const rain = dist("shimanto", false, "rain", 30000, 0).c;
const deepRain = dist("shimanto", true, "rain", 30000, 0).c;
console.log("四万十川·晴:", JSON.stringify(sunny), "\n四万十川·雨:", JSON.stringify(rain), "\n四万十川·雨+深水:", JSON.stringify(deepRain));
const rareShare = (d) => ((d.SR || 0) + (d.SSR || 0)) / 30000;
assert(rain.SSR + rain.SR > sunny.SSR + sunny.SR, "阵雨稀有权重应高于晴天");
assert(rareShare(deepRain) > rareShare(rain) + 0.01, "远投深水区稀有权重应进一步提升");
assert((sunny.T / 30000) > 0.07 && (sunny.T / 30000) < 0.13, "晴天遗物概率约 10%");

// 验证开普敦腔棘鱼对口磷虾饵(idx=1) + 深水远投权重显著高于普通蚯蚓近投
const capeMismatch = dist("capetown", false, "storm", 25000, 0).byId.coelacanth || 0;
const capeMatched  = dist("capetown", true,  "storm", 25000, 1).byId.coelacanth || 0;
console.log("开普敦腔棘鱼 蚯蚓近水:", capeMismatch, " 活磷虾+深水:", capeMatched);
assert(capeMatched > capeMismatch * 3, "对口鱼饵+深水远投应大幅提升悬赏红鱼BOSS出没率");

/* ---- 2) 全部 56 种世界名鱼与秘宝结算 + 7 封爷爷挑战信件领奖 ---- */
vm.runInContext(String.raw`
  globalThis.__errs = [];
  FISHES.concat(JUNKS).forEach((it) => {
    G.state = "reel"; G.target = it; G.deep = true; G.weather = "sunny";
    winCatch();
    const p = globalThis.__r;
    if (!p || !p.gain || p.gain < 1) globalThis.__errs.push("bad gain: " + it.id + " -> " + (p && p.gain));
    if (it.rarity !== "T") {
      if (!(p.w >= it.wMin * 0.99 && p.w <= it.wMax * 1.6)) globalThis.__errs.push("weight out of range: " + it.id + " w=" + p.w);
    }
    const before = S.coins;
    gameConfirmResult(p);
    gameConfirmResult(p);
    if (S.coins !== before + p.gain) globalThis.__errs.push("duplicate or missing reward: " + it.id);
  });
  const totalItems = FISHES.length + JUNKS.length;
  const caught = bookCount(S);
  if (totalItems !== 56 || caught !== 56) globalThis.__errs.push("book incomplete: " + caught + "/" + totalItems);
  if (bossCaughtCount(S) !== 7) globalThis.__errs.push("boss count wrong: " + bossCaughtCount(S));

  // 验证 7 封爷爷信件全部可领奖且防重领
  GRANDPA_LETTERS.forEach((l) => {
    const b0 = S.coins;
    if (!claimLetter(l.id)) globalThis.__errs.push("letter claim failed: " + l.id);
    if (claimLetter(l.id)) globalThis.__errs.push("duplicate letter claim: " + l.id);
    if (S.coins !== b0 + l.reward) globalThis.__errs.push("letter reward mismatch: " + l.id);
  });
  if (S.rankTitle !== "世界钓鱼大师") globalThis.__errs.push("final rank wrong: " + S.rankTitle);

  checkAchievements();
  const ach = Object.keys(S.ach);
  ["first","legend","locmaster","boss3","scavenger","axe","soul","hot","turtle","rich"].forEach((id) => {
    if (!S.ach[id]) globalThis.__errs.push("achievement missing: " + id + " got:" + ach.join(","));
  });
  console.log("世界图鉴收录:", caught, "/ 56  红鱼BOSS:", bossCaughtCount(S), "/ 7  最终称号:", S.rankTitle);
`, ctx);
const errs = vm.runInContext("globalThis.__errs", ctx);
assert(errs.length === 0, "56 项世界图鉴结算、7 封爷爷信件与成就写入(" + JSON.stringify(errs.slice(0, 3)) + ")");

/* ---- 3) 横向双体力拔河收线模拟(含 BOSS 档 300 场/档) ---- */
vm.runInContext(String.raw`
  function simulate(rarity, policy, n, mode = "classic") {
    let wins = 0;
    for (let i = 0; i < n; i++) {
      const R = makeReel(rarity, mode === "classic" ? 4 : 0, "sunny", mode);
      let t = 0, held = false, flipT = 0;
      const dt = 1 / 60;
      const observations = Array(15).fill(R.fishX);
      while (t < 90) {
        t += dt;
        if (policy === "tracker") held = R.fishX > R.zoneX + R.zoneW / 2;
        else if (policy === "delayed-drag") { observations.push(R.fishX); R.dragX = observations.shift(); }
        else { flipT += dt; if (flipT > 0.25) { flipT = 0; held = Math.random() < 0.5; } }
        reelStep(R, dt, held);
        if (R.fishStamina <= 0) { wins++; break; }
        if (R.humanStamina <= 0) break;
      }
    }
    return wins / n;
  }
  globalThis.__sim = simulate;
`, ctx);
const sim = vm.runInContext("globalThis.__sim", ctx);
const rates = {};
["T", "N", "R", "SR", "SSR", "BOSS"].forEach((r) => {
  rates[r] = { tracker: sim(r, "tracker", 300), random: sim(r, "random", 300) };
  console.log("胜率", r, "追踪策略:", rates[r].tracker.toFixed(2), " 乱按策略:", rates[r].random.toFixed(2));
});
assert(rates.T.tracker > 0.9 && rates.N.tracker > 0.9, "遗物/普通鱼:好操作应轻松拿下");
assert(rates.R.tracker > 0.75 && rates.SR.tracker > 0.6, "稀有/史诗:好操作应有高胜率");
assert(rates.SSR.tracker > 0.35 && rates.BOSS.tracker > 0.35, "传说与红鱼BOSS:熟练追踪应可战胜");
assert(rates.BOSS.random < 0.05, "红鱼BOSS:乱按基本不可能侥幸过关");

assert(sim("N", "delayed-drag", 120, "guided") > 0.95, "轻松模式：初始竿 250ms 延迟横向拖动能稳定收普通鱼");
assert(sim("BOSS", "delayed-drag", 120, "guided") > 0.75, "轻松模式：触屏/鼠标拖动可挑战红鱼BOSS");

assert(vm.runInContext(String.raw`
  (() => {
    const R = makeReel("BOSS", 0, "storm", "guided");
    R.fishX = R.fishTarget = 0.85;
    R.dartT = 10;
    R.dragX = 0;
    R.zoneX = 0;
    const startFish = R.fishStamina, startHuman = R.humanStamina;
    for (let i = 0; i < 30; i++) reelStep(R, 1 / 60, false);
    if (R.humanStamina !== startHuman || R.fishStamina !== startFish) return false;
    for (let i = 0; i < 30; i++) reelStep(R, 1 / 60, false);
    const afterLossHuman = R.humanStamina;
    if (afterLossHuman >= startHuman) return false;
    R.dragX = R.fishX;
    for (let i = 0; i < 30; i++) reelStep(R, 1 / 60, false);
    return R.outside === 0 && R.fishStamina < startFish && R.humanStamina > afterLossHuman;
  })()
`, ctx), "短暂跟丢不扣人力气，持续失位扣人力气，追回后消耗鱼力气并稳住人力气");

/* ---- 3.5) 竿线张力超载拉爆鱼竿/切线机制 & 鱼竿抗爆韧性回归验证 ---- */
assert(vm.runInContext(String.raw`
  (() => {
    // 失位硬扛 BOSS 会导致张力飙升到 1.0 并直接拉爆鱼竿或切线
    let rodSnaps = 0, lineSnaps = 0;
    for (let k = 0; k < 40; k++) {
      const R = makeReel("BOSS", 0, "storm", "guided");
      R.fishX = R.fishTarget = 0.92;
      R.dartT = 20;
      R.dragX = 0.05;
      R.zoneX = 0.0;
      R.humanStamina = 5.0; // 确保测试的是张力爆表而非体力归零
      for (let i = 0; i < 600 && !R.snapped; i++) {
        R.fishX = R.fishTarget = 0.92;
        reelStep(R, 1 / 60, false);
      }
      if (R.snapped === "rod_snap") rodSnaps++;
      else if (R.snapped === "line_snap") lineSnaps++;
    }
    // 高阶鱼竿(breakRes=1.90) 在同等失位下张力增速应显著低于初始竹竿(breakRes=1.00)
    const rLow = makeReel("SSR", 0, "sunny", "guided");
    const rHigh = makeReel("SSR", 4, "sunny", "guided");
    [rLow, rHigh].forEach((R) => {
      R.fishX = R.fishTarget = 0.9; R.dartT = 20; R.dragX = 0.05; R.zoneX = 0;
      for (let i = 0; i < 90; i++) { R.fishX = R.fishTarget = 0.9; reelStep(R, 1 / 60, false); }
    });
    return rodSnaps > 0 && lineSnaps > 0 && (rodSnaps + lineSnaps) === 40 && rHigh.tension < rLow.tension - 0.12;
  })()
`, ctx), "张力超载可触发拉爆鱼竿(rod_snap)与切线(line_snap)，且高阶鱼竿抗爆韧性显著降低张力增速");

/* ---- 4) 旧存档平滑迁移至《挑战世界篇》 ---- */
vm.runInContext(String.raw`
  localStorage._d = {
    [SAVE_KEY]: JSON.stringify({ coins: 888, rodLv: 2, baitLv: 1, curLoc: "pond", unlocked: { pond: true, sea: true } })
  };
  S = loadSave();
  globalThis.__migrated = S.curLoc === "shimanto" && S.unlocked.shimanto && S.unlocked.capetown && S.ownedBaits[1] === true;
  localStorage._d = {};
  S = loadSave();
  globalThis.__fresh = Object.keys(S.ach).length === 0 && S.coins === 0 && S.curLoc === "shimanto";
`, ctx);
assert(vm.runInContext("globalThis.__migrated", ctx), "旧版存档可无损迁移至世界巡回钓场与饵盒");
assert(vm.runInContext("globalThis.__fresh", ctx), "全新存档默认从日本·四万十川启程");

if (failed) process.exit(1);
console.log("SMOKE TEST PASS ✓");
