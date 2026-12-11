"use strict";
/* ===== 钓鱼佬 V2 · 核心玩法状态机 ===== */

const STATE = { IDLE: "idle", CHARGE: "charge", CAST: "cast", WAIT: "wait", RETRIEVE: "retrieve", BITE: "bite", REEL: "reel", RESULT: "result" };
const SNAG_CHANCE = 0.02;
const NO_TAIL_SNAG = new Set(["giant", "shrimp", "softshell", "seaturtle", "squid", "kraken", "jellyfish", "lobster", "turtleking"]);

let S = null; // 存档数据(全局)

const G = { // 本局临时状态
  state: STATE.IDLE,
  target: null,
  deep: false,
  power: 0, chargeT: 0, chargeFrame: null,
  castToken: 0, timers: {}, paused: false,
  weather: "sunny", weatherLeft: 0,
  combo: 0, pity: 0,
  reel: null, held: false, tickAcc: 0, fightFrame: null,
  pendingResult: null, reelMode: "realistic",
};

const ESC_BITE  = ["鱼儿只试探了一口,跑了…", "你犹豫的时候,鱼已经走了…", "就差一点点!它吐钩了…"];
const ESC_REEL  = ["手酸没力气了，鱼趁机挣脱溜走了…", "体力耗尽！鱼儿一甩尾扎进深水…", "虎口发麻没拽住，让它跑掉了…"];
const ESC_EMPTY = ["太心急啦,空竿收回…", "水底毫无动静…", "就当热身了!"];
const COMBO_WORDS = { 5: "手感火热!", 10: "人竿合一!", 15: "封神时刻!!", 20: "这塘被你钓穿了!!!" };

function escMsg(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

const WAIT_TIP = "观察浮漂 · 等待咬钩";
const BITE_TIP = "鱼上钩了！";
const REEL_TIP = "按住收线耗尽鱼力，张力过高时松手泄力。鱼竿升级可增加耐力。";

function clearTimers() {
  for (const timer of Object.values(G.timers)) clearTimeout(timer.id);
  G.timers = {};
}

function armTimer(name, timer) {
  timer.deadline = performance.now() + timer.remaining;
  const id = setTimeout(() => {
    if (G.paused || G.castToken !== timer.castToken || G.timers[name] !== timer || timer.id !== id) return;
    delete G.timers[name];
    timer.run();
  }, timer.remaining);
  timer.id = id;
}

function setGameTimer(name, delay, run) {
  const timer = { id: null, deadline: 0, remaining: delay, castToken: G.castToken, run };
  G.timers[name] = timer;
  if (!G.paused) armTimer(name, timer);
}

function setGamePaused(paused) {
  if (G.paused === paused) return;
  G.paused = paused;
  if (typeof ui.pauseBiteCountdown === "function") ui.pauseBiteCountdown(paused);
  if (paused) {
    cancelInput();
    const now = performance.now();
    for (const timer of Object.values(G.timers)) {
      clearTimeout(timer.id);
      timer.id = null;
      timer.remaining = Math.max(0, timer.deadline - now);
    }
    G.fightFrame = null;
    if (G.state === STATE.REEL) Scene.reel(G.reel.progress, false);
    if ([STATE.CAST, STATE.WAIT, STATE.RETRIEVE, STATE.BITE, STATE.REEL].includes(G.state)) {
      ui.setTip("钓鱼已暂停，返回即可继续");
    }
    return;
  }
  for (const [name, timer] of Object.entries(G.timers)) armTimer(name, timer);
  if (G.state === STATE.CAST) ui.setTip(castTip());
  if (G.state === STATE.WAIT) ui.setTip(WAIT_TIP);
  if (G.state === STATE.RETRIEVE) ui.setTip("正在收线…");
  if (G.state === STATE.BITE) ui.setTip(BITE_TIP, true);
  if (G.state === STATE.REEL) {
    ui.setTip(REEL_TIP);
    fightLoop();
  }
}

function initGame() {
  S = loadSave();
}

/* ---------- 抽取本次咬钩目标 (含《挑战世界篇》对口鱼饵与深水红鱼 BOSS 权重) ---------- */
function rollCatch(locId, deep, weather, baitOverride) {
  const realLoc = LOCATIONS.some((l) => l.id === locId) ? locId : LOCATIONS[0].id;
  const W = WEATHERS[weather] || WEATHERS.sunny;
  if (Math.random() < (deep ? 0.08 : 0.1)) { // 深处遗物略少
    const junks = JUNKS.filter((j) => j.loc === realLoc || j.loc === "all");
    let r = Math.random() * junks.reduce((a, j) => a + j.w, 0);
    for (const j of junks) { r -= j.w; if (r <= 0) return j; }
    return junks[junks.length - 1];
  }
  const base = RARITY_W[Math.min(S.baitLv || 0, RARITY_W.length - 1)];
  const rm = W.rareMul * (deep ? DEEP_RARE_MUL : 1);
  const n = base.N, r = base.R, sr = base.SR * rm, ssr = base.SSR * rm;
  const roll = Math.random() * (n + r + sr + ssr);
  let tier = "N";
  if (roll < ssr) tier = "SSR";
  else if (roll < ssr + sr) tier = "SR";
  else if (roll < ssr + sr + r) tier = "R";

  let cands = locFishAll(realLoc).filter((f) => f.rarity === tier);
  if (!cands.length) cands = locFishAll(realLoc);
  const bIdx = Number.isFinite(baitOverride) ? baitOverride : (S.curBait ?? S.baitLv ?? 0);
  const activeBait = BAITS[bIdx]?.id || "worm";

  // Boss keeps a fixed share of SSR encounters as the collection grows.
  // Matched bait + deep water: 32%; either one: 10%; neither: 2% (within SSR).
  const boss = cands.find(f => f.boss);
  if (boss) {
    const matched = boss.prefBait === activeBait;
    if (Math.random() < (matched && deep ? .32 : matched || deep ? .10 : .02)) return boss;
    cands = cands.filter(f => !f.boss);
    if (!cands.length) return boss;
  }
  const weights = cands.map(f => fishEncounterWeight(f,activeBait,deep,weather));
  let pick = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cands.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return cands[i];
  }
  return cands[cands.length - 1];
}

