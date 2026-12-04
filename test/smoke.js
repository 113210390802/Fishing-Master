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

["data.js", "species-catalog.js", "storage.js", "game.js"].forEach((f) => {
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

/* ---- 2) 全图鉴结算 + 7 封爷爷挑战信件领奖 ---- */
vm.runInContext(String.raw`
  globalThis.__errs = [];
  FISHES.concat(JUNKS).forEach((it) => {
    G.state = "reel"; G.target = it; G.deep = true; G.weather = "sunny";
    G.reel = makeReel(it.boss ? "BOSS" : it.rarity, 4, G.weather, "realistic", it);
    G.reel.fishStamina = 0;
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
  if (totalItems !== 358 || caught !== totalItems) globalThis.__errs.push("book incomplete: " + caught + "/" + totalItems);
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
  console.log("世界图鉴收录:", caught, "/", totalItems, "红鱼BOSS:", bossCaughtCount(S), "/ 7  最终称号:", S.rankTitle);
`, ctx);
const errs = vm.runInContext("globalThis.__errs", ctx);
assert(errs.length === 0, "358 项世界图鉴结算、7 封爷爷信件与成就写入(" + JSON.stringify(errs.slice(0, 3)) + ")");

/* ---- 3) Deterministic stamina combat and equipment progression ---- */
vm.runInContext(String.raw`
  function seeded(seed, run) {
    const original = Math.random;
    Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    try { return run(); } finally { Math.random = original; }
  }
  function encounter(id, rod, weather = "sunny", mode = "realistic", weight) {
    const item = FISHES.find(f => f.id === id) || JUNKS.find(f => f.id === id);
    const R = makeReel(item.boss ? "BOSS" : item.rarity, rod, weather, mode, item);
    if (weight !== undefined) {
      R.weight = weight;
      R.fishMaxStamina = fishStrength(R.rarity, weight, R.profile);
    }
    return R;
  }
  function battle(id, rod, options = {}) {
    return seeded(options.seed || 42, () => {
      S.lineLv = options.line || 0;
      const R = encounter(id, rod, options.weather, options.mode, options.weight);
      let held = true, frames = 0;
      for (; frames < 18000 && !reelOutcome(R); frames++) {
        if (options.alwaysHold) held = true;
        else if (options.neverHold) held = false;
        else if (R.tension > .72) held = false;
        else if (R.tension < .25) held = true;
        R.dragX = options.aim === undefined ? null : options.aim;
        reelStep(R, 1 / 60, held);
      }
      return { outcome: reelOutcome(R), fish: R.fishStamina, human: R.humanStamina,
        capacity: R.humanMaxStamina, strength: R.fishMaxStamina, tension: R.tension, seconds: frames / 60 };
    });
  }
  globalThis.__battle = battle;
`, ctx);
const battle = vm.runInContext("globalThis.__battle", ctx);
const small = battle("ayu", 0);
assert(small.outcome === "catch" && small.seconds < 12, "入门鱼竿以收放操作稳定钓获小鱼");
const weak = battle("mekong_cat", 0, { weight: 150, line: 4 });
const strong = battle("mekong_cat", 3, { weight: 150, line: 4 });
console.log("同一条 150kg 湄公巨鲶:", JSON.stringify({ weak, strong }));
assert(weak.strength > weak.capacity && weak.outcome === "stamina", "大鱼力气超过入门耐力，即使满级鱼线也会因耐力耗尽跑鱼");
assert(strong.outcome === "catch" && strong.capacity > weak.capacity, "升级鱼竿提高真实耐力预算，可钓获同一条大鱼");
const aimedLeft = battle("tuna", 2, { aim: 0, weight: 40 });
const aimedRight = battle("tuna", 2, { aim: 1, weight: 40 });
const noAim = battle("tuna", 2, { weight: 40 });
assert(JSON.stringify(aimedLeft) === JSON.stringify(aimedRight) && JSON.stringify(aimedLeft) === JSON.stringify(noAim),
  "鱼在任意方向、瞄准相反两端或不拖动，消耗和钓获结果完全一致");
assert(["guided", "classic"].every(mode => JSON.stringify(battle("tuna", 2, { mode, weight: 40 })) === JSON.stringify(noAim)),
  "所有旧模式调用均使用耐力玩法，无隐藏绿区判定");
const waiting = battle("ayu", 0, { neverHold: true });
assert(waiting.outcome === "stamina" && waiting.fish === 1, "持续松手不会自动钓获或恢复耐力，不能靠挂机磨掉大鱼");
const overpull = battle("greatwhite", 0, { alwaysHold: true, weight: 500 });
assert(["rod_snap", "line_snap"].includes(overpull.outcome), "持续硬拉导致张力过载，必须松手泄力");
assert(vm.runInContext(String.raw`
  (() => {
    S = defaultSave();
    for (const f of FISHES) {
      const r = f.boss ? "BOSS" : f.rarity, p = fishMotionProfile(f);
      if (fishStrength(r,f.wMax,p) <= fishStrength(r,f.wMin,p)) return false;
    }
    const failures = [];
    for (const f of FISHES) {
      for (const weather of ["sunny","storm","fog"]) {
        const result = battle(f.id, 4, {weight: +(f.wMax*1.5).toFixed(2), weather, line:4});
        if (result.outcome !== "catch") failures.push(f.id+"@"+weather);
      }
    }
    globalThis.__balanceFailures = failures;
    return failures.length === 0;
  })()
`, ctx), "350 种渔获的重量越大力气越高；满级装备能应对所有鱼种的最大体型与恶劣天气");
assert(vm.runInContext(String.raw`
  (() => {
    const R=encounter("ayu",0);
    if(reelOutcome(R))return false;
    R.fishStamina=.001;
    if(reelOutcome(R))return false;
    R.fishStamina=0;
    if(reelOutcome(R)!=="catch")return false;
    R.humanStamina=0;
    if(reelOutcome(R)!=="stamina")return false;
    R.snapped="line_snap";
    return reelOutcome(R)==="line_snap";
  })()
`, ctx), "鱼力只有归零才可钓获，同帧断线或人物力竭优先失败");
assert(vm.runInContext(String.raw`
  (() => {
    S=defaultSave();G.state=STATE.REEL;G.target=FISHES.find(f=>f.id==="tuna");
    G.reel=makeReel("SR",2,"fog","realistic",G.target);G.pendingResult=null;
    const {weight,isHuge}=G.reel;
    winCatch();
    if(G.state!==STATE.REEL||S.totals.catches!==0)return false;
    G.reel.fishStamina=0;
    winCatch();
    const p=G.pendingResult;
    if(!p||p.w!==weight||p.isHuge!==isHuge||S.fish.tuna.maxW!==weight)return false;
    gameConfirmResult(p);
    return true;
  })()
`, ctx), "鱼力未耗尽不能提前结算，战斗体型与最终重量、巨型标记、纪录一致");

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

/* ---- 5) Coin tackle purchases and the hold/release fishing mode ---- */
assert(vm.runInContext(String.raw`
  (() => {
    S = defaultSave(); G.state = STATE.IDLE;
    if (normalizeSave({lineLv: 2.9}).lineLv !== 2 || normalizeSave({lineLv: -4}).lineLv !== 0 || normalizeSave({}).lineLv !== 0) return false;
    S.coins = LINES[1].price - 1; buyLine(1);
    if (S.lineLv !== 0 || S.coins !== LINES[1].price - 1) return false;
    S.coins = 20000; const before = S.coins;
    buyLine(2); buyLine(-1); buyLine(1.5);
    if (S.coins !== before || S.lineLv !== 0) return false;
    buyLine(1); buyLine(1);
    if (S.lineLv !== 1 || S.coins !== before - LINES[1].price || loadSave().lineLv !== 1) return false;
    const beforeRod = S.coins;
    buyRod(2); buyRod(1.5); buyRod(-1);
    if (S.coins !== beforeRod || S.rodLv !== 0) return false;
    buyRod(1); buyRod(1);
    if (S.rodLv !== 1 || loadSave().rodLv !== 1 || S.coins !== beforeRod - RODS[1].price) return false;
    if (makeReel('N', S.rodLv, 'sunny').humanMaxStamina !== RODS[1].endurance) return false;
    if (normalizeSave({rodLv:2.9}).rodLv !== 2 || normalizeSave({rodLv:NaN}).rodLv !== 0) return false;
    if (normalizeSave({rodLv:999}).rodLv !== 4 || normalizeSave({rodLv:-2}).rodLv !== 0) return false;
    G.state = STATE.REEL; const lockedCoins = S.coins;
    buyLine(2); buyRod(1); buyBait(1);
    if (S.coins !== lockedCoins || S.lineLv !== 1 || S.rodLv !== 1 || S.ownedBaits[1]) return false;
    G.state = STATE.IDLE; S = defaultSave(); return true;
  })()
`, ctx), "鱼线金币购买、防重复扣款、非法等级、存档迁移与搏鱼期间装备锁定");

assert(vm.runInContext(String.raw`
  (() => {
    const item = FISHES.find(f => f.id === 'tuna');
    const R = makeReel('SR',0,'sunny','realistic',item);
    R.dartT = 30; R.fishX = R.fishTarget = .5; R.dragX = .5;
    R.fishStamina = .6; R.tension = .78;
    for(let i=0;i<60;i++) reelStep(R,1/60,false);
    if(R.tension > .2 || R.fishStamina < .6 || R.winding) return false;
    const beforeFish = R.fishStamina, beforeTension=R.tension;
    for(let i=0;i<60;i++) reelStep(R,1/60,true);
    if(R.fishStamina >= beforeFish || R.tension <= beforeTension || !R.winding) return false;
    G.state=STATE.REEL;G.reel=R;G.held=true;setReelAim(.4);
    if(!G.held || R.dragX!==.4)return false;
    onUp(); if(G.held)return false;
    S.lineLv=0;const weak=makeReel('SR',0,'sunny','realistic',item);
    S.lineLv=4;const strong=makeReel('SR',0,'sunny','realistic',item);
    for(const fight of [weak,strong]){fight.dartT=30;fight.fishX=fight.fishTarget=.5;fight.dragX=.5;for(let i=0;i<60;i++)reelStep(fight,1/60,true);}
    S=defaultSave();G.state=STATE.IDLE;
    return strong.tension < weak.tension && fishMotionProfile(item).label !== fishMotionProfile(FISHES.find(f=>f.id==='mekong_cat')).label;
  })()
`, ctx), "拟真模式按住收线、松手降张力、拖动不中断收线、鱼线升级与鱼种动作差异");

assert(vm.runInContext(String.raw`
  (() => {
    for(const rarity of ['N','SR','BOSS']){
      const R=makeReel(rarity,3,'sunny','realistic');let held=true;
      for(let i=0;i<7200 && R.fishStamina>0 && !R.snapped && R.humanStamina>0;i++){
        if(R.tension>.72)held=false;else if(R.tension<.25)held=true;
        R.dragX=R.fishX;reelStep(R,1/60,held);
      }
      if(R.fishStamina>0 || R.snapped || R.humanStamina<=0)return false;
    }
    const R=makeReel('BOSS',0,'storm','realistic');
    for(let i=0;i<1800 && !R.snapped;i++){R.dragX=R.fishX;reelStep(R,1/60,true);}
    return !!R.snapped;
  })()
`,ctx), "拟真收放节奏可钓起普通鱼至 BOSS；持续硬拉会断竿或断线");

if (failed) process.exit(1);
console.log("SMOKE TEST PASS ✓");
