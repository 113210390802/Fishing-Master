"use strict";
/* ===== 目标！钓鱼大师：挑战世界篇 · 界面渲染 (PC + 移动端双端自适应) ===== */

function uiEscape(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
  })[ch]);
}
function uiFishImage(item, className, alt, options) {
  const src = (typeof FishArt !== "undefined" && FishArt.image(item, options || { width: 520, height: 340 })) || "";
  return '<img class="' + uiEscape(className) + '" src="' + uiEscape(src) + '" alt="' + uiEscape(alt) + '" draggable="false">';
}
function baitById(baitId) {
  return BAITS.find((b) => b.id === baitId) || BAITS[0];
}

const ui = {
  el(id) { return document.getElementById(id); },
  _coinShown: 0, _coinTarget: 0, _coinRaf: null,
  _resultTimer: null, _weightRaf: null, _resultToken: 0,

  init(save) {
    this._pendingUnlock = null;
    this._unlockT = null;
    this.refreshTop(save);
    this.renderLocbar(save);
    this.renderBaitBar(save);
    this.refreshLetterBadge(save);
    this.setBtn("🎣 按住抛竿");
    this.setTip(save.totals.casts === 0
      ? "选好对口鱼饵，按住「抛竿」蓄力 ≥72% 远投深水区挑战红鱼！"
      : "今日世界各海域鱼情正旺，抛一竿试试！");
    this.showWeather("sunny");
    this._bookFilters = { query: "", habitat: "all", rank: "all", owned: "all" };

    const crest = typeof FishArt !== "undefined" && FishArt.crestImage ? FishArt.crestImage() : "";
    if (crest) {
      document.querySelectorAll(".brand-mark, .title-logo").forEach((el) => {
        el.innerHTML = '<img class="crest-img" src="' + uiEscape(crest) + '" alt="" draggable="false">';
        el.classList.add("has-crest");
      });
    }
    const trio = ["pirarucu", "coelacanth", "sakura_king"].map((id) => FISHES.find((f) => f.id === id)).filter(Boolean);
    this.el("titleFishPreview").innerHTML = '<div class="title-triptych">' +
      trio.map((f, idx) => '<span class="triptych-item item-' + idx + '">' + uiFishImage(f, "title-fish-art", f.name + "插画") + '</span>').join("") +
      '</div>';

    this.el("collectionBtn").addEventListener("click", () => {
      if (G.state === STATE.RESULT || !this.el("titleOverlay").classList.contains("gone")) return;
      this.switchTab("book");
    });
    this.el("openWorldMapBtn")?.addEventListener("click", () => {
      if (G.state === STATE.RESULT || !this.el("titleOverlay").classList.contains("gone")) return;
      this.openWorldModal(S.curLoc);
    });
    this.el("bossClueChip")?.addEventListener("click", () => {
      if (G.state === STATE.RESULT || !this.el("titleOverlay").classList.contains("gone")) return;
      this.openWorldModal(S.curLoc);
    });
    this.el("specimenMask").addEventListener("click", (e) => { if (e.target.id === "specimenMask") this.closeSpecimen(); });
    this.el("worldMask")?.addEventListener("click", (e) => { if (e.target.id === "worldMask") this.closeWorldModal(); });

    document.addEventListener("keydown", (e) => {
      if (!this.el("modalMask").classList.contains("hidden") && e.code === "Tab") {
        e.preventDefault(); this.el("resultOk")?.focus(); return;
      }
      if (this.el("worldMask") && !this.el("worldMask").classList.contains("hidden")) {
        if (e.code === "Escape") { e.preventDefault(); this.closeWorldModal(); return; }
        if (e.code === "Tab") {
          const controls = [...this.el("worldCard").querySelectorAll("button:not(:disabled), [tabindex='0']")];
          const first = controls[0], last = controls[controls.length - 1];
          if (e.shiftKey && (document.activeElement === first || document.activeElement === this.el("worldCard"))) { e.preventDefault(); last?.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
        }
        return;
      }
      if (this.el("specimenMask").classList.contains("hidden")) return;
      if (e.code === "Escape") { e.preventDefault(); this.closeSpecimen(); }
      if (e.code === "Tab") {
        const controls = [...this.el("specimenCard").querySelectorAll("button:not(:disabled), a[href], input, select, [tabindex='0']")];
        const first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === this.el("specimenCard"))) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    });
    document.addEventListener("click", (e) => { if (e.target.closest("[data-reel-mode]")) this.refreshControlHints(); });

    if (save.totals.casts > 0) {
      this.el("titleStart").textContent = "🎣 继续世界远征";
      this.el("titleSaveInfo").textContent =
        "存档进度：称号「" + (save.rankTitle || "见习钓手") + "」· 已抛竿 " + save.totals.casts + " 次 · 世界图鉴 " + bookCount(save) + "/" + (FISHES.length + JUNKS.length);
    }
  },

  /* ---------- HUD ---------- */
  refreshTop(save) {
    const rod = RODS[save.rodLv] || RODS[0];
    const bait = BAITS[save.curBait ?? save.baitLv] || BAITS[0];
    this.el("gearText").textContent = rod.name + " · " + bait.emoji + bait.name;
    const rankNav = this.el("rankBadgeNav");
    if (rankNav) rankNav.textContent = "🎖️ 称号 · " + (save.rankTitle || "见习钓手");
    this.setCoins(save.coins);
    const count = this.el("collectionCount");
    if (count) count.textContent = bookCount(save) + " / " + (FISHES.length + JUNKS.length);
  },

  setCoins(target) {
    this._coinTarget = target;
    if (this._coinRaf) return;
    const step = () => {
      const cur = this._coinShown, t = this._coinTarget;
      if (cur === t) { this._coinRaf = null; return; }
      const diff = t - cur;
      const next = Math.abs(diff) < 3 ? t : cur + (diff > 0 ? 1 : -1) * Math.max(1, Math.ceil(Math.abs(diff) * 0.2));
      this._coinShown = next;
      this.el("coinText").textContent = next.toLocaleString();
      this._coinRaf = requestAnimationFrame(step);
    };
    this._coinRaf = requestAnimationFrame(step);
  },

  setBtn(text, opts) {
    opts = opts || {};
    const b = this.el("actionBtn");
    b.textContent = String(text).replace(/^[🎣⚡]+\s*/u, "").replace(/!!/g, " !");
    b.disabled = !!opts.disabled;
    b.classList.toggle("primary", !!opts.primary);
    document.querySelectorAll("[data-reel-mode]").forEach((button) => { button.disabled = G.state !== STATE.IDLE; });
    this.refreshControlHints();
  },

  refreshControlHints() {
    const state = G.state, guided = G.reelMode !== "classic";
    const notes = {
      idle: ["世界巡回从这一竿开始", "选好对口鱼饵，按住蓄力抛出", "蓄力 ≥72% 进入金色深水区，更容易遭遇各洲悬赏红鱼 BOSS。"],
      charge: ["感受钓竿的弹性", "在 ≥72% 金色深水区松手", "力度越大抛得越远；红鱼 BOSS 与远洋巨物多潜伏于深水区。"],
      cast: ["钓线划破海风", "拟饵与浮漂正向目标点落水", "留意水下靠近的鱼影——未收录名鱼泛金光，红鱼 BOSS 泛赤红光芒！"],
      wait: ["静心观察水影与漂相", "轻点试探先稳住，等黑漂再提竿", "等到醒目的 ! 与咬钩倒计时出现，立即按下按钮或触屏提竿！"],
      bite: ["大物咬钩", "就是现在，立即提竿 !", "点击按钮、触屏水面或按下 Space 空格键刺鱼！"],
      reel: [
        guided ? "轻松拖动 · 手摇溜鱼" : "经典控竿 · 横向溜鱼",
        guided ? "左右滑动绿框或水面，锁住挣扎的鱼" : "按住向右拉，松手向左放",
        guided ? "锁住鱼即可摇轮耗空 🐟 力气上岸；失位会消耗人的力气（PC 支持鼠标拖动、A/D、←/→、空格；手机支持直接左右滑动）。" : "节奏点按把鱼锁在绿框内，耗空 🐟 力气即上岸，注意别让人的力气归零！",
      ],
      result: ["世界图鉴新添一笔", "将跨国奇遇收入大师手记", "确认后可继续挑战或查看爷爷的悬赏信件。"],
    };
    const note = notes[state] || notes.idle;
    ["castEyebrow", "castTitle", "castDescription"].forEach((id, i) => { const el = this.el(id); if (el) el.textContent = note[i]; });
    const wrap = this.el("sceneWrap");
    if (wrap) wrap.dataset.phase = state;
    const step = state === "charge" || state === "idle" || state === "cast" ? "cast" : state === "result" ? "reel" : state;
    document.querySelectorAll("[data-step]").forEach((el) => el.classList.toggle("current", el.dataset.step === step));
    const hint = this.el("controlHint");
    if (hint) {
      hint.innerHTML = state === "reel"
        ? (guided ? "触屏/鼠标左右拖动 <span>或</span> <kbd>←</kbd><kbd>→</kbd> / <kbd>Space</kbd>" : "按住向右 · 松开向左 <span>或</span> <kbd>←</kbd><kbd>→</kbd> / <kbd>Space</kbd>")
        : "触屏 / 鼠标按住 <span>或</span> <kbd>Space</kbd> · 换饵 <kbd>1</kbd>-<kbd>5</kbd>";
    }
    if (state !== "bite") { this.el("biteCountdown")?.classList.add("hidden"); if (this._biteRaf) cancelAnimationFrame(this._biteRaf); }
  },

  startBiteCountdown(ms) {
    if (this._biteRaf) cancelAnimationFrame(this._biteRaf);
    const meter = this.el("biteCountdown"), fill = this.el("biteCountdownFill");
    if (!meter || !fill) return;
    this._biteRemaining = ms;
    this._biteLast = performance.now();
    this._bitePaused = !!G.paused;
    meter.classList.remove("hidden");
    const tick = (now) => {
      if (G.state !== STATE.BITE) { meter.classList.add("hidden"); this._biteRaf = null; return; }
      if (!G.paused && !this._bitePaused) this._biteRemaining -= now - this._biteLast;
      this._biteLast = now;
      fill.style.transform = "scaleX(" + Math.max(0, this._biteRemaining / ms) + ")";
      this._biteRaf = requestAnimationFrame(tick);
    };
    this._biteRaf = requestAnimationFrame(tick);
  },

  pauseBiteCountdown(paused) {
    this._bitePaused = !!paused;
    this._biteLast = performance.now();
  },

  setTip(text, warn) {
    const t = this.el("statusTip");
    t.textContent = text;
    t.classList.toggle("warn", !!warn);
  },

  showWeather(w) {
    const chip = this.el("weatherChip");
    const W = WEATHERS[w];
    if (!W) return;
    chip.innerHTML = W.emoji + " " + W.name;
    chip.title = W.desc;
    chip.classList.remove("hidden");
  },

  updateCombo(c, mult) {
    const b = this.el("comboBadge");
    if (c >= 2) {
      b.classList.remove("hidden");
      b.innerHTML = "🔥 x" + c + ' <i>×' + (mult || 1).toFixed(2) + "倍</i>";
      b.classList.remove("punch");
      void b.offsetWidth;
      b.classList.add("punch");
    } else {
      b.classList.add("hidden");
    }
  },

  nibble() {
    this.setTip("浮漂轻轻点动了一下…");
    setTimeout(() => { if (G.state === "wait") this.setTip("稳住…(❗ 出现时按下提竿!)"); }, 750);
  },

  /* ---------- 蓄力条 ---------- */
  showCharge() { this.el("chargeWrap").classList.remove("hidden"); },
  hideCharge() { this.el("chargeWrap").classList.add("hidden"); },
  updateCharge(p) {
    const wrap = this.el("chargeWrap");
    this.el("chargeFill").style.width = (p * 100).toFixed(1) + "%";
    const dist = (6 + p * 34).toFixed(1);
    if (this.el("chargeAmount")) {
      this.el("chargeAmount").innerHTML = Math.round(p * 100) + "<small>% · " + dist + "m</small>";
    }
    wrap.classList.toggle("deep", p >= DEEP_POWER);
  },

  /* ---------- 鱼竿圆弧搏鱼进度、张力警戒与拉爆/切线仪表 ---------- */
  showReel(item, R) {
    const bar = this.el("fightbar");
    bar.classList.remove("hidden");
    bar.classList.toggle("boss-fight", !!item.boss);
    const feelKey = item.boss ? "BOSS" : item.rarity;
    this.el("fightName").textContent = (FIGHT[feelKey] || FIGHT.SSR).feel;
    const fish = this.el("fightFish");
    fish.innerHTML = uiFishImage(item, "fight-fish-art", item.name);
    const glowColor = item.boss ? "rgba(255, 82, 56, .68)" : (RARITY[item.rarity]?.color || "#98e89b");
    fish.style.setProperty("--fish-glow", glowColor);
    fish.style.filter = "";
    this.updateReel(R, R.fishX >= R.zoneX && R.fishX <= R.zoneX + R.zoneW);
  },

  updateReel(R, inZone) {
    const bar = this.el("fightbar");
    const fishEl = this.el("fightFish");
    const fx = Number.isFinite(R.fishX) ? R.fishX : (R.fishY ?? 0.5);
    const zx = Number.isFinite(R.zoneX) ? R.zoneX : (R.zoneY ?? 0.3);
    const zw = Number.isFinite(R.zoneW) ? R.zoneW : (R.zoneH ?? 0.3);
    const fishStam = Math.max(0, Math.min(1, R.fishStamina ?? (1 - (R.progress || 0))));
    const humanStam = Math.max(0, Math.min(1, R.humanStamina ?? 1));
    const tension = Math.max(0, Math.min(1, R.tension ?? 0.16));
    const surge = R.surge || 0;
    const shake = R.headshake || 0;
    const tugT = R.tugT || 0;

    // 精确沿 144° 主圆弧轨道 (圆心 230,226 半径 158) 计算鱼标位置与切线倾角!
    const deg = -162 + fx * 144;
    const rad = (deg * Math.PI) / 180;
    const arcR = 158 + shake * 3.8;
    const ax = 230 + Math.cos(rad) * arcR;
    const ay = 226 + Math.sin(rad) * arcR;
    fishEl.style.left = ((ax / 460) * 100).toFixed(2) + "%";
    fishEl.style.top = ((ay / 244) * 100).toFixed(2) + "%";

    const baseScale = (inZone ? 1.08 : 1.0) + surge * 0.14;
    const wriggleX = 1 + Math.sin(tugT * 24) * (0.06 + surge * 0.08) * (0.35 + 0.65 * fishStam);
    const face = (R.fishDir === 1 ? -1 : 1) * baseScale * wriggleX;
    const tangentDeg = (deg + 90) * 0.42;
    const wriggleRot = Math.sin(tugT * (19 + surge * 14)) * (5.5 + surge * 7.5) * (0.3 + 0.7 * fishStam);
    const tilt = Math.max(-36, Math.min(36, tangentDeg + wriggleRot));
    fishEl.style.transform = `translate(-50%, -50%) scaleX(${face.toFixed(2)}) scaleY(${baseScale.toFixed(2)}) rotate(${tilt.toFixed(1)}deg)`;

    // SVG 圆弧绿区控鱼带 (pathLength=100 精准映射 0..100%)
    const z = this.el("fightZone");
    if (z) {
      z.style.strokeDasharray = `${(zw * 100).toFixed(2)} 105`;
      z.style.strokeDashoffset = `${(-zx * 100).toFixed(2)}`;
    }

    // SVG 圆弧紧绷拉力连线
    const tLine = this.el("fightTension");
    if (tLine) {
      const zCenter = zx + zw * 0.5;
      const l0 = Math.min(zCenter, fx);
      const span = Math.max(0.01, Math.abs(fx - zCenter));
      tLine.style.strokeDasharray = `${(span * 100).toFixed(2)} 105`;
      tLine.style.strokeDashoffset = `${(-l0 * 100).toFixed(2)}`;
    }

    bar.style.setProperty("--tug-shift", ((surge * (R.fishDir || 1) * 4.5)).toFixed(1) + "px");

    // 左外圆弧：🐟 鱼的力气；右外圆弧：⚡ 竿线张力(满格爆竿/切线)；内细圆弧：💪 人的力气
    const fishPct = Math.round(fishStam * 100);
    const humanPct = Math.round(humanStam * 100);
    const tensPct = Math.round(tension * 100);
    const fFill = this.el("fishStamFill");
    if (fFill) fFill.style.strokeDasharray = `${(fishStam * 100).toFixed(2)} 105`;
    const hFill = this.el("humanStamFill");
    if (hFill) hFill.style.strokeDasharray = `${(humanStam * 100).toFixed(2)} 105`;
    const tFill = this.el("tensionFill");
    if (tFill) tFill.style.strokeDasharray = `${(tension * 100).toFixed(2)} 105`;

    const fAmt = this.el("fishStamAmount");
    const fTxt = fishPct <= 22 ? fishPct + "% 力竭!" : fishPct + "%";
    if (fAmt && fAmt.textContent !== fTxt) fAmt.textContent = fTxt;

    const hAmt = this.el("humanStamAmount");
    const hTxt = humanPct + "%";
    if (hAmt && hAmt.textContent !== hTxt) hAmt.textContent = hTxt;

    const tAmt = this.el("tensionAmount");
    const tTxt = tensPct >= 75 ? tensPct + "% 要断了!" : tensPct + "%";
    if (tAmt && tAmt.textContent !== tTxt) tAmt.textContent = tTxt;

    const recovering = R.guided && !inZone && R.outside <= R.grace;
    const direction = fx < zx ? "← 沿弧左追" : "沿弧右拉 →";
    let hint;
    if (tensPct >= 78) {
      hint = "🔥 张力爆表！快顺鱼游向跟进，否则马上爆竿/切线！";
    } else if (inZone) {
      hint = fishPct <= 22
        ? "🐟 鱼快没力气了，稳住弧区提上岸！"
        : (surge > 0.35 ? "💥 巨物发力猛冲！张力飙升，稳控绿弧！" : "🔄 锁鱼手摇中 · 鱼力正在快速消耗");
    } else if (recovering) {
      hint = direction + " · 鱼正扯出绿弧！";
    } else {
      hint = direction + " · 失位硬扯，张力狂飙容易爆竿/切线！";
    }
    const hintEl = this.el("fightHint");
    if (hintEl && hintEl.textContent !== hint) hintEl.textContent = hint;

    bar.classList.toggle("in", !!inZone);
    bar.classList.toggle("surging", surge > 0.35);
    bar.classList.toggle("near-win", fishStam <= 0.22);
    bar.classList.toggle("recovering", !!recovering);
    bar.classList.toggle("high-tension", tension >= 0.72);
    bar.classList.toggle("danger", humanStam <= 0.28 || tension >= 0.72 || (!inZone && !recovering));
  },

  hideReel() { this.el("fightbar").classList.add("hidden"); },

  /* ---------- 结算弹窗 ---------- */
  showResult(p) {
    clearTimeout(this._resultTimer);
    if (this._weightRaf) cancelAnimationFrame(this._weightRaf);
    this._weightRaf = null;
    const token = ++this._resultToken;
    const mask = this.el("modalMask");
    const card = this.el("resultCard");
    this.setBtn("…", { disabled: true });
    const all = [...FISHES, ...JUNKS];
    const idxNo = String(all.findIndex((x) => x.id === p.item.id) + 1).padStart(3, "0");
    const reveal = () => {
      if (token !== this._resultToken) return;
      this._resultTimer = null;
      const r = RARITY[p.item.rarity] || RARITY.N;
      let badges = "";
      if (p.item.boss) badges += '<span class="badge boss">👑 悬赏红鱼 BOSS</span>';
      if (p.isNew) badges += '<span class="badge new">✦ 首次收录</span>';
      if (p.isHuge) badges += '<span class="badge huge">♛ 巨型纪录</span>';
      badges += '<span class="badge rarity-pill" style="background:' + uiEscape(r.color) + '">' + uiEscape(r.name) + "</span>";
      const titleId = "resultTitle";
      card.className = "r-" + uiEscape(p.item.rarity) + (p.item.rarity === "SSR" || p.item.special === "axe" ? " ssr" : "") + (p.item.boss ? " boss-card" : "");
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-modal", "true");
      card.setAttribute("aria-labelledby", titleId);
      card.setAttribute("aria-live", "polite");
      card.setAttribute("tabindex", "-1");
      const art = '<div class="r-emoji result-art"><span class="result-plate-no">WORLD PLATE Nº ' + idxNo + '</span>' + uiFishImage(p.item, "r-fish-art", p.item.name, { width: 900, height: 540 }) + '<span class="result-art-caption">WORLD TOUR · ' + uiEscape(p.item.id.toUpperCase()) + '</span></div>';
      card.innerHTML =
        '<div class="r-title" id="' + titleId + '">' + uiEscape(p.title) + "</div>" +
        art +
        '<div class="r-name">' + uiEscape(p.item.name) + "</div>" +
        '<div class="r-badges">' + badges + "</div>" +
        (p.w ? '<div class="r-weight">实测鱼重 <b id="rWeight">0.00</b> <small>kg</small></div>' : "") +
        '<div class="r-flavor">“' + uiEscape(p.flavor) + "”</div>" +
        (p.mult && p.mult > 1 ? '<div class="r-combo">🔥 连竿加成 ×' + Number(p.mult).toFixed(2) + "</div>" : "") +
        '<div class="r-gain">🪙 +' + uiEscape(p.gain) + " 金币</div>" +
        '<button id="resultOk" class="bigbtn">' + uiEscape(p.btn) + "</button>";
      mask.classList.remove("hidden");
      const ok = this.el("resultOk");
      ok.onclick = () => gameConfirmResult(p);
      ok.focus({ preventScroll: true });
      if (p.w) {
        const el = this.el("rWeight");
        if (reduced) { el.textContent = p.w.toFixed(2); return; }
        const t0 = performance.now();
        const tick = (now) => {
          if (token !== this._resultToken) return;
          const k = Math.min(1, (now - t0) / 520);
          el.textContent = (p.w * (0.35 + 0.65 * k)).toFixed(2);
          if (k < 1) this._weightRaf = requestAnimationFrame(tick);
          else { el.textContent = p.w.toFixed(2); this._weightRaf = null; }
        };
        this._weightRaf = requestAnimationFrame(tick);
      }
    };
    const reduced = !!Scene.reducedMotion;
    this._resultTimer = setTimeout(reveal, reduced ? 0 : Math.round((Scene.catchFx?.dur ?? 0) * 1000));
  },

  hideResult() {
    clearTimeout(this._resultTimer);
    this._resultTimer = null;
    ++this._resultToken;
    if (this._weightRaf) cancelAnimationFrame(this._weightRaf);
    this._weightRaf = null;
    this.el("modalMask").classList.add("hidden");
    const action = this.el("actionBtn");
    if (action && !action.disabled) action.focus({ preventScroll: true });
  },

  playCoinFly(gain) {
    const coinEl = this.el("coinText");
    const cRect = coinEl.getBoundingClientRect();
    const card = this.el("resultCard");
    const kRect = card.getBoundingClientRect();
    const n = Math.min(8, 3 + Math.floor(gain / 15));
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span");
      s.className = "coinfly";
      s.textContent = "🪙";
      const sx = kRect.left + kRect.width / 2 + (Math.random() - 0.5) * 60;
      const sy = kRect.top + kRect.height * 0.3 + (Math.random() - 0.5) * 40;
      s.style.left = sx + "px";
      s.style.top = sy + "px";
      document.body.appendChild(s);
      requestAnimationFrame(() => {
        s.style.transitionDelay = (i * 45) + "ms";
        s.style.transform = "translate(" + (cRect.left - sx) + "px," + (cRect.top - sy) + "px) scale(.4)";
        s.style.opacity = "0";
      });
      setTimeout(() => s.remove(), 800 + i * 45);
    }
  },

  toast(text) {
    const w = this.el("toastWrap");
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = text;
    w.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  },

  /* ---------- 对口鱼饵水边快切栏 & 当前赛区红鱼提示 ---------- */
  renderBaitBar(save) {
    const wrap = this.el("baitBar");
    if (!wrap) return;
    wrap.innerHTML = "";
    const owned = save.ownedBaits || { 0: true };
    const cur = save.curBait ?? save.baitLv ?? 0;

    BAITS.forEach((b, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isOwned = !!owned[idx] || idx <= (save.baitLv || 0);
      const isActive = isOwned && cur === idx;
      if (isOwned) {
        btn.className = "bait-chip" + (isActive ? " active" : "");
        btn.setAttribute("aria-pressed", String(isActive));
        btn.title = b.name + "（快捷键 " + (idx + 1) + "）：" + b.desc;
        btn.innerHTML = '<span class="bait-emo">' + b.emoji + '</span><span class="bait-nm">' + uiEscape(b.name) + '</span>';
        btn.onclick = () => selectBait(idx);
      } else {
        const canAfford = save.coins >= b.price;
        btn.className = "bait-chip locked" + (canAfford ? " canbuy" : "");
        btn.title = "点击解锁「" + b.name + "」(" + b.price + " 金币)：" + b.desc;
        btn.innerHTML = '<span class="bait-emo">🔒</span><span class="bait-nm">' + uiEscape(b.name) + '</span><b>' + b.price + '🪙</b>';
        btn.onclick = () => {
          if (save.coins >= b.price) buyBait(idx);
          else this.toast("购买「" + b.name + "」还差 " + (b.price - save.coins) + " 🪙");
        };
      }
      wrap.appendChild(btn);
    });

    const bossChip = this.el("bossClueChip");
    if (bossChip) {
      const boss = FISHES.find((f) => f.loc === save.curLoc && f.boss);
      if (boss) {
        const caught = (save.fish[boss.id]?.n || 0) > 0;
        const fav = baitById(boss.prefBait);
        bossChip.classList.toggle("done", caught);
        bossChip.innerHTML = caught
          ? '<span>✓ 红鱼【' + uiEscape(boss.name) + '】已降伏</span>'
          : '<span>👑 本域红鱼：<b>' + uiEscape(boss.name) + '</b> · 喜 ' + fav.emoji + uiEscape(fav.name) + '</span>';
      }
    }
  },

  refreshLetterBadge(save) {
    const badge = this.el("letterBadge");
    if (!badge || typeof GRANDPA_LETTERS === "undefined") return;
    const claimable = GRANDPA_LETTERS.filter((l) => (save.fish?.[l.targetId]?.n || 0) > 0 && !save.letters?.[l.id]).length;
    if (claimable > 0) {
      badge.textContent = String(claimable);
      badge.classList.remove("hidden");
      badge.classList.add("claimable");
    } else {
      const curLetter = GRANDPA_LETTERS.find((l) => l.loc === save.curLoc);
      const pendingCur = curLetter && !save.letters?.[curLetter.id];
      if (pendingCur) {
        badge.textContent = "!";
        badge.classList.remove("hidden");
        badge.classList.remove("claimable");
      } else {
        badge.classList.add("hidden");
      }
    }
  },

  /* ---------- 世界巡回航线大地图 & 爷爷的挑战信件弹窗 ---------- */
  openWorldModal(focusLocId) {
    const mask = this.el("worldMask"), card = this.el("worldCard");
    if (!mask || !card) return;
    if (mask.classList.contains("hidden")) this._worldFocus = document.activeElement;
    this.renderWorldModal(S, focusLocId);
    mask.classList.remove("hidden");
    document.body.classList.add("dialog-open");
    document.dispatchEvent(new CustomEvent("tabchange"));
    card.querySelector(".world-close")?.focus({ preventScroll: true });
  },

  closeWorldModal() {
    const mask = this.el("worldMask");
    if (!mask || mask.classList.contains("hidden")) return;
    mask.classList.add("hidden");
    document.body.classList.remove("dialog-open");
    document.dispatchEvent(new CustomEvent("tabchange"));
    if (this._worldFocus?.isConnected) this._worldFocus.focus({ preventScroll: true });
  },

  renderWorldModal(save, focusLocId) {
    const card = this.el("worldCard");
    if (!card) return;

    // 构建航线折线 SVG 点列
    const pts = LOCATIONS.map((l) => `${l.mapX},${l.mapY}`).join(" ");
    const pinsHtml = LOCATIONS.map((loc, idx) => {
      const unlocked = !!save.unlocked[loc.id];
      const active = save.curLoc === loc.id;
      const canBuy = !unlocked && save.coins >= loc.price;
      const totalHere = locFishAll(loc.id).length;
      const gotHere = locFishAll(loc.id).filter((f) => (save.fish[f.id]?.n || 0) > 0).length;
      const thumb = typeof FishArt !== "undefined" && FishArt.locationThumb ? FishArt.locationThumb(loc.id) : "";
      const stateCls = active ? " active" : unlocked ? " unlocked" : canBuy ? " locked canbuy" : " locked";
      return '<button type="button" class="wmap-pin' + stateCls + '" data-wloc="' + uiEscape(loc.id) + '" style="left:' + loc.mapX + '%;top:' + loc.mapY + '%" title="' + uiEscape(loc.name + "：" + loc.desc) + '">' +
        '<span class="wmap-pin-ring">' + (thumb ? '<img src="' + uiEscape(thumb) + '" alt="" draggable="false">' : loc.emoji) + '</span>' +
        '<span class="wmap-pin-tag"><b>' + loc.flag + ' ' + uiEscape(loc.short || loc.name) + '</b><small>' +
        (unlocked ? (active ? '✈️ 当前 · ' : '') + gotHere + '/' + totalHere : '🔒 ' + loc.price + '🪙') + '</small></span></button>';
    }).join("");

    const lettersHtml = GRANDPA_LETTERS.map((letter, idx) => {
      const loc = LOCATIONS.find((l) => l.id === letter.loc);
      const boss = FISHES.find((f) => f.id === letter.targetId);
      const fav = baitById(boss?.prefBait);
      const caught = (save.fish?.[letter.targetId]?.n || 0) > 0;
      const claimed = !!save.letters?.[letter.id];
      const locUnlocked = !!save.unlocked[letter.loc];
      const highlight = focusLocId === letter.loc ? " focus-letter" : "";

      let actionBtn = "";
      if (caught && !claimed) {
        actionBtn = '<button type="button" class="letter-btn claim" data-claim-letter="' + uiEscape(letter.id) + '">🎁 领取悬赏 +' + letter.reward + '🪙 · 授勋「' + uiEscape(letter.title) + '」</button>';
      } else if (claimed) {
        actionBtn = '<span class="letter-stamp">✓ 已授勋「' + uiEscape(letter.title) + '」</span>';
      } else if (locUnlocked) {
        actionBtn = '<button type="button" class="letter-btn go" data-go-loc="' + uiEscape(letter.loc) + '">' + (save.curLoc === letter.loc ? '📍 已在此水域 · 去下竿' : '✈️ 飞往' + uiEscape(loc?.short || '该水域')) + '</button>';
      } else {
        const afford = save.coins >= (loc?.price || 0);
        actionBtn = '<button type="button" class="letter-btn unlock' + (afford ? ' canbuy' : '') + '" data-unlock-loc="' + uiEscape(letter.loc) + '">🔒 解锁钓场 (' + (loc?.price || 0) + '🪙)</button>';
      }

      return '<article class="letter-card' + (claimed ? ' done' : caught ? ' ready' : '') + highlight + '">' +
        '<div class="letter-boss-art">' + (boss ? uiFishImage(boss, "letter-fish-img", boss.name) : '') + '<span class="letter-bait-tag">喜 ' + fav.emoji + ' ' + uiEscape(fav.name) + '</span></div>' +
        '<div class="letter-body"><div class="letter-kicker"><span>✉️ 信件 0' + (idx + 1) + ' · ' + (loc ? loc.flag + ' ' + uiEscape(loc.name) : '') + '</span><b>赏金 ' + letter.reward + '🪙</b></div>' +
        '<h3>' + uiEscape(letter.subject) + '</h3><p>' + uiEscape(letter.clue) + '</p>' +
        '<div class="letter-foot"><span>目标红鱼：<strong>' + uiEscape(boss?.name || '') + '</strong></span>' + actionBtn + '</div></div></article>';
    }).join("");

    card.innerHTML =
      '<button class="specimen-close world-close" type="button" aria-label="关闭世界巡回地图">×</button>' +
      '<div class="world-modal-head"><span class="eyebrow">WORLD FISHING TOUR · 全球巡回航线与爷爷来信</span><h2 id="worldModalTitle">世界挑战航线图 <small>当前称号：「' + uiEscape(save.rankTitle || "见习钓手") + '」</small></h2></div>' +
      '<div class="world-map-stage" aria-label="七大洲际钓场航线图">' +
        '<svg class="world-map-svg" viewBox="0 0 100 56" preserveAspectRatio="none" aria-hidden="true">' +
          '<defs><linearGradient id="wmSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#13363d"/><stop offset="100%" stop-color="#0a2026"/></linearGradient></defs>' +
          '<rect width="100" height="56" fill="url(#wmSea)"/>' +
          '<g stroke="rgba(182,218,204,0.09)" stroke-width="0.25"><line x1="0" y1="14" x2="100" y2="14"/><line x1="0" y1="28" x2="100" y2="28"/><line x1="0" y1="42" x2="100" y2="42"/><line x1="25" y1="0" x2="25" y2="56"/><line x1="50" y1="0" x2="50" y2="56"/><line x1="75" y1="0" x2="75" y2="56"/></g>' +
          '<g fill="rgba(148,188,162,0.20)" stroke="rgba(195,226,198,0.28)" stroke-width="0.3">' +
            '<path d="M8,10 L26,9 L32,20 L24,29 L15,26 L9,18 Z"/>' +
            '<path d="M25,31 L36,33 L35,49 L28,53 L24,42 Z"/>' +
            '<path d="M43,9 L57,8 L59,19 L46,21 L42,15 Z"/>' +
            '<path d="M45,23 L60,24 L62,38 L54,48 L48,43 L45,31 Z"/>' +
            '<path d="M58,9 L89,10 L92,26 L78,33 L66,29 L60,19 Z"/>' +
            '<path d="M77,38 L90,37 L92,46 L80,48 Z"/>' +
          '</g>' +
          '<polyline points="' + LOCATIONS.map((l) => `${l.mapX},${(l.mapY * 0.56).toFixed(1)}`).join(" ") + '" fill="none" stroke="rgba(245,212,128,0.55)" stroke-width="0.55" stroke-dasharray="1.4 1.2"/>' +
        '</svg>' +
        pinsHtml +
      '</div>' +
      '<div class="world-letters-head"><span class="eyebrow">GRANDPA’S CHALLENGE LETTERS · 爷爷的红鱼悬赏来信</span><span>对口鱼饵 + ≥72% 深水远投，更容易遭遇各洲红鱼 BOSS</span></div>' +
      '<div class="grandpa-letters-list">' + lettersHtml + '</div>';

    card.querySelector(".world-close").onclick = () => this.closeWorldModal();
    card.querySelectorAll("[data-wloc]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.wloc;
        const loc = LOCATIONS.find((l) => l.id === id);
        if (!loc) return;
        if (S.unlocked[id]) {
          switchLoc(id);
          this.closeWorldModal();
        } else if (S.coins >= loc.price) {
          unlockLoc(id);
          switchLoc(id);
          this.closeWorldModal();
        } else {
          this.toast("解锁「" + loc.name + "」还差 " + (loc.price - S.coins) + " 🪙");
        }
      };
    });
    card.querySelectorAll("[data-claim-letter]").forEach((btn) => {
      btn.onclick = () => {
        if (claimLetter(btn.dataset.claimLetter)) this.renderWorldModal(S, focusLocId);
      };
    });
    card.querySelectorAll("[data-go-loc]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.goLoc;
        if (id !== S.curLoc) switchLoc(id);
        this.closeWorldModal();
      };
    });
    card.querySelectorAll("[data-unlock-loc]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.unlockLoc;
        const loc = LOCATIONS.find((l) => l.id === id);
        if (!loc) return;
        if (S.coins >= loc.price) {
          unlockLoc(id);
          switchLoc(id);
          this.closeWorldModal();
        } else {
          this.toast("金币不足，还差 " + (loc.price - S.coins) + " 🪙");
        }
      };
    });
  },

  /* ---------- 钓点选择条 ---------- */
  renderLocbar(save) {
    const bar = this.el("locbar");
    bar.innerHTML = "";
    const current = LOCATIONS.find((l) => l.id === save.curLoc) || LOCATIONS[0];
    if (this.el("spotName")) this.el("spotName").textContent = current.name;
    if (this.el("spotDescription")) this.el("spotDescription").textContent = current.desc;
    if (typeof AudioFX !== "undefined" && AudioFX.ambience) {
      const fishTabActive = this.el("view-fish")?.classList.contains("active");
      AudioFX.ambience(current.id, !G.paused && !!fishTabActive);
    }
    this.renderBaitBar(save);
    this.refreshLetterBadge(save);

    LOCATIONS.forEach((loc) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const thumb = typeof FishArt !== "undefined" && FishArt.locationThumb ? FishArt.locationThumb(loc.id) : "";
      const thumbHtml = thumb ? '<img class="loc-thumb" src="' + uiEscape(thumb) + '" alt="" draggable="false">' : '<span class="loc-dot" aria-hidden="true"></span>';
      const totalHere = locFishAll(loc.id).length;
      const gotHere = locFishAll(loc.id).filter((f) => (save.fish[f.id]?.n || 0) > 0).length;
      const tally = '<small class="loc-tally' + (gotHere === totalHere ? " full" : "") + '">' + (gotHere === totalHere ? "👑 " : "") + gotHere + "/" + totalHere + "</small>";

      if (save.unlocked[loc.id]) {
        btn.className = "locchip" + (save.curLoc === loc.id ? " active" : "");
        btn.innerHTML = thumbHtml + "<span>" + uiEscape(loc.short || loc.name) + "</span>" + tally;
        btn.setAttribute("aria-pressed", String(save.curLoc === loc.id));
        btn.title = loc.name + "：" + loc.desc;
        btn.onclick = () => switchLoc(loc.id);
      } else {
        const canBuy = save.coins >= loc.price;
        btn.className = "locchip locked" + (canBuy ? " canbuy" : "");
        btn.title = loc.name + "（解锁需 " + loc.price + " 金币）";
        if (this._pendingUnlock === loc.id) {
          btn.classList.add("confirm");
          btn.innerHTML = "确认解锁 " + loc.price + "🪙?";
        } else {
          btn.innerHTML = thumbHtml + "<span>🔒 " + uiEscape(loc.short || loc.name) + "</span><b>" + loc.price + "🪙</b>";
        }
        btn.onclick = () => {
          if (save.coins < loc.price) {
            this.toast("金币不足，还差 " + (loc.price - save.coins) + " 🪙");
            return;
          }
          if (this._pendingUnlock === loc.id) {
            this._pendingUnlock = null;
            clearTimeout(this._unlockT);
            unlockLoc(loc.id);
          } else {
            this._pendingUnlock = loc.id;
            this.renderLocbar(save);
            this._unlockT = setTimeout(() => {
              if (this._pendingUnlock) {
                this._pendingUnlock = null;
                this.renderLocbar(S);
              }
            }, 3000);
          }
        };
      }
      bar.appendChild(btn);
    });
  },

  /* ---------- 世界图鉴 ---------- */
  renderBook(save) {
    const view = this.el("view-book"), total = FISHES.length + JUNKS.length;
    const got = bookCount(save), pct = Math.round(got / total * 100);
    const f = this._bookFilters || (this._bookFilters = { query: "", habitat: "all", rank: "all", owned: "all" });
    const heroItem = FISHES.find((x) => x.id === "coelacanth") || FISHES[0];
    view.innerHTML =
      '<div class="book-hero"><div class="book-intro"><span class="eyebrow">WORLD ICHTHYOLOGY ARCHIVE · 世界挑战博物图鉴</span><h1>跨越七大洋，<br>把传说写进图鉴。</h1><p>从四万十川的清流香鱼，到亚马逊海象巨骨舌鱼与开普敦活化石腔棘鱼。<br>查看每种大鱼喜爱的对口鱼饵，下一竿精准出击。</p><div class="book-progress"><strong>' + got + '<small> / ' + total + '</small></strong><span>世界名鱼与远洋秘宝<b>' + pct + '%</b></span></div><div class="pbar" role="progressbar" aria-label="图鉴收集进度" aria-valuenow="' + got + '" aria-valuemin="0" aria-valuemax="' + total + '"><div class="pfill" style="width:' + pct + '%"></div></div><div class="book-hero-actions"><button type="button" id="exportPosterBtn" class="poster-btn">📜 导出挑战世界全图鉴海报</button></div></div><div class="book-hero-art"><span class="plate-label">WORLD BOSS / COELACANTH</span>' + uiFishImage(heroItem, "hero-fish", heroItem.name + "插画", { width: 900, height: 560 }) + '<span class="hero-caption">活化石腔棘鱼 <i>—</i> 好望角深渊三亿六千万年的远古红鱼。</span></div></div>' +
      '<div class="book-toolbar"><label class="book-search"><span aria-hidden="true">⌕</span><input id="bookSearch" type="search" placeholder="搜索鱼名、地区或喜好鱼饵（如：腔棘鱼 / 亚马逊 / 磷虾）…" aria-label="搜索鱼类与收藏" value="' + uiEscape(f.query) + '"></label><label class="book-select"><span>稀有度</span><select id="bookRank" aria-label="按稀有度筛选"><option value="all">全部稀有度</option><option value="BOSS">👑 悬赏红鱼 BOSS</option>' + Object.entries(RARITY).map(([id, r]) => '<option value="' + id + '">' + r.name + '</option>').join("") + '</select></label><label class="book-select"><span>收集状态</span><select id="bookOwned" aria-label="按收集状态筛选"><option value="all">所有记录</option><option value="caught">已收录</option><option value="missing">待发现</option></select></label></div>' +
      '<div class="book-habitats" role="group" aria-label="按栖息水域筛选"><button type="button" data-habitat="all">全球水域</button>' + LOCATIONS.map((l) => '<button type="button" data-habitat="' + l.id + '">' + l.flag + ' ' + uiEscape(l.short || l.name) + '</button>').join("") + '<button type="button" data-habitat="junk">远洋遗物</button></div><p id="bookResultCount" class="book-result-count" role="status" aria-live="polite"></p><div id="bookGrid"></div>';
    this.el("bookRank").value = f.rank;
    this.el("bookOwned").value = f.owned;
    this.el("exportPosterBtn")?.addEventListener("click", () => {
      const uri = typeof FishArt !== "undefined" && FishArt.renderCollectionPoster ? FishArt.renderCollectionPoster(S) : "";
      if (!uri) return;
      const a = document.createElement("a");
      a.href = uri;
      a.download = "钓鱼大师-挑战世界篇图鉴.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      AudioFX.ach?.();
      this.toast("📜 已导出高清《挑战世界篇》56 项全图鉴海报！");
    });
    this.el("bookSearch").addEventListener("input", (e) => { f.query = e.target.value; this.renderBookCards(S); });
    this.el("bookRank").addEventListener("change", (e) => { f.rank = e.target.value; this.renderBookCards(S); });
    this.el("bookOwned").addEventListener("change", (e) => { f.owned = e.target.value; this.renderBookCards(S); });
    view.querySelectorAll("[data-habitat]").forEach((b) => b.addEventListener("click", () => { f.habitat = b.dataset.habitat; this.renderBookCards(S); }));
    this.el("bookGrid").addEventListener("click", (e) => { const card = e.target.closest("[data-specimen]"); if (card) this.openSpecimen(card.dataset.specimen); });
    this.renderBookCards(save);
  },

  renderBookCards(save) {
    const f = this._bookFilters, query = f.query.trim().toLocaleLowerCase();
    const items = [...FISHES, ...JUNKS].filter((item) => {
      const rec = (item.rarity === "T" ? save.junk : save.fish)[item.id];
      const owned = !!(rec && rec.n > 0);
      const loc = LOCATIONS.find((l) => l.id === item.loc);
      const favBait = item.prefBait ? baitById(item.prefBait).name : "";
      const hay = (item.name + " " + item.id + " " + item.flavor + " " + (loc?.name || "全球海域") + " " + favBait).toLocaleLowerCase();
      const rankOk = f.rank === "all" || (f.rank === "BOSS" ? !!item.boss : item.rarity === f.rank);
      return (!query || hay.includes(query)) &&
        (f.habitat === "all" || (f.habitat === "junk" ? item.rarity === "T" : item.loc === f.habitat || item.loc === "all")) &&
        rankOk && (f.owned === "all" || (f.owned === "caught" ? owned : !owned));
    });
    this._visibleItems = items;
    this.el("view-book").querySelectorAll("[data-habitat]").forEach((b) => { const active = b.dataset.habitat === f.habitat; b.classList.toggle("active", active); b.setAttribute("aria-pressed", String(active)); });
    this.el("bookResultCount").textContent = "共 " + items.length + " 项 · 点击卡片查看喜好鱼饵、出没线索与个人纪录";
    let html = "";
    const groups = [
      ...LOCATIONS.map((l) => ({ id: l.id, name: l.flag + " " + l.name, subtitle: l.region + " · WORLD STAGE" })),
      { id: "junk", name: "🧭 远洋与水底秘宝遗物", subtitle: "OCEAN RELICS & TREASURES" },
    ];
    groups.forEach((group) => {
      const list = items.filter((item) => group.id === "junk" ? item.rarity === "T" : item.rarity !== "T" && item.loc === group.id);
      if (!list.length) return;
      const owned = list.filter((item) => ((item.rarity === "T" ? save.junk : save.fish)[item.id]?.n || 0) > 0).length;
      const crown = owned === list.length && list.length > 0 ? '<b class="habitat-crown">👑 赛区制霸</b>' : '';
      html += '<section class="collection-section"><div class="collection-heading"><div><span class="eyebrow">' + uiEscape(group.subtitle) + '</span><h2>' + group.name + crown + '</h2></div><span>' + owned + ' / ' + list.length + ' 已收录</span></div><div class="cards">' + list.map((item) => this.fishCard(save, item)).join("") + '</div></section>';
    });
    this.el("bookGrid").innerHTML = html || '<div class="book-empty"><span aria-hidden="true">⌕</span><h2>未找到匹配的图鉴记录</h2><p>换个关键词，或清除筛选条件查看全部世界名鱼。</p><button id="clearBookFilters" class="outline-btn" type="button">清除筛选</button></div>';
    this.el("clearBookFilters")?.addEventListener("click", () => { this._bookFilters = { query: "", habitat: "all", rank: "all", owned: "all" }; this.renderBook(S); this.el("bookSearch").focus(); });
  },

  fishCard(save, item) {
    const rec = (item.rarity === "T" ? save.junk : save.fish)[item.id], got = !!(rec && rec.n > 0);
    const all = [...FISHES, ...JUNKS], no = String(all.findIndex((x) => x.id === item.id) + 1).padStart(3, "0");
    const rank = RARITY[item.rarity];
    const fav = item.prefBait ? baitById(item.prefBait) : null;
    const baitHint = fav ? ' · 喜' + fav.emoji : '';
    const rankLabel = item.boss ? "👑 红鱼" : rank.name;
    return '<button type="button" class="fcard r-' + item.rarity + (item.boss ? ' is-boss' : '') + (got ? ' collected' : ' undiscovered') + '" data-specimen="' + uiEscape(item.id) + '" aria-label="查看' + uiEscape(item.name) + '，' + (got ? '已收录' : '待发现') + '"><span class="fc-top"><span class="fc-number">Nº ' + no + '</span><span class="fc-state' + (got ? ' done' : '') + '">' + (got ? '✓ 已收录' : '待发现') + '</span></span><span class="fc-illustration">' + uiFishImage(item, "fish-art", item.name) + '<span class="specimen-rule" aria-hidden="true"></span></span><span class="fc-caption"><span><span class="fc-name">' + uiEscape(item.name) + '</span><span class="fc-meta">' + (got ? '捕获 ' + rec.n + ' 次' + (rec.maxW ? ' · ' + rec.maxW + ' kg' : '') : (item.rarity === 'T' ? '水底遗落的远洋故事' : item.wMin + '–' + item.wMax + ' kg' + baitHint)) + '</span></span><span class="fc-rank' + (item.boss ? ' boss-rank' : '') + '">' + rankLabel + '</span></span></button>';
  },
  junkCard(save, item) { return this.fishCard(save, item); },

  openSpecimen(id) {
    const item = [...FISHES, ...JUNKS].find((x) => x.id === id);
    if (!item) return;
    const mask = this.el("specimenMask"), card = this.el("specimenCard");
    if (mask.classList.contains("hidden")) this._specimenFocus = document.activeElement;
    const rec = (item.rarity === "T" ? S.junk : S.fish)[id], got = !!(rec && rec.n > 0);
    const loc = LOCATIONS.find((l) => l.id === item.loc);
    const where = loc ? (loc.flag + " " + loc.name) : "全球各处海域";
    const fav = item.prefBait ? baitById(item.prefBait) : null;
    const hint = item.rarity === "T"
      ? "每一件水底秘宝或遗物，都能回收换取巡回资金。"
      : item.boss
        ? "【悬赏红鱼攻略】在「" + (loc?.short || where) + "」换上对口鱼饵「" + (fav ? fav.emoji + fav.name : "") + "」，蓄力 ≥72% 远投金色深水区即可高概率遭遇！"
        : fav
          ? "偏爱对口鱼饵「" + fav.emoji + " " + fav.name + "」" + (item.rarity === "SSR" || item.rarity === "SR" ? "，配合远投深水区与阵雨/雷暴天气更容易咬钩。" : "，在该水域耐心守候即可。")
          : "在这片水域耐心等待，留意浮漂信号。";
    const index = (this._visibleItems || FISHES).findIndex((x) => x.id === id);
    const list = this._visibleItems || FISHES;
    let scaleHtml = "";
    if (item.rarity !== "T" && item.wMax > item.wMin) {
      const capMax = +(item.wMax * 1.5).toFixed(2);
      const normPct = Math.round(((item.wMax - item.wMin) / (capMax - item.wMin)) * 100);
      const best = rec?.maxW || 0;
      const markerPct = best > 0 ? Math.max(2, Math.min(98, Math.round(((best - item.wMin) / (capMax - item.wMin)) * 100))) : 0;
      const isKing = best > item.wMax;
      scaleHtml = '<div class="weight-ruler" aria-hidden="true"><div class="wr-head"><span>标准体型 (' + item.wMin + '–' + item.wMax + ' kg)</span><span>' + (best > 0 ? (isKing ? '♛ 巨物王冠 ' : '个人纪录 ') + best + ' kg' : '捕获后点亮标尺') + '</span></div><div class="wr-track"><div class="wr-normal" style="width:' + normPct + '%"></div><div class="wr-king" style="left:' + normPct + '%"></div>' + (best > 0 ? '<i class="wr-pin' + (isKing ? ' king' : '') + '" style="left:' + markerPct + '%"></i>' : '') + '</div></div>';
    }
    card.innerHTML =
      '<button class="specimen-close" type="button" aria-label="关闭观察笔记">×</button>' +
      '<div class="specimen-art"><span class="plate-label">WORLD ARCHIVE / ' + uiEscape(item.id.toUpperCase()) + '</span>' + uiFishImage(item, "specimen-fish-art", item.name + "精细插画", { width: 920, height: 580 }) + '<span class="specimen-art-note">' + (got ? '✓ 已收录进世界大师图鉴' : '水彩图鉴预览 · 捕获后点亮纪录') + '</span></div>' +
      '<div class="specimen-content"><div class="specimen-kicker">' + where + '<span class="fc-rank r-' + item.rarity + (item.boss ? ' boss-rank' : '') + '">' + (item.boss ? '👑 悬赏红鱼 BOSS' : RARITY[item.rarity].name) + '</span></div><h2 id="specimenTitle">' + uiEscape(item.name) + '</h2><p class="specimen-flavor">' + uiEscape(item.flavor) + '</p>' +
      '<div class="specimen-stats"><div><span>' + (item.rarity === "T" ? '基础回收' : '参考体重') + '</span><b>' + (item.rarity === "T" ? item.recycle + ' 金币' : item.wMin + '–' + item.wMax + ' <small>kg</small>') + '</b></div><div><span>喜爱对口鱼饵</span><b>' + (fav ? fav.emoji + ' ' + uiEscape(fav.name) : '任意鱼饵') + '</b></div><div><span>捕获次数</span><b>' + (got ? rec.n + ' <small>次</small>' : '尚未发现') + '</b></div><div><span>个人最重纪录</span><b>' + (rec?.maxW ? rec.maxW + ' <small>kg</small>' : '—') + '</b></div></div>' +
      scaleHtml + '<p class="specimen-hint"><span aria-hidden="true">↗</span>' + uiEscape(hint) + '</p><div class="specimen-actions"><button class="outline-btn" type="button" id="specimenPrev" ' + (list.length < 2 ? 'disabled' : '') + '>← 上一页</button><span>' + (index + 1) + ' / ' + list.length + '</span><button class="outline-btn" type="button" id="specimenNext" ' + (list.length < 2 ? 'disabled' : '') + '>下一页 →</button></div></div>';
    card.querySelector(".specimen-close").onclick = () => this.closeSpecimen();
    this.el("specimenPrev").onclick = () => this.openSpecimen(list[(index - 1 + list.length) % list.length].id);
    this.el("specimenNext").onclick = () => this.openSpecimen(list[(index + 1) % list.length].id);
    mask.classList.remove("hidden");
    document.body.classList.add("dialog-open");
    card.querySelector(".specimen-close").focus({ preventScroll: true });
  },

  closeSpecimen() {
    const mask = this.el("specimenMask");
    if (!mask || mask.classList.contains("hidden")) return;
    mask.classList.add("hidden");
    document.body.classList.remove("dialog-open");
    if (this._specimenFocus?.isConnected) this._specimenFocus.focus({ preventScroll: true });
  },

  /* ---------- 钓具名铺 (鱼竿顺序晋升 + 对口鱼饵任意解锁与自由换挂) ---------- */
  renderShop(save) {
    const view = this.el("view-shop");
    let html = '<div class="section-intro"><span class="eyebrow">WORLD TACKLE SHOP · 世界钓具名铺</span><h1>名竿镇巨浪，对口鱼饵钓奇鱼。</h1><p>升级远洋名竿提升控鱼绿框；解锁不同鱼饵后可在水边或此处随时免费换挂！</p></div><div class="shop-columns"><section><h2 class="sec-title">01 <span>世界名竿 · 控竿绿框与咬钩加成</span></h2><div class="shoplist">';
    RODS.forEach((r, i) => { html += this.shopRodRow(save, i, r); });
    html += '</div></section><section><h2 class="sec-title">02 <span>对口鱼饵盒 · 解锁后随时自由切换</span></h2><div class="shoplist">';
    BAITS.forEach((b, i) => { html += this.shopBaitRow(save, i, b); });
    html += '</div></section></div><p class="shop-note">世界大师贴士：不同洲的悬赏红鱼对鱼饵极其挑剔（如开普敦腔棘鱼喜活磷虾、亚马逊巨骨舌鱼喜雷蛙、尼斯湖怪鱼与白鲨王喜鲜肉块）。买下鱼饵后永久收入饵盒，水边可一键快切！</p>';
    view.innerHTML = html;
  },

  shopRodRow(save, idx, r) {
    let state, btn;
    if (idx < save.rodLv) { state = "owned"; btn = '<span class="tag owned">已收藏</span>'; }
    else if (idx === save.rodLv) { state = "equipped"; btn = '<span class="tag equipped">✔ 装备中</span>'; }
    else if (idx === save.rodLv + 1) {
      state = "buyable";
      const afford = save.coins >= r.price;
      btn = '<button type="button" class="buy' + (afford ? "" : " no") + '" data-type="rod" data-idx="' + idx + '">' + r.price + " 🪙 升级</button>";
    } else { state = "far"; btn = '<span class="tag far">🔒 需先升上一级</span>'; }
    const eqSrc = typeof FishArt !== "undefined" && FishArt.equipmentImage ? FishArt.equipmentImage("rod", idx) : "";
    const icon = eqSrc ? '<img class="equipment-img" src="' + uiEscape(eqSrc) + '" alt="' + uiEscape(r.name) + '" draggable="false">' : "";
    return '<div class="shoprow tier-' + idx + (state === "equipped" ? " cur" : "") + '"><div class="equipment-art">' + icon + '</div>' +
      '<div class="shopinfo"><div class="shop-title-row"><b>' + uiEscape(r.name) + '</b><span class="equip-tier">LV.' + (idx + 1) + '</span></div><span>' + uiEscape(r.desc) + '</span></div>' + btn + '</div>';
  },

  shopBaitRow(save, idx, b) {
    const owned = !!(save.ownedBaits?.[idx] || idx <= (save.baitLv || 0));
    const cur = (save.curBait ?? save.baitLv ?? 0) === idx;
    let btn;
    if (owned && cur) {
      btn = '<span class="tag equipped">✔ 挂钩中</span>';
    } else if (owned) {
      btn = '<button type="button" class="buy equip-bait" data-type="bait" data-idx="' + idx + '">换上此饵</button>';
    } else {
      const afford = save.coins >= b.price;
      btn = '<button type="button" class="buy' + (afford ? "" : " no") + '" data-type="bait" data-idx="' + idx + '">' + b.price + ' 🪙 解锁</button>';
    }
    const eqSrc = typeof FishArt !== "undefined" && FishArt.equipmentImage ? FishArt.equipmentImage("bait", idx) : "";
    const icon = eqSrc ? '<img class="equipment-img" src="' + uiEscape(eqSrc) + '" alt="' + uiEscape(b.name) + '" draggable="false">' : "";
    return '<div class="shoprow tier-' + idx + (cur ? " cur" : "") + '"><div class="equipment-art">' + icon + '</div>' +
      '<div class="shopinfo"><div class="shop-title-row"><b>' + b.emoji + ' ' + uiEscape(b.name) + '</b><span class="equip-tier">快捷键 ' + (idx + 1) + '</span></div><span>' + uiEscape(b.desc) + '</span></div>' + btn + '</div>';
  },

  /* ---------- 大师手记与成就 ---------- */
  renderAch(save) {
    const view = this.el("view-ach");
    const t = save.totals;
    const unlockedCount = Object.keys(save.ach).length;
    let bestFish = null, bestW = 0;
    FISHES.forEach((f) => {
      const mw = save.fish[f.id]?.maxW || 0;
      if (mw > bestW) { bestW = mw; bestFish = f; }
    });
    const bestHtml = bestFish
      ? '<div class="journal-record-card"><div class="jr-art">' + uiFishImage(bestFish, "jr-fish-img", bestFish.name) + '</div><div class="jr-info"><span class="eyebrow">WORLD RECORD · 世界最大单尾纪录</span><strong>' + uiEscape(bestFish.name) + ' <em>' + bestW.toFixed(2) + ' kg</em></strong><p>“' + uiEscape(bestFish.flavor) + '”</p></div></div>'
      : '';

    let html = '<div class="section-intro"><span class="eyebrow">WORLD MASTER JOURNAL · 世界大师手记</span><h1>当前段位：「' + uiEscape(save.rankTitle || "见习钓手") + '」</h1><p>已点亮 ' + unlockedCount + ' / ' + ACHIEVEMENTS.length + ' 枚世界巡回纹章 · 已降伏 ' + bossCaughtCount(save) + ' / 7 条悬赏红鱼 BOSS。</p></div>';
    html += bestHtml;
    html += '<div class="stats-line"><span>📊 累计抛竿 <b>' + t.casts.toLocaleString() + "</b></span>" +
      "<span>成功入护 <b>" + t.catches.toLocaleString() + "</b></span>" +
      "<span>遗憾脱钩 <b>" + t.escapes.toLocaleString() + "</b></span>" +
      "<span>最高连竿 <b>🔥 " + t.maxCombo + "</b></span>" +
      "<span>深水远投 <b>" + t.deepCatches.toLocaleString() + "</b></span>" +
      "<span>累计赏金 <b>🪙 " + t.coinsEarned.toLocaleString() + "</b></span></div>";
    html += '<div class="achlist" style="margin-top:16px">';
    ACHIEVEMENTS.forEach((a, i) => {
      const done = !!save.ach[a.id];
      const medalUri = typeof FishArt !== "undefined" && FishArt.achievementImage ? FishArt.achievementImage(a.id, done) : "";
      const seal = medalUri
        ? '<span class="ach-medal' + (done ? ' done' : '') + '" aria-hidden="true"><img src="' + uiEscape(medalUri) + '" alt="" draggable="false"></span>'
        : '<span class="ach-seal' + (done ? ' done' : '') + '" aria-hidden="true">' + String(i + 1).padStart(2, "0") + '</span>';
      html += '<div class="achrow' + (done ? " done" : "") + '">' + seal +
        '<div class="shopinfo"><div class="shop-title-row"><b>' + uiEscape(a.name) + '</b>' + (done ? '<span class="ach-stamp">已达成</span>' : '') + '</div><span>' + uiEscape(a.desc) + "</span>";
      if (!done && a.prog) {
        const pr = a.prog(save);
        html += '<div class="ach-prog"><div class="ach-progbar"><div class="ach-fill" style="width:' +
          Math.round((pr[0] / pr[1]) * 100) + '%"></div></div><span class="ach-ptxt">' + pr[0] + " / " + pr[1] + "</span></div>";
      }
      html += "</div></div>";
    });
    html += "</div>";
    view.innerHTML = html;
  },

  /* ---------- 页签 ---------- */
  switchTab(name) {
    if (!this.el("view-" + name)) return;
    this.closeSpecimen();
    this.closeWorldModal();
    const previous = document.querySelector(".tab.active")?.dataset.tab || null;
    document.querySelectorAll(".tab").forEach((b) => { b.classList.toggle("active", b.dataset.tab === name); if (b.dataset.tab === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    this.el("view-" + name).classList.add("active");
    if (name === "book") this.renderBook(S);
    if (name === "shop") this.renderShop(S);
    if (name === "ach") this.renderAch(S);
    document.dispatchEvent(new CustomEvent("tabchange", { detail: { tab: name, name, previous } }));
  },
};
