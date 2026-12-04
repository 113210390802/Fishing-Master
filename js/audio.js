"use strict";
/* ===== 钓鱼佬 · 自然声景与原声拟音合成引擎 (零外部音频依赖) =====
 * 四片水域专属微风/溪流/海浪底噪环境声 + 温润木质/水滴/棘轮/钢片琴和弦音效 */

const AudioFX = {
  ctx: null, master: null, muted: false,
  _noiseBuf: null, _pinkBuf: null, _rain: null, _amb: null, _ambLoc: "pond", _ambActive: false,

  /* 必须在用户手势中调用(标题屏点击 / 首次按下) */
  unlock() {
    if (typeof GameHost !== "undefined" && !GameHost.has("audio.webAudio")) return;
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      this._syncAmbience();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);

      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 3);
      this._noiseBuf = this.ctx.createBuffer(1, len, sr);
      this._pinkBuf = this.ctx.createBuffer(1, len, sr);
      const white = this._noiseBuf.getChannelData(0);
      const pink = this._pinkBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        white[i] = w;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        pink[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
      this._syncAmbience();
    } catch (_) {
      this.ctx = null;
    }
  },

  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this._t(), 0.05);
    }
  },

  _t() { return this.ctx ? this.ctx.currentTime : 0; },

  /* 温润泛音振荡音 */
  tone(freq, dur, opts) {
    if (!this.ctx || this.muted) return;
    opts = opts || {};
    const t0 = this._t() + (opts.delay || 0);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = opts.type || "sine";
    o.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slide), t0 + dur);
    const vol = opts.vol || 0.24;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + (opts.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  },

  /* 钢片琴/竖琴双泛音音符 */
  chime(freq, dur, vol, delay) {
    this.tone(freq, dur, { type: "triangle", vol: vol || 0.2, attack: 0.006, delay: delay || 0 });
    this.tone(freq * 2, dur * 0.55, { type: "sine", vol: (vol || 0.2) * 0.28, attack: 0.004, delay: delay || 0 });
  },

  /* 滤波自然噪声 */
  noise(dur, opts) {
    if (!this.ctx || this.muted || !this._noiseBuf) return;
    opts = opts || {};
    const t0 = this._t() + (opts.delay || 0);
    const s = this.ctx.createBufferSource();
    s.buffer = opts.pink && this._pinkBuf ? this._pinkBuf : this._noiseBuf;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = opts.filter || (opts.hp ? "highpass" : "lowpass");
    f.frequency.setValueAtTime(opts.freq || 1000, t0);
    if (opts.slideFreq) f.frequency.exponentialRampToValueAtTime(Math.max(40, opts.slideFreq), t0 + dur);
    if (opts.q) f.Q.value = opts.q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(opts.vol || 0.25, t0 + (opts.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t0); s.stop(t0 + dur + 0.05);
  },

  /* ---- 原声质感交互音效 ---- */
  click() {
    this.tone(540, 0.045, { type: "triangle", slide: 380, vol: 0.09, attack: 0.003 });
  },
  cast() {
    // 破空挥竿呼啸 + 线杯出线轻吟
    this.noise(0.36, { filter: "bandpass", freq: 650, slideFreq: 2200, q: 1.8, vol: 0.22, attack: 0.05 });
    this.tone(280, 0.28, { type: "sine", slide: 110, vol: 0.11, attack: 0.03 });
  },
  splash() {
    // 浮漂入水闷响 + 水花散落 + 清脆水珠回落
    this.tone(190, 0.22, { type: "sine", slide: 58, vol: 0.22, attack: 0.004 });
    this.noise(0.38, { filter: "bandpass", freq: 1450, slideFreq: 680, q: 0.9, vol: 0.26, attack: 0.005 });
    this.noise(0.55, { pink: true, freq: 460, vol: 0.16, attack: 0.02 });
    this.tone(920, 0.07, { type: "sine", slide: 1320, vol: 0.06, delay: 0.14 });
    this.tone(1140, 0.06, { type: "sine", slide: 1520, vol: 0.045, delay: 0.23 });
  },
  nibble() {
    // 轻口试探水泡声
    this.tone(520, 0.07, { type: "sine", slide: 780, vol: 0.13, attack: 0.005 });
    this.tone(680, 0.06, { type: "sine", slide: 540, vol: 0.08, delay: 0.07 });
  },
  bite() {
    // 黑漂咬钩: 清亮双木鱼警报 + 水面炸水声
    this.tone(160, 0.18, { type: "sine", slide: 62, vol: 0.2, attack: 0.004 });
    this.noise(0.22, { filter: "bandpass", freq: 1200, q: 1.1, vol: 0.18, attack: 0.004 });
    [880, 1175, 1397].forEach((f, i) => this.chime(f, 0.13, 0.22, i * 0.075));
  },
  reelTick() {
    // 精密金属棘轮咔哒声
    const f = 1450 + Math.random() * 260;
    this.noise(0.018, { filter: "bandpass", freq: f, q: 3.5, vol: 0.08, attack: 0.002 });
    this.tone(240 + Math.random() * 35, 0.024, { type: "triangle", vol: 0.045, attack: 0.002 });
  },
  dragSlip() {
    // 跑鱼泄力报警出线声
    this.tone(980 + Math.random() * 160, 0.028, { type: "sawtooth", slide: 760, vol: 0.045, attack: 0.002 });
  },
  fishSurge() {
    // 大鱼发力猛拽翻水声 + 鱼线绷鸣
    this.noise(0.16, { pink: true, freq: 440, vol: 0.085, attack: 0.008 });
    this.tone(185 + Math.random() * 45, 0.13, { type: "triangle", slide: 118, vol: 0.075, attack: 0.004 });
  },
  tensionCreak() {
    // 高张力鱼竿纤维嘎吱预警声
    this.noise(0.065, { filter: "bandpass", freq: 620 + Math.random() * 240, q: 4.5, vol: 0.075, attack: 0.006 });
    this.tone(155 + Math.random() * 40, 0.075, { type: "sawtooth", slide: 120, vol: 0.032, attack: 0.005 });
  },
  rodSnap() {
    // 💥 拉爆鱼竿: 干脆碳布/竹竿断裂爆响 + 断梢落水声!
    this.noise(0.11, { filter: "bandpass", freq: 1850, slideFreq: 420, q: 1.4, vol: 0.42, attack: 0.002 });
    this.noise(0.24, { pink: true, freq: 380, vol: 0.34, attack: 0.003 });
    this.tone(320, 0.14, { type: "sawtooth", slide: 68, vol: 0.26, attack: 0.002 });
    this.tone(860, 0.06, { type: "square", slide: 190, vol: 0.14, attack: 0.002, delay: 0.035 });
    this.noise(0.32, { filter: "bandpass", freq: 920, slideFreq: 380, q: 1.0, vol: 0.20, attack: 0.01, delay: 0.26 });
  },
  lineSnap() {
    // ✂️ 切线跑鱼: 紧绷鱼线骤断清脆金属弹响 + 竿梢弹回呼啸!
    this.tone(1980, 0.14, { type: "sawtooth", slide: 420, vol: 0.22, attack: 0.002 });
    this.tone(2640, 0.09, { type: "triangle", slide: 780, vol: 0.18, attack: 0.001, delay: 0.012 });
    this.noise(0.22, { filter: "bandpass", freq: 2400, slideFreq: 950, q: 2.2, vol: 0.22, attack: 0.003 });
    this.tone(310, 0.22, { type: "sine", slide: 120, vol: 0.12, delay: 0.07 });
  },
  reelUp()   { this.tone(260, 0.12, { type: "triangle", vol: 0.11, slide: 350 }); },
  reelDown() { this.tone(230, 0.10, { type: "triangle", vol: 0.07, slide: 165 }); },
  progress(p){ this.chime(523 + 440 * p, 0.11, 0.13, 0); },
  miss()     { this.tone(310, 0.16, { type: "triangle", vol: 0.11, slide: 170 }); },
  escape() {
    this.tone(390, 0.34, { type: "triangle", vol: 0.15, slide: 125 });
    this.noise(0.28, { pink: true, freq: 520, vol: 0.12 });
  },
  trash() {
    this.tone(175, 0.15, { type: "triangle", vol: 0.15, slide: 92 });
    this.noise(0.22, { pink: true, freq: 380, vol: 0.16 });
  },
  chest()    { [587, 740, 880, 1175].forEach((f, i) => this.chime(f, 0.24, 0.2, i * 0.095)); },
  axe()      { [392, 494, 587, 784, 988].forEach((f, i) => this.chime(f, 0.42, 0.23, i * 0.13)); },
  coin()     { this.chime(1319, 0.09, 0.12, 0); this.chime(1760, 0.16, 0.11, 0.055); },
  thunder() {
    this.noise(2.1, { pink: true, freq: 145, vol: 0.52, attack: 0.015 });
    this.noise(0.45, { freq: 980, vol: 0.22, attack: 0.005 });
  },
  chirp() {
    this.tone(2350, 0.085, { vol: 0.048, slide: 1950 });
    this.tone(2620, 0.07, { vol: 0.04, slide: 2180, delay: 0.12 });
  },
  ach()      { [523, 659, 784, 1047].forEach((f, i) => this.chime(f, 0.22, 0.18, i * 0.085)); },

  /* 按稀有度的捕获和弦凯歌 */
  catchR(r) {
    this.splash();
    const chords = {
      T:   [220, 277],
      N:   [392, 494, 587],
      R:   [440, 554, 659, 880],
      SR:  [494, 622, 740, 988, 1175],
      SSR: [523, 659, 784, 1047, 1319, 1568],
    }[r] || [392, 494, 587];
    chords.forEach((f, i) => this.chime(f, 0.30 + i * 0.04, 0.21, 0.06 + i * 0.085));
    if (r === "SSR") {
      this.tone(261.6, 0.95, { type: "triangle", vol: 0.18, delay: 0.06 });
      this.noise(1.1, { filter: "highpass", freq: 4200, vol: 0.08, attack: 0.2, delay: 0.1 });
    }
  },

  /* 雨幕白噪循环 */
  rain(on) {
    if (!this.ctx || !this._pinkBuf) return;
    if (on && !this._rain) {
      const s = this.ctx.createBufferSource();
      s.buffer = this._pinkBuf; s.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = 780;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, this._t());
      g.gain.linearRampToValueAtTime(0.085, this._t() + 1.0);
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start();
      this._rain = { s, g };
    } else if (!on && this._rain) {
      const r = this._rain; this._rain = null;
      r.g.gain.setTargetAtTime(0.0001, this._t(), 0.25);
      setTimeout(() => { try { r.s.stop(); } catch (_) {} }, 900);
    }
  },

  /* 四片水域轻柔微风/流水/海浪自然底噪 */
  ambience(locId, active) {
    if (locId) this._ambLoc = locId;
    if (typeof active === "boolean") this._ambActive = active;
    this._syncAmbience();
  },

  _syncAmbience() {
    if (!this.ctx || !this._pinkBuf) return;
    const presets = {
      shimanto: { type: "bandpass", freq: 640, q: 0.6, vol: 0.035, lfo: 0.28, depth: 0.012 },
      mekong:   { type: "bandpass", freq: 390, q: 0.7, vol: 0.030, lfo: 0.14, depth: 0.010 },
      amazon:   { type: "bandpass", freq: 480, q: 0.65, vol: 0.036, lfo: 0.20, depth: 0.013 },
      lochness: { type: "lowpass",  freq: 330, q: 0.5, vol: 0.028, lfo: 0.10, depth: 0.010 },
      hawaii:   { type: "lowpass",  freq: 310, q: 0.7, vol: 0.038, lfo: 0.18, depth: 0.018 },
      capetown: { type: "lowpass",  freq: 265, q: 0.8, vol: 0.046, lfo: 0.15, depth: 0.024 },
      ryugu:    { type: "lowpass",  freq: 290, q: 0.9, vol: 0.032, lfo: 0.09, depth: 0.014 },
      pond:     { type: "bandpass", freq: 380, q: 0.7, vol: 0.028, lfo: 0.13, depth: 0.010 },
    };
    const p = presets[this._ambLoc] || presets.shimanto;

    if (!this._ambActive) {
      if (this._amb) {
        const old = this._amb; this._amb = null;
        old.g.gain.setTargetAtTime(0.0001, this._t(), 0.3);
        setTimeout(() => { try { old.s.stop(); old.lfo.stop(); } catch (_) {} }, 1000);
      }
      return;
    }

    if (!this._amb) {
      const s = this.ctx.createBufferSource();
      s.buffer = this._pinkBuf; s.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = p.type; f.frequency.value = p.freq; f.Q.value = p.q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, this._t());
      g.gain.setTargetAtTime(p.vol, this._t(), 0.6);

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = p.lfo;
      lfoGain.gain.value = p.depth;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);

      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(); lfo.start();
      this._amb = { s, f, g, lfo, lfoGain };
    } else {
      const t = this._t();
      this._amb.f.type = p.type;
      this._amb.f.frequency.setTargetAtTime(p.freq, t, 0.5);
      this._amb.g.gain.setTargetAtTime(p.vol, t, 0.5);
      this._amb.lfo.frequency.setTargetAtTime(p.lfo, t, 0.5);
      this._amb.lfoGain.gain.setTargetAtTime(p.depth, t, 0.5);
    }
  },
};
