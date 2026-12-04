"use strict";
/* A landscape game surface on touch devices, including portrait-locked phones. */
const GameViewport = (() => {
  const shell = document.getElementById("gameShell");
  const touch = window.matchMedia("(pointer: coarse)");
  const api = { mobile: false, rotated: false };
  let previous = "";

  function sync() {
    const w = window.innerWidth, h = window.innerHeight;
    api.mobile = touch.matches && Math.min(w, h) <= 900;
    api.rotated = api.mobile && h > w;
    const width = api.rotated ? h : w, height = api.rotated ? w : h;
    document.documentElement.style.setProperty("--game-width", width + "px");
    document.documentElement.style.setProperty("--game-height", height + "px");
    document.documentElement.classList.toggle("mobile-landscape", api.mobile);
    document.body.classList.toggle("mobile-landscape", api.mobile);
    shell.classList.toggle("is-rotated", api.rotated);
    const key = [width, height, api.mobile, api.rotated].join("|");
    if (key !== previous) {
      previous = key;
      window.dispatchEvent(new CustomEvent("gameviewportchange"));
    }
  }

  api.aimAt = (element, event) => {
    const rect = element.getBoundingClientRect();
    // With a 90-degree surface rotation, logical horizontal drag follows screen Y.
    return api.rotated
      ? (event.clientY - rect.top) / Math.max(1, rect.height)
      : (event.clientX - rect.left) / Math.max(1, rect.width);
  };

  window.addEventListener("resize", sync);
  touch.addEventListener?.("change", sync);
  api.dispose = () => {
    window.removeEventListener("resize", sync);
    touch.removeEventListener?.("change", sync);
  };
  sync();
  return api;
})();
