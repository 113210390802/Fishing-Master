"use strict";
/* ===== 目标！钓鱼大师：挑战世界篇 · 启动与双端输入绑定 (PC 键鼠 + 手机触屏) ===== */

(function () {
  initGame();
  const canvas = document.getElementById("sceneCanvas");
  Scene.init(canvas);
  const loc0 = LOCATIONS.find((l) => l.id === S.curLoc) || LOCATIONS[0];
  Scene.setLoc(loc0.scene);
  Scene.setWeather("sunny");
  ui.init(S);

  const overlay = document.getElementById("titleOverlay");
  const modal = document.getElementById("modalMask");
  const fishView = document.getElementById("view-fish");
  const btn = document.getElementById("actionBtn");
  const track = document.getElementById("fightTrack");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const pauseTitle = document.getElementById("pauseTitle");
  const pauseMessage = document.getElementById("pauseMessage");
  let entered = false;
  let focused = document.hasFocus();
  let input = null;

  function visibleElement(el) {
    return !!el && !el.closest(".hidden, [hidden], [aria-hidden='true']") && el.getAttribute("aria-hidden") !== "true";
  }

  function blockingUi() {
    if (!entered || !overlay.classList.contains("hidden")) return true;
    return [...document.querySelectorAll("[role='dialog'][aria-modal='true'], dialog[open], #modalMask, #specimenMask, #worldMask")]
      .some(visibleElement);
  }

  function canFish() {
    return entered && !G.paused && !document.hidden && focused &&
      fishView.classList.contains("active") && !blockingUi() && !btn.disabled;
  }

  function finishInput(cancelled) {
    const current = input;
    if (!current) return;
    input = null;
    if (current.el?.hasPointerCapture?.(current.id)) current.el.releasePointerCapture(current.id);
    if (cancelled || !canFish()) cancelInput();
    else if (!current.drag) onUp();
  }

  function aimAt(e) {
    // 支持在 #fightTrack 上精确拖动，也支持手机/PC在 #sceneCanvas 画面上直接左右滑动溜鱼!
    const box = track.getBoundingClientRect();
    if (box.width > 0) {
      setReelAim((e.clientX - box.left) / box.width);
    } else {
      const cBox = canvas.getBoundingClientRect();
      if (cBox.width > 0) setReelAim((e.clientX - cBox.left) / cBox.width);
    }
  }

  const modeButtons = [...document.querySelectorAll("[data-reel-mode]")];
  const modeKey = "fishing-reel-mode";
  try { if (localStorage.getItem(modeKey) === "classic") G.reelMode = "classic"; } catch (_) { /* use default */ }
  function reflectMode() {
    for (const button of modeButtons) button.setAttribute("aria-pressed", String(button.dataset.reelMode === G.reelMode));
    track.setAttribute("aria-label", G.reelMode === "guided" ? "左右拖动绿框跟随鱼的位置" : "按住向右移，松开向左移");
  }
  for (const button of modeButtons) button.addEventListener("click", () => {
    if (!entered || G.state !== STATE.IDLE) return;
    G.reelMode = button.dataset.reelMode;
    try { localStorage.setItem(modeKey, G.reelMode); } catch (_) { /* keep current mode */ }
    reflectMode();
    btn.focus({ preventScroll: true });
  });
  reflectMode();

  function syncPause() {
    const onFishView = fishView.classList.contains("active");
    const modalBlocking = visibleElement(document.getElementById("worldMask")) || visibleElement(document.getElementById("specimenMask"));
    const paused = !entered || !onFishView || modalBlocking || !focused || document.hidden;
    const changed = G.paused !== paused;
    const fishing = [STATE.CAST, STATE.WAIT, STATE.BITE, STATE.REEL].includes(G.state);
    if (paused) finishInput(true);
    setGamePaused(paused);
    AudioFX.ambience?.(S.curLoc, !paused && onFishView);
    if (pauseOverlay) pauseOverlay.classList.toggle("hidden", !(paused && fishing && onFishView && !modalBlocking));
    if (paused && fishing && !modalBlocking) {
      if (pauseTitle) pauseTitle.textContent = "钓鱼已暂停";
      if (pauseMessage) pauseMessage.textContent = "返回钓鱼画面即可继续。";
      if (changed && !onFishView) ui.toast("钓鱼已暂停，切回钓鱼页继续");
    }
  }

  function switchTab(name) {
    ui.switchTab(name);
    syncPause();
  }

  /* ---------- 标题屏 ---------- */
  function enterGame(goBook) {
    if (entered) return;
    entered = true;
    AudioFX.unlock();
    AudioFX.click();
    overlay.classList.add("gone");
    setTimeout(() => overlay.classList.add("hidden"), 650);
    if (goBook) switchTab("book");
    else syncPause();
    if (!goBook) btn.focus({ preventScroll: true });
  }
  document.getElementById("titleStart").addEventListener("click", () => enterGame(false));
  document.getElementById("titleBook").addEventListener("click", () => enterGame(true));
  document.addEventListener("pointerdown", () => AudioFX.unlock(), { once: true });

  /* ---------- 指针与触控统一输入 (支持触屏单手在溜鱼条或场景画布左右滑动!) ---------- */
  [btn, track, canvas].forEach((el) => {
    el.addEventListener("pointerdown", (e) => {
      if (input || !e.isPrimary || e.button !== 0 || !canFish()) return;
      e.preventDefault();
      const isDragReel = (el === track || el === canvas) && G.state === STATE.REEL && G.reel?.guided;
      input = { kind: "pointer", id: e.pointerId, el, drag: isDragReel };
      try { el.setPointerCapture?.(e.pointerId); } catch (_) { /* window 释放事件兜底 */ }
      if (input.drag) aimAt(e);
      else onDown();
    });
    el.addEventListener("lostpointercapture", (e) => {
      if (input?.kind === "pointer" && input.id === e.pointerId && input.el === el) finishInput(true);
    });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  });
  window.addEventListener("pointermove", (e) => {
    if (input?.drag && input.id === e.pointerId && canFish()) aimAt(e);
  });
  window.addEventListener("pointerup", (e) => {
    if (input?.kind === "pointer" && input.id === e.pointerId) finishInput(e.button !== 0);
  });
  window.addEventListener("pointercancel", (e) => {
    if (input?.kind === "pointer" && input.id === e.pointerId) finishInput(true);
  });

  /* ---------- PC 键盘快捷键 (Space / 方向键 / A,D / 1-5 换饵 / W 世界地图 / M 静音) ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || (typeof ui.shouldIgnoreGameKey === "function" && ui.shouldIgnoreGameKey(e)) ||
        e.target?.isContentEditable || e.target?.closest?.("input, textarea, select, [role='textbox']")) return;

    if (e.code === "KeyW" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && entered && overlay.classList.contains("hidden") && modal.classList.contains("hidden")) {
      const wMask = document.getElementById("worldMask");
      if (wMask && !wMask.classList.contains("hidden")) ui.closeWorldModal();
      else ui.openWorldModal(S.curLoc);
      return;
    }

    if (blockingUi()) return;

    if (e.code === "Space") {
      const control = e.target?.closest?.("button, a[href], [role='button']");
      if (!canFish() || (control && control !== btn)) return;
      e.preventDefault();
      if (e.repeat || input) return;
      input = { kind: "keyboard" };
      AudioFX.unlock();
      onDown();
    } else if ((e.code === "ArrowLeft" || e.code === "KeyA" || e.code === "ArrowRight" || e.code === "KeyD") && G.state === STATE.REEL && canFish()) {
      e.preventDefault();
      G.reel.dragX = null; G.reel.dragY = null;
      G.reel.keyDir = (e.code === "ArrowRight" || e.code === "KeyD") ? 1 : -1;
    } else if (/^Digit[1-5]$/.test(e.code) && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && fishView.classList.contains("active")) {
      const idx = Number(e.code.slice(-1)) - 1;
      selectBait(idx);
    } else if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      toggleMute();
    }
  });
  document.addEventListener("keyup", (e) => {
    if ((e.code === "ArrowLeft" || e.code === "KeyA") && G.reel?.keyDir === -1) { G.reel.keyDir = 0; return; }
    if ((e.code === "ArrowRight" || e.code === "KeyD") && G.reel?.keyDir === 1) { G.reel.keyDir = 0; return; }
    if (e.code !== "Space" || input?.kind !== "keyboard") return;
    e.preventDefault();
    finishInput(false);
  });

  btn.addEventListener("click", (e) => {
    if (e.detail !== 0 || !canFish()) return;
    onDown();
    onUp();
  });

  /* ---------- 显示和音效 ---------- */
  const muteBtn = document.getElementById("muteBtn");
  function toggleMute() {
    AudioFX.setMuted(!AudioFX.muted);
    muteBtn.textContent = AudioFX.muted ? "🔇" : "🔊";
  }
  muteBtn.addEventListener("click", () => { AudioFX.unlock(); toggleMute(); });

  const fullscreenBtn = document.getElementById("fullscreenBtn");
  if (fullscreenBtn) {
    const syncFullscreen = () => fullscreenBtn.setAttribute("aria-pressed", String(!!document.fullscreenElement));
    fullscreenBtn.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
        else ui.toast("当前浏览器不支持全屏");
      } catch (_) {
        ui.toast("无法切换全屏");
      }
    });
    document.addEventListener("fullscreenchange", syncFullscreen);
    syncFullscreen();
  }

  const reduceMotionBtn = document.getElementById("reduceMotionBtn");
  const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const motionKey = "fishing-reduced-motion";
  let motionOverride = null;
  try { motionOverride = localStorage.getItem(motionKey); } catch (_) { /* ignore */ }
  function syncMotion() {
    const reduced = motionOverride === null ? !!motionPreference?.matches : motionOverride === "1";
    document.body.classList.toggle("reduce-motion", reduced);
    Scene.setReducedMotion?.(reduced);
    reduceMotionBtn?.setAttribute("aria-pressed", String(reduced));
  }
  reduceMotionBtn?.addEventListener("click", () => {
    motionOverride = document.body.classList.contains("reduce-motion") ? "0" : "1";
    try { localStorage.setItem(motionKey, motionOverride); } catch (_) { /* ignore */ }
    syncMotion();
  });
  motionPreference?.addEventListener?.("change", syncMotion);
  syncMotion();

  /* ---------- 商店与页签 ---------- */
  document.getElementById("view-shop").addEventListener("click", (e) => {
    const b = e.target.closest("button.buy");
    if (!b) return;
    const idx = parseInt(b.dataset.idx, 10);
    if (b.classList.contains("equip-bait")) {
      selectBait(idx);
      return;
    }
    if (b.classList.contains("no")) { ui.toast("金币不足!"); return; }
    if (b.dataset.type === "rod") buyRod(idx);
    else buyBait(idx);
  });
  document.querySelectorAll(".tab").forEach((t) => {
    t.addEventListener("click", () => {
      if (!entered || G.state === STATE.RESULT || !modal.classList.contains("hidden")) return;
      AudioFX.click();
      switchTab(t.dataset.tab);
      if (t.dataset.tab === "fish") btn.focus({ preventScroll: true });
    });
  });
  document.addEventListener("tabchange", syncPause);

  window.addEventListener("blur", () => { focused = false; syncPause(); });
  window.addEventListener("focus", () => { focused = true; syncPause(); });
  window.addEventListener("beforeunload", () => saveNow(S));
  document.addEventListener("visibilitychange", () => {
    syncPause();
    if (document.hidden) saveNow(S);
  });

  syncPause();
  checkAchievements();
})();
