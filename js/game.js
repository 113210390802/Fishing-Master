"use strict";
/* ===== 钓鱼佬 V2 · 核心玩法状态机 ===== */

const STATE = { IDLE: "idle", CHARGE: "charge", CAST: "cast", WAIT: "wait", BITE: "bite", REEL: "reel", RESULT: "result" };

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
  pendingResult: null, reelMode: "guided",
};

const ESC_BITE  = ["鱼儿只试探了一口,跑了…", "你犹豫的时候,鱼已经走了…", "就差一点点!它吐钩了…"];
const ESC_REEL  = ["手酸没力气了，鱼趁机挣脱溜走了…", "体力耗尽！鱼儿一甩尾扎进深水…", "虎口发麻没拽住，让它跑掉了…"];
const ESC_EMPTY = ["太心急啦,空竿收回…", "水底毫无动静…", "就当热身了!"];
const COMBO_WORDS = { 5: "手感火热!", 10: "人竿合一!", 15: "封神时刻!!", 20: "这塘被你钓穿了!!!" };

function escMsg(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

const WAIT_TIP = "稳住…(❗ 出现时按下提竿!)";
const BITE_TIP = "❗ 咬钩了!!按住提竿!!";
const REEL_TIP = "按住向右拉、松开向左放，耗尽 🐟 的力气！";
const GUIDED_REEL_TIP = "左右拖动绿框锁住 🐟 耗光鱼力气，别让人的力气归零！";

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
    if ([STATE.CAST, STATE.WAIT, STATE.BITE, STATE.REEL].includes(G.state)) {
      ui.setTip("钓鱼已暂停，返回即可继续");
    }
    return;
  }
  for (const [name, timer] of Object.entries(G.timers)) armTimer(name, timer);
  if (G.state === STATE.CAST) ui.setTip(castTip());
  if (G.state === STATE.WAIT) ui.setTip(WAIT_TIP);
  if (G.state === STATE.BITE) ui.setTip(BITE_TIP, true);
  if (G.state === STATE.REEL) {
    ui.setTip(G.reel.guided ? GUIDED_REEL_TIP : REEL_TIP);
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

  // 对口鱼饵大幅提升对应目标鱼与悬赏红鱼 BOSS 咬钩权重!
  const weights = cands.map((f) => {
    const match = f.prefBait === activeBait;
    if (f.boss) return (match && deep) ? 4.5 : (match || deep) ? 1.5 : 0.42;
    return match ? 2.8 : 1.0;
  });
  let pick = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cands.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return cands[i];
  }
  return cands[cands.length - 1];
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
  ++G.castToken;
  clearTimers();
  G.state = STATE.IDLE;
  G.target = null;
  breakCombo();
  Scene.escaped();
  ui.setBtn("🎣 按住抛竿");
  ui.setTip(escMsg(ESC_EMPTY));
}

function strike() {
  if (G.state !== STATE.BITE) return;
  clearTimers();
  startReel();
}

/* ---------- 横向双体力拔河收线 (鱼力气归零=钓起 / 人力气归零=跑鱼) ---------- */
function startReel() {
  const rarityKey = G.target.boss ? "BOSS" : G.target.rarity;
  const R = makeReel(rarityKey, S.rodLv, G.weather, G.reelMode);
  G.state = STATE.REEL;
  G.held = true;
  G.tickAcc = 0;
  G.slipAcc = 0;
  G.creakAcc = 0;
  G.reel = R;
  ui.setBtn("按住向右溜鱼", { primary: true });
  ui.setTip(R.guided ? "沿鱼竿圆弧拖动绿区锁住鱼！注意右侧张力红弧，超载会拉爆鱼竿或切线！" : "按住右移、松开左移跟紧鱼！别让右侧张力拉满爆竿或切线！");
  ui.showReel(G.target, R);
  AudioFX.reelUp();
  Scene.addShake(G.target.boss ? 8 : G.target.rarity === "SSR" ? 6 : 2.5);
  fightLoop();
}

