(function (global) {
  'use strict';

  const PinkAscii = (global.PinkAscii = global.PinkAscii || {});

  const SCRAMBLE_GLYPHS = '01@#$%&*+=?/:;<>[]{}~abcdefghijklmnopqrstuvwxyz';

  /**
   * High-performance 60fps HTML5 Canvas ASCII Portrait Engine.
   */
  class AsciiPortraitEngine {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.options = Object.assign({}, PinkAscii.Config.DEFAULT_OPTIONS, options);

      this.grid = null;
      this.theme = PinkAscii.Config.THEMES[this.options.theme] || PinkAscii.Config.THEMES.truecolor;
      this.colorLut = PinkAscii.Config.buildColorLut(this.options.theme);

      this.dpr = Math.min(2, global.devicePixelRatio || 1);
      this.width = 0;
      this.height = 0;

      this.rafId = null;
      this.startTime = 0;
      this.lastTime = 0;
      this.phase = 'idle'; // 'intro' | 'converge' | 'live'
      this.introDuration = 850;
      this.convergeDuration = 2500;

      this.pointer = { x: -9999, y: -9999, active: false, radius: 110 };

      this._bindEvents();
      this.resize();
    }

    _bindEvents() {
      const updatePointer = (clientX, clientY) => {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = clientX - rect.left;
        this.pointer.y = clientY - rect.top;
        this.pointer.active = true;
      };

      this.canvas.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY));
      this.canvas.addEventListener('pointerdown', (e) => updatePointer(e.clientX, e.clientY));
      this.canvas.addEventListener('pointerleave', () => {
        this.pointer.active = false;
      });
    }

    resize() {
      this.dpr = Math.min(2, global.devicePixelRatio || 1);
      this.width = global.innerWidth;
      this.height = global.innerHeight;
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
      this.pointer.radius = this.width < 640 ? 75 : 115;
    }

    setTheme(themeKey) {
      this.options.theme = themeKey;
      this.theme = PinkAscii.Config.THEMES[themeKey] || PinkAscii.Config.THEMES.truecolor;
      this.colorLut = PinkAscii.Config.buildColorLut(themeKey);
    }

    setOptions(nextOptions) {
      Object.assign(this.options, nextOptions);
      if (nextOptions.theme) {
        this.setTheme(nextOptions.theme);
      }
    }

    setGrid(grid, { playIntro = this.options.codeIntro, skipAnimation = false } = {}) {
      this.grid = grid;

      if (skipAnimation) {
        for (let i = 0; i < grid.cells.length; i++) {
          const c = grid.cells[i];
          c.x = c.tx;
          c.y = c.ty;
          c.vx = 0;
          c.vy = 0;
          c.displayChar = c.char;
        }
        this.phase = 'live';
        this.start();
        return;
      }

      const spreadX = Math.min(this.width * 0.24, 240);
      const spreadY = Math.min(this.height * 0.34, 300);

      for (let i = 0; i < grid.cells.length; i++) {
        const c = grid.cells[i];
        const swirlAngle = c.angle + (Math.random() - 0.5) * 2.2;
        const r = Math.pow(Math.random(), 0.75);
        c.sx = grid.centerX + Math.cos(swirlAngle) * spreadX * r * 0.65;
        c.sy = grid.centerY + Math.sin(swirlAngle) * spreadY * r;
        c.x = c.sx;
        c.y = c.sy;
        c.vx = (Math.random() - 0.5) * 4;
        c.vy = (Math.random() - 0.5) * 4;
        c.displayChar = SCRAMBLE_GLYPHS[(Math.random() * SCRAMBLE_GLYPHS.length) | 0];
      }

      const now = performance.now();
      this.startTime = now;
      this.lastTime = now;
      this.phase = playIntro ? 'intro' : 'converge';
      this.start();
    }

    replay(withIntro = true) {
      if (!this.grid) return;
      this.setGrid(this.grid, { playIntro: withIntro, skipAnimation: false });
    }

    start() {
      if (this.rafId !== null) return;
      const loop = (now) => {
        this.rafId = global.requestAnimationFrame(loop);
        this.renderFrame(now);
      };
      this.rafId = global.requestAnimationFrame(loop);
    }

    stop() {
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    renderFrame(now) {
      const ctx = this.ctx;
      const dpr = this.dpr;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = this.theme.bg;
      ctx.fillRect(0, 0, this.width, this.height);

      if (this.grid) {
        const grad = ctx.createRadialGradient(
          this.grid.centerX,
          this.grid.centerY,
          10,
          this.grid.centerX,
          this.grid.centerY,
          Math.max(this.grid.gridW, this.grid.gridH) * 0.68
        );
        grad.addColorStop(0, this.theme.ambient || 'rgba(255, 255, 255, 0.03)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      if (!this.grid) return;

      const elapsed = now - this.startTime;

      if (this.phase === 'intro') {
        if (elapsed >= this.introDuration) {
          this.phase = 'converge';
        } else {
          this._renderCodeIntro(ctx, elapsed);
          return;
        }
      }

      const convergeElapsed = this.options.codeIntro
        ? Math.max(0, elapsed - this.introDuration)
        : elapsed;

      if (this.phase === 'converge' && convergeElapsed >= this.convergeDuration + 500) {
        this.phase = 'live';
      }

      this._renderAsciiPortrait(ctx, now, dt, convergeElapsed);
    }

    _renderCodeIntro(ctx, elapsed) {
      const progress = elapsed / this.introDuration;
      const lines = PinkAscii.Config.CODE_INTRO_LINES;
      const fontSize = this.width < 640 ? 11 : 14;
      ctx.font = `500 ${fontSize}px "JetBrains Mono", "Fira Code", Consolas, monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      const startX = Math.max(24, this.width * 0.5 - 300);
      const startY = this.height * 0.5 - ((lines.length + 1) * (fontSize + 12)) * 0.5;

      const alpha = progress > 0.78 ? 1 - (progress - 0.78) / 0.22 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);

      ctx.fillStyle = '#38bdf8';
      ctx.fillText('~/animated-ascii-portrait $ node render.js --true-color', startX, startY);

      const totalChars = lines.reduce((acc, line) => acc + line.length, 0);
      let budget = Math.floor(Math.min(1, progress * 1.28) * totalChars);

      for (let i = 0; i < lines.length; i++) {
        if (budget <= 0) break;
        const line = lines[i];
        const slice = line.slice(0, budget);
        budget -= line.length;

        ctx.fillStyle = i === lines.length - 1 ? '#f8fafc' : '#cbd5e1';
        ctx.fillText(slice, startX, startY + (i + 1) * (fontSize + 12));
      }

      ctx.restore();
    }

    _renderAsciiPortrait(ctx, now, dt, convergeElapsed) {
      const { cells, cellH, centerX, centerY } = this.grid;
      // Slightly larger glyph scale increases pixel coverage so the full photo reads clearly
      const fontSize = Math.max(5.2, cellH * 1.02);

      ctx.font = `700 ${fontSize.toFixed(2)}px "JetBrains Mono", "Fira Code", Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const tNormGlobal = Math.min(1, convergeElapsed / this.convergeDuration);
      const ptrActive = this.pointer.active;
      const ptrX = this.pointer.x;
      const ptrY = this.pointer.y;
      const ptrR = this.pointer.radius;
      const ptrR2 = ptrR * ptrR;

      const shimmerOn = this.options.shimmer;
      const timeSec = now * 0.001;
      const isTrueColor = !this.colorLut;

      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        if (!c.active) continue;

        if (this.phase === 'converge') {
          const localProgress = Math.min(
            1,
            Math.max(0, (tNormGlobal - c.lockDelay * 0.48) / 0.52)
          );

          const inv = 1 - localProgress;
          const ease = 1 - inv * inv * inv * inv;
          const swirl = inv * inv * 1.85;

          const baseTargetX = c.sx + (c.tx - c.sx) * ease;
          const baseTargetY = c.sy + (c.ty - c.sy) * ease;

          const cosS = Math.cos(swirl);
          const sinS = Math.sin(swirl);
          const rx = baseTargetX - centerX;
          const ry = baseTargetY - centerY;

          c.x = centerX + rx * cosS - ry * sinS * 0.72;
          c.y = centerY + rx * sinS * 0.72 + ry * cosS;

          if (localProgress < 0.86) {
            if (((now * 0.03 + i * 7) | 0) % 5 === 0) {
              c.displayChar = SCRAMBLE_GLYPHS[(i + ((now * 0.04) | 0)) % SCRAMBLE_GLYPHS.length];
            }
          } else {
            c.displayChar = c.char;
          }

          ctx.globalAlpha = Math.min(1, 0.25 + localProgress * 0.75);
        } else {
          let fx = (c.tx - c.x) * 14.0;
          let fy = (c.ty - c.y) * 14.0;

          if (ptrActive) {
            const dx = c.x - ptrX;
            const dy = c.y - ptrY;
            const d2 = dx * dx + dy * dy;
            if (d2 < ptrR2 && d2 > 0.01) {
              const dist = Math.sqrt(d2);
              const force = (1 - dist / ptrR) * 1250;
              fx += (dx / dist) * force;
              fy += (dy / dist) * force;
            }
          }

          c.vx = (c.vx + fx * dt) * 0.78;
          c.vy = (c.vy + fy * dt) * 0.78;
          c.x += c.vx * dt * 12;
          c.y += c.vy * dt * 12;

          // Keep high-detail edges rock-steady so faces stay razor-sharp; gentle shimmer elsewhere
          if (shimmerOn && c.edgeMag < 0.22 && c.band.length > 1) {
            const wave = Math.sin(timeSec * 2.8 + c.phase + c.row * 0.12);
            if (wave > 0.98) {
              const bIdx = ((timeSec * 6 + i) | 0) % c.band.length;
              c.displayChar = c.band[bIdx];
            } else {
              c.displayChar = c.char;
            }
          } else {
            c.displayChar = c.char;
          }

          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = isTrueColor ? c.trueColor : this.colorLut[c.lumByte];
        ctx.fillText(c.displayChar, c.x, c.y);
      }

      ctx.globalAlpha = 1;
    }

    exportPng(filename = 'ascii-portrait.png') {
      const link = document.createElement('a');
      link.download = filename;
      link.href = this.canvas.toDataURL('image/png');
      link.click();
    }
  }

  PinkAscii.AsciiPortraitEngine = AsciiPortraitEngine;
})(window);
