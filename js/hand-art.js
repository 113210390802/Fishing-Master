"use strict";
/* ===== 钓鱼佬 · 3× 超采样吉卜力手绘风第一人称双手、半指路亚手套与猎装卷袖引擎 =====
 * 启动时离屏预烘焙高清手绘精灵 (约 15ms 一次性开销)，实时渲染每帧仅需数次 GPU drawImage (< 0.15ms/帧)。
 * 真实 2.4:1 成人手部解剖比例 + 三节指骨弧度 + 指尖次表面散射暖晕 + 半指真皮路亚手套 + 复古户外腕表。 */
const HandArt = (() => {
  const SUPERSAMPLE = 3; // 3× supersampled offscreen baking for ultra-crisp painterly brushwork
  let baked = null;
  let grainPattern = null;

  /* ---------- 柔和有机水彩纸与棉麻布纹颗粒 (一次生成，全精灵复用) ---------- */
  function getGrain(ctx) {
    if (grainPattern) return grainPattern;
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 96; c.height = 96;
    const g = c.getContext("2d");
    if (!g) return null;
    const img = g.createImageData(96, 96);
    const d = img.data;
    let seed = 133791;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let y = 0; y < 96; y++) {
      for (let x = 0; x < 96; x++) {
        const i = (y * 96 + x) * 4;
        const weave = ((x % 3 === 0 ? 10 : 0) + (y % 3 === 0 ? 10 : 0)) * 0.5;
        const v = Math.max(0, Math.min(255, Math.round(126 + (rnd() - 0.5) * 48 + weave - 5)));
        d[i] = v; d[i + 1] = v - 2; d[i + 2] = v - 6; d[i + 3] = 28;
      }
    }
    g.putImageData(img, 0, 0);
    grainPattern = ctx.createPattern(c, "repeat");
    return grainPattern;
  }

  function applyGrain(ctx, alpha = 0.24) {
    const pat = getGrain(ctx);
    if (!pat) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = pat;
    ctx.fillRect(-400, -400, 900, 900);
    ctx.restore();
  }

  function createSurface(logicalW, logicalH, originX, originY) {
    const c = document.createElement("canvas");
    c.width = Math.round(logicalW * SUPERSAMPLE);
    c.height = Math.round(logicalH * SUPERSAMPLE);
    const ctx = c.getContext("2d");
    ctx.scale(SUPERSAMPLE, SUPERSAMPLE);
    ctx.translate(originX, originY);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    return { canvas: c, ctx, lw: logicalW, lh: logicalH, ox: originX, oy: originY };
  }

  /* ---------- 解剖级三节指骨精细手绘函数 (绝非椭圆香肠或钳子!) ----------
   * joints: [[x0,y0], [x1,y1], [x2,y2], [x3,y3]] (MCP -> PIP -> DIP -> Tip)
   * radii:  [r0, r1, r2, r3] (每节半宽，带真实指节微凸与指腹收尖)
   * opts:   { lightDir: -1|+1 (哪侧受光: -1=上/左偏背侧), shade: 0..1 (远景暗度), nail: 'top'|'front'|'side'|'none', crease: true } */
  function drawArticulatedFinger(ctx, joints, radii, opts = {}) {
    const n = joints.length;
    if (n < 3) return;
    const lightSide = opts.lightSide ?? -1; // -1 uses normal (-ty, tx) pointing upward/dorsal
    const shade = opts.shade ?? 0;          // 0 = hero sunlit foreground, 0.35..0.65 = recessed back fingers
    const nailStyle = opts.nail || "top";
    const tipRound = opts.tipRound ?? 1.08;

    // Compute per-joint unit tangents & normals
    const tangs = [];
    const norms = [];
    for (let i = 0; i < n; i++) {
      const prev = joints[Math.max(0, i - 1)];
      const next = joints[Math.min(n - 1, i + 1)];
      const dx = next[0] - prev[0], dy = next[1] - prev[1];
      const len = Math.hypot(dx, dy) || 1;
      const tx = dx / len, ty = dy / len;
      tangs.push([tx, ty]);
      // Normal pointing toward dorsal/sunlit side
      let nx = -ty, ny = tx;
      if (lightSide < 0 && ny > 0.25) { nx = -nx; ny = -ny; }
      if (lightSide > 0 && ny < -0.25) { nx = -nx; ny = -ny; }
      // Keep consistent normal orientation along the finger chain
      if (i > 0 && (nx * norms[i - 1][0] + ny * norms[i - 1][1]) < 0) {
        nx = -nx; ny = -ny;
      }
      norms.push([nx, ny]);
    }

    const dorsal = [];
    const palmar = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = joints[i];
      const [nx, ny] = norms[i];
      const r = radii[i];
      // Subtle bony knuckle prominence on dorsal side at PIP/DIP; soft fleshy pad bulge on palmar side
      const dMul = (i === 1 || i === 2) ? 1.07 : 1.0;
      const pMul = i === 0 ? 1.08 : (i === 1 || i === 2) ? 0.94 : 0.96;
      dorsal.push([x + nx * r * dMul, y + ny * r * dMul]);
      palmar.push([x - nx * r * pMul, y - ny * r * pMul]);
    }

    const tip = joints[n - 1];
    const [ttx, tty] = tangs[n - 1];
    const tipR = radii[n - 1];
    const apexX = tip[0] + ttx * tipR * tipRound;
    const apexY = tip[1] + tty * tipR * tipRound;

    // Build closed organic 3-phalanx finger path
    const traceFingerPath = () => {
      ctx.beginPath();
      ctx.moveTo(dorsal[0][0], dorsal[0][1]);
      for (let i = 0; i < n - 1; i++) {
        const a = dorsal[i], b = dorsal[i + 1];
        const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
        if (i === 0) ctx.lineTo(mx, my);
        ctx.quadraticCurveTo(b[0], b[1], i === n - 2 ? b[0] : (b[0] + dorsal[i + 2][0]) * 0.5, i === n - 2 ? b[1] : (b[1] + dorsal[i + 2][1]) * 0.5);
      }
      // Sculpted rounded anatomical fingertip (flatter on dorsal nail side, fuller on fleshy pad side)
      ctx.bezierCurveTo(
        dorsal[n - 1][0] + ttx * tipR * 0.82, dorsal[n - 1][1] + tty * tipR * 0.82,
        apexX + norms[n - 1][0] * tipR * 0.42, apexY + norms[n - 1][1] * tipR * 0.42,
        apexX, apexY
      );
      ctx.bezierCurveTo(
        apexX - norms[n - 1][0] * tipR * 0.65, apexY - norms[n - 1][1] * tipR * 0.65,
        palmar[n - 1][0] + ttx * tipR * 0.92, palmar[n - 1][1] + tty * tipR * 0.92,
        palmar[n - 1][0], palmar[n - 1][1]
      );
      for (let i = n - 1; i > 0; i--) {
        const a = palmar[i], b = palmar[i - 1];
        // Slight fleshy pillow bulge between joints on the palmar underside
        const midX = (a[0] + b[0]) * 0.5 - norms[i][0] * radii[i] * 0.14;
        const midY = (a[1] + b[1]) * 0.5 - norms[i][1] * radii[i] * 0.14;
        ctx.quadraticCurveTo(midX, midY, b[0], b[1]);
      }
      if (opts.roundBase) {
        // Rounded knuckle-wrap cap when a finger wraps around from behind a rod cylinder (never a square chopped base!)
        const [btx, bty] = tangs[0];
        const r0 = radii[0];
        ctx.quadraticCurveTo(
          joints[0][0] - btx * r0 * 0.92,
          joints[0][1] - bty * r0 * 0.92,
          dorsal[0][0],
          dorsal[0][1]
        );
      }
      ctx.closePath();
    };

    // Palette blended smoothly by depth shade (warm Studio Ghibli sunlit flesh tones)
    const mix = (cA, cB, k) => {
      const r = Math.round(cA[0] + (cB[0] - cA[0]) * k);
      const g = Math.round(cA[1] + (cB[1] - cA[1]) * k);
      const b = Math.round(cA[2] + (cB[2] - cA[2]) * k);
      return `rgb(${r},${g},${b})`;
    };
    const hiCol   = mix([255, 236, 217], [218, 168, 138], shade);
    const midCol  = mix([241, 194, 162], [190, 134, 104], shade);
    const coreCol = mix([205, 138, 106], [148, 92, 68], shade);
    const rimCol  = mix([168, 114, 96],  [114, 72, 58], shade); // subtle cool water bounce on underside

    ctx.save();
    traceFingerPath();
    ctx.save();
    ctx.clip();

    // 1) Volumetric cross-section gouache fill
    const midJ = joints[Math.floor(n / 2)];
    const midN = norms[Math.floor(n / 2)];
    const avgR = radii[1] || radii[0];
    const grad = ctx.createLinearGradient(
      midJ[0] + midN[0] * avgR * 1.15, midJ[1] + midN[1] * avgR * 1.15,
      midJ[0] - midN[0] * avgR * 1.25, midJ[1] - midN[1] * avgR * 1.25
    );
    grad.addColorStop(0.00, hiCol);
    grad.addColorStop(0.38, midCol);
    grad.addColorStop(0.80, coreCol);
    grad.addColorStop(1.00, rimCol);
    ctx.fillStyle = grad;
    ctx.fill();

    // 2) Subsurface scattering (SSS) warm rosy blush at fingertip & knuckle joints!
    const blushA = 0.24 * (1 - shade * 0.45);
    const tipBlush = ctx.createRadialGradient(
      tip[0] + ttx * tipR * 0.2, tip[1] + tty * tipR * 0.2, 0.5,
      tip[0], tip[1], tipR * 2.1
    );
    tipBlush.addColorStop(0, `rgba(220, 96, 74, ${blushA.toFixed(3)})`);
    tipBlush.addColorStop(1, "rgba(220, 96, 74, 0)");
    ctx.fillStyle = tipBlush;
    ctx.fillRect(tip[0] - tipR * 3, tip[1] - tipR * 3, tipR * 6, tipR * 6);

    for (let i = 1; i < n - 1; i++) {
      const [jx, jy] = joints[i];
      const jr = radii[i];
      const kb = ctx.createRadialGradient(jx, jy, 0.4, jx, jy, jr * 1.5);
      kb.addColorStop(0, `rgba(216, 102, 76, ${(blushA * 0.65).toFixed(3)})`);
      kb.addColorStop(1, "rgba(216, 102, 76, 0)");
      ctx.fillStyle = kb;
      ctx.beginPath(); ctx.arc(jx, jy, jr * 1.5, 0, Math.PI * 2); ctx.fill();
    }

    // 3) Soft sunlit dorsal highlight band along phalanges
    if (shade < 0.45) {
      ctx.strokeStyle = `rgba(255, 248, 238, ${(0.48 * (1 - shade)).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.9, avgR * 0.42);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const hx = joints[i][0] + norms[i][0] * radii[i] * 0.54;
        const hy = joints[i][1] + norms[i][1] * radii[i] * 0.54;
        if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.stroke();
    }

    // 4) Subtle organic gouache grain inside skin
    applyGrain(ctx, 0.16);

    // 5) Delicate anatomical joint flexion creases (PIP & DIP)
    if (opts.crease !== false) {
      for (let i = 1; i < n - 1; i++) {
        const [jx, jy] = joints[i];
        const [nx, ny] = norms[i];
        const [tx, ty] = tangs[i];
        const r = radii[i];
        ctx.strokeStyle = `rgba(122, 58, 38, ${(0.44 - shade * 0.14).toFixed(3)})`;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        // Two tiny curved skin fold ticks across the knuckle/joint
        ctx.moveTo(jx + nx * r * 0.58 - tx * 0.5, jy + ny * r * 0.58 - ty * 0.5);
        ctx.quadraticCurveTo(jx + tx * 0.85, jy + ty * 0.85, jx - nx * r * 0.45 - tx * 0.3, jy - ny * r * 0.45 - ty * 0.3);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 240, 226, ${(0.34 - shade * 0.18).toFixed(3)})`;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(jx + nx * r * 0.52 + tx * 0.9, jy + ny * r * 0.52 + ty * 0.9);
        ctx.quadraticCurveTo(jx + tx * 1.5, jy + ty * 1.5, jx - nx * r * 0.25 + tx * 0.8, jy - ny * r * 0.25 + ty * 0.8);
        ctx.stroke();
      }
    }

    // 6) Translucent natural fingernail (never a harsh black cartoon oval!)
    if (nailStyle !== "none") {
      const ang = Math.atan2(tty, ttx);
      ctx.save();
      if (nailStyle === "top") {
        // Seen from side/3/4 on dorsal ridge of distal phalanx
        const nxPos = tip[0] + ttx * tipR * 0.18 + norms[n - 1][0] * tipR * 0.54;
        const nyPos = tip[1] + tty * tipR * 0.18 + norms[n - 1][1] * tipR * 0.54;
        ctx.translate(nxPos, nyPos);
        ctx.rotate(ang);
        const nl = tipR * 0.98, nw = tipR * 0.46;
        const ng = ctx.createLinearGradient(-nl, 0, nl, 0);
        ng.addColorStop(0, "rgba(232, 184, 166, 0.88)");
        ng.addColorStop(0.55, "rgba(252, 232, 222, 0.92)");
        ng.addColorStop(1, "rgba(255, 250, 245, 0.96)");
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.ellipse(0, 0, nl, nw, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(146, 86, 66, 0.42)";
        ctx.lineWidth = 0.52;
        ctx.stroke();
        // Tiny pearly specular gleam on nail plate
        ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
        ctx.beginPath();
        ctx.ellipse(nl * 0.12, -nw * 0.22, nl * 0.42, nw * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (nailStyle === "front") {
        // Seen curving cleanly at the fingertip crest (e.g. fingers wrapped around rod grip)
        const nxPos = tip[0] + ttx * tipR * 0.30;
        const nyPos = tip[1] + tty * tipR * 0.30;
        ctx.translate(nxPos, nyPos);
        ctx.rotate(ang);
        const nl = tipR * 0.68, nw = tipR * 0.62;
        const ng = ctx.createLinearGradient(-nl, 0, nl, 0);
        ng.addColorStop(0, "rgba(236, 192, 174, 0.86)");
        ng.addColorStop(0.65, "rgba(253, 236, 226, 0.94)");
        ng.addColorStop(1, "rgba(255, 252, 248, 0.96)");
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.roundRect(-nl * 0.72, -nw * 0.85, nl * 1.48, nw * 1.70, nw * 0.55);
        ctx.fill();
        ctx.strokeStyle = "rgba(142, 82, 62, 0.42)";
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore(); // unclip

    // 7) Variable-weight painterly warm-sepia ink contour (thin on sunlit ridge, richer on shadow side)
    ctx.strokeStyle = `rgba(92, 48, 30, ${(0.56 - shade * 0.10).toFixed(3)})`;
    ctx.lineWidth = 0.72;
    traceFingerPath();
    ctx.stroke();

    // Richer warm shadow ink strictly along the underside palmar edge + fingertip lower curve
    ctx.strokeStyle = `rgba(68, 34, 22, ${(0.76 - shade * 0.12).toFixed(3)})`;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.bezierCurveTo(
      apexX - norms[n - 1][0] * tipR * 0.65, apexY - norms[n - 1][1] * tipR * 0.65,
      palmar[n - 1][0] + ttx * tipR * 0.92, palmar[n - 1][1] + tty * tipR * 0.92,
      palmar[n - 1][0], palmar[n - 1][1]
    );
    for (let i = n - 1; i > 0; i--) {
      const a = palmar[i], b = palmar[i - 1];
      const midX = (a[0] + b[0]) * 0.5 - norms[i][0] * radii[i] * 0.14;
      const midY = (a[1] + b[1]) * 0.5 - norms[i][1] * radii[i] * 0.14;
      ctx.quadraticCurveTo(midX, midY, b[0], b[1]);
    }
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- 半指路亚手套腕带扣环 (连接手掌与手腕的精致解剖锚环!) ---------- */
  function drawGloveWristStrap(ctx, x, y, halfH, ang, flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const s = flip ? -1 : 1;
    const strapW = 8.4;

    // Dark oiled-leather ergonomic wrist strap wrapping cleanly around the wrist joint
    const lg = ctx.createLinearGradient(0, -halfH, 0, halfH);
    lg.addColorStop(0.0, "#684832");
    lg.addColorStop(0.28, "#4c3323");
    lg.addColorStop(0.76, "#2c1d15");
    lg.addColorStop(1.0, "#1d1410");

    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(-strapW * 0.5, -halfH);
    ctx.quadraticCurveTo(-strapW * 0.5 - s * 2.0, 0, -strapW * 0.5, halfH);
    ctx.lineTo(strapW * 0.5, halfH * 0.98);
    ctx.quadraticCurveTo(strapW * 0.5 - s * 2.0, 0, strapW * 0.5, -halfH * 0.98);
    ctx.closePath();
    ctx.fill();

    // Top sunlit leather highlight + tiny stitched edge
    ctx.strokeStyle = "rgba(218, 178, 136, 0.42)";
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-strapW * 0.32, -halfH * 0.85);
    ctx.lineTo(strapW * 0.32, -halfH * 0.85);
    ctx.stroke();

    ctx.strokeStyle = "rgba(232, 206, 162, 0.50)";
    ctx.lineWidth = 0.6;
    ctx.setLineDash([1.6, 1.8]);
    ctx.beginPath();
    ctx.moveTo(0, -halfH * 0.82);
    ctx.quadraticCurveTo(-s * 1.8, 0, 0, halfH * 0.82);
    ctx.stroke();
    ctx.setLineDash([]);

    // Matte antique-brass clasp tab on top side of wrist strap
    const bg = ctx.createLinearGradient(-3, -halfH * 0.5, 3, -halfH * 0.1);
    bg.addColorStop(0, "#f2d692");
    bg.addColorStop(0.55, "#b68c44");
    bg.addColorStop(1, "#6b4f22");
    ctx.fillStyle = bg;
    ctx.strokeStyle = "rgba(38, 24, 14, 0.78)";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.roundRect(-2.4, -halfH * 0.58, 4.8, 5.2, 1.3);
    ctx.fill();
    ctx.stroke();

    // Soft warm sepia strap border
    ctx.strokeStyle = "rgba(32, 20, 14, 0.76)";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-strapW * 0.5, -halfH);
    ctx.quadraticCurveTo(-strapW * 0.5 - s * 2.0, 0, -strapW * 0.5, halfH);
    ctx.lineTo(strapW * 0.5, halfH * 0.98);
    ctx.quadraticCurveTo(strapW * 0.5 - s * 2.0, 0, strapW * 0.5, -halfH * 0.98);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- 1) 居中直立鱼竿·右手背面托掌层 (垂直竿柄后方的内掌阴影与手背缘) ----------
   * 逻辑坐标原点 (0,0) = 直立竿握把中心 hGrip；-Y 垂直向上指向竿尖，+Y 向下指向竿尾，+X 指向右小臂 */
  function bakeRightHandBack() {
    const s = createSurface(84, 88, 38, 44);
    const { ctx } = s;

    // Warm deep inner palm shadow behind the vertical rod cylinder
    const backG = ctx.createLinearGradient(-12, -16, 18, 16);
    backG.addColorStop(0, "#4c6558");
    backG.addColorStop(0.45, "#2d4037");
    backG.addColorStop(1, "#1a2621");
    ctx.fillStyle = backG;
    ctx.beginPath();
    ctx.moveTo(-11.5, -17.5);
    ctx.bezierCurveTo(-13.5, -5, -13.0, 8, -10.5, 16.5);
    ctx.quadraticCurveTo(2, 19.5, 15.5, 16.0);
    ctx.lineTo(18.5, -11.5);
    ctx.quadraticCurveTo(4, -20.5, -11.5, -17.5);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    applyGrain(ctx, 0.22);
    ctx.restore();

    ctx.strokeStyle = "rgba(30, 22, 18, 0.72)";
    ctx.lineWidth = 0.85;
    ctx.stroke();
    return s;
  }

  /* ---------- 2) 居中直立鱼竿·右手前景层 (四指圆润包握直立轮座 + 半指路亚手套 + 向上顶压大拇指!) ----------
   * 逻辑坐标原点 (0,0) = 直立竿握把中心 hGrip；腕带锚点在 (+27.5, +11.5) 面向右下方右小臂 */
  function bakeRightHandFront() {
    const s = createSurface(106, 98, 44, 50);
    const { ctx } = s;

    // 0) Soft contact shadow cast onto the vertical rod grip right beneath the wrapping fingers
    const aoG = ctx.createRadialGradient(-2, 0, 2, -1, 1, 20);
    aoG.addColorStop(0, "rgba(18, 12, 10, 0.36)");
    aoG.addColorStop(0.7, "rgba(18, 12, 10, 0.14)");
    aoG.addColorStop(1, "rgba(18, 12, 10, 0)");
    ctx.fillStyle = aoG;
    ctx.beginPath();
    ctx.ellipse(-1, 1, 14, 21, 0.05, 0, Math.PI * 2);
    ctx.fill();

    // 1) Four anatomically rounded curled fingers wrapping horizontally around the upright rod grip!
    // roundBase:true eliminates any flat chopped edge where the fingers wrap around the left rim of the rod!
    // Pinky (bottom, slightly slimmer & tucked)
    drawArticulatedFinger(
      ctx,
      [[-8.2, 14.5], [-2.2, 14.8], [3.6, 14.2], [7.8, 12.8]],
      [2.6, 2.55, 2.3, 2.05],
      { lightSide: -1, shade: 0.24, nail: "front", tipRound: 0.92, roundBase: true }
    );
    // Ring finger (below reel stem)
    drawArticulatedFinger(
      ctx,
      [[-9.5, 8.8], [-2.8, 9.2], [3.8, 8.6], [8.2, 7.2]],
      [2.95, 2.9, 2.65, 2.35],
      { lightSide: -1, shade: 0.14, nail: "front", tipRound: 0.96, roundBase: true }
    );
    // Middle finger (above reel stem — strongest central wrap!)
    drawArticulatedFinger(
      ctx,
      [[-10.2, -3.2], [-3.2, -3.6], [3.8, -3.8], [8.6, -4.6]],
      [3.15, 3.1, 2.8, 2.45],
      { lightSide: -1, shade: 0.05, nail: "front", tipRound: 1.0, roundBase: true }
    );
    // Index finger (upper hero finger wrapping tightly around upright foregrip!)
    drawArticulatedFinger(
      ctx,
      [[-9.8, -10.2], [-3.0, -10.8], [3.8, -10.4], [8.5, -10.2]],
      [3.05, 3.0, 2.7, 2.35],
      { lightSide: -1, shade: 0.0, nail: "front", tipRound: 1.0, roundBase: true }
    );

    // 2) Tailored Half-Finger Angler's Glove covering right palm-heel, thumb web & angled wrist!
    const traceGlove = () => {
      ctx.beginPath();
      ctx.moveTo(31.5, 4.2);
      // Sunlit upper radial bridge curving up-left toward thumb opening
      ctx.bezierCurveTo(23.5, -2.5, 16.5, -9.8, 9.8, -12.6);
      // Stitched vertical thumb & finger palm wrap edge
      ctx.bezierCurveTo(6.2, -8.8, 5.2, -1.5, 5.8, 5.8);
      ctx.bezierCurveTo(6.5, 11.8, 10.5, 16.2, 16.5, 18.2);
      // Lower ulnar palm flowing down-right to the wrist strap
      ctx.bezierCurveTo(21.2, 19.6, 25.0, 19.8, 26.8, 20.4);
      ctx.closePath();
    };

    ctx.save();
    traceGlove();
    ctx.save();
    ctx.clip();

    const glG = ctx.createLinearGradient(12, -12, 24, 20);
    glG.addColorStop(0.0, "#5e7d6c");
    glG.addColorStop(0.38, "#3f584b");
    glG.addColorStop(0.76, "#283931");
    glG.addColorStop(1.0, "#1c2823");
    ctx.fillStyle = glG;
    ctx.fill();

    // Warm saddle-cognac suede reinforcement patch over the thenar grip pad!
    const suedeG = ctx.createLinearGradient(6, -8, 19, 16);
    suedeG.addColorStop(0.0, "#cd905e");
    suedeG.addColorStop(0.50, "#9e653d");
    suedeG.addColorStop(1.0, "#683f25");
    ctx.fillStyle = suedeG;
    ctx.beginPath();
    ctx.moveTo(8.5, -13.0);
    ctx.bezierCurveTo(14.5, -6.5, 18.5, 3.5, 22.0, 19.5);
    ctx.lineTo(4, 19.5);
    ctx.lineTo(4, -13.5);
    ctx.closePath();
    ctx.fill();

    // Crisp cream saddle-stitch line along suede seam
    ctx.strokeStyle = "rgba(244, 224, 188, 0.58)";
    ctx.lineWidth = 0.65;
    ctx.setLineDash([1.6, 1.8]);
    ctx.beginPath();
    ctx.moveTo(9.8, -11.5);
    ctx.bezierCurveTo(15.2, -5.2, 19.0, 4.2, 22.2, 18.2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sunlit upper fabric seam highlight
    ctx.strokeStyle = "rgba(186, 218, 198, 0.38)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(28.5, 3.2);
    ctx.bezierCurveTo(22.0, -2.6, 16.0, -8.8, 11.2, -11.2);
    ctx.stroke();

    applyGrain(ctx, 0.28);
    ctx.restore();

    ctx.strokeStyle = "rgba(32, 22, 16, 0.80)";
    ctx.lineWidth = 1.02;
    traceGlove();
    ctx.stroke();
    ctx.restore();

    // 3) Hero Sculpted Articulated Right Thumb sweeping UP along the right-front ridge of the upright rod!
    drawArticulatedFinger(
      ctx,
      [[11.8, -8.2], [7.2, -15.8], [1.6, -21.2], [-3.8, -23.8]],
      [4.4, 3.95, 3.45, 2.95],
      { lightSide: -1, shade: 0.0, nail: "top", tipRound: 1.05 }
    );

    // 4) Ergonomic leather & antique-brass glove wrist strap anchored at angled wrist pivot (+28.5, +12.2)
    drawGloveWristStrap(ctx, 28.5, 12.2, 9.4, 0.42, false);

    return s;
  }

  /* ---------- 3) 左手摇轮背面层 (T 字握丸后方的柔和弯曲中指、无名指与小指 + 掌心暗影!) ----------
   * 逻辑坐标原点 (0,0) = 握丸中心；+X 指向手前方，-X 指向左腕关节 (-34, +3) */
  function bakeLeftCrankBack() {
    const s = createSurface(96, 84, 56, 40);
    const { ctx } = s;

    // Soft inner palm hollow behind the wooden T-knob
    const pG = ctx.createRadialGradient(-6, 4, 2, -6, 5, 16);
    pG.addColorStop(0, "#8f543d");
    pG.addColorStop(0.65, "#b37355");
    pG.addColorStop(1, "rgba(140, 84, 60, 0)");
    ctx.fillStyle = pG;
    ctx.beginPath();
    ctx.ellipse(-6, 5, 13, 11, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Pinky finger curled naturally underneath in receding warm shadow
    drawArticulatedFinger(
      ctx,
      [[-15.5, 6.2], [-7.5, 10.4], [-0.8, 12.2], [3.6, 11.4]],
      [2.85, 2.55, 2.25, 1.95],
      { lightSide: -1, shade: 0.50, nail: "none", tipRound: 0.96 }
    );
    // Ring finger cascading cleanly above pinky
    drawArticulatedFinger(
      ctx,
      [[-13.5, 2.0], [-4.2, 6.0], [3.2, 8.2], [7.8, 7.2]],
      [3.15, 2.85, 2.55, 2.2],
      { lightSide: -1, shade: 0.38, nail: "none", tipRound: 1.0 }
    );
    // Middle finger arching gracefully just behind the index finger to cradle the back of the T-knob!
    drawArticulatedFinger(
      ctx,
      [[-12.0, -5.8], [-2.0, -9.2], [6.8, -6.2], [11.2, -0.4]],
      [3.4, 3.1, 2.75, 2.35],
      { lightSide: -1, shade: 0.28, nail: "top", tipRound: 1.04 }
    );
    return s;
  }

  /* ---------- 4) 左手摇轮前景层 (3/4 手背真实 5 指姿态：半指手套 + 三节弯钩食指 + 对捏拇指 + 腕带!) ---------- */
  function bakeLeftCrankFront() {
    const s = createSurface(112, 86, 62, 42);
    const { ctx } = s;

    // 1) Sculpted Articulated Left Index Finger curving naturally across 2 clear joints over top of T-knob!
    drawArticulatedFinger(
      ctx,
      [[-11.8, -7.8], [-2.2, -12.2], [6.2, -9.4], [9.4, -3.2]],
      [3.55, 3.25, 2.9, 2.45],
      { lightSide: -1, shade: 0.0, nail: "top", tipRound: 1.06 }
    );

    // 2) Sculpted Articulated Left Thumb sweeping from thenar pad to press lower-near face of T-knob!
    drawArticulatedFinger(
      ctx,
      [[-15.0, 5.4], [-6.6, 9.2], [1.6, 8.6], [7.6, 4.4]],
      [4.25, 3.85, 3.4, 2.95],
      { lightSide: -1, shade: 0.04, nail: "top", tipRound: 1.04 }
    );

    // 3) Tailored Half-Finger Angler's Glove covering dorsal hand, metacarpal bridge & wrist!
    // Properly proportioned: spans x = -35 (wrist strap) to x = -9 (MCP knuckles), height ~20!
    const traceLeftGlove = () => {
      ctx.beginPath();
      ctx.moveTo(-35.5, -5.8);
      // Sunlit graceful dorsal slope up to the MCP knuckle ridge
      ctx.bezierCurveTo(-27.5, -9.6, -18.5, -11.4, -10.8, -10.4);
      // Curved stitched index/middle finger cutout
      ctx.bezierCurveTo(-8.2, -8.2, -7.6, -4.0, -9.4, -0.8);
      // Snug cognac-suede thumb web curving cleanly around thumb base
      ctx.bezierCurveTo(-11.2, 2.0, -11.6, 5.2, -13.6, 8.8);
      // Lower palm heel tapering organically into wrist
      ctx.bezierCurveTo(-18.5, 11.4, -26.5, 11.2, -35.2, 9.8);
      ctx.closePath();
    };

    ctx.save();
    traceLeftGlove();
    ctx.save();
    ctx.clip();

    // Rich olive-slate woven back fabric with upper-left Studio Ghibli sunlight
    const lGlG = ctx.createLinearGradient(-22, -12, -18, 12);
    lGlG.addColorStop(0.0, "#5e7d6c");
    lGlG.addColorStop(0.38, "#3f584b");
    lGlG.addColorStop(0.78, "#283931");
    lGlG.addColorStop(1.0, "#1c2823");
    ctx.fillStyle = lGlG;
    ctx.fill();

    // Cognac suede knuckle-guard & thumb-web reinforcement trim
    const knG = ctx.createLinearGradient(-15, -11, -10, 10);
    knG.addColorStop(0.0, "#ce9260");
    knG.addColorStop(0.50, "#9f663e");
    knG.addColorStop(1.0, "#683f25");
    ctx.fillStyle = knG;
    ctx.beginPath();
    ctx.moveTo(-15.5, -11.5);
    ctx.bezierCurveTo(-14.5, -4.5, -16.5, 3.5, -19.5, 11.5);
    ctx.lineTo(-6, 11.5);
    ctx.lineTo(-6, -11.5);
    ctx.closePath();
    ctx.fill();

    // Crisp cream saddle-stitching along leather reinforcement edge
    ctx.strokeStyle = "rgba(245, 226, 190, 0.56)";
    ctx.lineWidth = 0.65;
    ctx.setLineDash([1.6, 1.8]);
    ctx.beginPath();
    ctx.moveTo(-16.2, -9.8);
    ctx.bezierCurveTo(-15.5, -3.5, -17.2, 3.5, -19.8, 9.8);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sunlit metacarpal fabric ridge highlight & natural cloth folds
    ctx.strokeStyle = "rgba(188, 220, 200, 0.38)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-31.5, -7.2);
    ctx.bezierCurveTo(-24.5, -9.8, -17.5, -10.5, -12.0, -9.5);
    ctx.stroke();

    ctx.strokeStyle = "rgba(18, 30, 24, 0.36)";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-27.5, -3.5); ctx.quadraticCurveTo(-22.5, -1.5, -18.5, -2.5);
    ctx.moveTo(-28.5, 3.2);  ctx.quadraticCurveTo(-23.5, 4.8, -19.2, 3.5);
    ctx.stroke();

    applyGrain(ctx, 0.28);
    ctx.restore();

    // Soft warm dark border + leather cuff binding at finger cutouts
    ctx.strokeStyle = "rgba(32, 22, 16, 0.80)";
    ctx.lineWidth = 1.02;
    traceLeftGlove();
    ctx.stroke();

    ctx.strokeStyle = "rgba(86, 56, 36, 0.90)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10.8, -10.2);
    ctx.bezierCurveTo(-8.2, -8.0, -7.6, -4.0, -9.4, -0.8);
    ctx.stroke();
    ctx.restore();

    // 4) Leather & antique-brass glove wrist strap anchored at left wrist pivot (-34.5, +2.0)
    drawGloveWristStrap(ctx, -34.5, 2.0, 8.6, -0.05, true);
    return s;
  }

  /* ---------- 5) 左手泄力打滑微张后撤精灵 (全部 5 根三节指骨自然张开!) ---------- */
  function bakeLeftSlipFront() {
    const s = createSurface(118, 92, 62, 46);
    const { ctx } = s;

    // Back-to-front articulated fanned 5 fingers (Pinky -> Ring -> Middle -> Index -> Thumb)
    drawArticulatedFinger(
      ctx,
      [[-15.5, 3.2], [-6.5, 3.0], [1.5, 1.5], [7.2, -0.4]],
      [2.65, 2.35, 2.05, 1.8],
      { lightSide: -1, shade: 0.42, nail: "none", tipRound: 0.98 }
    );
    drawArticulatedFinger(
      ctx,
      [[-13.5, -0.8], [-3.2, -2.2], [5.8, -4.2], [12.4, -6.2]],
      [3.0, 2.7, 2.35, 2.05],
      { lightSide: -1, shade: 0.28, nail: "top", tipRound: 1.0 }
    );
    drawArticulatedFinger(
      ctx,
      [[-12.2, -4.6], [-1.2, -7.8], [8.6, -9.8], [16.0, -10.8]],
      [3.25, 2.95, 2.6, 2.2],
      { lightSide: -1, shade: 0.14, nail: "top", tipRound: 1.04 }
    );
    drawArticulatedFinger(
      ctx,
      [[-11.8, -7.8], [-1.8, -13.2], [7.4, -15.6], [14.6, -15.4]],
      [3.35, 3.05, 2.7, 2.3],
      { lightSide: -1, shade: 0.0, nail: "top", tipRound: 1.05 }
    );
    drawArticulatedFinger(
      ctx,
      [[-14.8, 5.2], [-6.2, 10.6], [2.4, 13.4], [9.6, 13.0]],
      [4.15, 3.75, 3.3, 2.85],
      { lightSide: -1, shade: 0.04, nail: "top", tipRound: 1.04 }
    );

    // Matching Half-Finger Angler's Glove covering palm/dorsum
    const traceSlipGlove = () => {
      ctx.beginPath();
      ctx.moveTo(-35.5, -5.8);
      ctx.bezierCurveTo(-27.5, -9.6, -18.5, -11.4, -10.8, -10.2);
      ctx.bezierCurveTo(-8.4, -7.4, -8.2, -2.5, -10.2, 1.5);
      ctx.bezierCurveTo(-11.8, 4.5, -12.2, 7.2, -14.2, 9.6);
      ctx.bezierCurveTo(-19.5, 11.8, -27.0, 11.4, -35.2, 9.8);
      ctx.closePath();
    };

    ctx.save();
    traceSlipGlove();
    ctx.save();
    ctx.clip();
    const lGlG = ctx.createLinearGradient(-22, -12, -18, 12);
    lGlG.addColorStop(0.0, "#5e7d6c");
    lGlG.addColorStop(0.38, "#3f584b");
    lGlG.addColorStop(0.78, "#283931");
    lGlG.addColorStop(1.0, "#1c2823");
    ctx.fillStyle = lGlG;
    ctx.fill();

    const knG = ctx.createLinearGradient(-15, -11, -10, 10);
    knG.addColorStop(0.0, "#ce9260");
    knG.addColorStop(0.50, "#9f663e");
    knG.addColorStop(1.0, "#683f25");
    ctx.fillStyle = knG;
    ctx.beginPath();
    ctx.moveTo(-15.5, -11.5);
    ctx.bezierCurveTo(-14.5, -4.5, -16.5, 3.5, -19.5, 11.5);
    ctx.lineTo(-6, 11.5);
    ctx.lineTo(-6, -11.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(245, 226, 190, 0.56)";
    ctx.lineWidth = 0.65;
    ctx.setLineDash([1.6, 1.8]);
    ctx.beginPath();
    ctx.moveTo(-16.2, -9.8);
    ctx.bezierCurveTo(-15.5, -3.5, -17.2, 3.5, -19.8, 9.8);
    ctx.stroke();
    ctx.setLineDash([]);

    applyGrain(ctx, 0.28);
    ctx.restore();
    ctx.strokeStyle = "rgba(32, 22, 16, 0.80)";
    ctx.lineWidth = 1.02;
    traceSlipGlove();
    ctx.stroke();
    ctx.restore();

    drawGloveWristStrap(ctx, -34.5, 2.0, 8.6, -0.05, true);
    return s;
  }

  /* ---------- 6) 吉卜力水彩风柔和褶皱猎装卷袖小臂 (含自然肌理裸腕、亚麻卷边袖口与左手复古腕表!) ----------
   * 逻辑坐标原点 (0,0) = 腕关节连接中心 (被手套腕带完美覆压!)；+X 沿小臂延伸至肘部 (0 .. 220)；-Y 为受光上侧 */
  function bakeSleeve(withWatch) {
    const s = createSurface(344, 76, 18, 38);
    const { ctx } = s;

    // 1) Sculpted sunlit bare wrist skin emerging from the hollow rolled cuff (-6 .. +22)
    // Extends to -6 so it tucks cleanly inside the glove's leather wrist strap with ZERO gap!
    const wristG = ctx.createLinearGradient(6, -11, 6, 11);
    wristG.addColorStop(0.00, "#fde5cf");
    wristG.addColorStop(0.42, "#edbda0");
    wristG.addColorStop(0.82, "#c68462");
    wristG.addColorStop(1.00, "#9e664f");

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-6, -8.2);
    ctx.quadraticCurveTo(6, -8.9, 21, -9.8);
    ctx.lineTo(21, 9.8);
    ctx.quadraticCurveTo(6, 9.0, -6, 8.2);
    ctx.closePath();
    ctx.fillStyle = wristG;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Subtle wrist ulnar bone highlight & soft cast shadow from the rolled cuff
    ctx.strokeStyle = "rgba(255, 248, 238, 0.42)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, -5.2); ctx.quadraticCurveTo(8, -5.6, 17, -6.2);
    ctx.stroke();

    ctx.fillStyle = "rgba(74, 38, 24, 0.28)";
    ctx.beginPath();
    ctx.ellipse(18.2, 0, 3.6, 10.6, 0, 0, Math.PI * 2);
    ctx.fill();
    applyGrain(ctx, 0.16);
    ctx.restore();

    ctx.strokeStyle = "rgba(74, 38, 24, 0.64)";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-6, -8.2); ctx.quadraticCurveTo(6, -8.9, 21, -9.8);
    ctx.moveTo(-6, 8.2);  ctx.quadraticCurveTo(6, 9.0, 21, 9.8);
    ctx.stroke();
    ctx.restore();

    // 1.5) Classic vintage angler's field wristwatch on the left wrist (peeking neatly before the cuff!)
    if (withWatch) {
      ctx.save();
      ctx.translate(8.5, 0);
      // Stitched dark espresso leather watch strap wrapping around wrist
      const stG = ctx.createLinearGradient(0, -9.6, 0, 9.6);
      stG.addColorStop(0, "#68442c");
      stG.addColorStop(0.5, "#42291a");
      stG.addColorStop(1, "#22140d");
      ctx.fillStyle = stG;
      ctx.strokeStyle = "rgba(26, 16, 12, 0.78)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(-2.6, -9.3);
      ctx.quadraticCurveTo(-4.0, 0, -2.6, 9.3);
      ctx.lineTo(2.6, 9.5);
      ctx.quadraticCurveTo(1.2, 0, 2.6, -9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Matte antique-brass round watch case (foreshortened ellipse on dorsal-side wrist!)
      const caseG = ctx.createRadialGradient(-1, -4.5, 0.5, 0, -2.2, 6.2);
      caseG.addColorStop(0, "#f5dc9e");
      caseG.addColorStop(0.55, "#b88e46");
      caseG.addColorStop(1, "#5c421c");
      ctx.fillStyle = caseG;
      ctx.beginPath();
      ctx.ellipse(0.2, -2.0, 4.8, 6.2, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Warm cream watch dial + tiny dark hands + glass gleam
      ctx.fillStyle = "#f4edd8";
      ctx.beginPath();
      ctx.ellipse(0.0, -2.1, 3.6, 4.9, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2b3830";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(0.0, -2.1); ctx.lineTo(-1.2, -4.6);
      ctx.moveTo(0.0, -2.1); ctx.lineTo(1.9, -1.6);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
      ctx.beginPath();
      ctx.ellipse(-1.1, -4.2, 1.5, 0.9, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2) Organic Draped Outdoor Field-Jacket Sleeve (soft non-straight billow, realistic cloth folds & gouache wash!)
    const traceSleeve = () => {
      ctx.beginPath();
      ctx.moveTo(26, -12.0);
      // Organic slight fabric drape waves along the upper sunlit sleeve contour
      ctx.bezierCurveTo(72, -15.4, 134, -14.6, 198, -18.4);
      ctx.bezierCurveTo(246, -21.0, 286, -20.6, 322, -23.0);
      ctx.lineTo(322, 24.8);
      // Natural heavier gravity sag along the shaded underside of the sleeve!
      ctx.bezierCurveTo(268, 24.4, 206, 22.8, 148, 19.6);
      ctx.bezierCurveTo(96, 16.6, 54, 15.8, 26, 12.2);
      ctx.closePath();
    };

    ctx.save();
    traceSleeve();
    ctx.save();
    ctx.clip();

    const slvG = ctx.createLinearGradient(95, -20, 95, 22);
    slvG.addColorStop(0.00, "#63856d"); // sunlit sage-olive top
    slvG.addColorStop(0.28, "#45624f");
    slvG.addColorStop(0.68, "#293e32");
    slvG.addColorStop(0.90, "#1c2c24");
    slvG.addColorStop(1.00, "#27413d"); // cool river-aqua bounce light underneath!
    ctx.fillStyle = slvG;
    ctx.fill();

    // Soft painterly gouache sunlit ridges & deep diagonal cloth gather folds
    const foldHighlights = [
      [34, -9.2, 74, -12.4, 118, -10.8],
      [92, -11.5, 142, -15.2, 198, -14.8],
    ];
    ctx.strokeStyle = "rgba(164, 198, 168, 0.28)";
    ctx.lineWidth = 3.2;
    foldHighlights.forEach(([x0, y0, cx, cy, x1, y1]) => {
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
    });

    // Soft feathered painterly gouache cloth drapery washes (never harsh parallel lines!)
    const drapery = [
      [52, 6, 44, 11, -0.22, "rgba(18, 32, 24, 0.22)"],
      [118, 8, 56, 13, -0.18, "rgba(18, 32, 24, 0.20)"],
      [196, 10, 68, 15, -0.14, "rgba(18, 32, 24, 0.18)"],
      [88, -8, 48, 8, -0.12, "rgba(166, 202, 174, 0.16)"],
      [172, -11, 62, 9, -0.10, "rgba(166, 202, 174, 0.14)"],
    ];
    drapery.forEach(([dx, dy, rx, ry, rot, col]) => {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rot);
      const dg = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
      dg.addColorStop(0, col);
      dg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = dg;
      ctx.scale(1, ry / rx);
      ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // Cast shadow right behind the rolled-up cuff fold
    const cuffSh = ctx.createLinearGradient(25, 0, 38, 0);
    cuffSh.addColorStop(0, "rgba(14, 24, 18, 0.45)");
    cuffSh.addColorStop(1, "rgba(14, 24, 18, 0)");
    ctx.fillStyle = cuffSh;
    ctx.fillRect(24, -22, 16, 44);

    applyGrain(ctx, 0.32);
    ctx.restore();

    // Soft variable-weight dark-pine sleeve outline
    ctx.strokeStyle = "rgba(22, 34, 26, 0.78)";
    ctx.lineWidth = 1.05;
    traceSleeve();
    ctx.stroke();
    ctx.restore();

    // 3) Hand-Rolled Warm Cream-Linen Cuff (soft irregular roll, hollow rim lip, stitching & horn button!)
    const traceCuff = () => {
      ctx.beginPath();
      ctx.moveTo(19.5, -11.8);
      ctx.quadraticCurveTo(15.6, 0, 19.5, 11.8);
      ctx.quadraticCurveTo(24.5, 13.0, 29.5, 12.6);
      ctx.quadraticCurveTo(26.2, 0, 29.5, -12.6);
      ctx.quadraticCurveTo(24.5, -13.0, 19.5, -11.8);
      ctx.closePath();
    };

    ctx.save();
    traceCuff();
    ctx.save();
    ctx.clip();

    const cuffG = ctx.createLinearGradient(23, -13, 23, 13);
    cuffG.addColorStop(0.00, "#faf3e3");
    cuffG.addColorStop(0.45, "#e6dac2");
    cuffG.addColorStop(0.84, "#b8aa90");
    cuffG.addColorStop(1.00, "#8f836e");
    ctx.fillStyle = cuffG;
    ctx.fill();

    // Soft fabric roll tuck crease & stitch dashes
    ctx.strokeStyle = "rgba(132, 116, 92, 0.42)";
    ctx.lineWidth = 0.75;
    ctx.setLineDash([1.6, 1.8]);
    ctx.beginPath();
    ctx.moveTo(24.8, -11.5);
    ctx.quadraticCurveTo(21.4, 0, 24.8, 11.5);
    ctx.stroke();
    ctx.setLineDash([]);

    applyGrain(ctx, 0.25);
    ctx.restore();

    ctx.strokeStyle = "rgba(56, 46, 34, 0.74)";
    ctx.lineWidth = 0.95;
    traceCuff();
    ctx.stroke();

    // Small carved dark-horn button with tiny thread cross
    ctx.fillStyle = "#543b24";
    ctx.strokeStyle = "rgba(255, 244, 224, 0.46)";
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(24.0, -5.0, 2.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    return s;
  }

  function ensureBaked() {
    if (baked || typeof document === "undefined") return baked;
    baked = {
      rightBack: bakeRightHandBack(),
      rightFront: bakeRightHandFront(),
      leftCrankBack: bakeLeftCrankBack(),
      leftCrankFront: bakeLeftCrankFront(),
      leftSlipFront: bakeLeftSlipFront(),
      rightSleeve: bakeSleeve(false),
      leftSleeve: bakeSleeve(true),
    };
    return baked;
  }

  /* ---------- 高速渲染辅助接口 (每帧零分配，单次 GPU drawImage 即可!) ---------- */
  function blit(ctx, sprite, x, y, ang, scale) {
    if (!sprite || !sprite.canvas) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(scale, scale);
    ctx.drawImage(sprite.canvas, -sprite.ox, -sprite.oy, sprite.lw, sprite.lh);
    ctx.restore();
  }

  /* 将小臂精灵精准拉伸/对准在手腕锚点 (wristX, wristY) -> 屏幕外肘部 (elbowX, elbowY) 之间 */
  function drawSleeve(ctx, isLeft, wristX, wristY, elbowX, elbowY, scale) {
    const b = ensureBaked();
    if (!b) return;
    const sp = isLeft ? b.leftSleeve : b.rightSleeve;
    const dx = elbowX - wristX, dy = elbowY - wristY;
    const dist = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    // Keep natural forearm thickness while ensuring sleeve smoothly extends all the way past the viewport edge!
    const needLen = Math.max(1.0, (dist + 18 * scale) / (314 * scale));
    ctx.save();
    ctx.translate(wristX, wristY);
    ctx.rotate(ang);
    // Flip vertically if elbow is to the left so sunlit upper edge (-Y) always faces skyward!
    const flipY = Math.cos(ang) < 0 ? -1 : 1;
    ctx.scale(scale * needLen, scale * flipY);
    ctx.drawImage(sp.canvas, -sp.ox, -sp.oy, sp.lw, sp.lh);
    ctx.restore();
  }

  function drawRightBack(ctx, x, y, ang, scale) {
    const b = ensureBaked();
    if (b) blit(ctx, b.rightBack, x, y, ang, scale);
  }

  function drawRightFront(ctx, x, y, ang, scale) {
    const b = ensureBaked();
    if (b) blit(ctx, b.rightFront, x, y, ang, scale);
  }

  function drawLeftBack(ctx, x, y, ang, scale) {
    const b = ensureBaked();
    if (b) blit(ctx, b.leftCrankBack, x, y, ang, scale);
  }

  function drawLeftFront(ctx, x, y, ang, scale, slipping) {
    const b = ensureBaked();
    if (b) blit(ctx, slipping ? b.leftSlipFront : b.leftCrankFront, x, y, ang, scale);
  }

  return {
    ensureBaked,
    drawSleeve,
    drawRightBack,
    drawRightFront,
    drawLeftBack,
    drawLeftFront,
  };
})();
