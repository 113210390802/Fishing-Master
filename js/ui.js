"use strict";
/* ===== 目标！钓鱼大师：挑战世界篇 · 界面渲染 (PC + 移动端双端自适应) ===== */

// Build nodes directly: the platform requires TrustedHTML for HTML string sinks.
// Text children stay literal, including saved names and search input.
function uiNode(tag, attributes, ...children) {
  const element = document.createElement(tag);
  return uiFillNode(element, attributes, children);
}
function uiSvg(tag, attributes, ...children) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  return uiFillNode(element, attributes, children);
}
function uiFillNode(element, attributes, children) {
  for (const [name, value] of Object.entries(attributes || {})) {
    if (value !== null && value !== undefined && value !== false) element.setAttribute(name, value === true ? "" : String(value));
  }
  element.append(...children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false));
  return element;
}
function uiFishImage(item, className, alt, options) {
  const opts = options || { width: 520, height: 340 };
  const img = uiNode("img", { class: className, alt, draggable: "false", decoding: "async", loading: /^fish-art\b/.test(className) ? "lazy" : null });
  if (typeof FishArt !== "undefined" && FishArt.bindImage) {
    FishArt.bindImage(img, item, opts);
  } else {
    const src = (typeof FishArt !== "undefined" && FishArt.image(item, opts)) || "";
    if (src) img.setAttribute("src", src);
  }
  return img;
}
function baitById(baitId) {
  return BAITS.find((b) => b.id === baitId) || BAITS[0];
}

