"use strict";
/* Browser / Discourse mini-app boundary. Gameplay never depends on an SDK grant. */
const GameHost = (() => {
  const sdk = globalThis.miniApp || null;
  const cache = new Map(), readable = new Set(), blocked = new Set(), urls = new Set();
  const listeners = new Set();
  let connected = false, writes = Promise.resolve(), readySent = false;
  let theme = null, unsubscribeTheme = null, fullscreenActive = false;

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
    document.documentElement.dataset.hostTheme = value.mode;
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
    ]);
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

  async function assetImage(path) {
    const types = { webp: "image/webp", png: "image/png", jpg: "image/jpeg" };
    const type = types[path.split(".").pop()];
    if (!type) throw new Error("Unsupported image asset: " + path);
    return objectURL(await sdk.assets.readBytes(path), type);
  }
  async function readArt() {
    const art = await sdk.assets.readJson("data/art.json");
    const images = [art.scenes, art.specimens].flatMap(group => Object.keys(group).map(key => ({ group, key })));
    // Keep the bridge's outstanding binary requests bounded.
    for (let i = 0; i < images.length; i += 8) {
      await Promise.all(images.slice(i, i + 8).map(async ({ group, key }) => { group[key] = await assetImage(group[key]); }));
    }
    return art;
  }
  async function readAngler() {
    const angler = await sdk.assets.readJson("data/angler.json");
    [angler.color, angler.normal] = await Promise.all([assetImage(angler.color), assetImage(angler.normal)]);
    return angler;
  }

  return {
    embedded: !!sdk, ready, has, storage, rendered, readArt, readAngler,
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
      unsubscribeTheme?.(); unsubscribeTheme = null;
      listeners.clear();
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    },
  };
})();