function fishEncounterWeight(fish,bait,deep,weather) {
  const waterMatch = fish.water === "both" || (fish.water === "deep") === !!deep;
  return (fish.prefBait === bait ? 2.8 : 1) * (waterMatch ? 2.4 : .65) * (fish.weather === weather ? 1.7 : 1);
}

/* ---------- 天气 ---------- */
function rollWeatherTick() {
  const loc = LOCATIONS.find((l) => l.id === S.curLoc);
  G.weatherLeft--;
  if (G.weatherLeft > 0) return;
  const w = loc.weathers[Math.floor(Math.random() * loc.weathers.length)];
  G.weatherLeft = 5 + Math.floor(Math.random() * 4);
  if (w !== G.weather) {
    G.weather = w;
    const W = WEATHERS[w];
    ui.showWeather(w);
    ui.toast(W.emoji + " " + W.name + "!" +
      (w === "rain" || w === "storm" ? " 稀有鱼概率提升!" : w === "fog" ? " 大鱼容易上钩!" : ""));
  }
  Scene.setWeather(w);
  AudioFX.rain(w === "rain" || w === "storm");
}

/* ---------- 蓄力抛竿 ---------- */
function startCharge() {
  if (G.paused || G.state !== STATE.IDLE) return;
  G.state = STATE.CHARGE;
  G.chargeT = 0; G.power = 0;
  Scene.charge(0);
  ui.showCharge();
  ui.setBtn("松手抛竿!", { primary: true });
  AudioFX.click();
  let last = performance.now();
  const step = (now) => {
    if (G.state !== STATE.CHARGE || G.chargeFrame !== step) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    G.chargeT += dt;
    const m = (G.chargeT / 1.1) % 2;
    G.power = m < 1 ? m : 2 - m;
    ui.updateCharge(G.power);
    Scene.charge(G.power);
    requestAnimationFrame(step);
  };
  G.chargeFrame = step;
  requestAnimationFrame(step);
}

function castTip() {
  return G.deep ? "远投!直达深海区…" : "抛竿!静待鱼儿上钩…";
}

function doCast() {
  G.chargeFrame = null;
  const token = ++G.castToken;
  const power = Math.max(0.12, G.power);
  G.deep = power >= DEEP_POWER;
  G.state = STATE.CAST;
  S.totals.casts++;
  rollWeatherTick();
  saveNow(S);
  ui.hideCharge();
  ui.setBtn("抛竿中…", { disabled: true });
  ui.setTip(castTip());
  AudioFX.cast();
  Scene.castTo(power, () => {
    if (G.castToken !== token || G.state !== STATE.CAST) return;
    G.state = STATE.WAIT;
    if (!G.paused) AudioFX.splash();
    ui.setBtn("提前收竿");
    scheduleWait();
  });
}

/* ---------- 等待与咬钩 ---------- */
function scheduleWait() {
  const W = WEATHERS[G.weather] || WEATHERS.sunny;
  const base = 2800 + Math.random() * 4200;
  const delay = Math.max(1400, base * (1 - RODS[S.rodLv].waitCut) * W.biteMul * (G.deep ? 1.06 : 0.92));
  G.target = rollCatch(S.curLoc, G.deep, G.weather);
  if (typeof FishArt !== "undefined" && FishArt.preload) FishArt.preload(G.target);
  if (delay > 2400 && Math.random() < 0.4) { // 假咬钩陷阱
    const at = Math.max(600, delay - 700 - Math.random() * 900);
    setGameTimer("nibble", at, () => {
      if (G.state !== STATE.WAIT) return;
      ui.setTip("浮漂轻轻动了一下…");
      Scene.nibble();
      AudioFX.nibble();
      setGameTimer("nibbleTip", 750, () => ui.setTip(WAIT_TIP));
    });
  }
  if (!G.paused) ui.setTip(WAIT_TIP);
  setGameTimer("wait", delay, beginBite);
}

function beginBite() {
  if (G.state !== STATE.WAIT) return;
  clearTimers();
  G.state = STATE.BITE;
  const W = WEATHERS[G.weather] || WEATHERS.sunny;
  const fightCfg = FIGHT[G.target.boss ? "BOSS" : G.target.rarity] || FIGHT[G.target.rarity];
  const win = fightCfg.biteMs * W.winMul + RODS[S.rodLv].biteMs + Math.min(480, G.pity * 120);
  ui.setTip(BITE_TIP, true);
  ui.setBtn("⚡ 按住提竿!!", { primary: true });
  if (typeof ui.startBiteCountdown === "function") ui.startBiteCountdown(win);
  Scene.bite();
  AudioFX.bite();
  if (navigator.vibrate) { try { navigator.vibrate(80); } catch (e) { /* ignore */ } }
  setGameTimer("bite", win, () => escapeFish(escMsg(ESC_BITE)));
}

/* ---------- 输入(按下/松开) ---------- */
function onDown() {
  if (G.paused) return;
  switch (G.state) {
    case STATE.IDLE: startCharge(); break;
    case STATE.WAIT: premature(); break;
    case STATE.BITE: strike(); break;
    case STATE.REEL: G.reel.dragX = null; G.reel.dragY = null; G.held = true; break;
    default: break; // CHARGE / CAST / RESULT
  }
}

function onUp() {
  if (G.paused) return;
  if (G.state === STATE.CHARGE) doCast();
  else if (G.state === STATE.REEL) { G.held = false; AudioFX.reelDown(); }
}

function cancelInput() {
  cancelCharge();
  G.held = false;
  if (G.reel) { G.reel.dragX = null; G.reel.dragY = null; G.reel.keyDir = 0; }
}

function cancelCharge() {
  if (G.state !== STATE.CHARGE) return;
  G.chargeFrame = null;
  G.state = STATE.IDLE;
  G.power = 0;
  G.held = false;
  Scene.charge(0);
  Scene.idle();
  ui.hideCharge();
  ui.setBtn("🎣 按住抛竿");
  ui.setTip("蓄力已取消,再按住试试!");
}

