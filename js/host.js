"use strict";
/* Browser / Discourse mini-app boundary. Gameplay never depends on an SDK grant. */
const GameHost = (() => {
  const sdk = globalThis.miniApp || null;
  const cache = new Map(), readable = new Set(), blocked = new Set(), urls = new Set();
  const listeners = new Set();
  const cloudListeners = new Set();
  let connected = false, writes = Promise.resolve(), readySent = false;
  let theme = null, unsubscribeTheme = null, fullscreenActive = false;
  let currentUser = null;
  let cloudStatus = { state: "offline", message: "本地存档", lastSyncAt: 0 };
  let cloudQueue = Promise.resolve(), cloudTimer = null, pendingCloudSave = null;

  function setCloudStatus(state, message, lastSyncAt) {
    cloudStatus = { state, message, lastSyncAt: lastSyncAt ?? cloudStatus.lastSyncAt };
    for (const fn of cloudListeners) { try { fn(cloudStatus); } catch (_) {} }
  }
  function normalizeUser(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = raw.id ?? raw.sub ?? null;
    const username = typeof raw.username === "string" ? raw.username : "";
    const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : username;
    const avatarUrl = typeof raw.avatarUrl === "string" ? raw.avatarUrl : (typeof raw.avatar_url === "string" ? raw.avatar_url : "");
    if (!id && !username && !name) return null;
    return { id, username, name, avatarUrl };
  }
  async function httpJson(endpointName, options) {
    if (!sdk || !has("network.request") || !sdk.http?.request) {
      throw Object.assign(new Error("网络请求权限未开放"), { code: "PERMISSION_DENIED" });
    }
    const res = await sdk.http.request(endpointName, options || {});
    const status = res?.status ?? 0;
    let data = null;
    if (res && typeof res.json === "object" && res.json !== null) data = res.json;
    else if (typeof res?.body === "string" && res.body) { try { data = JSON.parse(res.body); } catch (_) { data = null; } }
    else if (res && typeof res.body === "object" && res.body !== null) data = res.body;
    if (status < 200 || status >= 300) {
      throw Object.assign(new Error(data?.error || ("HTTP " + status)), { status, data });
    }
    return data;
  }

  function has(permission) {
    return !sdk || (connected && sdk.permissions.has(permission));
  }
  function storageNotice(message) {
    const el = document.getElementById("hostStorageStatus");
    if (el) { el.textContent = message; el.classList.remove("hidden"); }
  }
  function blockWrites(key, message) {
    blocked.add(key);
    storageNotice(message || "存档未能读取，本次进度暂不保存。重新打开游戏后可重试。");
  }
  function bytesFromImage(uri) {
    const match = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=]+)$/i.exec(uri);
    if (!match) throw new Error("Invalid generated image");
    const binary = atob(match[2]);
    return { type: match[1], bytes: Uint8Array.from(binary, ch => ch.charCodeAt(0)) };
  }
  function objectURL(bytes, type) {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    urls.add(url);
    return url;
  }
  async function rendered() {
    if (!sdk || readySent) return;
    readySent = true;
    try { await sdk.lifecycle.ready(); } catch (error) { console.warn("Mini-app ready:", error.code || error.message); }
  }
  function applyTheme(value) {
    theme = value;
    for (const listener of listeners) listener(value);
  }
  document.addEventListener("keydown", event => {
    if (sdk && event.key === "Escape" && fullscreenActive) {
      sdk.fullscreen.exit().then(result => {
        fullscreenActive = result.active;
        document.dispatchEvent(new Event("fullscreenchange"));
      }).catch(() => {});
    }
  });

  const ready = (async () => {
    if (!sdk) return;
    await sdk.ready;
    connected = true;
    // The package displays a loading screen before loading the game's resources.
    if (document.getElementById("mappLoading")) await rendered();
    const keys = ["fishing-laole-save-v1", "fishing-reduced-motion"];
    await Promise.all([
      ...keys.map(async key => {
        if (!has("storage.read")) {
          blockWrites(key, "未获存档读取权限，本次进度暂不保存。");
          return;
        }
        try {
          cache.set(key, await sdk.localStorage.getItem(key));
          readable.add(key);
        } catch (_) { blockWrites(key); }
      }),
      (async () => {
        if (!has("theme.read")) return;
        try {
          applyTheme(await sdk.theme.get());
          unsubscribeTheme = sdk.theme.onChange(applyTheme);
        } catch (_) { /* Browser appearance preferences remain available. */ }
      })(),
      (async () => {
        if (!has("user.read") || !sdk.user?.getCurrent) return;
        try {
          currentUser = normalizeUser(await sdk.user.getCurrent());
        } catch (_) { currentUser = null; }
      })(),
    ]);
    if (has("network.request")) {
      setCloudStatus(currentUser ? "ready" : "guest", currentUser ? "云存档就绪" : "访客模式 · 登录后可同步云存档");
    }
    if (!has("storage.write")) storageNotice("未获存档写入权限，本次进度暂不保存。");
  })();

  const storage = {
    getItem(key) {
      if (sdk) return cache.get(key) ?? null;
      try { return localStorage.getItem(key); } catch (_) { blockWrites(key); return null; }
    },
    setItem(key, value) {
      value = String(value);
      if (!sdk) {
        if (blocked.has(key)) return Promise.resolve(false);
        try { localStorage.setItem(key, value); return Promise.resolve(true); }
        catch (_) { storageNotice("浏览器未能保存进度，请检查存储空间或隐私设置。"); return Promise.resolve(false); }
      }
      cache.set(key, value);
      if (!has("storage.write") || !readable.has(key) || blocked.has(key)) return Promise.resolve(false);
      // Capture each snapshot now, then serialize writes so a slow old write cannot win.
      writes = writes.then(async () => {
        try { await sdk.localStorage.setItem(key, value); return true; }
        catch (_) { storageNotice("本次存档写入失败，下次进度变化时会重试。"); return false; }
      });
      return writes;
    },
    blockWrites,
    flush: () => writes,
  };

  const assetUrlCache = new Map(), assetInflight = new Map();
  let assetActive = 0;
  const assetWaiters = [];
  async function withAssetSlot(fn) {
    if (assetActive >= 8) await new Promise(resolve => assetWaiters.push(resolve));
    assetActive++;
    try { return await fn(); }
    finally { assetActive--; const next = assetWaiters.shift(); if (next) next(); }
  }
  async function assetImage(path) {
    if (assetUrlCache.has(path)) return assetUrlCache.get(path);
    if (assetInflight.has(path)) return assetInflight.get(path);
    const types = { webp: "image/webp", png: "image/png", jpg: "image/jpeg" };
    const type = types[path.split(".").pop()];
    if (!type) throw new Error("Unsupported image asset: " + path);
    const task = withAssetSlot(async () => {
      const url = objectURL(await sdk.assets.readBytes(path), type);
      assetUrlCache.set(path, url);
      return url;
    }).finally(() => assetInflight.delete(path));
    assetInflight.set(path, task);
    return task;
  }
  async function readArt() {
    const art = await sdk.assets.readJson("data/art.json");
    // Only pre-load the 7 small scene backdrops at startup; specimens load lazily on demand
    // so remote CDN assets do not block first paint with hundreds of network requests.
    const sceneKeys = Object.keys(art.scenes || {});
    await Promise.all(sceneKeys.map(async key => {
      try { art.scenes[key] = await assetImage(art.scenes[key]); } catch (_) {}
    }));
    art.lazy = true;
    return art;
  }
  async function readAngler() {
    const angler = await sdk.assets.readJson("data/angler.json");
    [angler.color, angler.normal] = await Promise.all([assetImage(angler.color), assetImage(angler.normal)]);
    return angler;
  }

  const cloud = {
    get enabled() { return !!(sdk && connected && has("network.request") && sdk.http?.request); },
    get canSync() { return this.enabled && !!currentUser; },
    get status() { return cloudStatus; },
    onStatusChange(fn) { cloudListeners.add(fn); return () => cloudListeners.delete(fn); },
    async pullSave() {
      if (!this.canSync) return null;
      setCloudStatus("syncing", "正在同步云存档…");
      try {
        const data = await httpJson("getSave", {});
        setCloudStatus("synced", data?.exists ? "已从云端同步" : "云端尚无存档", Date.now());
        return data;
      } catch (err) {
        setCloudStatus("error", "云存档读取失败，已使用本地存档");
        return null;
      }
    },
    pushSave(saveObj, opts) {
      if (!this.canSync || !saveObj) return Promise.resolve(false);
      // Capture a plain snapshot immediately
      pendingCloudSave = JSON.parse(JSON.stringify(saveObj));
      const flush = () => {
        if (cloudTimer) { clearTimeout(cloudTimer); cloudTimer = null; }
        const snap = pendingCloudSave;
        pendingCloudSave = null;
        if (!snap) return Promise.resolve(true);
        const profile = currentUser ? { username: currentUser.username, name: currentUser.name, avatarUrl: currentUser.avatarUrl } : null;
        cloudQueue = cloudQueue.then(async () => {
          setCloudStatus("syncing", "正在保存到云端…");
          try {
            const res = await httpJson("putSave", { json: { save: snap, profile } });
            setCloudStatus("synced", "已同步云端", res?.updatedAt || Date.now());
            return true;
          } catch (_) {
            setCloudStatus("error", "云端同步失败，进度已保存在本地");
            return false;
          }
        });
        return cloudQueue;
      };
      if (opts?.immediate) return flush();
      if (cloudTimer) clearTimeout(cloudTimer);
      cloudTimer = setTimeout(flush, 3500);
      return cloudQueue;
    },
    async fetchBossLeaderboard(bossId) {
      if (!this.enabled) return null;
      return await httpJson("getBossLeaderboard", { query: { boss: bossId || "all" } });
    },
  };

  return {
    embedded: !!sdk, ready, has, storage, rendered, readArt, readAngler, cloud,
    loadAssetImage: (path) => sdk ? assetImage(path) : Promise.resolve(path),
    get user() { return currentUser; },
    get reducedMotion() { return theme?.reducedMotion; },
    onThemeChange(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    get fullscreenActive() { return sdk ? fullscreenActive : !!document.fullscreenElement; },
    async toggleFullscreen() {
      if (sdk) {
        if (!has("fullscreen")) throw Object.assign(new Error("全屏权限未开放"), { code: "PERMISSION_DENIED" });
        const result = fullscreenActive ? await sdk.fullscreen.exit() : await sdk.fullscreen.request();
        fullscreenActive = result.active;
      } else if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
      else throw Object.assign(new Error("当前浏览器不支持全屏"), { code: "BROWSER_UNSUPPORTED" });
      return this.fullscreenActive;
    },
    imageURL(uri) {
      if (!sdk) return uri;
      const { bytes, type } = bytesFromImage(uri);
      return objectURL(bytes, type);
    },
    async saveImage(name, uri) {
      if (sdk) {
        if (!has("files.save")) throw Object.assign(new Error("导出权限未开放"), { code: "PERMISSION_DENIED" });
        const { bytes } = bytesFromImage(uri);
        await sdk.files.save(name, bytes);
        return;
      }
      const a = document.createElement("a");
      a.href = uri; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
    },
    async finishLoading() {
      document.getElementById("mappLoading")?.remove();
      document.getElementById("gameShell")?.removeAttribute("inert");
      await rendered();
    },
    async fail(error) {
      console.error("Game startup failed:", error);
      let el = document.getElementById("mappLoading");
      if (!el) { el = document.createElement("div"); el.id = "mappLoading"; document.body.appendChild(el); }
      const message = document.createElement("p");
      message.textContent = "游戏加载失败，请重新打开。";
      const details = document.createElement("details"), summary = document.createElement("summary"), diagnostic = document.createElement("pre");
      summary.textContent = "查看错误详情";
      diagnostic.textContent = (el.dataset.version ? "版本：" + el.dataset.version + "\n" : "") +
        (error?.code ? String(error.code) + ": " : "") + String(error?.message || error || "未知启动错误");
      details.append(summary, diagnostic);
      el.replaceChildren(message, details);
      el.setAttribute("role", "alert");
      await rendered();
    },
    dispose() {
      if (cloudTimer) { clearTimeout(cloudTimer); cloudTimer = null; }
      unsubscribeTheme?.(); unsubscribeTheme = null;
      listeners.clear();
      cloudListeners.clear();
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
      assetUrlCache.clear();
      assetInflight.clear();
    },
  };
})();