function makeReel(rarity, rodLv, weather, mode) {
  const f = FIGHT[rarity] || FIGHT.SSR;
  const guided = mode === "guided";
  const fishX = guided ? 0.40 + Math.random() * 0.20 : 0.25 + Math.random() * 0.50;
  const rod = RODS[rodLv] || RODS[0];
  const baseZoneW = f.zoneH + rod.zone + (guided ? 0.13 : 0);
  const training = guided && S.totals.catches < 3;
  const zoneW = guided
    ? (training ? Math.min(0.68, Math.max(0.60, baseZoneW + 0.10)) : Math.min(0.56, baseZoneW))
    : Math.min(0.50, f.zoneH + rod.zone);
  const zoneX = Math.max(0, Math.min(1 - zoneW, (guided ? fishX : 0.5) - zoneW / 2));
  const rodPower = 1 + rodLv * 0.04;
  const breakRes = rod.breakRes || (1 + rodLv * 0.20);
  return {
    rarity, f, guided, training, rodPower, breakRes, rodLv,
    zoneW, zoneX,
    // Keep legacy aliases synced for backward compatibility
    zoneH: zoneW, zoneY: zoneX,
    fishX, fishY: fishX, fishTarget: fishX, fishDir: 1,
    dartT: guided ? 0.32 : 0,
    tugT: 0,
    surge: 0,             // 0..1 鱼突然发力猛拽爆发度
    surgeTimer: 0.65 + Math.random() * 0.55,
    surgeDir: Math.random() < 0.5 ? -1 : 1,
    justSurged: false,
    headshake: 0,         // -1..1 鱼摇头摆尾高频扯动
    tugOffset: 0,         // 水面距离双向拉锯偏移(正=被鱼往深水拽回，负=被扬竿往岸边拉近)
    fishStamina: 1.0,     // 🐟 鱼的力气: 1.0 -> 0.0 (归零即钓起!)
    humanStamina: 1.0,    // 💪 人的力气: 1.0 -> 0.0 (归零即跑鱼!)
    tension: 0.16,        // ⚡ 竿线张力: 0.0 -> 1.0 (拉满 1.0 直接拉爆鱼竿或切线!)
    snapped: null,        // null | "rod_snap" | "line_snap"
    progress: 0,          // 收回岸边比例 = 1 - fishStamina
    inZone: true,
    lastM: 0,
    drainMul: (WEATHERS[weather] || WEATHERS.sunny).drainMul,
    grace: training ? 0.82 : 0.55,
    outside: 0, dragX: null, dragY: null, keyDir: 0, zoneV: 0,
  };
}

function setReelAim(x) {
  if (G.paused || G.state !== STATE.REEL || !G.reel.guided || !Number.isFinite(x)) return;
  G.held = false;
  const clamped = Math.max(0, Math.min(1, x));
  G.reel.dragX = clamped;
  G.reel.dragY = clamped;
}

/* 纯物理步进，供游戏与回归测试共用:
 * 水平方向 0(左) .. 1(右)。按住/右移使绿框向右(+1)，松开/左移使绿框向左(-1)。 */