function premature() {
  if (G.paused || G.state !== STATE.WAIT) return;
  const token = ++G.castToken;
  clearTimers();
  G.state = STATE.RETRIEVE;
  G.held = false;
  G.target = null;
  breakCombo();
  // One roll per early retrieval, never one roll per frame/input.
  const snag = rollSnagCatch(S.curLoc);
  ui.setBtn("收竿中…", { disabled: true });
  ui.setTip("正在收线…");
  AudioFX.reelUp();
  Scene.retrieve({
    onSnag: snag ? () => {
      if (G.castToken !== token || G.state !== STATE.RETRIEVE) return;
      G.target = snag;
      startReel("tail");
      Scene.snagged();
      AudioFX.fishSurge?.();
      ui.setTip("意外挂到鱼尾！按住收线，松手泄力。",true);
    } : null,
    onDone: () => {
      if (G.castToken !== token || G.state !== STATE.RETRIEVE) return;
      G.state = STATE.IDLE;
      Scene.idle();
      AudioFX.reelDown();
      ui.setBtn("🎣 按住抛竿");
      ui.setTip(escMsg(ESC_EMPTY));
    },
  });
}

function rollSnagCatch(locId, roll = Math.random()) {
  if (roll >= SNAG_CHANCE) return null;
  // Accidental contact can snag a local fish, but cannot bypass the boss/bait encounter rules.
  const pool = locFishAll(locId).filter(f => !f.boss && !f.noTailSnag && !NO_TAIL_SNAG.has(f.id));
  const weights = pool.map(f => ({N:8,R:3,SR:1,SSR:.2}[f.rarity] || 0));
  let pick = Math.random() * weights.reduce((a,b) => a+b,0);
  for (let i=0; i<pool.length; i++) { pick -= weights[i]; if (pick <= 0) return pool[i]; }
  return null;
}

function strike() {
  if (G.state !== STATE.BITE) return;
  clearTimers();
  startReel();
}

/* ---------- 耐力搏鱼 (鱼力气归零=钓起 / 人的耐力归零=跑鱼) ---------- */
function startReel(hookSite = "mouth") {
  const rarityKey = G.target.boss ? "BOSS" : G.target.rarity;
  const R = makeReel(rarityKey, S.rodLv, G.weather, G.reelMode, G.target);
  R.hookSite = hookSite === "tail" ? "tail" : "mouth";
  if (R.hookSite === "tail") {
    R.surge = 1; R.headshake = .9; R.surgeTimer = 1.2; R.tension = .32;
  }
  G.state = STATE.REEL;
  G.held = R.hookSite !== "tail";
  G.tickAcc = 0;
  G.slipAcc = 0;
  G.creakAcc = 0;
  G.reel = R;
  Scene.reel(0, G.held);
  ui.setBtn("按住收线 · 松手泄力", { primary: true });
  ui.setTip(REEL_TIP);
  ui.showReel(G.target, R);
  AudioFX.reelUp();
  Scene.addShake(G.target.boss ? 8 : G.target.rarity === "SSR" ? 6 : 2.5);
  fightLoop();
}

// The weight is drawn once, before fighting; settlement uses the same individual.
function rollFishSize(item, weather) {
  if (!item || item.rarity === "T") return { weight: 0, isHuge: false };
  let weight = item.wMin + Math.random() * (item.wMax - item.wMin);
  const isHuge = Math.random() < 0.06;
  if (isHuge) weight *= 1.6;
  weight *= (WEATHERS[weather] || WEATHERS.sunny).wMul;
  return { weight: +Math.min(item.wMax * 1.5, weight).toFixed(2), isHuge };
}

function fishStrength(rarity, weight, profile) {
  const base = FIGHT[rarity] || FIGHT.SSR;
  return rarity === "T" ? base.strength
    : Math.round((base.strength + 12 * Math.pow(Math.max(0, weight), 0.55)) * profile.endurance);
}

function makeReel(rarity, rodLv, weather, mode, item) {
  // The former mode argument remains compatible with saved/debug callers.
  // Every encounter now uses the same hold/release stamina rules.
  const profile = fishMotionProfile(item);
  const base = FIGHT[rarity] || FIGHT.SSR;
  const rod = RODS[rodLv] || RODS[0];
  const line = LINES[S.lineLv || 0] || LINES[0];
  const size = rollFishSize(item, weather);
  const fishX = 0.40 + Math.random() * 0.20;
  return {
    rarity, hookSite: "mouth", f: { ...base, fishV: base.fishV * profile.speed }, profile,
    realistic: true, rodLv, reelForce: rod.reelForce,
    rodRes: rod.breakRes, lineRes: line.breakRes, breakRes: rod.breakRes * line.breakRes,
    ...size,
    fishMaxStamina: fishStrength(rarity, size.weight, profile),
    humanMaxStamina: rod.endurance,
    // Ratios remain available to the scene; damage is spent in absolute stamina points.
    fishStamina: 1, humanStamina: 1,
    fishX, fishY: fishX, fishTarget: fishX, fishDir: 1,
    aimX: 0.5, dragX: null, dragY: null, keyDir: 0,
    dartT: 0.32, tugT: 0, surge: 0,
    surgeTimer: 0.65 + Math.random() * 0.55,
    surgeDir: Math.random() < 0.5 ? -1 : 1,
    justSurged: false, headshake: 0, tugOffset: 0,
    winding: false, tension: 0.16, snapped: null, progress: 0, lastM: 0,
    drainMul: (WEATHERS[weather] || WEATHERS.sunny).drainMul,
  };
}

function setReelAim(x) {
  if (G.paused || G.state !== STATE.REEL || !Number.isFinite(x)) return;
  G.reel.dragX = Math.max(0, Math.min(1, x));
}

// An overloaded line or an exhausted angler cannot land the fish, including ties.
function reelOutcome(R) {
  if (R.snapped) return R.snapped;
  if (R.humanStamina <= 0) return "stamina";
  if (R.fishStamina <= 0) return "catch";
  return null;
}

/* Fish movement controls the visual struggle only. No position/zone check affects
   fish damage, angler endurance, tension or the catch condition. */
