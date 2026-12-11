"use strict";
/* ===== 目标！钓鱼大师：挑战世界篇 · 启动与双端输入绑定 (PC 键鼠 + 手机触屏) ===== */

(async function () {
  await GameHost.ready;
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
    if (ui._sceneMenu) return true;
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
    else onUp();
  }

  function aimAt(e) {
    // 拖动仅调整竿向；收线效果不取决于拖动位置。
    const target = input?.el === canvas ? canvas : track;
    const element = target.clientWidth > 0 ? target : canvas;
    setReelAim(GameViewport.aimAt(element, e));
  }

  // Ignore old guided/classic preferences: all players use stamina combat.
  G.reelMode = "realistic";
  function syncPause() {
    const onFishView = fishView.classList.contains("active");
    const modalBlocking = !!ui._sceneMenu || visibleElement(document.getElementById("worldMask")) || visibleElement(document.getElementById("specimenMask"));
    const paused = !entered || !onFishView || modalBlocking || !focused || document.hidden;
    const changed = G.paused !== paused;
    const fishing = [STATE.CAST, STATE.WAIT, STATE.RETRIEVE, STATE.BITE, STATE.REEL].includes(G.state);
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
      const isDragReel = (el === track || el === canvas) && G.state === STATE.REEL;
      input = { kind: "pointer", id: e.pointerId, el, drag: isDragReel };
      try { el.setPointerCapture?.(e.pointerId); } catch (_) { /* window 释放事件兜底 */ }
      if (input.drag) {
        onDown();
        aimAt(e);
      }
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
    muteBtn.setAttribute("aria-pressed", String(!AudioFX.muted));
  }
  muteBtn.addEventListener("click", () => { AudioFX.unlock(); toggleMute(); });

  const fullscreenBtn = document.getElementById("fullscreenBtn");
  if (fullscreenBtn) {
    const syncFullscreen = () => fullscreenBtn.setAttribute("aria-pressed", String(GameHost.fullscreenActive));
    fullscreenBtn.addEventListener("click", async () => {
      if (fullscreenBtn.disabled) return;
      fullscreenBtn.disabled = true;
      try {
        const active = await GameHost.toggleFullscreen();
        if (!GameHost.embedded && active && GameViewport.mobile && screen.orientation?.lock) {
          try { await screen.orientation.lock("landscape"); } catch (_) { /* CSS landscape surface remains available. */ }
        }
      } catch (error) {
        if (error.code !== "USER_CANCELLED") ui.toast(error.code === "PERMISSION_DENIED" ? "全屏权限未开放" : "无法切换全屏");
      } finally {
        fullscreenBtn.disabled = false;
        syncFullscreen();
      }
    });
    document.addEventListener("fullscreenchange", syncFullscreen);
    syncFullscreen();
  }

  const reduceMotionBtn = document.getElementById("reduceMotionBtn");
  const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const motionKey = "fishing-reduced-motion";
  let motionOverride = null;
  motionOverride = GameHost.storage.getItem(motionKey);
  function syncMotion() {
    const reduced = motionOverride === null ? (GameHost.reducedMotion ?? !!motionPreference?.matches) : motionOverride === "1";
    document.body.classList.toggle("reduce-motion", reduced);
    Scene.setReducedMotion?.(reduced);
    reduceMotionBtn?.setAttribute("aria-pressed", String(reduced));
  }
  reduceMotionBtn?.addEventListener("click", () => {
    motionOverride = document.body.classList.contains("reduce-motion") ? "0" : "1";
    GameHost.storage.setItem(motionKey, motionOverride);
    syncMotion();
  });
  motionPreference?.addEventListener?.("change", syncMotion);
  const unsubscribeTheme = GameHost.onThemeChange(syncMotion);
  syncMotion();

  /* ---------- 商店与页签 ---------- */
  document.getElementById("view-shop").addEventListener("click", (e) => {
    const b = e.target.closest("button.buy");
    if (!b) return;
    if (b.dataset.type === "skin") {
      buyOrEquipSkin(b.dataset.slot, b.dataset.skin);
      return;
    }
    if (b.dataset.type === "weather-buy") {
      buyWeatherCard(b.dataset.weather);
      return;
    }
    if (b.dataset.type === "weather-use") {
      useWeatherCard(b.dataset.weather);
      return;
    }
    const idx = parseInt(b.dataset.idx, 10);
    if (b.classList.contains("equip-bait")) {
      selectBait(idx);
      return;
    }
    if (b.dataset.type === "bait-reroll") {
      rerollBaitWear(idx);
      return;
    }
    if (b.classList.contains("no")) { ui.toast("金币不足!"); return; }
    if (b.dataset.type === "rod") buyRod(idx);
    else if (b.dataset.type === "line") buyLine(idx);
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
  window.addEventListener("gameviewportchange", () => finishInput(true));

  window.addEventListener("blur", () => { focused = false; syncPause(); });
  window.addEventListener("focus", () => { focused = true; syncPause(); });
  window.addEventListener("beforeunload", () => saveNow(S, { immediate: true }));
  document.addEventListener("visibilitychange", () => {
    syncPause();
    if (document.hidden) saveNow(S, { immediate: true });
  });
  window.addEventListener("pagehide", (event) => {
    finishInput(true);
    setGamePaused(true);
    saveNow(S, { immediate: true });
    AudioFX.ctx?.suspend().catch(() => {});
    if (event.persisted) return;
    clearTimers();
    G.chargeFrame = G.fightFrame = null;
    clearTimeout(ui._resultTimer);
    for (const key of ["_coinRaf", "_biteRaf", "_weightRaf"]) cancelAnimationFrame(ui[key]);
    unsubscribeTheme();
    unsubscribeCloud?.();
    motionPreference?.removeEventListener?.("change", syncMotion);
    Scene.dispose();
    GameViewport.dispose();
    TackleRig.dispose();
    AudioFX.ctx?.close().catch(() => {});
    GameHost.dispose();
  });
  window.addEventListener("pageshow", (event) => { if (event.persisted) { focused = document.hasFocus(); syncPause(); } });

  /* ---------- 跨设备云存档同步 ---------- */
  const cloudSyncRow = document.getElementById("cloudSyncRow");
  const cloudSyncStatus = document.getElementById("cloudSyncStatus");
  const cloudSyncBtn = document.getElementById("cloudSyncBtn");
  function refreshCloudUi(st) {
    if (cloudSyncRow && GameHost.cloud?.enabled) cloudSyncRow.classList.remove("hidden");
    if (cloudSyncStatus) cloudSyncStatus.textContent = st.message || "本地存档";
    if (cloudSyncBtn) cloudSyncBtn.disabled = !GameHost.cloud?.canSync || st.state === "syncing";
    ui.updateRankSyncBadge?.(st);
  }
  const unsubscribeCloud = GameHost.cloud?.onStatusChange(refreshCloudUi);
  if (GameHost.cloud) refreshCloudUi(GameHost.cloud.status);

  async function syncCloudSave(manual) {
    if (!GameHost.cloud?.canSync) return false;
    const remote = await GameHost.cloud.pullSave();
    if (remote?.exists && remote.save) {
      const cloudSave = Object.assign({}, remote.save, {
        updatedAt: Math.max(remote.save.updatedAt || 0, remote.updatedAt || 0),
      });
      const merged = mergeSaves(S, cloudSave);
      Object.assign(S, merged);
      saveNow(S, { skipCloud: true });
      const loc = LOCATIONS.find((l) => l.id === S.curLoc) || LOCATIONS[0];
      Scene.setLoc(loc.scene);
      ui.refreshTop(S);
      ui.renderLocbar(S);
      ui.renderBaitBar(S);
      ui.refreshLetterBadge(S);
      const activeTab = document.querySelector(".tab.active")?.dataset.tab;
      if (activeTab === "book") ui.renderBook(S);
      else if (activeTab === "shop") ui.renderShop(S);
      else if (activeTab === "ach") ui.renderAch(S);
      else if (activeTab === "rank") ui.renderRank(S);
      if (S.totals.casts > 0 && !entered) {
        ui.el("titleStart").textContent = "继续垂钓";
        ui.el("titleSaveInfo").textContent = "已抛竿 " + S.totals.casts + " 次 · 图鉴 " + bookCount(S) + "/" + (FISHES.length + JUNKS.length) + " · 已同步云存档";
      }
      // 如果本地合并后包含云端没有的新进度，回写云端
      if (JSON.stringify(S) !== JSON.stringify(remote.save)) {
        await GameHost.cloud.pushSave(S, { immediate: true });
      }
    } else if (S.totals.casts > 0 || Object.keys(S.fish || {}).length > 0) {
      await GameHost.cloud.pushSave(S, { immediate: true });
    }
    if (manual) ui.toast(GameHost.cloud.status.message || "云存档同步完成");
    return true;
  }
  window.syncCloudSave = syncCloudSave;
  cloudSyncBtn?.addEventListener("click", () => syncCloudSave(true));

  syncPause();
  checkAchievements();
  await GameHost.finishLoading();
  if (GameHost.cloud?.canSync) syncCloudSave(false).catch(() => {});
})().catch(GameHost.fail);