function reelStep(R, dt, held) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const guided = R.guided;
  // Support legacy dragY if set by tests
  const dragAim = R.dragX !== null ? R.dragX : R.dragY;

  if (guided && R.keyDir) {
    R.zoneX += R.keyDir * 0.96 * dt;
  } else if (guided && dragAim !== null) {
    const aim = clamp(dragAim - R.zoneW / 2, 0, 1 - R.zoneW);
    R.zoneX += (aim - R.zoneX) * (1 - Math.exp(-20 * dt));
  } else if (guided) {
    R.zoneX += (held ? 1 : -1) * 0.82 * dt;
  } else {
    const accel = 24 * dt;
    const direction = R.keyDir ? R.keyDir : (held ? 1 : -1);
    R.zoneV = clamp((R.zoneV || 0) + direction * accel, -1.65, 1.65);
    R.zoneX += R.zoneV * dt;
  }
  R.zoneX = clamp(R.zoneX, 0, 1 - R.zoneW);
  if (!guided && ((R.zoneX <= 0 && R.zoneV < 0) || (R.zoneX >= 1 - R.zoneW && R.zoneV > 0))) R.zoneV = 0;

  // 鱼随自身剩余力气动态调整冲刺活力: 持续挣扎摆尾 + 周期性发力猛拽(拉拉扯扯!)
  const pinnedForTest = R.dartT > 3;
  const fatigueScale = 0.66 + 0.34 * Math.max(0, Math.min(1, R.fishStamina));
  R.tugT = (R.tugT || 0) + dt;
  R.justSurged = false;
  R.surge = Math.max(0, (R.surge || 0) - dt * 2.1);

  if (!pinnedForTest) {
    R.surgeTimer = (R.surgeTimer ?? 0.8) - dt;
    if (R.surgeTimer <= 0 && R.fishStamina > 0.12 && R.rarity !== "T") {
      R.surgeTimer = (guided ? 1.05 : 0.82) + Math.random() * 0.75;
      R.surge = 0.75 + 0.25 * fatigueScale;
      R.justSurged = true;
      // 发力猛拽时向远离绿框中心或反方向窜冲，制造真实拔河感
      const zoneCenter = R.zoneX + R.zoneW * 0.5;
      const awayDir = Math.abs(R.fishX - zoneCenter) > 0.06
        ? (R.fishX >= zoneCenter ? 1 : -1)
        : (Math.random() < 0.5 ? -1 : 1);
      const pushDir = (R.fishX < 0.18) ? 1 : (R.fishX > 0.82) ? -1 : awayDir;
      R.surgeDir = pushDir;
      const kick = (0.14 + R.f.dart * 0.55) * (guided ? 0.82 : 1.15) * fatigueScale;
      R.fishTarget = clamp(R.fishX + pushDir * kick, 0.05, 0.95);
      R.dartT = 0.24 + Math.random() * 0.22;
    }

    R.dartT -= dt;
    // 游到目标点附近立即换向扯动，绝不原地发呆停顿!
    if (Math.abs(R.fishTarget - R.fishX) < 0.014 && R.dartT > 0.05) {
      R.dartT = 0.05;
    }
    if (R.dartT <= 0) {
      R.dartT = R.f.dartMin + Math.random() * (R.f.dart - R.f.dartMin) + (guided ? 0.20 : 0);
      const preferFlip = Math.random() < 0.68 ? -R.fishDir : R.fishDir;
      const mag = (0.07 + Math.random() * R.f.dart * 0.92) * (guided ? 0.98 : 1.72) * fatigueScale;
      let nextTarget = R.fishX + preferFlip * mag;
      if (nextTarget < 0.05 || nextTarget > 0.95) nextTarget = R.fishX - preferFlip * mag * 0.85;
      R.fishTarget = clamp(nextTarget, 0.05, 0.95);
    }
  } else {
    R.dartT -= dt;
  }

  const dx = R.fishTarget - R.fishX;
  if (Math.abs(dx) > 0.003) R.fishDir = dx >= 0 ? 1 : -1;
  const surgeBoost = 1 + (R.surge || 0) * (guided ? 0.22 : 0.35);
  const spd = R.f.fishV * (0.62 + Math.abs(dx) * 3.0) * (guided ? 0.68 : 1) * fatigueScale * surgeBoost;
  // 叠加细微高频摇头扯动(仅在非锁定测试态下生效)
  const microTug = !pinnedForTest && R.rarity !== "T"
    ? Math.sin(R.tugT * (22 + (R.surge || 0) * 18)) * (0.018 + (R.surge || 0) * 0.032) * fatigueScale * dt
    : 0;
  R.fishX = clamp(R.fishX + clamp(dx, -spd * dt, spd * dt) + microTug, 0.04, 0.96);
  R.headshake = Math.sin(R.tugT * 34) * (0.35 + (R.surge || 0) * 0.65) * fatigueScale;

  // Sync aliases
  R.fishY = R.fishX;
  R.zoneY = R.zoneX;

  const inZone = R.fishX >= R.zoneX && R.fishX <= R.zoneX + R.zoneW;
  R.inZone = inZone;

  const tireBoost = (R.training ? 1.22 : 1) * (R.rodPower || 1);
  const breakRes = R.breakRes || 1;
  const isBoss = R.rarity === "BOSS";
  const isHeavy = isBoss || R.rarity === "SSR" || R.rarity === "SR";
  const rarityLoad = isBoss ? 0.66 : R.rarity === "SSR" ? 0.54 : R.rarity === "SR" ? 0.40 : R.rarity === "R" ? 0.28 : R.rarity === "N" ? 0.20 : 0.10;

  if (guided) {
    R.outside = inZone ? 0 : R.outside + dt;
    if (inZone) {
      R.fishStamina = Math.max(0, R.fishStamina - R.f.fill * 1.12 * tireBoost * dt);
      R.humanStamina = Math.min(1, R.humanStamina + 0.11 * dt);
      // 控弧锁鱼时：常规稳步泄力回落，大鱼狂暴冲刺(surge)时张力瞬间拉高制造紧绷感!
      const workLoad = 0.24 + rarityLoad * 0.26 + (R.surge || 0) * (isBoss ? 0.44 : isHeavy ? 0.34 : 0.22) / breakRes;
      const rate = workLoad > (R.tension || 0) ? 2.6 : 1.45;
      R.tension = clamp((R.tension || 0.16) + (workLoad - (R.tension || 0.16)) * Math.min(1, rate * dt), 0.08, 0.88);
    } else if (R.outside > R.grace) {
      R.humanStamina = Math.max(0, R.humanStamina - R.f.drain * R.drainMul * 0.62 * dt);
      R.fishStamina = Math.min(1, R.fishStamina + 0.035 * dt);
      // 失位硬扯：张力急速飙升，大鱼/红鱼 BOSS 可直接拉满 100% 拉爆鱼竿或切线!
      const spike = (rarityLoad * 0.92 + (R.surge || 0) * 0.46) * (R.drainMul || 1) / breakRes;
      R.tension = clamp((R.tension || 0.16) + spike * dt, 0, 1);
    } else {
      // 短暂缓冲期内张力轻微预警爬升
      R.tension = clamp((R.tension || 0.16) + (0.14 + (R.surge || 0) * 0.18) * dt, 0, 0.92);
    }
  } else {
    if (inZone) {
      R.fishStamina = Math.max(0, R.fishStamina - R.f.fill * tireBoost * dt);
      R.humanStamina = Math.min(1, R.humanStamina + 0.12 * dt);
      const workLoad = 0.26 + rarityLoad * 0.28 + (R.surge || 0) * (isBoss ? 0.48 : isHeavy ? 0.36 : 0.24) / breakRes;
      const rate = workLoad > (R.tension || 0) ? 2.8 : 1.5;
      R.tension = clamp((R.tension || 0.16) + (workLoad - (R.tension || 0.16)) * Math.min(1, rate * dt), 0.08, 0.90);
    } else {
      R.humanStamina = Math.max(0, R.humanStamina - R.f.drain * (R.drainMul || 1) * dt);
      R.fishStamina = Math.min(1, R.fishStamina + 0.045 * dt);
      const spike = (rarityLoad * 0.95 + (R.surge || 0) * 0.48) * (R.drainMul || 1) / breakRes;
      R.tension = clamp((R.tension || 0.16) + spike * dt, 0, 1);
    }
  }

  // 张力爆表(>=1.0): 直接判定「拉爆鱼竿」或「切线跑鱼」!
  if (R.tension >= 1 && !R.snapped) {
    const rodSnapProb = isBoss ? 0.68 : R.rarity === "SSR" ? 0.62 : R.rarity === "SR" ? 0.52 : 0.28;
    R.snapped = Math.random() < rodSnapProb ? "rod_snap" : "line_snap";
  }

  // 双向拔河距离拉锯偏移: 鱼发力/失位时把线往外扯(+)，锁鱼抽竿摇轮时往岸边拽(-)
  const targetOffset = (!inZone ? 0.11 : -0.04 * Math.sin(R.tugT * 5.6)) + (R.surge || 0) * 0.10;
  R.tugOffset = (R.tugOffset || 0) + (targetOffset - (R.tugOffset || 0)) * Math.min(1, 8.5 * dt);
  R.progress = 1 - R.fishStamina;
  return inZone;
}