function reelStep(R, dt, held) {
  if (reelOutcome(R)) { R.winding = false; return false; }
  dt = Math.max(0, Math.min(0.05, dt));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  if (R.keyDir) R.aimX = clamp(R.aimX + R.keyDir * 0.75 * dt, 0, 1);
  else if (R.dragX !== null) R.aimX += (R.dragX - R.aimX) * (1 - Math.exp(-12 * dt));
  else R.aimX += (R.fishX - R.aimX) * (1 - Math.exp(-1.8 * dt));

  const fatigueScale = 0.46 + 0.54 * R.fishStamina;
  R.tugT += dt;
  R.justSurged = false;
  R.surge = Math.max(0, R.surge - dt * 2.1);
  R.surgeTimer -= dt;
  if (R.surgeTimer <= 0) {
    R.surgeTimer = (1.05 + Math.random() * 0.75) * R.profile.interval;
    if (R.fishStamina > 0.12 && R.rarity !== "T") {
      R.surge = 0.75 + 0.25 * fatigueScale;
      R.justSurged = true;
      const awayDir = Math.random() < 0.5 ? -1 : 1;
      R.surgeDir = R.fishX < 0.18 ? 1 : R.fishX > 0.82 ? -1 : awayDir;
      const kick = (0.14 + R.f.dart * 0.55) * 0.82 * fatigueScale * R.profile.burst;
      R.fishTarget = clamp(R.fishX + R.surgeDir * kick, 0.05, 0.95);
      R.dartT = 0.24 + Math.random() * 0.22;
    }
  }
  R.dartT -= dt;
  if (Math.abs(R.fishTarget - R.fishX) < 0.014 && R.dartT > 0.05) R.dartT = 0.05;
  if (R.dartT <= 0) {
    R.dartT = R.f.dartMin + Math.random() * (R.f.dart - R.f.dartMin) + 0.20;
    const direction = Math.random() < 0.68 ? -R.fishDir : R.fishDir;
    const magnitude = (0.07 + Math.random() * R.f.dart * 0.92) * fatigueScale;
    let target = R.fishX + direction * magnitude;
    if (target < 0.05 || target > 0.95) target = R.fishX - direction * magnitude * 0.85;
    R.fishTarget = clamp(target, 0.05, 0.95);
  }
  const dx = R.fishTarget - R.fishX;
  if (Math.abs(dx) > 0.003) R.fishDir = dx >= 0 ? 1 : -1;
  const speed = R.f.fishV * (0.62 + Math.abs(dx) * 3) * 0.68 * fatigueScale * (1 + R.surge * 0.22);
  const microTug = R.rarity !== "T"
    ? Math.sin(R.tugT * (22 + R.surge * 18)) * (0.018 + R.surge * 0.032) * fatigueScale * dt : 0;
  R.fishX = clamp(R.fishX + clamp(dx, -speed * dt, speed * dt) + microTug, 0.04, 0.96);
  R.fishY = R.fishX;
  R.headshake = Math.sin(R.tugT * 34) * (0.35 + R.surge * 0.65) * fatigueScale;

  R.winding = !!held;
  if (held) {
    const fishSpent = Math.min(R.fishStamina * R.fishMaxStamina, R.reelForce * dt);
    const effort = (1 + R.f.load * 0.18 + R.surge * 0.20) * R.drainMul;
    R.fishStamina = clamp(R.fishStamina - fishSpent / R.fishMaxStamina, 0, 1);
    R.humanStamina = clamp(R.humanStamina - fishSpent * effort / R.humanMaxStamina, 0, 1);
    const pull = (0.16 + R.f.load * 0.24 + R.surge * 0.34 * R.profile.burst) * R.drainMul;
    R.tension = clamp(R.tension + pull / R.breakRes * dt, 0.06, 1);
  } else {
    // Letting line out relieves tension, but still costs endurance to hold the rod.
    // Neither stamina pool regenerates, so waiting cannot bypass the equipment requirement.
    R.tension = clamp(R.tension - (0.55 + 0.12 / R.breakRes) * dt, 0.06, 1);
    R.humanStamina = Math.max(0, R.humanStamina - (1.5 + R.f.load) * R.drainMul * dt / R.humanMaxStamina);
  }
  if (R.tension >= 1) {
    const rodSnapProb = R.rarity === "BOSS" ? 0.68 : R.rarity === "SSR" ? 0.62 : R.rarity === "SR" ? 0.52 : 0.28;
    const rodRisk = rodSnapProb / R.rodRes, lineRisk = (1 - rodSnapProb) / R.lineRes;
    R.snapped = Math.random() < rodRisk / (rodRisk + lineRisk) ? "rod_snap" : "line_snap";
  }

  const targetOffset = (!R.winding ? 0.11 : -0.04 * Math.sin(R.tugT * 5.6)) + R.surge * 0.10;
  R.tugOffset += (targetOffset - R.tugOffset) * Math.min(1, 8.5 * dt);
  R.progress = 1 - R.fishStamina;
  return R.winding;
}

function fightLoop() {
  const R = G.reel;
  let last = performance.now();
  const step = (now) => {
    if (G.paused || G.state !== STATE.REEL || G.reel !== R || G.fightFrame !== step) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    reelStep(R, dt, G.held);
    const winding = R.winding;
    const slipping = !winding;
    if (R.justSurged) {
      AudioFX.fishSurge?.();
      Scene.onFishSurge?.(R.surgeDir, R.rarity);
    }
    G.tickAcc = winding ? G.tickAcc + dt : 0;
    G.slipAcc = slipping ? (G.slipAcc || 0) + dt : 0;
    G.creakAcc = (R.tension || 0) >= 0.74 ? (G.creakAcc || 0) + dt : 0;
    if (winding && G.tickAcc > 0.085) { G.tickAcc = 0; AudioFX.reelTick(); }
    if (slipping && G.slipAcc > 0.13) { G.slipAcc = 0; AudioFX.dragSlip?.(); }
    if (G.creakAcc > 0.22) { G.creakAcc = 0; AudioFX.tensionCreak?.(); }
    if (R.progress >= 0.5 && R.lastM < 0.5) { R.lastM = 0.5; AudioFX.progress(0.5); }
    if (R.progress >= 0.82 && R.lastM < 0.82) { R.lastM = 0.82; AudioFX.progress(0.85); }
    ui.updateReel(R);
    Scene.reel(R.progress, winding);
    const outcome = reelOutcome(R);
    if (outcome === "catch") { winCatch(); return; }
    if (outcome === "rod_snap") {
      escapeFish("鱼竿过载！张力偏高时松手泄力，升级鱼竿可增强抗拉能力。", "rod_snap");
      return;
    }
    if (outcome === "line_snap") {
      escapeFish("✂️ 嘣！竿线张力超载直接切线了，鱼儿带着鱼钩潜回深水…", "line_snap");
      return;
    }
    if (outcome === "stamina") { escapeFish("耐力耗尽，鱼挣脱了。升级鱼竿增加耐力，再来挑战！", "stamina"); return; }
    requestAnimationFrame(step);
  };
  G.fightFrame = step;
  requestAnimationFrame(step);
}