// CSSOM assignments work with the platform's ban on inline style attributes.
function uiApplyLayout(root) {
  for (const [attribute, property] of [["data-width-pct", "width"], ["data-left-pct", "left"], ["data-top-pct", "top"]]) {
    root.querySelectorAll("[" + attribute + "]").forEach(el => {
      const value = Number.parseFloat(el.getAttribute(attribute));
      if (Number.isFinite(value)) el.style[property] = Math.max(0, Math.min(100, value)) + "%";
    });
  }
  for (const [attribute, property] of [["data-background", "background"], ["data-color", "color"], ["data-line-color", "--line-color"]]) {
    root.querySelectorAll("[" + attribute + "]").forEach(el => {
      const value = el.getAttribute(attribute);
      if (/^#[a-f0-9]{3,8}$/i.test(value)) el.style.setProperty(property, value);
    });
  }
}

const ui = {
  el(id) { return document.getElementById(id); },
  _coinShown: 0, _coinTarget: 0, _coinRaf: null,
  _resultTimer: null, _weightRaf: null, _resultToken: 0,

  init(save) {
    this.refreshTop(save);
    this.renderLocbar(save);
    this.renderBaitBar(save);
    this.renderWeatherMenu(save);
    this.refreshLetterBadge(save);
    this.setBtn("🎣 按住抛竿");
    this.setTip("按住抛竿，松手抛出");
    this.showWeather("sunny");
    this._bookFilters = { query: "", habitat: "all", rank: "all", owned: "all" };

    const crest = typeof FishArt !== "undefined" && FishArt.crestImage ? FishArt.crestImage() : "";
    if (crest) {
      document.querySelectorAll(".brand-mark, .title-logo").forEach((el) => {
        el.replaceChildren(uiNode("img", { class: "crest-img", src: crest, alt: "", draggable: "false" }));
        el.classList.add("has-crest");
      });
    }
    const trio = ["pirarucu", "coelacanth", "sakura_king"].map((id) => FISHES.find((f) => f.id === id)).filter(Boolean);
    this.el("titleFishPreview").replaceChildren(uiNode("div", { class: "title-triptych" },
      trio.map((f, idx) => uiNode("span", { class: "triptych-item item-" + idx }, uiFishImage(f, "title-fish-art", f.name + "插画")))));

    document.querySelectorAll("[data-scene-menu]").forEach(button => {
      button.addEventListener("click", () => this.toggleSceneMenu(button.dataset.sceneMenu));
    });
    this.el("sceneMenuDismiss").addEventListener("click", () => this.closeSceneMenu());
    document.querySelectorAll("[data-close-scene-menu]").forEach(button => {
      button.addEventListener("click", () => this.closeSceneMenu());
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
      if (this._sceneMenu) {
        if (e.code === "Escape") { e.preventDefault(); this.closeSceneMenu(); return; }
        if (e.code === "Tab") {
          const controls = [...this.el(this._sceneMenu + "Menu").querySelectorAll("button:not(:disabled), select:not(:disabled)")];
          const first = controls[0], last = controls[controls.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
        }
        return;
      }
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

    if (save.totals.casts > 0) {
      this.el("titleStart").textContent = "继续垂钓";
      this.el("titleSaveInfo").textContent =
        "已抛竿 " + save.totals.casts + " 次 · 图鉴 " + bookCount(save) + "/" + (FISHES.length + JUNKS.length);
    }
  },

  /* ---------- HUD ---------- */
  refreshTop(save) {
    this.setCoins(save.coins);
    this.el("coinText").parentElement.title = save.coins.toLocaleString() + " 金币 · " + (save.rankTitle || "见习钓手");
  },

  toggleSceneMenu(name) {
    if (G.state === STATE.RESULT) return;
    if (this._sceneMenu === name) { this.closeSceneMenu(); return; }
    this.closeSceneMenu(false);
    const panel = this.el(name + "Menu"), trigger = document.querySelector('[data-scene-menu="' + name + '"]');
    if (!panel || !trigger) return;
    this._sceneMenu = name;
    this._sceneMenuTrigger = trigger;
    panel.classList.remove("hidden");
    trigger.setAttribute("aria-expanded", "true");
    this.el("sceneMenuDismiss").classList.remove("hidden");
    this.el("sceneWrap").classList.add("menu-open");
    document.dispatchEvent(new CustomEvent("tabchange"));
    panel.querySelector("button:not(:disabled), select:not(:disabled)")?.focus({ preventScroll: true });
  },

  closeSceneMenu(restoreFocus = true) {
    if (!this._sceneMenu) return;
    this.el(this._sceneMenu + "Menu")?.classList.add("hidden");
    this._sceneMenuTrigger?.setAttribute("aria-expanded", "false");
    this.el("sceneMenuDismiss").classList.add("hidden");
    this.el("sceneWrap").classList.remove("menu-open");
    this._sceneMenu = null;
    document.dispatchEvent(new CustomEvent("tabchange"));
    if (restoreFocus) this._sceneMenuTrigger?.focus({ preventScroll: true });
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
    b.title = String(text).replace(/^[🎣⚡]+\s*/u, "").replace(/!!/g, " !");
    b.disabled = !!opts.disabled;
    b.classList.toggle("primary", !!opts.primary);
    document.querySelectorAll("[data-reel-mode]").forEach((button) => { button.disabled = G.state !== STATE.IDLE; });
    this.refreshControlHints();
  },

  refreshControlHints() {
    const state = G.state;
    const notes = {
      idle: ["抛竿", "按住蓄力"], charge: ["松手抛出", "金色区远投"],
      cast: ["抛竿中", "等待落水"], wait: ["收竿", "等待咬钩"],
      retrieve: ["收线中", "正在收回鱼饵"],
      bite: ["提竿！", "现在按下"],
      reel: ["收线", "按住收 · 松手放"],
      result: ["渔获", "正在上岸"],
    };
    const note = notes[state] || notes.idle;
    this.el("actionLabel").textContent = note[0];
    this.el("actionHint").textContent = note[1];
    this.el("actionBtn").setAttribute("aria-label", note.join("，"));
    const wrap = this.el("sceneWrap");
    if (wrap) wrap.dataset.phase = state;
    document.querySelectorAll("[data-scene-menu]").forEach(button => { button.disabled = state === "result"; });
    document.querySelectorAll("#baitBar button").forEach(button => { button.disabled = state !== "idle"; });
    this.el("baitMenuNote").textContent = state === "idle" ? "选择鱼饵，未拥有的可用金币购买。" : "本竿结束后可更换鱼饵。";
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
    t.classList.toggle("tip-hidden", !text);
    clearTimeout(this._tipTimer);
    if (text) this._tipTimer = setTimeout(() => t.classList.add("tip-hidden"), warn ? 4200 : 2600);
  },

  showWeather(w) {
    const chip = this.el("weatherChip");
    const W = WEATHERS[w];
    if (!W) return;
    chip.replaceChildren(
      uiNode("span", { class: "weather-chip-label" }, W.emoji + " " + W.name),
      uiNode("span", { class: "hud-chevron", "aria-hidden": "true" },
        uiSvg("svg", { viewBox: "0 0 24 24" }, uiSvg("path", { d: "m6 9 6 6 6-6" }))));
    chip.title = W.desc + "（点击打开天气切换卡）";
    chip.classList.remove("hidden");
    const nameEl = this.el("currentWeatherName");
    if (nameEl) nameEl.textContent = W.emoji + " " + W.name;
  },

  renderWeatherMenu(save) {
    const wrap = this.el("weatherCardBar");
    if (!wrap || typeof WEATHER_CARDS === "undefined") return;
    wrap.replaceChildren();
    const cards = save.weatherCards || {};
    WEATHER_CARDS.forEach((c) => {
      const count = cards[c.id] || 0;
      const isCur = G.weather === c.id;
      const row = document.createElement("div");
      row.className = "weather-card-row" + (isCur ? " active" : "");
      const info = uiNode("div", { class: "weather-card-info" },
        uiNode("b", null, c.emoji + " " + c.name + (count > 0 ? " ×" + count : "")),
        uiNode("small", null, c.desc));
      const actions = document.createElement("div");
      actions.className = "weather-card-actions";
      if (count > 0) {
        const useBtn = uiNode("button", { type: "button", class: "buy equip-bait" }, "使用");
        useBtn.onclick = () => { if (useWeatherCard(c.id)) this.closeSceneMenu(); };
        actions.appendChild(useBtn);
      }
      const buyBtn = uiNode("button", { type: "button", class: "buy" + (save.coins >= c.price ? "" : " no") }, c.price.toLocaleString() + "💰");
      buyBtn.onclick = () => buyWeatherCard(c.id);
      actions.appendChild(buyBtn);
      row.append(info, actions);
      wrap.appendChild(row);
    });
  },

  updateCombo(c, mult) {
    const b = this.el("comboBadge");
    if (c >= 2) {
      b.classList.remove("hidden");
      b.replaceChildren("🔥 x" + c + " ", uiNode("i", null, "×" + (mult || 1).toFixed(2) + "倍"));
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
      this.el("chargeAmount").replaceChildren(String(Math.round(p * 100)), uiNode("small", null, "% · " + dist + "m"));
    }
    wrap.classList.toggle("deep", p >= DEEP_POWER);
  },

  /* ---------- 鱼力、耐力与张力 ---------- */
  showReel(item, R) {
    const bar = this.el("fightbar");
    bar.classList.remove("hidden");
    bar.classList.toggle("boss-fight", !!item.boss);
    this.el("fightName").textContent = item.name;
    this.el("fightFish").replaceChildren(uiFishImage(item, "fight-fish-art", ""));
    this.el("fightMeta").textContent = R.fishMaxStamina > R.humanMaxStamina
      ? "鱼力超过耐力 · 建议升级鱼竿"
      : (R.hookSite === "tail" ? "尾部挂钩" : R.profile.label) + " · 鱼竿 Lv." + (R.rodLv + 1);
    this.el("fightMeta").classList.toggle("outmatched", R.fishMaxStamina > R.humanMaxStamina);
    this.updateReel(R);
  },

  updateReel(R) {
    const bar = this.el("fightbar");
    const fishStam = Math.max(0, Math.min(1, R.fishStamina));
    const humanStam = Math.max(0, Math.min(1, R.humanStamina));
    const tension = Math.max(0, Math.min(1, R.tension));
    const fishPoints = Math.ceil(fishStam * R.fishMaxStamina);
    const humanPoints = Math.ceil(humanStam * R.humanMaxStamina);
    const tensPct = Math.round(tension * 100);
    const meters = [
      ["fishStam", fishStam, fishPoints, R.fishMaxStamina, fishPoints + " / " + R.fishMaxStamina],
      ["humanStam", humanStam, humanPoints, R.humanMaxStamina, humanPoints + " / " + R.humanMaxStamina],
      ["tension", tension, tensPct, 100, tensPct + "%"],
    ];
    for (const [id, ratio, value, maximum, label] of meters) {
      this.el(id + "Fill").style.width = (ratio * 100).toFixed(2) + "%";
      const amount = this.el(id + "Amount");
      if (amount.textContent !== label) amount.textContent = label;
      const meter = this.el(id + "Meter");
      meter.setAttribute("aria-valuemax", maximum);
      meter.setAttribute("aria-valuenow", value);
      meter.setAttribute("aria-valuetext", label);
    }
    const hint = tension >= 0.75 ? "张力过高 · 松手泄力"
      : humanStam <= 0.22 ? "耐力将尽 · 升级鱼竿可提升上限"
      : !R.winding ? "泄力中 · 按住继续收线"
      : fishStam <= 0.22 ? "鱼快力竭了 · 继续收线"
      : R.surge > 0.35 ? "鱼正在冲刺 · 留意张力"
      : "收线中 · 耗尽鱼力即可钓获";
    const hintEl = this.el("fightHint");
    if (hintEl.textContent !== hint) hintEl.textContent = hint;
    bar.classList.toggle("winding", !!R.winding);
    bar.classList.toggle("near-win", fishStam <= 0.22);
    bar.classList.toggle("high-tension", tension >= 0.75);
    bar.classList.toggle("low-endurance", humanStam <= 0.22);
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
      const isRelic = p.item.rarity === "T";
      const badges = [];
      if (p.item.boss) badges.push(uiNode("span", { class: "badge boss" }, "👑 红鱼 BOSS"));
      if (p.isNew) badges.push(uiNode("span", { class: "badge new" }, isRelic ? "NEW 新遗物" : "NEW 新鱼种"));
      if (p.isRecord) badges.push(uiNode("span", { class: "badge record" }, "🏆 新纪录"));
      if (p.isHuge) badges.push(uiNode("span", { class: "badge huge" }, "♛ 巨型个体"));
      badges.push(uiNode("span", { class: "badge rarity-pill", "data-background": r.color }, r.name));
      // 一行说明：新收录 / 刷新纪录 / 当前个人纪录
      let note = null;
      if (p.isNew) {
        const locId = p.item.loc;
        const tally = !isRelic && locId ? " · " + (LOCATIONS.find(l => l.id === locId)?.short || "") + " " + locFishAll(locId).filter(f => (S.fish[f.id]?.n || 0) > 0).length + "/" + locFishAll(locId).length : "";
        note = uiNode("div", { class: "r-note is-new" }, "图鉴 Nº " + idxNo + " 已解锁" + tally);
      } else if (p.isRecord) {
        note = uiNode("div", { class: "r-note is-record" }, "刷新个人纪录 · 原 " + Number(p.prevMaxW).toFixed(2) + " kg（+" + (p.w - p.prevMaxW).toFixed(2) + "）");
      } else if (p.w && p.prevMaxW) {
        note = uiNode("div", { class: "r-note" }, "个人纪录 " + Number(p.prevMaxW).toFixed(2) + " kg");
      }
      const titleId = "resultTitle";
      card.className = "compact r-" + p.item.rarity + (p.item.rarity === "SSR" || p.item.special === "axe" ? " ssr" : "") + (p.item.boss ? " boss-card" : "") + (p.isNew ? " is-new" : "") + (p.isRecord ? " is-record" : "");
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-modal", "true");
      card.setAttribute("aria-labelledby", titleId);
      card.setAttribute("aria-live", "polite");
      card.setAttribute("tabindex", "-1");
      const art = uiNode("div", { class: "result-art" },
        p.isNew ? uiNode("span", { class: "r-new-ribbon", "aria-hidden": "true" }, "NEW") : null,
        uiFishImage(p.item, "r-fish-art", p.item.name, { width: 600, height: 360 }));
      const gain = uiNode("div", { class: "r-gain" }, "💰 +" + p.gain,
        p.mult && p.mult > 1 ? uiNode("small", { class: "r-combo" }, "🔥×" + Number(p.mult).toFixed(2)) : null);
      card.replaceChildren(
        uiNode("div", { class: "r-title", id: titleId }, p.title), art,
        uiNode("div", { class: "r-name" }, p.item.name),
        uiNode("div", { class: "r-badges" }, badges),
        uiNode("div", { class: "r-stats" },
          p.w ? uiNode("div", { class: "r-weight" }, uiNode("b", { id: "rWeight" }, "0.00"), uiNode("small", null, " kg")) : null,
          gain),
        ...(note ? [note] : []),
        uiNode("button", { id: "resultOk", class: "bigbtn" }, p.btn));
      uiApplyLayout(card);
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
      s.textContent = "💰";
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
    while (w.children.length >= 2) w.firstElementChild.remove();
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
    wrap.replaceChildren();
    const owned = save.ownedBaits || { 0: true };
    const cur = save.curBait ?? save.baitLv ?? 0;
    const current = BAITS[cur] || BAITS[0];
    this.el("currentBaitIcon").textContent = current.emoji;
    this.el("currentBaitLabel").textContent = current.name;
    this.el("currentBaitName").textContent = current.name;
    this.el("baitToggle").title = "鱼饵：" + current.name;
    this.el("baitToggle").setAttribute("aria-label", "切换鱼饵，当前" + current.name);

    BAITS.forEach((b, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isOwned = !!owned[idx] || idx <= (save.baitLv || 0);
      const isActive = isOwned && cur === idx;
      if (isOwned) {
        btn.className = "bait-chip" + (isActive ? " active" : "");
        btn.setAttribute("aria-pressed", String(isActive));
        btn.title = b.name + "（快捷键 " + (idx + 1) + "）：" + b.desc;
        btn.replaceChildren(uiNode("span", { class: "bait-emo" }, b.emoji), uiNode("span", { class: "bait-nm" }, b.name));
        btn.onclick = () => { selectBait(idx); if (G.state === STATE.IDLE) this.closeSceneMenu(); };
      } else {
        const canAfford = save.coins >= b.price;
        btn.className = "bait-chip locked" + (canAfford ? " canbuy" : "");
        btn.title = "点击解锁「" + b.name + "」(" + b.price + " 金币)：" + b.desc;
        btn.replaceChildren(uiNode("span", { class: "bait-emo" }, "🔒"), uiNode("span", { class: "bait-nm" }, b.name), uiNode("b", null, b.price + "💰"));
        btn.onclick = () => {
          if (save.coins >= b.price) { buyBait(idx); if (G.state === STATE.IDLE) this.closeSceneMenu(); }
          else this.toast("购买「" + b.name + "」还差 " + (b.price - save.coins) + " 💰");
        };
      }
      btn.disabled = G.state !== STATE.IDLE;
      const targets = locFishAll(save.curLoc).filter(f=>f.prefBait===b.id);
      btn.title += " · 本水域对口 " + targets.length + " 种，待发现 " + targets.filter(f=>!save.fish[f.id]?.n).length + " 种";
      btn.dataset.bait = String(idx);
      wrap.appendChild(btn);
    });

    const bossChip = this.el("bossClueChip");
    if (bossChip) {
      const boss = FISHES.find((f) => f.loc === save.curLoc && f.boss);
      if (boss) {
        const caught = (save.fish[boss.id]?.n || 0) > 0;
        const fav = baitById(boss.prefBait);
        bossChip.classList.toggle("done", caught);
        bossChip.replaceChildren(caught
          ? uiNode("span", null, "✓ 红鱼【" + boss.name + "】已降伏")
          : uiNode("span", null, "👑 本域红鱼：", uiNode("b", null, boss.name), " · 喜 " + fav.emoji + fav.name));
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
    if (mask.classList.contains("hidden")) this._worldFocus = this._sceneMenuTrigger && this._sceneMenu ? this._sceneMenuTrigger : document.activeElement;
    this.closeSceneMenu(false);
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

    const pins = LOCATIONS.map((loc) => {
      const unlocked = !!save.unlocked[loc.id];
      const active = save.curLoc === loc.id;
      const canBuy = !unlocked && save.coins >= loc.price;
      const totalHere = locFishAll(loc.id).length;
      const gotHere = locFishAll(loc.id).filter((f) => (save.fish[f.id]?.n || 0) > 0).length;
      const thumb = typeof FishArt !== "undefined" && FishArt.locationThumb ? FishArt.locationThumb(loc.id) : "";
      const stateCls = active ? " active" : unlocked ? " unlocked" : canBuy ? " locked canbuy" : " locked";
      return uiNode("button", { type: "button", class: "wmap-pin" + stateCls, "data-wloc": loc.id,
        "data-left-pct": loc.mapX, "data-top-pct": loc.mapY, title: loc.name + "：" + loc.desc },
        uiNode("span", { class: "wmap-pin-ring" }, thumb ? uiNode("img", { src: thumb, alt: "", draggable: "false" }) : loc.emoji),
        uiNode("span", { class: "wmap-pin-tag" },
          uiNode("b", null, loc.flag + " " + (loc.short || loc.name)),
          uiNode("small", null, unlocked ? (active ? "✈️ 当前 · " : "") + gotHere + "/" + totalHere : "🔒 " + loc.price + "💰")));
    });

    const letters = GRANDPA_LETTERS.map((letter, idx) => {
      const loc = LOCATIONS.find((l) => l.id === letter.loc);
      const boss = FISHES.find((f) => f.id === letter.targetId);
      const fav = baitById(boss?.prefBait);
      const caught = (save.fish?.[letter.targetId]?.n || 0) > 0;
      const claimed = !!save.letters?.[letter.id];
      const locUnlocked = !!save.unlocked[letter.loc];
      const highlight = focusLocId === letter.loc ? " focus-letter" : "";

      let actionBtn;
      if (caught && !claimed) {
        actionBtn = uiNode("button", { type: "button", class: "letter-btn claim", "data-claim-letter": letter.id }, "🎁 领取悬赏 +" + letter.reward + "💰 · 授勋「" + letter.title + "」");
      } else if (claimed) {
        actionBtn = uiNode("span", { class: "letter-stamp" }, "✓ 已授勋「" + letter.title + "」");
      } else if (locUnlocked) {
        actionBtn = uiNode("button", { type: "button", class: "letter-btn go", "data-go-loc": letter.loc }, save.curLoc === letter.loc ? "📍 已在此水域 · 去下竿" : "✈️ 飞往" + (loc?.short || "该水域"));
      } else {
        const afford = save.coins >= (loc?.price || 0);
        actionBtn = uiNode("button", { type: "button", class: "letter-btn unlock" + (afford ? " canbuy" : ""), "data-unlock-loc": letter.loc }, "🔒 解锁钓场 (" + (loc?.price || 0) + "💰)");
      }

      return uiNode("article", { class: "letter-card" + (claimed ? " done" : caught ? " ready" : "") + highlight },
        uiNode("div", { class: "letter-boss-art" }, boss ? uiFishImage(boss, "letter-fish-img", boss.name) : null,
          uiNode("span", { class: "letter-bait-tag" }, "喜 " + fav.emoji + " " + fav.name)),
        uiNode("div", { class: "letter-body" },
          uiNode("div", { class: "letter-kicker" },
            uiNode("span", null, "✉️ 信件 0" + (idx + 1) + " · " + (loc ? loc.flag + " " + loc.name : "")),
            uiNode("b", null, "赏金 " + letter.reward + "💰")),
          uiNode("h3", null, letter.subject), uiNode("p", null, letter.clue),
          uiNode("div", { class: "letter-foot" }, uiNode("span", null, "目标红鱼：", uiNode("strong", null, boss?.name || "")), actionBtn)));
    });

    const map = uiSvg("svg", { class: "world-map-svg", viewBox: "0 0 100 56", preserveAspectRatio: "none", "aria-hidden": "true" },
      uiSvg("defs", null, uiSvg("linearGradient", { id: "wmSea", x1: 0, y1: 0, x2: 0, y2: 1 },
        uiSvg("stop", { offset: "0%", "stop-color": "#13363d" }), uiSvg("stop", { offset: "100%", "stop-color": "#0a2026" }))),
      uiSvg("rect", { width: 100, height: 56, fill: "url(#wmSea)" }),
      uiSvg("g", { stroke: "rgba(182,218,204,0.09)", "stroke-width": 0.25 },
        [14, 28, 42].map(y => uiSvg("line", { x1: 0, y1: y, x2: 100, y2: y })),
        [25, 50, 75].map(x => uiSvg("line", { x1: x, y1: 0, x2: x, y2: 56 }))),
      uiSvg("g", { fill: "rgba(148,188,162,0.20)", stroke: "rgba(195,226,198,0.28)", "stroke-width": 0.3 },
        ["M8,10 L26,9 L32,20 L24,29 L15,26 L9,18 Z", "M25,31 L36,33 L35,49 L28,53 L24,42 Z",
          "M43,9 L57,8 L59,19 L46,21 L42,15 Z", "M45,23 L60,24 L62,38 L54,48 L48,43 L45,31 Z",
          "M58,9 L89,10 L92,26 L78,33 L66,29 L60,19 Z", "M77,38 L90,37 L92,46 L80,48 Z"].map(d => uiSvg("path", { d }))),
      uiSvg("polyline", { points: LOCATIONS.map(l => `${l.mapX},${(l.mapY * 0.56).toFixed(1)}`).join(" "),
        fill: "none", stroke: "rgba(245,212,128,0.55)", "stroke-width": 0.55, "stroke-dasharray": "1.4 1.2" }));
    card.replaceChildren(
      uiNode("button", { class: "specimen-close world-close", type: "button", "aria-label": "关闭世界巡回地图" }, "×"),
      uiNode("div", { class: "world-modal-head" },
        uiNode("span", { class: "eyebrow" }, "WORLD FISHING TOUR · 全球巡回航线与爷爷来信"),
        uiNode("h2", { id: "worldModalTitle" }, "世界挑战航线图 ", uiNode("small", null, "当前称号：「" + (save.rankTitle || "见习钓手") + "」"))),
      uiNode("div", { class: "world-map-stage", "aria-label": "七大洲际钓场航线图" }, map, pins),
      uiNode("div", { class: "world-letters-head" },
        uiNode("span", { class: "eyebrow" }, "GRANDPA’S CHALLENGE LETTERS · 爷爷的红鱼悬赏来信"),
        uiNode("span", null, "对口鱼饵 + ≥72% 深水远投，更容易遭遇各洲红鱼 BOSS")),
      uiNode("div", { class: "grandpa-letters-list" }, letters));

    uiApplyLayout(card);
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
          this.toast("解锁「" + loc.name + "」还差 " + (loc.price - S.coins) + " 💰");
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
          this.toast("金币不足，还差 " + (loc.price - S.coins) + " 💰");
        }
      };
    });
  },

  /* ---------- 钓点选择条 ---------- */
  renderLocbar(save) {
    const bar = this.el("locbar");
    bar.replaceChildren();
    const current = LOCATIONS.find((l) => l.id === save.curLoc) || LOCATIONS[0];
    this.el("currentLocation").textContent = current.short || current.name;
    this.el("locationToggle").setAttribute("aria-label", "切换钓场，当前" + current.name);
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
      const thumbNode = thumb ? uiNode("img", { class: "loc-thumb", src: thumb, alt: "", draggable: "false" }) : uiNode("span", { class: "loc-dot", "aria-hidden": "true" });
      const totalHere = locFishAll(loc.id).length;
      const gotHere = locFishAll(loc.id).filter((f) => (save.fish[f.id]?.n || 0) > 0).length;
      const tally = uiNode("small", { class: "loc-tally" + (gotHere === totalHere ? " full" : "") }, (gotHere === totalHere ? "👑 " : "") + gotHere + "/" + totalHere);

      if (save.unlocked[loc.id]) {
        btn.className = "locchip" + (save.curLoc === loc.id ? " active" : "");
        btn.replaceChildren(thumbNode, uiNode("span", null, loc.short || loc.name), tally);
        btn.setAttribute("aria-pressed", String(save.curLoc === loc.id));
        btn.title = loc.name + "：" + loc.desc;
        btn.onclick = () => { switchLoc(loc.id); this.closeSceneMenu(); };
      } else {
        const canBuy = save.coins >= loc.price;
        btn.className = "locchip locked" + (canBuy ? " canbuy" : "");
        btn.title = loc.name + "（解锁需 " + loc.price + " 金币）";
        btn.replaceChildren(thumbNode, uiNode("span", null, "🔒 " + (loc.short || loc.name)), uiNode("b", null, loc.price + "💰"));
        btn.onclick = () => {
          if (save.coins < loc.price) {
            this.toast("金币不足，还差 " + (loc.price - save.coins) + " 💰");
            return;
          }
          unlockLoc(loc.id);
          switchLoc(loc.id);
          this.closeSceneMenu();
        };
      }
      btn.dataset.location = loc.id;
      bar.appendChild(btn);
    });
  },

  /* ---------- 世界图鉴 ---------- */
  renderBook(save) {
    const view = this.el("view-book"), total = FISHES.length + JUNKS.length;
    const got = bookCount(save), pct = Math.round(got / total * 100);
    const f = this._bookFilters || (this._bookFilters = { query: "", habitat: "all", rank: "all", owned: "all" });
    view.replaceChildren(
      uiNode("div", { class: "archive-header" },
        uiNode("div", null, uiNode("h1", null, "世界图鉴"), uiNode("span", null, got + " / " + total + " 已收录 · " + pct + "%")),
        uiNode("button", { type: "button", id: "exportPosterBtn", class: "poster-btn" }, "导出本页图鉴")),
      uiNode("div", { class: "book-toolbar" },
        uiNode("label", { class: "book-search" }, uiNode("span", { "aria-hidden": "true" }, "⌕"),
          uiNode("input", { id: "bookSearch", type: "search", placeholder: "搜索已发现的鱼名、地区或稀有度（如：亚马逊 / SSR / 未发现）…", "aria-label": "搜索鱼类与收藏", value: f.query })),
        uiNode("label", { class: "book-select" }, uiNode("span", null, "稀有度"),
          uiNode("select", { id: "bookRank", "aria-label": "按稀有度筛选" },
            uiNode("option", { value: "all" }, "全部稀有度"), uiNode("option", { value: "BOSS" }, "👑 悬赏红鱼 BOSS"),
            Object.entries(RARITY).map(([id, r]) => uiNode("option", { value: id }, r.name)))),
        uiNode("label", { class: "book-select" }, uiNode("span", null, "收集状态"),
          uiNode("select", { id: "bookOwned", "aria-label": "按收集状态筛选" },
            uiNode("option", { value: "all" }, "所有记录"), uiNode("option", { value: "caught" }, "已收录"), uiNode("option", { value: "missing" }, "待发现 / 未发现")))),
      uiNode("div", { class: "book-habitats", role: "group", "aria-label": "按栖息水域筛选" },
        uiNode("button", { type: "button", "data-habitat": "all" }, "全球水域"),
        LOCATIONS.map(l => uiNode("button", { type: "button", "data-habitat": l.id }, l.flag + " " + (l.short || l.name))),
        uiNode("button", { type: "button", "data-habitat": "junk" }, "远洋遗物")),
      uiNode("div", { id: "bookMilestones", class: "collection-milestones" }),
      uiNode("p", { id: "bookResultCount", class: "book-result-count", role: "status", "aria-live": "polite" }),
      uiNode("div", { id: "bookPager", class: "book-pager" }), uiNode("div", { id: "bookGrid" }));
    uiApplyLayout(view);
    this.el("bookRank").value = f.rank;
    this.el("bookOwned").value = f.owned;
    this.el("exportPosterBtn")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      if (!GameHost.has("files.save")) { this.toast("导出权限未开放"); return; }
      button.disabled = true;
      try {
        const items = this._bookPageItems || [];
        const label = "世界图鉴 · 第 " + ((f.page || 0) + 1) + " 页";
        const uri = typeof FishArt !== "undefined" && FishArt.renderCollectionPoster ? FishArt.renderCollectionPoster(S,items,label) : "";
        if (!uri) return;
        await GameHost.saveImage("钓鱼大师-图鉴-" + (f.habitat || "all") + "-" + ((f.page || 0)+1) + ".png", uri);
        AudioFX.ach?.();
        this.toast("已导出本页 " + items.length + " 项图鉴");
      } catch (error) {
        if (error.code !== "USER_CANCELLED") this.toast("图鉴导出失败，请稍后再试");
      } finally { button.disabled = !(this._bookPageItems?.length); }
    });
    this.el("bookSearch").addEventListener("input", (e) => { f.query = e.target.value; f.page=0; this.renderBookCards(S); });
    this.el("bookRank").addEventListener("change", (e) => { f.rank = e.target.value; f.page=0; this.renderBookCards(S); });
    this.el("bookOwned").addEventListener("change", (e) => { f.owned = e.target.value; f.page=0; this.renderBookCards(S); });
    view.querySelectorAll("[data-habitat]").forEach((b) => b.addEventListener("click", () => { f.habitat = b.dataset.habitat; f.page=0; this.renderBookCards(S); }));
    this.el("bookGrid").addEventListener("click", (e) => { const card = e.target.closest("[data-specimen]"); if (card) this.openSpecimen(card.dataset.specimen); });
    this.renderBookCards(save);
  },

  renderBookCards(save) {
    const f = this._bookFilters, query = f.query.trim().toLocaleLowerCase();
    const items = [...FISHES, ...JUNKS].filter((item) => {
      const state = discoveryState(save, item), owned = state === "caught";
      const loc = LOCATIONS.find((l) => l.id === item.loc);
      // 未收录的条目只能按已公开的信息搜索，避免搜索框提前剧透鱼名和偏好
      let hay = (loc?.name || "全球海域") + " " + (loc?.short || "") + " " + (RARITY[item.rarity]?.name || "") + " " + (state === "caught" ? "已收录" : state === "spotted" ? "待发现" : "未发现");
      if (state !== "unknown") hay += " " + item.name + " " + item.id;
      if (item.boss) hay += " " + baitById(item.prefBait).name;
      if (owned) {
        const favBait = item.prefBait ? baitById(item.prefBait).name : "";
        hay += " " + item.flavor + " " + favBait + " " + (FISH_DEPTH[item.water]?.name || "") + " " + (WEATHERS[item.weather]?.name || "") + " " + (item.rarity==="T" ? "" : fishMotionProfile(item).label);
      }
      hay = hay.toLocaleLowerCase();
      const rankOk = f.rank === "all" || (f.rank === "BOSS" ? !!item.boss : item.rarity === f.rank);
      return (!query || hay.includes(query)) &&
        (f.habitat === "all" || (f.habitat === "junk" ? item.rarity === "T" : item.rarity !== "T" && item.loc === f.habitat)) &&
        rankOk && (f.owned === "all" || (f.owned === "caught" ? owned : !owned));
    }).sort((a,b)=>(a.rarity==="T" ? 7 : LOCATIONS.findIndex(l=>l.id===a.loc)) - (b.rarity==="T" ? 7 : LOCATIONS.findIndex(l=>l.id===b.loc)));
    this._visibleItems = items;
    this.el("view-book").querySelectorAll("[data-habitat]").forEach((b) => { const active = b.dataset.habitat === f.habitat; b.classList.toggle("active", active); b.setAttribute("aria-pressed", String(active)); });
    const pageSize=50, pages=Math.max(1,Math.ceil(items.length/pageSize));
    f.page=Math.max(0,Math.min(pages-1,f.page || 0));
    const pageItems=items.slice(f.page*pageSize,(f.page+1)*pageSize);
    this._bookPageItems=pageItems;
    this.el("bookResultCount").textContent = "共 " + items.length + " 项 · 本页 " + pageItems.length + " 项 · 钓上后逐条解锁图鉴详情";
    this.el("exportPosterBtn").disabled=!items.length;
    this.el("bookPager").replaceChildren(
      uiNode("button", { type: "button", id: "bookPrev", disabled: f.page === 0 }, "← 上一页"),
      uiNode("span", null, (f.page + 1) + " / " + pages),
      uiNode("button", { type: "button", id: "bookNext", disabled: f.page === pages - 1 }, "下一页 →"));
    this.el("bookPrev").onclick=()=>{f.page--;this.renderBookCards(S);};
    this.el("bookNext").onclick=()=>{f.page++;this.renderBookCards(S);};
    this.el("bookPager").hidden=pages===1;
    const milestoneLoc=LOCATIONS.find(l=>l.id===f.habitat) || LOCATIONS.find(l=>l.id===save.curLoc);
    const collected=fishCollectionCount(save,milestoneLoc.id);
    this.el("bookMilestones").hidden=f.habitat==="junk";
    this.el("bookMilestones").replaceChildren(uiNode("span", null, milestoneLoc.short + " · " + collected + "/" + locFishAll(milestoneLoc.id).length), ...COLLECTION_STEPS.map(target=>{
      const claimed=!!save.collectionRewards[collectionMilestoneKey(milestoneLoc.id,target)],ready=collected>=target;
      return uiNode("button", { type: "button", "data-collection-step": target, disabled: claimed || !ready }, target + " 种 · " + (claimed ? "已领取" : (ready ? "领取 " : "") + "💰 " + collectionReward(milestoneLoc.id, target)));
    }));
    this.el("bookMilestones").querySelectorAll('[data-collection-step]').forEach(button=>{button.onclick=()=>{if(claimCollectionReward(milestoneLoc.id,Number(button.dataset.collectionStep)))this.renderBookCards(S);};});
    const sections = [];
    const groups = [
      ...LOCATIONS.map((l) => ({ id: l.id, name: l.flag + " " + l.name, subtitle: l.collectionScope || l.region })),
      { id: "junk", name: "🧭 远洋与水底秘宝遗物", subtitle: "OCEAN RELICS & TREASURES" },
    ];
    groups.forEach((group) => {
      const list = pageItems.filter((item) => group.id === "junk" ? item.rarity === "T" : item.rarity !== "T" && item.loc === group.id);
      if (!list.length) return;
      const owned = list.filter((item) => ((item.rarity === "T" ? save.junk : save.fish)[item.id]?.n || 0) > 0).length;
      const complete = group.id !== "junk" && locFishAll(group.id).every(f=>save.fish[f.id]?.n>0);
      const crown = complete ? uiNode("b", { class: "habitat-crown" }, "👑 赛区制霸") : null;
      sections.push(uiNode("section", { class: "collection-section" },
        uiNode("div", { class: "collection-heading" },
          uiNode("div", null, uiNode("span", { class: "eyebrow" }, group.subtitle), uiNode("h2", null, group.name, crown)),
          uiNode("span", null, owned + " / " + list.length + " 已收录")),
        uiNode("div", { class: "cards" }, list.map(item => this.fishCard(save, item)))));
    });
    if (!sections.length) sections.push(uiNode("div", { class: "book-empty" },
      uiNode("span", { "aria-hidden": "true" }, "⌕"), uiNode("h2", null, "未找到匹配的图鉴记录"),
      uiNode("p", null, "换个关键词，或清除筛选条件查看全部世界名鱼。"),
      uiNode("button", { id: "clearBookFilters", class: "outline-btn", type: "button" }, "清除筛选")));
    this.el("bookGrid").replaceChildren(...sections);
    this.el("clearBookFilters")?.addEventListener("click", () => { this._bookFilters = { query: "", habitat: "all", rank: "all", owned: "all" }; this.renderBook(S); this.el("bookSearch").focus(); });
  },

  fishCard(save, item) {
    const rec = (item.rarity === "T" ? save.junk : save.fish)[item.id];
    const state = discoveryState(save, item), got = state === "caught";
    const all = [...FISHES, ...JUNKS], no = String(all.findIndex((x) => x.id === item.id) + 1).padStart(3, "0");
    const rank = RARITY[item.rarity];
    const rankLabel = item.boss ? "👑 红鱼" : rank.name;
    const stateLabel = got ? "✓ 已收录" : state === "spotted" ? "待发现" : "未发现";
    const name = state === "unknown" ? "？？？" : item.name;
    let meta;
    if (got) meta = "捕获 " + rec.n + " 次" + (rec.maxW ? " · 最重 " + rec.maxW + " kg" : "");
    else if (item.boss) meta = "悬赏目标 · 喜" + baitById(item.prefBait).emoji;
    else if (state === "spotted") meta = "曾经交手 · 钓上后解锁";
    else meta = item.rarity === "T" ? "沉在水底的未知遗物" : "钓上后解锁";
    return uiNode("button", { type: "button", class: "fcard r-" + item.rarity + (item.boss ? " is-boss" : "") + (got ? " collected" : " undiscovered state-" + state),
      "data-specimen": item.id, "aria-label": "查看" + name + "，" + stateLabel.replace("✓ ", "") },
      uiNode("span", { class: "fc-top" }, uiNode("span", { class: "fc-number" }, "Nº " + no),
        uiNode("span", { class: "fc-state" + (got ? " done" : " " + state) }, stateLabel)),
      uiNode("span", { class: "fc-illustration" }, uiFishImage(item, "fish-art" + (got ? "" : " silhouette"), got ? item.name : "未收录的剪影"), uiNode("span", { class: "specimen-rule", "aria-hidden": "true" })),
      uiNode("span", { class: "fc-caption" },
        uiNode("span", null, uiNode("span", { class: "fc-name" }, name),
          uiNode("span", { class: "fc-meta" }, meta)),
        uiNode("span", { class: "fc-rank" + (item.boss ? " boss-rank" : "") }, rankLabel)));
  },
  junkCard(save, item) { return this.fishCard(save, item); },

  openSpecimen(id) {
    const item = [...FISHES, ...JUNKS].find((x) => x.id === id);
    if (!item) return;
    const mask = this.el("specimenMask"), card = this.el("specimenCard");
    if (mask.classList.contains("hidden")) this._specimenFocus = document.activeElement;
    const rec = (item.rarity === "T" ? S.junk : S.fish)[id];
    const state = discoveryState(S, item), got = state === "caught", known = state !== "unknown";
    const loc = LOCATIONS.find((l) => l.id === item.loc);
    const where = loc ? (loc.flag + " " + loc.name) : "全球各处海域";
    const fav = item.prefBait ? baitById(item.prefBait) : null;
    const showFav = got || item.boss;
    const hint = !got && !item.boss
      ? (state === "spotted"
        ? "它曾在「" + (loc?.short || where) + "」和你交过手。升级钓具、换换鱼饵和水层，再试一次吧。"
        : item.rarity === "T" ? "某件遗物沉在世界各处的水底，偶尔会被鱼钩挂上来。"
        : "栖息于「" + (loc?.short || where) + "」。尚未发现，多尝试不同的鱼饵、水层和天气吧。")
      : item.rarity === "T"
      ? "每一件水底秘宝或遗物，都能回收换取巡回资金。"
      : item.boss
        ? "【悬赏红鱼攻略】在「" + (loc?.short || where) + "」换上对口鱼饵「" + (fav ? fav.emoji + fav.name : "") + "」，蓄力 ≥72% 远投金色深水区即可高概率遭遇！"
        : fav
          ? "换上「" + fav.emoji + " " + fav.name + "」，" + FISH_DEPTH[item.water].hint + "；遇到" + WEATHERS[item.weather].name + "天气时更容易找到它。其他条件也可能咬钩。"
          : "在这片水域耐心等待，留意浮漂信号。";
    const index = (this._visibleItems || FISHES).findIndex((x) => x.id === id);
    const list = this._visibleItems || FISHES;
    let scale = null;
    if (got && item.rarity !== "T" && item.wMax > item.wMin) {
      const capMax = +(item.wMax * 1.5).toFixed(2);
      const normPct = Math.round(((item.wMax - item.wMin) / (capMax - item.wMin)) * 100);
      const best = rec?.maxW || 0;
      const markerPct = best > 0 ? Math.max(2, Math.min(98, Math.round(((best - item.wMin) / (capMax - item.wMin)) * 100))) : 0;
      const isKing = best > item.wMax;
      scale = uiNode("div", { class: "weight-ruler", "aria-hidden": "true" },
        uiNode("div", { class: "wr-head" }, uiNode("span", null, "标准体型 (" + item.wMin + "–" + item.wMax + " kg)"),
          uiNode("span", null, best > 0 ? (isKing ? "♛ 巨物王冠 " : "个人纪录 ") + best + " kg" : "捕获后点亮标尺")),
        uiNode("div", { class: "wr-track" },
          uiNode("div", { class: "wr-normal", "data-width-pct": normPct }),
          uiNode("div", { class: "wr-king", "data-left-pct": normPct }),
          best > 0 ? uiNode("i", { class: "wr-pin" + (isKing ? " king" : ""), "data-left-pct": markerPct }) : null));
    }
    const title = known ? item.name : "？？？";
    const flavor = got ? item.flavor : state === "spotted" ? (item.boss ? "爷爷的悬赏信中提到了它。钓上后解锁完整观察笔记。" : "曾在水下与它搏斗，可惜让它逃走了。钓上后解锁完整观察笔记。") : "尚未发现的未知条目。钓上来之后，这一页会自动解锁。";
    card.replaceChildren(
      uiNode("button", { class: "specimen-close", type: "button", "aria-label": "关闭观察笔记" }, "×"),
      uiNode("div", { class: "specimen-art" + (got ? "" : " locked") },
        uiNode("span", { class: "plate-label" }, "WORLD ARCHIVE / " + (known ? item.id.toUpperCase() : "UNKNOWN")),
        uiFishImage(item, "specimen-fish-art" + (got ? "" : " silhouette"), got ? item.name + "精细插画" : "未收录的剪影", { width: 920, height: 580 }),
        uiNode("span", { class: "specimen-art-note" }, got ? "✓ 已收录进世界大师图鉴" : state === "spotted" ? "待发现 · 钓上后点亮插画" : "未发现 · 钓上后点亮插画")),
      uiNode("div", { class: "specimen-content" },
        uiNode("div", { class: "specimen-kicker" }, where,
          uiNode("span", { class: "fc-rank r-" + item.rarity + (item.boss ? " boss-rank" : "") }, item.boss ? "👑 悬赏红鱼 BOSS" : RARITY[item.rarity].name)),
        uiNode("h2", { id: "specimenTitle" }, title), uiNode("p", { class: "specimen-flavor" }, flavor),
        uiNode("div", { class: "specimen-stats" },
          uiNode("div", null, uiNode("span", null, item.rarity === "T" ? "基础回收" : "参考体重"),
            uiNode("b", null, !got ? "？？？" : item.rarity === "T" ? item.recycle + " 金币" : [item.wMin + "–" + item.wMax + " ", uiNode("small", null, "kg")])),
          uiNode("div", null, uiNode("span", null, "喜爱对口鱼饵"), uiNode("b", null, !showFav ? "？？？" : fav ? fav.emoji + " " + fav.name : "任意鱼饵")),
          uiNode("div", null, uiNode("span", null, "捕获次数"), uiNode("b", null, got ? [rec.n + " ", uiNode("small", null, "次")] : state === "spotted" ? "待发现" : "未发现")),
          uiNode("div", null, uiNode("span", null, "个人最重纪录"), uiNode("b", null, rec?.maxW ? [rec.maxW + " ", uiNode("small", null, "kg")] : "—"))),
        item.rarity === "T" || !got ? null : uiNode("p", { class: "specimen-ecology" }, FISH_DEPTH[item.water].name + " · " + WEATHERS[item.weather].name + " · " + fishMotionProfile(item).label),
        scale, uiNode("p", { class: "specimen-hint" }, uiNode("span", { "aria-hidden": "true" }, "↗"), hint),
        uiNode("div", { class: "specimen-actions" },
          uiNode("button", { class: "outline-btn", type: "button", id: "specimenPrev", disabled: list.length < 2 }, "← 上一页"),
          uiNode("span", null, (index + 1) + " / " + list.length),
          uiNode("button", { class: "outline-btn", type: "button", id: "specimenNext", disabled: list.length < 2 }, "下一页 →"))));
    uiApplyLayout(card);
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
    view.replaceChildren(
      uiNode("div", { class: "section-intro" },
        uiNode("span", { class: "eyebrow" }, "WORLD TACKLE SHOP · 世界钓具名铺"),
        uiNode("h1", null, "升级鱼竿，挑战更大的鱼。"), uiNode("p", null, "鱼竿提高每次搏鱼的耐力上限，鱼线增强抗拉能力。")),
      uiNode("div", { class: "shop-columns" },
        uiNode("section", null, uiNode("h2", { class: "sec-title" }, "01 ", uiNode("span", null, "世界名竿 · 提升耐力上限")),
          uiNode("div", { class: "shoplist" }, RODS.map((r, i) => this.shopRodRow(save, i, r)))),
        uiNode("section", null, uiNode("h2", { class: "sec-title" }, "02 ", uiNode("span", null, "世界鱼饵 · 按鱼种与水域挑选")),
          uiNode("div", { class: "shoplist" }, BAITS.map((b, i) => this.shopBaitRow(save, i, b)))),
        uiNode("section", { class: "shop-line-section" }, uiNode("h2", { class: "sec-title" }, "03 ", uiNode("span", null, "钓线 · 强化抗拉与大鱼周旋能力")),
          uiNode("div", { class: "line-list" }, LINES.map((line, i) => this.shopLineRow(save, i, line)))),
        typeof WEATHER_CARDS !== "undefined" ? uiNode("section", { class: "shop-line-section" },
          uiNode("h2", { class: "sec-title" }, "04 ", uiNode("span", null, "一次性天气切换卡 · 立即改写水域天象")),
          uiNode("div", { class: "line-list" }, WEATHER_CARDS.map((card) => this.shopWeatherCardRow(save, card)))) : null,
        typeof SKINS !== "undefined" ? uiNode("section", { class: "shop-skin-section" },
          uiNode("h2", { class: "sec-title" }, "05 ", uiNode("span", null, "外观工坊 · 传奇钓具箱 / 鱼竿 / 运动手套 / 浮漂")),
          typeof openSkinCase === "function" ? this.renderCasePanel(save) : null,
          uiNode("div", { class: "book-habitats skin-tabs", role: "group", "aria-label": "外观分类" },
            [["rod", "🎣 鱼竿涂装"], ["glove", "🧤 手套皮肤"], ["float", "🎈 浮漂外观"]].map(([slot, label]) => {
              const active = (this._skinSlot || "rod") === slot;
              return uiNode("button", { type: "button", class: active ? "active" : "", "data-skin-tab": slot, "aria-pressed": String(active) }, label);
            })),
          uiNode("div", { class: "skin-list" }, (SKINS[this._skinSlot || "rod"] || []).map((sk) => this.shopSkinRow(save, this._skinSlot || "rod", sk)))) : null),
      uiNode("p", { class: "shop-note" }, "不同水域栖息着不同鱼类；准备合适的钓竿和鱼线，再换上目标鱼偏爱的鱼饵。外观工坊支持自由混搭与金币开箱，抽出更低磨损或暗金计数会自动升级保留，多余皮肤折算返还金币。"));
    view.querySelectorAll("[data-skin-tab]").forEach((btn) => {
      btn.onclick = () => { this._skinSlot = btn.dataset.skinTab; this.renderShop(S); };
    });
    view.querySelectorAll("[data-case-open]").forEach((btn) => {
      btn.onclick = () => this.triggerCaseOpen(Number(btn.dataset.caseOpen) || 1);
    });
    uiApplyLayout(view);
  },

  renderCasePanel(save) {
    const can1 = save.coins >= CASE_PRICE_SINGLE;
    const can10 = save.coins >= CASE_PRICE_TEN;
    const opened = save.totals?.casesOpened || 0;
    const resultNode = this._caseResultNode || null;
    return uiNode("div", { class: "case-panel" },
      uiNode("div", { class: "case-head" },
        uiNode("div", { class: "case-title-wrap" },
          uiNode("b", { class: "case-title" }, "🎁 传奇钓具箱 · 宝石鱼竿 & 运动手套"),
          uiNode("span", { class: "case-odds" }, "★金 2.8% · 隐秘红 6.2% · 保密粉 13% · 受限紫 26% · 军规蓝 52%（十连保底粉+ · 已开 " + opened + " 箱）")),
        uiNode("div", { class: "case-actions" },
          uiNode("button", { type: "button", class: "buy case-btn" + (can1 ? "" : " no"), "data-case-open": "1" }, "单抽 " + CASE_PRICE_SINGLE.toLocaleString() + " 💰"),
          uiNode("button", { type: "button", class: "buy case-btn case-btn-ten" + (can10 ? "" : " no"), "data-case-open": "10" }, "十连 " + CASE_PRICE_TEN.toLocaleString() + " 💰"))),
      resultNode);
  },

  makeDropCard(drop, compact) {
    const tierObj = SKIN_TIERS[drop.tier] || SKIN_TIERS.blue;
    const wi = wearInfo(drop.meta?.wear);
    const slotLabel = drop.slot === "rod" ? "鱼竿" : drop.slot === "glove" ? "手套" : "浮漂";
    const statusText = drop.status === "new" ? "NEW 新收藏" : drop.status === "upgraded" ? ("▲ 品相升级 +" + drop.refund.toLocaleString() + "💰") : ("重复返还 +" + drop.refund.toLocaleString() + "💰");
    const tags = [
      uiNode("span", { class: "drop-wear", "data-color": wi.color }, wi.name + " " + wi.value.toFixed(4)),
    ];
    if (drop.meta?.statTrak) tags.push(uiNode("span", { class: "badge-st" }, "StatTrak™"));
    if (drop.meta?.blueGem) tags.push(uiNode("span", { class: "badge-bluegem" }, "💎 蓝顶 #" + drop.meta.seed));
    else if (drop.meta?.seed) tags.push(uiNode("span", { class: "badge-seed" }, "#" + drop.meta.seed));
    if (drop.meta?.fadePct) tags.push(uiNode("span", { class: "badge-fade" }, "渐变 " + drop.meta.fadePct + "%"));
    return uiNode("div", { class: "case-drop tier-" + drop.tier + (compact ? " compact" : "") },
      uiNode("div", { class: "drop-top" },
        uiNode("span", { class: "drop-tier", "data-color": tierObj.color }, tierObj.name),
        uiNode("span", { class: "drop-slot" }, slotLabel)),
      uiNode("div", { class: "drop-mid" },
        uiNode("div", { class: "skin-swatch sm", "aria-hidden": "true" },
          uiNode("i", { class: "sw-main", "data-background": drop.skin.swatch }),
          uiNode("i", { class: "sw-accent", "data-background": drop.skin.accent })),
        uiNode("b", null, drop.skin.name)),
      uiNode("div", { class: "drop-tags" }, tags),
      uiNode("div", { class: "drop-foot" },
        uiNode("span", { class: "drop-status " + drop.status }, statusText),
        uiNode("button", { type: "button", class: "buy equip-bait drop-equip", "data-type": "skin", "data-slot": drop.slot, "data-skin": drop.skin.id }, "穿戴")));
  },

  triggerCaseOpen(count) {
    if (this._caseRolling) return;
    const res = openSkinCase(count);
    if (!res || !res.drops?.length) return;
    const drops = res.drops;
    const hasGold = drops.some((d) => d.tier === "gold");
    const hasRed = drops.some((d) => d.tier === "red");
    if (count === 10 || this.reducedMotion) {
      if (hasGold || hasRed) AudioFX.ach?.();
      else AudioFX.click?.();
      this._caseResultNode = uiNode("div", { class: "case-result-box" },
        uiNode("div", { class: "case-grid" + (count === 1 ? " single" : "") }, drops.map((d) => this.makeDropCard(d, count === 10))));
      this.renderShop(S);
      if (hasGold) this.toast("★ 出金了！恭喜开出极其罕见外观！");
      return;
    }
    // 单抽 CS:GO 横向滚动转盘动画
    this._caseRolling = true;
    const win = drops[0];
    const byTier = casePoolByTier();
    const stripItems = [];
    const winIdx = 22;
    for (let i = 0; i < 28; i++) {
      if (i === winIdx) {
        stripItems.push({ skin: win.skin, tier: win.tier });
      } else {
        const fake = rollSingleCaseItem(byTier, false);
        stripItems.push({ skin: fake.skin, tier: fake.tier });
      }
    }
    const track = uiNode("div", { class: "case-roller-track" },
      stripItems.map((it) => uiNode("div", { class: "roller-cell tier-" + it.tier },
        uiNode("div", { class: "skin-swatch sm", "aria-hidden": "true" },
          uiNode("i", { class: "sw-main", "data-background": it.skin.swatch }),
          uiNode("i", { class: "sw-accent", "data-background": it.skin.accent })),
        uiNode("span", null, it.skin.name))));
    this._caseResultNode = uiNode("div", { class: "case-result-box" },
      uiNode("div", { class: "case-roller" },
        uiNode("div", { class: "case-roller-pin", "aria-hidden": "true" }),
        track));
    this.renderShop(S);
    requestAnimationFrame(() => {
      const liveTrack = document.querySelector(".case-roller-track");
      const roller = document.querySelector(".case-roller");
      if (!liveTrack || !roller) { this._caseRolling = false; return; }
      const cellW = 128;
      const jitter = (Math.random() - 0.5) * 44;
      const targetX = winIdx * cellW + cellW / 2 - roller.clientWidth / 2 + jitter;
      liveTrack.style.transform = "translateX(0px)";
      void liveTrack.offsetWidth;
      liveTrack.style.transition = "transform 2.6s cubic-bezier(0.12, 0.85, 0.18, 1)";
      liveTrack.style.transform = `translateX(${-Math.max(0, targetX)}px)`;
      AudioFX.click?.();
      setTimeout(() => {
        this._caseRolling = false;
        if (win.tier === "gold" || win.tier === "red") AudioFX.ach?.();
        else AudioFX.click?.();
        this._caseResultNode = uiNode("div", { class: "case-result-box" },
          uiNode("div", { class: "case-grid single" }, [this.makeDropCard(win, false)]));
        this.renderShop(S);
        if (win.tier === "gold") this.toast("★ 出金了！恭喜开出「" + win.skin.name + "」！");
      }, 2750);
    });
  },

  shopSkinRow(save, slot, sk) {
    const owned = !!(save.ownedSkins?.[slot]?.[sk.id] || sk.id === "default");
    const active = (save.curSkin?.[slot] || "default") === sk.id;
    const tierObj = SKIN_TIERS[sk.tier || "blue"] || SKIN_TIERS.blue;
    const meta = save.skinMeta?.[slot]?.[sk.id] || null;
    let btn;
    if (active) {
      btn = uiNode("span", { class: "tag equipped" }, "✔ 穿戴中");
    } else if (owned) {
      btn = uiNode("button", { type: "button", class: "buy equip-bait", "data-type": "skin", "data-slot": slot, "data-skin": sk.id }, "换上此款");
    } else if (sk.crateOnly) {
      btn = uiNode("span", { class: "tag crate-only" }, "🎁 钓具箱限定");
    } else {
      const afford = save.coins >= sk.price;
      btn = uiNode("button", { type: "button", class: "buy" + (afford ? "" : " no"), "data-type": "skin", "data-slot": slot, "data-skin": sk.id }, sk.price.toLocaleString() + " 💰 购买");
    }
    let metaNode = null;
    if (owned && sk.id !== "default") {
      const wi = wearInfo(meta?.wear);
      const fxScale = typeof wearFxScale === "function" ? wearFxScale(wi.value) : (wi.value >= 0.38 ? 0 : 1);
      const fxLabel = fxScale >= 0.95 ? "✨ 满配特效" : fxScale >= 0.65 ? "✨ 精致特效" : fxScale > 0 ? "✨ 微光特效" : "无特效";
      const badges = [
        uiNode("span", { class: "wear-text", "data-color": wi.color }, wi.name + " " + wi.value.toFixed(4)),
        uiNode("span", { class: "badge-seed", "data-color": fxScale > 0 ? wi.color : "#8c989c" }, fxLabel),
      ];
      if (meta?.statTrak) badges.push(uiNode("span", { class: "badge-st" }, "StatTrak™ · 钓获 " + (meta.catches || 0)));
      if (meta?.blueGem) badges.push(uiNode("span", { class: "badge-bluegem" }, "💎 蓝顶 #" + meta.seed));
      else if (meta?.seed) badges.push(uiNode("span", { class: "badge-seed" }, "模板 #" + meta.seed));
      if (meta?.fadePct) badges.push(uiNode("span", { class: "badge-fade" }, "渐变 " + meta.fadePct + "%"));
      const bar = uiNode("div", { class: "wear-bar", "aria-hidden": "true" },
        uiNode("i", { class: "wear-pin", "data-left-pct": (wi.value * 100).toFixed(2) }));
      metaNode = uiNode("div", { class: "skin-wear-wrap" }, uiNode("div", { class: "skin-wear-meta" }, badges), bar);
    }
    return uiNode("div", { class: "shoprow skin-row skin-tier-" + (sk.tier || "blue") + (active ? " cur" : "") },
      uiNode("div", { class: "skin-swatch", "aria-hidden": "true" },
        uiNode("i", { class: "sw-main", "data-background": sk.swatch }),
        uiNode("i", { class: "sw-accent", "data-background": sk.accent })),
      uiNode("div", { class: "shopinfo" },
        uiNode("div", { class: "shop-title-row" },
          uiNode("b", null, sk.name),
          uiNode("span", { class: "equip-tier", "data-color": tierObj.color }, sk.id === "default" ? "默认" : tierObj.name)),
        metaNode,
        uiNode("span", null, sk.desc)),
      btn);
  },

  shopRodRow(save, idx, r) {
    let state, btn;
    if (idx < save.rodLv) { state = "owned"; btn = uiNode("span", { class: "tag owned" }, "已收藏"); }
    else if (idx === save.rodLv) { state = "equipped"; btn = uiNode("span", { class: "tag equipped" }, "✔ 装备中"); }
    else if (idx === save.rodLv + 1) {
      state = "buyable";
      const afford = save.coins >= r.price;
      btn = uiNode("button", { type: "button", class: "buy" + (afford ? "" : " no"), "data-type": "rod", "data-idx": idx }, r.price + " 💰 升级");
    } else { state = "far"; btn = uiNode("span", { class: "tag far" }, "🔒 需先升上一级"); }
    const eqSrc = typeof FishArt !== "undefined" && FishArt.equipmentImage ? FishArt.equipmentImage("rod", idx) : "";
    const icon = eqSrc ? uiNode("img", { class: "equipment-img", src: eqSrc, alt: r.name, draggable: "false" }) : null;
    return uiNode("div", { class: "shoprow tier-" + idx + (state === "equipped" ? " cur" : "") }, uiNode("div", { class: "equipment-art" }, icon),
      uiNode("div", { class: "shopinfo" },
        uiNode("div", { class: "shop-title-row" }, uiNode("b", null, r.name), uiNode("span", { class: "equip-tier" }, "LV." + (idx + 1))),
        uiNode("div", { class: "rod-endurance" }, uiNode("strong", null, "耐力 " + r.endurance),
          uiNode("small", null, idx > save.rodLv ? "+" + (r.endurance - RODS[save.rodLv].endurance) + " 耐力" : "每次搏鱼补满")),
        uiNode("span", null, r.desc)), btn);
  },

  shopBaitRow(save, idx, b) {
    const owned = !!(save.ownedBaits?.[idx] || idx <= (save.baitLv || 0));
    const cur = (save.curBait ?? save.baitLv ?? 0) === idx;
    const rerollCost = Math.max(200, Math.round(b.price * 0.5));
    let actionNode;
    if (owned && cur) {
      actionNode = uiNode("div", { class: "bait-actions" },
        uiNode("span", { class: "tag equipped" }, "✔ 挂钩中"),
        uiNode("button", { type: "button", class: "buy" + (save.coins >= rerollCost ? "" : " no"), "data-type": "bait-reroll", "data-idx": idx, title: "重刷鱼饵品相，保留更低磨损" }, rerollCost + " 💰 刷品相"));
    } else if (owned) {
      actionNode = uiNode("div", { class: "bait-actions" },
        uiNode("button", { type: "button", class: "buy equip-bait", "data-type": "bait", "data-idx": idx }, "换上此饵"),
        uiNode("button", { type: "button", class: "buy" + (save.coins >= rerollCost ? "" : " no"), "data-type": "bait-reroll", "data-idx": idx, title: "重刷鱼饵品相，保留更低磨损" }, rerollCost + " 💰 刷品相"));
    } else {
      const afford = save.coins >= b.price;
      actionNode = uiNode("button", { type: "button", class: "buy" + (afford ? "" : " no"), "data-type": "bait", "data-idx": idx }, b.price + " 💰 解锁");
    }
    let metaNode = null;
    if (owned) {
      const wi = wearInfo(save.baitMeta?.[b.id]?.wear);
      const fxScale = typeof wearFxScale === "function" ? wearFxScale(wi.value) : (wi.value >= 0.38 ? 0 : 1);
      const fxLabel = fxScale >= 0.95 ? "✨ 满配特效" : fxScale >= 0.65 ? "✨ 精致特效" : fxScale > 0 ? "✨ 微光特效" : "无特效";
      const badges = [
        uiNode("span", { class: "wear-text", "data-color": wi.color }, wi.name + " " + wi.value.toFixed(4)),
        uiNode("span", { class: "badge-seed", "data-color": fxScale > 0 ? wi.color : "#8c989c" }, fxLabel),
      ];
      const bar = uiNode("div", { class: "wear-bar", "aria-hidden": "true" },
        uiNode("i", { class: "wear-pin", "data-left-pct": (wi.value * 100).toFixed(2) }));
      metaNode = uiNode("div", { class: "skin-wear-wrap" }, uiNode("div", { class: "skin-wear-meta" }, badges), bar);
    }
    const eqSrc = typeof FishArt !== "undefined" && FishArt.equipmentImage ? FishArt.equipmentImage("bait", idx) : "";
    const icon = eqSrc ? uiNode("img", { class: "equipment-img", src: eqSrc, alt: b.name, draggable: "false" }) : null;
    return uiNode("div", { class: "shoprow tier-" + idx + (cur ? " cur" : "") }, uiNode("div", { class: "equipment-art" }, icon),
      uiNode("div", { class: "shopinfo" }, uiNode("div", { class: "shop-title-row" },
        uiNode("b", null, b.emoji + " " + b.name), uiNode("span", { class: "equip-tier" }, "快捷键 " + (idx + 1))),
        metaNode,
        uiNode("span", null, b.desc)), actionNode);
  },

  shopWeatherCardRow(save, card) {
    const count = save.weatherCards?.[card.id] || 0;
    const isCur = G.weather === card.id;
    const afford = save.coins >= card.price;
    const actions = uiNode("div", { class: "bait-actions" },
      count > 0 ? uiNode("button", { type: "button", class: "buy equip-bait", "data-type": "weather-use", "data-weather": card.id }, "立即使用 (×" + count + ")") : null,
      uiNode("button", { type: "button", class: "buy" + (afford ? "" : " no"), "data-type": "weather-buy", "data-weather": card.id }, card.price.toLocaleString() + " 💰 购买"));
    return uiNode("div", { class: "shoprow weather-shop-row" + (isCur ? " cur" : "") },
      uiNode("div", { class: "weather-card-ico", "aria-hidden": "true" }, card.emoji),
      uiNode("div", { class: "shopinfo" },
        uiNode("div", { class: "shop-title-row" },
          uiNode("b", null, card.name),
          uiNode("span", { class: "equip-tier" }, count > 0 ? "持有 " + count + " 张" : "一次性消耗")),
        uiNode("span", null, card.desc)),
      actions);
  },

  shopLineRow(save, idx, line) {
    const current = save.lineLv || 0;
    let btn, state;
    if (idx < current) { state = "owned"; btn = uiNode("span", { class: "tag owned" }, "已收藏"); }
    else if (idx === current) { state = "equipped"; btn = uiNode("span", { class: "tag equipped" }, "✔ 使用中"); }
    else if (idx === current + 1) {
      state = "buyable";
      const afford = save.coins >= line.price;
      btn = uiNode("button", { type: "button", class: "buy" + (afford ? "" : " no"), "data-type": "line", "data-idx": idx }, line.price + " 💰 升级");
    } else { state = "far"; btn = uiNode("span", { class: "tag far" }, "🔒 需先升上一级"); }
    const colors = ["#d8e8dc", "#91d8cf", "#e6c877", "#8bd5dc", "#efbb6f"];
    return uiNode("div", { class: "shoprow line-row tier-" + idx + (state === "equipped" ? " cur" : "") },
      uiNode("div", { class: "line-swatch", "data-line-color": colors[idx], "aria-hidden": "true" }, uiNode("i"), uiNode("i"), uiNode("i")),
      uiNode("div", { class: "shopinfo" }, uiNode("div", { class: "shop-title-row" },
        uiNode("b", null, line.name), uiNode("span", { class: "equip-tier" }, "强度 " + line.breakRes.toFixed(2) + "×")),
        uiNode("span", null, line.desc)), btn);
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
    const best = bestFish ? uiNode("div", { class: "journal-record-card" },
      uiNode("div", { class: "jr-art" }, uiFishImage(bestFish, "jr-fish-img", bestFish.name)),
      uiNode("div", { class: "jr-info" }, uiNode("span", { class: "eyebrow" }, "WORLD RECORD · 世界最大单尾纪录"),
        uiNode("strong", null, bestFish.name + " ", uiNode("em", null, bestW.toFixed(2) + " kg")), uiNode("p", null, "“" + bestFish.flavor + "”"))) : null;
    const rows = ACHIEVEMENTS.map((a, i) => {
      const done = !!save.ach[a.id];
      const medalUri = typeof FishArt !== "undefined" && FishArt.achievementImage ? FishArt.achievementImage(a.id, done) : "";
      const seal = medalUri
        ? uiNode("span", { class: "ach-medal" + (done ? " done" : ""), "aria-hidden": "true" }, uiNode("img", { src: medalUri, alt: "", draggable: "false" }))
        : uiNode("span", { class: "ach-seal" + (done ? " done" : ""), "aria-hidden": "true" }, String(i + 1).padStart(2, "0"));
      let progress = null;
      if (!done && a.prog) {
        const pr = a.prog(save);
        progress = uiNode("div", { class: "ach-prog" },
          uiNode("div", { class: "ach-progbar" }, uiNode("div", { class: "ach-fill", "data-width-pct": Math.round((pr[0] / pr[1]) * 100) })),
          uiNode("span", { class: "ach-ptxt" }, pr[0] + " / " + pr[1]));
      }
      return uiNode("div", { class: "achrow" + (done ? " done" : "") }, seal,
        uiNode("div", { class: "shopinfo" }, uiNode("div", { class: "shop-title-row" },
          uiNode("b", null, a.name), done ? uiNode("span", { class: "ach-stamp" }, "已达成") : null),
          uiNode("span", null, a.desc), progress));
    });
    view.replaceChildren(
      uiNode("div", { class: "section-intro" }, uiNode("span", { class: "eyebrow" }, "WORLD MASTER JOURNAL · 世界大师手记"),
        uiNode("h1", null, "当前段位：「" + (save.rankTitle || "见习钓手") + "」"),
        uiNode("p", null, "已点亮 " + unlockedCount + " / " + ACHIEVEMENTS.length + " 枚世界巡回纹章 · 已降伏 " + bossCaughtCount(save) + " / 7 条悬赏红鱼 BOSS。")),
      ...(best ? [best] : []),
      uiNode("div", { class: "stats-line" }, [
        ["📊 累计抛竿 ", t.casts.toLocaleString()], ["成功入护 ", t.catches.toLocaleString()],
        ["遗憾脱钩 ", t.escapes.toLocaleString()], ["最高连竿 ", "🔥 " + t.maxCombo],
        ["深水远投 ", t.deepCatches.toLocaleString()], ["累计赏金 ", "💰 " + t.coinsEarned.toLocaleString()],
      ].map(([label, value]) => uiNode("span", null, label, uiNode("b", null, value)))),
      uiNode("div", { class: "achlist" }, rows));
    uiApplyLayout(view);
  },

  /* ---------- 最大红鱼排行榜与云存档 ---------- */
  updateRankSyncBadge(st) {
    const el = this.el("rankSyncBadge");
    if (el && st) el.textContent = st.message || "本地存档";
    const btn = this.el("rankSyncBtn");
    if (btn && st) btn.disabled = !GameHost.cloud?.canSync || st.state === "syncing";
  },

  renderRank(save) {
    const view = this.el("view-rank");
    if (!view) return;
    const bosses = FISHES.filter((f) => f.boss);
    const activeBoss = this._rankBoss || "all";
    const user = typeof GameHost !== "undefined" ? GameHost.user : null;
    const cloud = typeof GameHost !== "undefined" ? GameHost.cloud : null;

    // 个人红鱼最佳纪录（无论离线或在线都可见）
    let myBestFish = null, myBestW = 0, myBestN = 0;
    const pool = activeBoss === "all" ? bosses : bosses.filter((b) => b.id === activeBoss);
    pool.forEach((b) => {
      const rec = save.fish?.[b.id];
      if (rec && rec.n > 0 && (rec.maxW || 0) > myBestW) {
        myBestW = rec.maxW; myBestFish = b; myBestN = rec.n;
      }
    });

    const userPill = user
      ? uiNode("span", { class: "rank-user-pill" }, "👤 " + (user.name || user.username || "论坛钓手"))
      : uiNode("span", { class: "rank-user-pill guest" }, cloud?.enabled ? "访客模式（登录后上榜并开启云存档）" : "单机本地模式");

    const myCard = uiNode("div", { class: "rank-my-card" },
      uiNode("div", { class: "rank-my-art" },
        myBestFish ? uiFishImage(myBestFish, "rank-boss-img", myBestFish.name) : uiNode("span", { class: "rank-empty-ico", "aria-hidden": "true" }, "👑")),
      uiNode("div", { class: "rank-my-info" },
        uiNode("span", { class: "eyebrow" }, activeBoss === "all" ? "MY BIGGEST RED BOSS · 我的最大红鱼" : "MY RECORD · 本项个人纪录"),
        myBestFish
          ? uiNode("strong", null, myBestFish.name + " ", uiNode("em", null, myBestW.toFixed(2) + " kg"))
          : uiNode("strong", { class: "muted" }, "尚未钓获该项红鱼 BOSS"),
        uiNode("span", { id: "rankMyMeta", class: "rank-my-meta" },
          myBestFish ? "捕获 " + myBestN + " 次 · 降伏红鱼 " + bossCaughtCount(save) + " / " + bosses.length : "换上对口鱼饵并 ≥72% 深水远投即可挑战红鱼 BOSS")));

    view.replaceChildren(
      uiNode("div", { class: "archive-header rank-header" },
        uiNode("div", null,
          uiNode("h1", null, "👑 最大红鱼排行榜"),
          uiNode("div", { class: "rank-subrow" },
            userPill,
            uiNode("span", { id: "rankSyncBadge", class: "rank-sync-pill" }, cloud?.status?.message || "本地存档"))),
        uiNode("div", { class: "rank-actions" },
          cloud?.canSync ? uiNode("button", { type: "button", id: "rankSyncBtn", class: "outline-btn" }, "☁️ 同步存档") : null,
          cloud?.enabled ? uiNode("button", { type: "button", id: "rankRefreshBtn", class: "poster-btn" }, "刷新榜单") : null)),
      uiNode("div", { class: "book-habitats rank-filters", role: "group", "aria-label": "按红鱼筛选排行" },
        uiNode("button", { type: "button", class: activeBoss === "all" ? "active" : "", "data-rank-boss": "all", "aria-pressed": String(activeBoss === "all") }, "👑 全部红鱼"),
        bosses.map((b) => uiNode("button", { type: "button", class: activeBoss === b.id ? "active" : "", "data-rank-boss": b.id, "aria-pressed": String(activeBoss === b.id) }, b.name))),
      myCard,
      uiNode("div", { id: "rankBoardBody", class: "rank-board" }));

    view.querySelectorAll("[data-rank-boss]").forEach((btn) => {
      btn.onclick = () => {
        this._rankBoss = btn.dataset.rankBoss;
        this.renderRank(S);
      };
    });
    this.el("rankSyncBtn")?.addEventListener("click", async () => {
      if (typeof window.syncCloudSave === "function") {
        await window.syncCloudSave(true);
        this.loadRankBoard(S, this._rankBoss || "all");
      }
    });
    this.el("rankRefreshBtn")?.addEventListener("click", () => this.loadRankBoard(S, this._rankBoss || "all"));
    this.loadRankBoard(save, activeBoss);
  },

  async loadRankBoard(save, bossId) {
    const body = this.el("rankBoardBody");
    if (!body) return;
    const cloud = typeof GameHost !== "undefined" ? GameHost.cloud : null;
    const bosses = FISHES.filter((f) => f.boss);

    if (!cloud?.enabled) {
      // 离线 / 单机模式：展示本地 7 大红鱼纪录墙
      const rows = bosses.map((b) => {
        const rec = save.fish?.[b.id];
        const got = !!(rec && rec.n > 0);
        const loc = LOCATIONS.find((l) => l.id === b.loc);
        return uiNode("div", { class: "rank-row local-row" + (got ? " is-me" : " is-locked") },
          uiNode("span", { class: "rank-pos" }, loc?.flag || "👑"),
          uiNode("div", { class: "rank-fish-cell" },
            uiFishImage(b, "rank-row-fish" + (got ? "" : " silhouette"), got ? b.name : "未捕获红鱼"),
            uiNode("div", null, uiNode("b", null, b.name), uiNode("small", null, loc ? loc.short : ""))),
          uiNode("div", { class: "rank-weight" }, got ? rec.maxW.toFixed(2) + " kg" : "待降伏"));
      });
      body.replaceChildren(
        uiNode("p", { class: "rank-note" }, "当前为离线/本地模式，仅展示你的本机红鱼纪录。部署云端接口并在 LINUX DO 微应用内登录后，自动开启全服最大红鱼榜与跨设备云存档。"),
        uiNode("div", { class: "rank-list" }, rows));
      return;
    }

    const token = ++this._rankToken || (this._rankToken = 1);
    body.replaceChildren(uiNode("p", { class: "rank-note" }, "正在加载全服红鱼排行榜…"));
    try {
      const data = await cloud.fetchBossLeaderboard(bossId);
      if (token !== this._rankToken) return;
      const entries = data?.entries || [];
      const me = data?.me || null;
      const myMeta = this.el("rankMyMeta");
      if (myMeta && me) {
        myMeta.textContent = "全服第 " + me.rank + " 名 · 最重 " + Number(me.maxWeight).toFixed(2) + " kg（" + (bosses.find((b) => b.id === me.bossId)?.name || "") + "）";
      }
      if (!entries.length) {
        body.replaceChildren(uiNode("div", { class: "book-empty" },
          uiNode("span", { "aria-hidden": "true" }, "👑"),
          uiNode("h2", null, "榜单虚位以待"),
          uiNode("p", null, "还没有钓手在这项红鱼榜留下纪录，快去深水区抢占第一名吧！")));
        return;
      }
      const rows = entries.map((row) => {
        const boss = bosses.find((b) => b.id === row.bossId);
        const pos = row.rank === 1 ? "🥇" : row.rank === 2 ? "🥈" : row.rank === 3 ? "🥉" : "#" + row.rank;
        return uiNode("div", { class: "rank-row" + (row.isMe ? " is-me" : "") + (row.rank <= 3 ? " top-" + row.rank : "") },
          uiNode("span", { class: "rank-pos" }, pos),
          uiNode("div", { class: "rank-player" },
            uiNode("b", null, row.displayName + (row.isMe ? "（我）" : "")),
            row.username ? uiNode("small", null, "@" + row.username) : null),
          uiNode("div", { class: "rank-fish-cell" },
            boss ? uiFishImage(boss, "rank-row-fish", boss.name) : null,
            uiNode("span", null, boss ? boss.name : row.bossId)),
          uiNode("div", { class: "rank-weight" }, Number(row.maxWeight).toFixed(2) + " kg"));
      });
      body.replaceChildren(uiNode("div", { class: "rank-list" }, rows));
    } catch (_) {
      if (token !== this._rankToken) return;
      body.replaceChildren(uiNode("p", { class: "rank-note warn" }, "排行榜加载失败，请稍后点击「刷新榜单」重试。"));
    }
  },

  /* ---------- 页签 ---------- */
  switchTab(name) {
    if (!this.el("view-" + name)) return;
    this.closeSceneMenu(false);
    this.closeSpecimen();
    this.closeWorldModal();
    const previous = document.querySelector(".tab.active")?.dataset.tab || null;
    document.querySelectorAll(".tab").forEach((b) => { b.classList.toggle("active", b.dataset.tab === name); if (b.dataset.tab === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    this.el("view-" + name).classList.add("active");
    if (name === "book") this.renderBook(S);
    if (name === "shop") this.renderShop(S);
    if (name === "ach") this.renderAch(S);
    if (name === "rank") this.renderRank(S);
    document.dispatchEvent(new CustomEvent("tabchange", { detail: { tab: name, name, previous } }));
  },
};