function fightLoop() {
  const R = G.reel;
  let last = performance.now();
  const step = (now) => {
    if (G.paused || G.state !== STATE.REEL || G.reel !== R || G.fightFrame !== step) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const inZone = reelStep(R, dt, G.held);
    const winding = inZone;
    const slipping = !inZone && (!R.guided || R.outside > R.grace);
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
    ui.updateReel(R, inZone);
    Scene.reel(R.progress, winding);
    if (R.fishStamina <= 0) { winCatch(); return; }
    if (R.snapped === "rod_snap") {
      escapeFish("💥 咔嚓！巨物力道爆表，直接把鱼竿拉爆了！(已换上备用竿，建议升级高阶竿或紧跟弧区控线)", "rod_snap");
      return;
    }
    if (R.snapped === "line_snap") {
      escapeFish("✂️ 嘣！竿线张力超载直接切线了，鱼儿带着鱼钩潜回深水…", "line_snap");
      return;
    }
    if (R.humanStamina <= 0) { escapeFish(escMsg(ESC_REEL), "stamina"); return; }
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
  ui.setTip(msg, reason === "rod_snap" || reason === "line_snap");
  saveNow(S);
}

/* ---------- 结算 ---------- */
function winCatch() {
  if (G.state !== STATE.REEL || !G.target || G.pendingResult) return;
  G.state = STATE.RESULT;
  G.held = false;
  G.reel = null;
  G.fightFrame = null;
  ui.hideReel();
  const item = G.target;
  G.target = null;
  S.totals.catches++;
  if (G.deep) S.totals.deepCatches++;
  G.pity = 0;

  // 连击
  G.combo++;
  const mult = Math.min(2, 1 + 0.08 * (G.combo - 1));
  S.totals.maxCombo = Math.max(S.totals.maxCombo, G.combo);
  if (COMBO_WORDS[G.combo]) ui.toast("🔥 " + COMBO_WORDS[G.combo]);
  ui.updateCombo(G.combo, mult);

  const W = WEATHERS[G.weather] || WEATHERS.sunny;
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
    let w = +(item.wMin + Math.random() * (item.wMax - item.wMin)).toFixed(2);
    const isHuge = Math.random() < 0.06;
    if (isHuge) w = +(Math.min(item.wMax * 1.5, w * 1.6)).toFixed(2);
    w = +(Math.min(item.wMax * 1.5, w * W.wMul)).toFixed(2);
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
    p = { item, kind: item.special || "fish", isNew, isHuge, w, gain, title, btn, flavor: item.flavor, mult: item.special ? 1 : mult };
  }

  Scene.caught(item.rarity, item);
  if (item.rarity === "SSR") { Scene.flash(); Scene.addShake(10); }
  if (item.special === "chest") AudioFX.chest();
  else if (item.special === "axe") AudioFX.axe();
  else if (item.rarity === "T") AudioFX.trash();
  else AudioFX.catchR(item.rarity);

  G.pendingResult = p;
  ui.showResult(p);
  saveNow(S);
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
function buyRod(i) {
  if (i !== S.rodLv + 1 || S.coins < RODS[i].price) return;
  S.coins -= RODS[i].price;
  S.rodLv = i;
  ui.toast("已装备「" + RODS[i].name + "」!");
  ui.refreshTop(S);
  ui.renderShop(S);
  AudioFX.chest();
  checkAchievements();
  saveNow(S);
}

function buyBait(i) {
  if (!BAITS[i]) return;
  S.ownedBaits = S.ownedBaits || { 0: true };
  if (S.ownedBaits[i]) {
    selectBait(i);
    return;
  }
  if (S.coins < BAITS[i].price) return;
  S.coins -= BAITS[i].price;
  S.ownedBaits[i] = true;
  S.baitLv = Math.max(S.baitLv || 0, i);
  S.curBait = i;
  ui.toast("已收入饵盒并挂上「" + BAITS[i].emoji + " " + BAITS[i].name + "」!");
  ui.refreshTop(S);
  ui.renderBaitBar?.(S);
  ui.renderShop(S);
  AudioFX.chest();
  checkAchievements();
  saveNow(S);
}

function selectBait(i) {
  if (!BAITS[i]) return;
  S.ownedBaits = S.ownedBaits || { 0: true };
  if (!S.ownedBaits[i]) {
    ui.toast("尚未拥有「" + BAITS[i].name + "」，可前往装备小铺购买！");
    return;
  }
  if (G.state !== STATE.IDLE && G.state !== STATE.WAIT) {
    ui.toast("收竿空闲时再更换鱼饵吧！");
    return;
  }
  S.curBait = i;
  AudioFX.click?.();
  ui.toast(BAITS[i].emoji + " 已换上对口鱼饵：「" + BAITS[i].name + "」");
  ui.refreshTop(S);
  ui.renderBaitBar?.(S);
  ui.renderShop?.(S);
  saveNow(S);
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