/* ---------- 连击 ---------- */
function breakCombo() {
  if (G.combo >= 3) ui.toast("💔 连击断了…(x" + G.combo + ")");
  G.combo = 0;
  ui.updateCombo(0, 1);
}

/* ---------- 跑鱼 (含拉爆鱼竿 / 切线 / 人力耗尽三种真实结局) ---------- */
function escapeFish(msg, reason) {
  // 搏鱼时已看到鱼名：记为「待发现」，图鉴里露出名字但仍保持剪影
  if (G.state === STATE.REEL && G.target?.id) { S.seen = S.seen || {}; S.seen[G.target.id] = true; }
  ++G.castToken;
  clearTimers();
  G.state = STATE.IDLE;
  G.held = false;
  G.reel = null;
  G.fightFrame = null;
  G.target = null;
  G.pity++;
  S.totals.escapes++;
  if (reason === "rod_snap") S.totals.rodSnaps = (S.totals.rodSnaps || 0) + 1;
  if (reason === "line_snap") S.totals.lineSnaps = (S.totals.lineSnaps || 0) + 1;
  breakCombo();
  if (reason === "rod_snap" && typeof Scene.rodSnapped === "function") {
    Scene.rodSnapped();
    AudioFX.rodSnap?.();
    ui.toast("💥 咔嚓！鱼竿被巨物直接拉爆了！");
  } else if (reason === "line_snap" && typeof Scene.lineSnapped === "function") {
    Scene.lineSnapped();
    AudioFX.lineSnap?.();
    ui.toast("✂️ 嘣！拉力超载切线跑鱼了！");
  } else {
    Scene.escaped();
    AudioFX.escape();
  }
  ui.hideReel();
  ui.setBtn("🎣 按住抛竿");
  ui.setTip(msg, reason === "rod_snap" || reason === "line_snap" || reason === "stamina");
  saveNow(S);
}

/* ---------- 结算 ---------- */
function winCatch() {
  if (G.state !== STATE.REEL || !G.target || G.pendingResult || !G.reel || reelOutcome(G.reel) !== "catch") return;
  const encounter = G.reel;
  const landingPose = Scene.strugglingFishPose?.();
  G.state = STATE.RESULT;
  G.held = false;
  G.reel = null;
  G.fightFrame = null;
  ui.hideReel();
  const item = G.target;
  G.target = null;
  S.totals.catches++;
  if (G.deep) S.totals.deepCatches++;
  const curRodSkin = S.curSkin?.rod;
  if (curRodSkin && S.skinMeta?.rod?.[curRodSkin]?.statTrak) {
    S.skinMeta.rod[curRodSkin].catches = (S.skinMeta.rod[curRodSkin].catches || 0) + 1;
  }
  G.pity = 0;

  // 连击
  G.combo++;
  const mult = Math.min(2, 1 + 0.08 * (G.combo - 1));
  S.totals.maxCombo = Math.max(S.totals.maxCombo, G.combo);
  if (COMBO_WORDS[G.combo]) ui.toast("🔥 " + COMBO_WORDS[G.combo]);
  ui.updateCombo(G.combo, mult);

  let p;

  if (item.rarity === "T") {
    const rec = S.junk[item.id] || { n: 0 };
    const isNew = rec.n === 0;
    rec.n++;
    S.junk[item.id] = rec;
    let gain, title, btn;
    if (item.special === "axe") {
      S.totals.axes++;
      gain = item.recycle || 5000; title = "海神显灵!!"; btn = "收下黄金战斧 🪙+" + gain;
    } else if (item.special === "chest") {
      gain = 80 + Math.floor(Math.random() * 521);
      title = "钓到了…大航海宝箱?!"; btn = "打开宝箱!";
    } else {
      gain = Math.max(1, Math.round(item.recycle * mult));
      title = "捞起了远洋遗物"; btn = "回收遗物 🪙+" + gain;
    }
    p = { item, kind: item.special || "junk", isNew, gain, title, btn, flavor: item.flavor, mult: item.special ? 1 : mult };
  } else {
    const rec = S.fish[item.id] || { n: 0, maxW: 0 };
    const isNew = rec.n === 0;
    const { weight: w, isHuge } = encounter;
    const prevMaxW = rec.maxW || 0;
    const isRecord = !isNew && w > prevMaxW;
    rec.n++;
    if (w > rec.maxW) rec.maxW = w;
    S.fish[item.id] = rec;
    const ref = (item.wMin + item.wMax) / 2;
    let gain = Math.max(1, Math.round(item.base * (w / ref)));
    if (isHuge) gain = Math.round(gain * 1.3);
    gain = Math.max(1, Math.round(gain * mult));
    if (item.rarity === "SSR") S.totals.ssr++;
    let title = item.boss ? "👑 成功降伏悬赏红鱼 BOSS !!" : "钓到了!", btn = "收入鱼护换赏金 🪙+" + gain;
    if (item.special === "seaturtle") {
      S.totals.turtleFreed++;
      gain = 150; title = "遇见海洋守护神绿海龟!"; btn = "温柔放生海龟 🐢";
    }
    p = { item, kind: item.special || "fish", isNew, isHuge, isRecord, prevMaxW, w, gain, title, btn, flavor: item.flavor, mult: item.special ? 1 : mult };
  }

  Scene.caught(item.rarity, item, encounter, landingPose);
  ui.setTip("");
  if (item.rarity === "SSR") { Scene.flash(); Scene.addShake(10); }
  if (item.special === "chest") AudioFX.chest();
  else if (item.special === "axe") AudioFX.axe();
  else if (item.rarity === "T") AudioFX.trash();
  else AudioFX.catchR(item.rarity);

  G.pendingResult = p;
  ui.showResult(p);
  saveNow(S, { immediate: !!item.boss });
}

