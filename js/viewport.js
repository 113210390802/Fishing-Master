"use strict";
/* A landscape game surface on touch devices, including portrait-locked phones. */
const GameViewport = (() => {
  const shell = document.getElementById("gameShell");
  const touch = window.matchMedia("(pointer: coarse)");
  const api = { mobile: false, rotated: false };
  let previous = "";
  let scrollGesture = null, suppressClick = null;

  // Browser touch scrolling does not follow a rotated overflow panel reliably.
  // Convert screen movement back into the panel's local axes; taps stay native.
  function scrollStart(event) {
    suppressClick = null;
    if (!api.rotated || event.pointerType !== "touch" || !event.isPrimary) return;
    const view = event.target.closest?.(".view.active:not(#view-fish)");
    if (!view) return;
    scrollGesture = { id: event.pointerId, target: event.target, view, x: event.clientX, y: event.clientY, scroller: null };
  }
  function scrollMove(event) {
    const gesture = scrollGesture;
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (!gesture.scroller) {
      if (Math.hypot(dx, dy) < 8) return;
      gesture.axis = Math.abs(dx) >= Math.abs(dy) ? "y" : "x";
      for (let el = gesture.target; el && gesture.view.contains(el); el = el.parentElement) {
        const style = getComputedStyle(el), vertical = gesture.axis === "y";
        if (/(auto|scroll)/.test(vertical ? style.overflowY : style.overflowX) &&
            (vertical ? el.scrollHeight > el.clientHeight : el.scrollWidth > el.clientWidth)) {
          gesture.scroller = el;
          gesture.view.setPointerCapture(event.pointerId);
          break;
        }
      }
    }
    if (!gesture.scroller) return;
    event.preventDefault();
    if (gesture.axis === "y") gesture.scroller.scrollTop += dx;
    else gesture.scroller.scrollLeft -= dy;
    gesture.x = event.clientX;
    gesture.y = event.clientY;
  }
  function scrollEnd(event) {
    if (!scrollGesture || event.pointerId !== scrollGesture.id) return;
    const gesture = scrollGesture;
    if (event.type === "lostpointercapture" && event.target !== gesture.view) return;
    scrollGesture = null;
    if (gesture.scroller && event.type === "pointerup") suppressClick = event.pointerId;
    if (gesture.view.hasPointerCapture(event.pointerId)) gesture.view.releasePointerCapture(event.pointerId);
  }
  function scrollClick(event) {
    if (suppressClick === null || event.pointerId !== suppressClick) return;
    suppressClick = null;
    event.preventDefault();
    event.stopPropagation();
  }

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
      if (scrollGesture) scrollEnd({ pointerId: scrollGesture.id });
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
  shell.addEventListener("pointerdown", scrollStart);
  shell.addEventListener("pointermove", scrollMove);
  shell.addEventListener("pointerup", scrollEnd);
  shell.addEventListener("pointercancel", scrollEnd);
  shell.addEventListener("lostpointercapture", scrollEnd);
  shell.addEventListener("click", scrollClick, true);
  api.dispose = () => {
    if (scrollGesture) scrollEnd({ pointerId: scrollGesture.id });
    window.removeEventListener("resize", sync);
    touch.removeEventListener?.("change", sync);
    shell.removeEventListener("pointerdown", scrollStart);
    shell.removeEventListener("pointermove", scrollMove);
    shell.removeEventListener("pointerup", scrollEnd);
    shell.removeEventListener("pointercancel", scrollEnd);
    shell.removeEventListener("lostpointercapture", scrollEnd);
    shell.removeEventListener("click", scrollClick, true);
  };
  sync();
  return api;
})();
