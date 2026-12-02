(function (global) {
  'use strict';

  const PinkAscii = (global.PinkAscii = global.PinkAscii || {});

  /**
   * Curated color palettes. 'truecolor' preserves the photo's original RGB colors
   * with brightness/vibrance compensation for dark-background ASCII legibility.
   */
  const THEMES = {
    truecolor: {
      id: 'truecolor',
      label: 'True Color',
      bg: '#040406',
      glow: 'rgba(255, 240, 230, 0.35)',
      accent: '#f5f5f7',
      ambient: 'rgba(255, 220, 200, 0.04)',
      isTrueColor: true,
    },
    sakura: {
      id: 'sakura',
      label: 'Sakura Pink',
      bg: '#040104',
      glow: 'rgba(255, 105, 180, 0.5)',
      accent: '#ff7eb9',
      ambient: 'rgba(255, 75, 160, 0.06)',
      stops: [
        [0.0, 14, 3, 10],
        [0.14, 58, 8, 34],
        [0.32, 142, 22, 82],
        [0.52, 226, 55, 135],
        [0.72, 255, 126, 185],
        [0.88, 255, 194, 224],
        [1.0, 255, 240, 247],
      ],
    },
    mono: {
      id: 'mono',
      label: 'Crisp B&W',
      bg: '#030304',
      glow: 'rgba(255, 255, 255, 0.35)',
      accent: '#ffffff',
      ambient: 'rgba(255, 255, 255, 0.03)',
      stops: [
        [0.0, 10, 10, 12],
        [0.2, 55, 55, 62],
        [0.5, 145, 145, 152],
        [0.8, 222, 222, 228],
        [1.0, 255, 255, 255],
      ],
    },
  };

  /**
   * Character density ramps ordered from sparse/dark to dense/bright.
   * Dense portrait ramps maximize character fill area so original colors stay clear.
   */
  const CHAR_SETS = {
    portrait: {
      id: 'portrait',
      label: 'HD Portrait',
      ramp: ' .,:;irsXA253hMHGS#9B&@',
    },
    classic: {
      id: 'classic',
      label: 'ASCII Code',
      ramp: ' .:-=+*#%@',
    },
    binary: {
      id: 'binary',
      label: 'Binary 0/1',
      ramp: ' .:;01018#',
    },
  };

  /**
   * Pre-computes a 256-entry CSS color lookup table for monochrome/duotone themes.
   */
  function buildColorLut(themeKey) {
    const theme = THEMES[themeKey] || THEMES.truecolor;
    if (theme.isTrueColor || !theme.stops) return null;

    const stops = theme.stops;
    const lut = new Array(256);

    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let s0 = stops[0];
      let s1 = stops[stops.length - 1];

      for (let j = 0; j < stops.length - 1; j++) {
        if (t >= stops[j][0] && t <= stops[j + 1][0]) {
          s0 = stops[j];
          s1 = stops[j + 1];
          break;
        }
      }

      const span = Math.max(0.0001, s1[0] - s0[0]);
      const localT = Math.min(1, Math.max(0, (t - s0[0]) / span));
      const smooth = localT * localT * (3 - 2 * localT);

      const r = Math.round(s0[1] + (s1[1] - s0[1]) * smooth);
      const g = Math.round(s0[2] + (s1[2] - s0[2]) * smooth);
      const b = Math.round(s0[3] + (s1[3] - s0[3]) * smooth);
      lut[i] = `rgb(${r},${g},${b})`;
    }

    return lut;
  }

  PinkAscii.Config = {
    THEMES,
    CHAR_SETS,
    buildColorLut,
    DEFAULT_OPTIONS: {
      theme: 'truecolor',
      charSet: 'portrait',
      cropMode: 'full', // 'full' | 'right' | 'left'
      density: 1.25,    // Higher default density for crystal-clear full-image legibility
      shimmer: true,
      codeIntro: true,
    },
    CODE_INTRO_LINES: [
      'const sampler = ImageSampler.load(portrait, { mode: "true-color", sharpen: 0.55 });',
      'const matrix = sampler.extractPixels({ gamma: 0.82, vibrance: 1.14 });',
      'const glyphs = matrix.map((px, edge) => Ramp.matchDensity(px.lum, edge));',
      'Engine.converge(glyphs, { physics: "vortex-spring", fps: 60 });',
    ],
  };
})(window);