function gameConfirmResult(p) {
  if (G.state !== STATE.RESULT || !p || G.pendingResult !== p) return;
  G.pendingResult = null;
  S.coins += p.gain;
  S.totals.coinsEarned += p.gain;
  G.state = STATE.IDLE;
  Scene.idle();
  ui.refreshTop(S);
  ui.playCoinFly(p.gain); // 先取弹窗坐标放飞金币
  ui.setBtn("🎣 按住抛竿");
  ui.hideResult();
  ui.renderLocbar(S);
  ui.renderBaitBar?.(S);
  ui.refreshLetterBadge?.(S);
  ui.toast((p.kind === "seaturtle" ? "🐢 海龟回家了 " : "") + "🪙+" + p.gain);
  if (p.item && typeof GRANDPA_LETTERS !== "undefined") {
    const hitLetter = GRANDPA_LETTERS.find((l) => l.targetId === p.item.id && !S.letters?.[l.id]);
    if (hitLetter) {
      ui.toast("✉️ 达成爷爷挑战信件！打开【世界航线 / 爷爷来信】领取悬赏 +" + hitLetter.reward + "🪙！");
    }
  }
  ui.setTip("再抛一竿?");
  AudioFX.coin();
  checkAchievements();
  saveNow(S);
}

/* ---------- 成就 ---------- */
function buyOrEquipSkin(slot, skinId) {
  if (!SKINS[slot]) return false;
  const skin = SKINS[slot].find((s) => s.id === skinId);
  if (!skin) return false;
  S.ownedSkins = S.ownedSkins || { rod: { default: true }, glove: { default: true }, float: { default: true } };
  S.ownedSkins[slot] = S.ownedSkins[slot] || { default: true };
  S.curSkin = S.curSkin || { rod: "default", glove: "default", float: "default" };
  S.skinMeta = S.skinMeta || { rod: {}, glove: {}, float: {} };
  S.skinMeta[slot] = S.skinMeta[slot] || {};
  const owned = !!S.ownedSkins[slot][skin.id];
  if (!owned) {
    if (skin.crateOnly) {
      ui.toast("🎁 「" + skin.name + "」为传奇钓具箱限定，请通过开箱获取");
      return false;
    }
    if (S.coins < skin.price) {
      ui.toast("金币不足，还差 " + (skin.price - S.coins).toLocaleString() + " 🪙");
      return false;
    }
    S.coins -= skin.price;
    S.ownedSkins[slot][skin.id] = true;
    S.skinMeta[slot][skin.id] = S.skinMeta[slot][skin.id] || { wear: 0.12, statTrak: false, catches: 0 };
    S.curSkin[slot] = skin.id;
    AudioFX.ach?.();
    ui.toast("✨ 已解锁并装备「" + skin.name + "」");
  } else {
    S.curSkin[slot] = skin.id;
    AudioFX.click?.();
    ui.toast("已切换外观「" + skin.name + "」");
  }
  ui.refreshTop(S);
  ui.renderShop(S);
  saveNow(S);
  return true;
}

/* ---------- CS:GO 风格传奇钓具箱开箱与磨损系统 ---------- */
function rollWearValue() {
  const r = Math.random();
  let lo = 0, hi = 0.07;
  if (r < 0.14)      { lo = 0.0001; hi = 0.07; }   // 崭新出厂 FN 14%
  else if (r < 0.34) { lo = 0.07;   hi = 0.15; }   // 略有磨损 MW 20%
  else if (r < 0.70) { lo = 0.15;   hi = 0.38; }   // 久经沙场 FT 36%
  else if (r < 0.84) { lo = 0.38;   hi = 0.45; }   // 破损不堪 WW 14%
  else               { lo = 0.45;   hi = 0.9999; } // 战痕累累 BS 16%
  return Math.round((lo + Math.random() * (hi - lo)) * 10000) / 10000;
}

function casePoolByTier() {
  const byTier = { blue: [], purple: [], pink: [], red: [], gold: [] };
  for (const slot of ["rod", "glove", "float"]) {
    for (const s of SKINS[slot] || []) {
      if (s.id === "default") continue;
      const t = s.tier || "blue";
      if (byTier[t]) byTier[t].push({ slot, skin: s });
    }
  }
  return byTier;
}

function rollSingleCaseItem(byTier, guaranteePink) {
  const tierOrder = guaranteePink ? ["pink", "red", "gold"] : ["blue", "purple", "pink", "red", "gold"];
  const totalW = tierOrder.reduce((sum, k) => sum + SKIN_TIERS[k].weight, 0);
  let r = Math.random() * totalW, chosenTier = tierOrder[0];
  for (const k of tierOrder) {
    r -= SKIN_TIERS[k].weight;
    if (r <= 0) { chosenTier = k; break; }
  }
  const pool = byTier[chosenTier];
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const wear = rollWearValue();
  const statTrak = pick.slot === "rod" && Math.random() < 0.14;
  const meta = { wear, statTrak, catches: 0 };
  if (pick.skin.id === "case_hardened") {
    const seed = Math.random() < 0.08 ? 661 : (1 + Math.floor(Math.random() * 999));
    meta.seed = seed;
    meta.blueGem = seed === 661 || seed === 670 || seed === 321 || seed === 387 || (seed % 97 === 0);
  }
  if (pick.skin.id === "fade") {
    meta.fadePct = 80 + Math.floor(Math.random() * 21); // 80%..100%
  }
  return { slot: pick.slot, skin: pick.skin, tier: chosenTier, meta };
}

