(function (global) {
  'use strict';

  const PinkAscii = (global.PinkAscii = global.PinkAscii || {});

  async function bootstrap() {
    const canvas = document.getElementById('ascii-canvas');
    const hud = document.getElementById('hud');
    const hudToggle = document.getElementById('hud-toggle');
    const btnReplay = document.getElementById('btn-replay');
    const btnExport = document.getElementById('btn-export');
    const selectCrop = document.getElementById('select-crop');
    const selectTheme = document.getElementById('select-theme');
    const selectCharset = document.getElementById('select-charset');
    const selectDensity = document.getElementById('select-density');
    const fileInput = document.getElementById('file-input');
    const dropOverlay = document.getElementById('drop-overlay');

    const options = Object.assign({}, PinkAscii.Config.DEFAULT_OPTIONS);
    const engine = new PinkAscii.AsciiPortraitEngine(canvas, options);

    let currentImage = null;
    let resizeTimer = null;

    function rebuildGrid({ animate = false, withIntro = false } = {}) {
      if (!currentImage) return;
      engine.resize();
      const grid = PinkAscii.ImageProcessor.sampleImageToGrid(
        currentImage,
        global.innerWidth,
        global.innerHeight,
        options
      );
      engine.setGrid(grid, {
        playIntro: animate && withIntro,
        skipAnimation: !animate,
      });
    }

    async function loadCustomFile(file) {
      if (!file || !file.type.startsWith('image/')) return;
      const objectUrl = URL.createObjectURL(file);
      try {
        currentImage = await PinkAscii.ImageProcessor.loadImageSource(objectUrl);
        options.cropMode = 'full';
        selectCrop.value = 'full';
        rebuildGrid({ animate: true, withIntro: false });
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    }

    btnReplay.addEventListener('click', () => {
      engine.replay(true);
    });

    selectCrop.addEventListener('change', (e) => {
      options.cropMode = e.target.value;
      engine.setOptions({ cropMode: options.cropMode });
      rebuildGrid({ animate: true, withIntro: false });
    });

    selectTheme.addEventListener('change', (e) => {
      options.theme = e.target.value;
      engine.setTheme(options.theme);
    });

    selectCharset.addEventListener('change', (e) => {
      options.charSet = e.target.value;
      engine.setOptions({ charSet: options.charSet });
      rebuildGrid({ animate: false });
    });

    selectDensity.addEventListener('change', (e) => {
      options.density = Number(e.target.value) || 1.25;
      engine.setOptions({ density: options.density });
      rebuildGrid({ animate: false });
    });

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        loadCustomFile(e.target.files[0]);
      }
    });

    btnExport.addEventListener('click', () => {
      engine.exportPng(`ascii-portrait-${options.theme}.png`);
    });

    hudToggle.addEventListener('click', () => {
      hud.classList.toggle('is-hidden');
    });

    // Keyboard shortcuts: Space = Replay, H = Toggle HUD, 1/2/3 = Color Modes
    global.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        engine.replay(true);
      } else if (e.key === 'h' || e.key === 'H') {
        hud.classList.toggle('is-hidden');
      } else if (e.key === '1') {
        selectTheme.value = 'truecolor';
        engine.setTheme('truecolor');
      } else if (e.key === '2') {
        selectTheme.value = 'sakura';
        engine.setTheme('sakura');
      } else if (e.key === '3') {
        selectTheme.value = 'mono';
        engine.setTheme('mono');
      }
    });

    let dragCounter = 0;
    global.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragCounter++;
      dropOverlay.classList.add('is-active');
    });
    global.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) dropOverlay.classList.remove('is-active');
    });
    global.addEventListener('dragover', (e) => e.preventDefault());
    global.addEventListener('drop', (e) => {
      e.preventDefault();
      dragCounter = 0;
      dropOverlay.classList.remove('is-active');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) loadCustomFile(file);
    });

    global.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => rebuildGrid({ animate: false }), 150);
    });

    try {
      currentImage = await PinkAscii.ImageProcessor.loadDefaultPortrait();
      rebuildGrid({ animate: true, withIntro: true });
    } catch (err) {
      console.error('Failed to load portrait image:', err);
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})(window);