function openSkinCase(count = 1) {
  const n = count === 10 ? 10 : 1;
  const cost = n === 10 ? CASE_PRICE_TEN : CASE_PRICE_SINGLE;
  if (S.coins < cost) {
    ui.toast("金币不足，开箱需要 " + cost.toLocaleString() + " 🪙");
    return null;
  }
  S.coins -= cost;
  S.totals.casesOpened = (S.totals.casesOpened || 0) + n;
  S.ownedSkins = S.ownedSkins || { rod: { default: true }, glove: { default: true }, float: { default: true } };
  S.skinMeta = S.skinMeta || { rod: {}, glove: {}, float: {} };
  const byTier = casePoolByTier();
  const drops = [];
  let hasPinkPlus = false;
  for (let i = 0; i < n; i++) {
    const forcePink = n === 10 && i === n - 1 && !hasPinkPlus;
    const drop = rollSingleCaseItem(byTier, forcePink);
    if (drop.tier === "pink" || drop.tier === "red" || drop.tier === "gold") hasPinkPlus = true;

    const slot = drop.slot, id = drop.skin.id;
    S.ownedSkins[slot] = S.ownedSkins[slot] || { default: true };
    S.skinMeta[slot] = S.skinMeta[slot] || {};
    const prevOwned = !!S.ownedSkins[slot][id];
    const prevMeta = S.skinMeta[slot][id];

    if (!prevOwned) {
      S.ownedSkins[slot][id] = true;
      S.skinMeta[slot][id] = Object.assign({}, drop.meta);
      drop.status = "new";
      drop.refund = 0;
    } else {
      const prevWear = prevMeta?.wear ?? 1;
      const betterWear = drop.meta.wear < prevWear;
      const upgradedSt = !prevMeta?.statTrak && drop.meta.statTrak;
      const upgradedBlue = !prevMeta?.blueGem && drop.meta.blueGem;
      const upgradedFade = (drop.meta.fadePct || 0) > (prevMeta?.fadePct || 0);
      if (betterWear || upgradedSt || upgradedBlue || upgradedFade) {
        S.skinMeta[slot][id] = {
          wear: Math.min(prevWear, drop.meta.wear),
          statTrak: !!(prevMeta?.statTrak || drop.meta.statTrak),
          catches: prevMeta?.catches || 0,
          ...(drop.meta.seed || prevMeta?.seed ? { seed: upgradedBlue || betterWear ? (drop.meta.seed || prevMeta?.seed) : prevMeta?.seed } : {}),
          ...(drop.meta.blueGem || prevMeta?.blueGem ? { blueGem: true } : {}),
          ...(drop.meta.fadePct || prevMeta?.fadePct ? { fadePct: Math.max(prevMeta?.fadePct || 0, drop.meta.fadePct || 0) } : {}),
        };
        drop.status = "upgraded";
      } else {
        drop.status = "duplicate";
      }
      drop.refund = SKIN_TIERS[drop.tier].refund;
      S.coins += drop.refund;
    }
    drops.push(drop);
  }
  ui.refreshTop(S);
  saveNow(S, { immediate: true });
  return { drops, cost };
}

function claimCollectionReward(loc,target) {
  if (!COLLECTION_STEPS.includes(target) || !LOCATIONS.some(l=>l.id===loc)) return false;
  const key = collectionMilestoneKey(loc,target);
  if (S.collectionRewards[key] || fishCollectionCount(S,loc) < target) return false;
  S.collectionRewards[key] = true;
  const amount = collectionReward(loc,target);
  S.coins += amount;
  S.totals.coinsEarned += amount;
  saveNow(S);
  ui.refreshTop(S);
  ui.toast("水域收集 " + target + " 种 · 奖励 +" + amount + " 金币");
  checkAchievements();
  return true;
}

function checkAchievements() {
  let changed = false;
  ACHIEVEMENTS.forEach((a) => {
    if (!S.ach[a.id] && a.check(S)) {
      S.ach[a.id] = true;
      changed = true;
      ui.toast("🏆 成就解锁:「" + a.name + "」");
      AudioFX.ach();
    }
  });
  if (changed) saveNow(S);
}

/* ---------- 商店、对口鱼饵切换与爷爷挑战信件 ---------- */
function canChangeTackle() {
  if (G.state === STATE.IDLE) return true;
  ui.toast("本竿结束后再更换装备，金币尚未扣除。");
  return false;
}

function buyRod(i) {
  if (!canChangeTackle() || !Number.isInteger(i) || !RODS[i] || i !== S.rodLv + 1 || S.coins < RODS[i].price) return;
  S.coins -= RODS[i].price;
  S.rodLv = i;
  ui.toast("已升级「" + RODS[i].name + "」· 耐力 " + RODS[i].endurance);
  ui.refreshTop(S);
  ui.renderShop(S);
  AudioFX.chest();
  checkAchievements();
  saveNow(S);
}

function buyLine(i) {
  if (!canChangeTackle() || !Number.isInteger(i) || i !== (S.lineLv || 0) + 1 || !LINES[i] || S.coins < LINES[i].price) return;
  S.coins -= LINES[i].price;
  S.lineLv = i;
  ui.toast("已换上「" + LINES[i].name + "」，抗拉强度提升！");
  ui.refreshTop(S);
  ui.renderShop(S);
  AudioFX.chest();
  saveNow(S);
}

function buyBait(i) {
  if (!canChangeTackle() || !Number.isInteger(i) || !BAITS[i]) return;
  S.ownedBaits = S.ownedBaits || { 0: true };
  S.baitMeta = S.baitMeta || {};
  if (S.ownedBaits[i]) {
    selectBait(i);
    return;
  }
  if (S.coins < BAITS[i].price) return;
  S.coins -= BAITS[i].price;
  S.ownedBaits[i] = true;
  S.baitLv = Math.max(S.baitLv || 0, i);
  const wear = rollWearValue();
  S.baitMeta[BAITS[i].id] = { wear };
  S.curBait = i;
  const wi = wearInfo(wear);
  ui.toast("已装备 " + BAITS[i].emoji + " " + BAITS[i].name + " · " + wi.name + " " + wear.toFixed(4));
  ui.refreshTop(S);
  ui.renderBaitBar?.(S);
  ui.renderShop(S);
  AudioFX.chest();
  checkAchievements();
  saveNow(S);
}

function rerollBaitWear(i) {
  if (!canChangeTackle() || !Number.isInteger(i) || !BAITS[i]) return;
  S.ownedBaits = S.ownedBaits || { 0: true };
  if (!S.ownedBaits[i]) return;
  const b = BAITS[i];
  const cost = Math.max(200, Math.round(b.price * 0.5));
  if (S.coins < cost) {
    ui.toast("金币不足，重刷品相需要 " + cost.toLocaleString() + " 🪙");
    return;
  }
  S.coins -= cost;
  S.baitMeta = S.baitMeta || {};
  const prevWear = S.baitMeta[b.id]?.wear ?? 1;
  const nextWear = rollWearValue();
  const wi = wearInfo(nextWear);
  if (nextWear < prevWear) {
    S.baitMeta[b.id] = { wear: nextWear };
    ui.toast("✨ " + b.name + " 品相提升为 " + wi.name + " (" + nextWear.toFixed(4) + ")！");
    AudioFX.ach?.();
  } else {
    ui.toast(b.name + " 抽到 " + wi.name + " (" + nextWear.toFixed(4) + ")，已保留更优品相");
    AudioFX.click?.();
  }
  ui.refreshTop(S);
  ui.renderBaitBar?.(S);
  ui.renderShop?.(S);
  saveNow(S);
}

function selectBait(i) {
  if (!BAITS[i]) return;
  S.ownedBaits = S.ownedBaits || { 0: true };
  if (!S.ownedBaits[i]) {
    ui.toast("尚未拥有「" + BAITS[i].name + "」，可前往装备小铺购买！");
    return;
  }
  if (G.state !== STATE.IDLE) {
    ui.toast("收竿空闲时再更换鱼饵吧！");
    return;
  }
  S.curBait = i;
  AudioFX.click?.();
  ui.toast("已换上 " + BAITS[i].emoji + " " + BAITS[i].name);
  ui.refreshTop(S);
  ui.renderBaitBar?.(S);
  ui.renderShop?.(S);
  saveNow(S);
}

function buyWeatherCard(weatherId) {
  const card = typeof WEATHER_CARDS !== "undefined" ? WEATHER_CARDS.find((c) => c.id === weatherId) : null;
  if (!card) return false;
  if (S.coins < card.price) {
    ui.toast("金币不足，购买「" + card.name + "」需要 " + card.price.toLocaleString() + " 🪙");
    return false;
  }
  S.coins -= card.price;
  S.weatherCards = S.weatherCards || { sunny: 0, rain: 0, fog: 0, storm: 0 };
  S.weatherCards[card.id] = (S.weatherCards[card.id] || 0) + 1;
  AudioFX.coin?.();
  ui.toast("已购买 " + card.emoji + " " + card.name + " ×1（当前持有 " + S.weatherCards[card.id] + " 张）");
  ui.refreshTop(S);
  ui.renderWeatherMenu?.(S);
  ui.renderShop?.(S);
  saveNow(S);
  return true;
}

function useWeatherCard(weatherId) {
  const card = typeof WEATHER_CARDS !== "undefined" ? WEATHER_CARDS.find((c) => c.id === weatherId) : null;
  const W = WEATHERS[weatherId];
  if (!card || !W) return false;
  S.weatherCards = S.weatherCards || { sunny: 0, rain: 0, fog: 0, storm: 0 };
  if ((S.weatherCards[weatherId] || 0) <= 0) {
    ui.toast("没有「" + card.name + "」，可先用金币购买！");
    return false;
  }
  if (G.state === STATE.REEL || G.state === STATE.RESULT) {
    ui.toast("搏鱼或结算完成后再使用天气卡吧！");
    return false;
  }
  S.weatherCards[weatherId]--;
  G.weather = weatherId;
  G.weatherLeft = card.casts || 6;
  Scene.setWeather(weatherId);
  AudioFX.rain?.(weatherId === "rain" || weatherId === "storm");
  AudioFX.ach?.();
  ui.showWeather(weatherId);
  ui.renderWeatherMenu?.(S);
  ui.renderShop?.(S);
  ui.toast(W.emoji + " 已使用「" + card.name + "」，天气切换为" + W.name + "（持续 " + G.weatherLeft + " 竿）！");
  saveNow(S);
  return true;
}

function claimLetter(letterId) {
  if (typeof GRANDPA_LETTERS === "undefined") return false;
  const letter = GRANDPA_LETTERS.find((l) => l.id === letterId);
  if (!letter || S.letters?.[letter.id]) return false;
  const caught = (S.fish?.[letter.targetId]?.n || 0) > 0;
  if (!caught) return false;
  S.letters = S.letters || {};
  S.letters[letter.id] = true;
  S.coins += letter.reward;
  S.totals.coinsEarned += letter.reward;
  S.rankTitle = letter.title;
  AudioFX.ach?.();
  ui.toast("🎖️ 晋升称号「" + letter.title + "」！领取爷爷悬赏 +" + letter.reward + "🪙");
  ui.refreshTop(S);
  ui.renderLocbar(S);
  ui.refreshLetterBadge?.(S);
  checkAchievements();
  saveNow(S);
  return true;
}

function unlockLoc(id) {
  const loc = LOCATIONS.find((l) => l.id === id);
  if (!loc || S.unlocked[id] || S.coins < loc.price) return;
  S.coins -= loc.price;
  S.unlocked[id] = true;
  ui.toast("🔓 解锁新钓点:「" + loc.name + "」!");
  ui.refreshTop(S);
  ui.renderLocbar(S);
  AudioFX.chest();
  checkAchievements();
  saveNow(S);
}

function switchLoc(id) {
  if (!S.unlocked[id] || id === S.curLoc || G.state === STATE.RESULT) return;
  ++G.castToken;
  clearTimers();
  G.state = STATE.IDLE;
  G.chargeFrame = null;
  G.fightFrame = null;
  G.reel = null;
  Scene.fly = null;
  G.target = null;
  G.held = false;
  ui.hideCharge();
  G.combo = 0;
  G.pity = 0;
  G.weather = "sunny";
  G.weatherLeft = 0;
  S.curLoc = id;
  const loc = LOCATIONS.find((l) => l.id === id);
  Scene.setLoc(loc.scene);
  Scene.setWeather("sunny");
  Scene.idle();
  AudioFX.rain(false);
  ui.showWeather("sunny");
  ui.updateCombo(0, 1);
  ui.hideReel();
  ui.setBtn("🎣 按住抛竿");
  ui.setTip("来到「" + loc.name + "」," + loc.desc);
  ui.renderLocbar(S);
  saveNow(S);
}
