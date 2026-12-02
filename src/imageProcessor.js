(function (global) {
  'use strict';

  const PinkAscii = (global.PinkAscii = global.PinkAscii || {});

  function loadImageSource(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!src.startsWith('data:') && !src.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = src;
    });
  }

  async function loadDefaultPortrait() {
    if (global.__PORTRAIT_DATA_URI__) {
      return loadImageSource(global.__PORTRAIT_DATA_URI__);
    }
    return loadImageSource('assets/portrait.jpg');
  }

  function getCropRect(imgWidth, imgHeight, cropMode) {
    if (cropMode === 'right') {
      const sx = Math.round(imgWidth * 0.506);
      return { sx, sy: 0, sw: imgWidth - sx, sh: imgHeight };
    }
    if (cropMode === 'left') {
      const sw = Math.round(imgWidth * 0.494);
      return { sx: 0, sy: 0, sw, sh: imgHeight };
    }
    return { sx: 0, sy: 0, sw: imgWidth, sh: imgHeight };
  }

  function clampByte(v) {
    return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
  }

  /**
   * Samples an image onto a high-resolution monospace ASCII grid, preserving
   * sharp facial details and bright true-color RGB values on a black canvas.
   */
  function sampleImageToGrid(img, viewportW, viewportH, options) {
    const { CHAR_SETS } = PinkAscii.Config;
    const charSet = CHAR_SETS[options.charSet] || CHAR_SETS.portrait;
    const ramp = charSet.ramp;

    const crop = getCropRect(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      options.cropMode
    );
    const imgAspect = crop.sw / crop.sh;

    // Monospace character aspect ratio (width / height)
    const charAspect = 0.56;

    // Maximize viewport coverage so every detail of the image is clear
    const maxRenderW = Math.min(viewportW * 0.95, 1280);
    const maxRenderH = viewportH * 0.92;

    let renderW = maxRenderW;
    let renderH = renderW / imgAspect;
    if (renderH > maxRenderH) {
      renderH = maxRenderH;
      renderW = renderH * imgAspect;
    }

    const baseCellW = viewportW < 640 ? 4.4 : viewportW < 1024 ? 5.2 : 6.0;
    const cellW = Math.max(3.4, baseCellW / (options.density || 1.0));
    const cellH = cellW / charAspect;

    const cols = Math.max(60, Math.min(300, Math.floor(renderW / cellW)));
    const rows = Math.max(40, Math.min(210, Math.floor(renderH / cellH)));

    const gridW = cols * cellW;
    const gridH = rows * cellH;
    const originX = (viewportW - gridW) * 0.5;
    const originY = (viewportH - gridH) * 0.5;

    const offscreen = document.createElement('canvas');
    offscreen.width = cols;
    offscreen.height = rows;
    const ctx = offscreen.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, cols, rows);

    const { data } = ctx.getImageData(0, 0, cols, rows);
    const total = cols * rows;
    const rawLum = new Float32Array(total);

    for (let i = 0; i < total; i++) {
      const idx = i * 4;
      rawLum[i] = (0.2126 * data[idx] + 0.7152 * data[idx + 1] + 0.0722 * data[idx + 2]) / 255;
    }

    const cells = new Array(total);
    const centerX = originX + gridW * 0.5;
    const centerY = originY + gridH * 0.5;
    const maxDist = Math.hypot(gridW * 0.5, gridH * 0.5) || 1;
    const rampLen = ramp.length;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = row * cols + col;
        const idx = i * 4;

        const r0 = data[idx];
        const g0 = data[idx + 1];
        const b0 = data[idx + 2];

        // 4-neighbor Laplacian edge detail for razor-sharp eyes, smile & embroidery
        const lUp = row > 0 ? rawLum[(row - 1) * cols + col] : rawLum[i];
        const lDn = row < rows - 1 ? rawLum[(row + 1) * cols + col] : rawLum[i];
        const lLf = col > 0 ? rawLum[row * cols + (col - 1)] : rawLum[i];
        const lRt = col < cols - 1 ? rawLum[row * cols + (col + 1)] : rawLum[i];

        const neighborAvg = (lUp + lDn + lLf + lRt) * 0.25;
        const detail = rawLum[i] - neighborAvg;
        const edgeMag = Math.min(1, (Math.abs(lRt - lLf) + Math.abs(lDn - lUp)) * 2.0);

        // Compensate for black gaps between ASCII glyphs by lifting gamma & vibrance
        const lumBoost = Math.min(1, Math.max(0, Math.pow(rawLum[i], 0.8) + detail * 0.55));
        const scale = rawLum[i] > 0.01 ? lumBoost / rawLum[i] : 1;

        let rr = r0 * scale + detail * 80;
        let gg = g0 * scale + detail * 80;
        let bb = b0 * scale + detail * 80;

        // Subtle saturation boost so saree & skin tones look natural and vivid on black
        const avgRgb = (rr + gg + bb) / 3;
        rr = avgRgb + (rr - avgRgb) * 1.12;
        gg = avgRgb + (gg - avgRgb) * 1.12;
        bb = avgRgb + (bb - avgRgb) * 1.12;

        // Lift very dark shadows slightly so hair & dark contours stay readable
        const rOut = clampByte(rr * 0.94 + 14);
        const gOut = clampByte(gg * 0.94 + 12);
        const bOut = clampByte(bb * 0.94 + 14);
        const trueColor = `rgb(${rOut},${gOut},${bOut})`;

        const lumByte = Math.min(255, Math.max(0, Math.round(lumBoost * 255)));

        // Bias denser glyphs in midtones/edges so facial features carry crisp color
        const charScore = Math.min(1, Math.max(0.18, lumBoost * 0.82 + edgeMag * 0.14 + 0.14));
        const rampIdx = Math.min(rampLen - 1, Math.max(1, Math.round(charScore * (rampLen - 1))));
        const targetChar = ramp[rampIdx];

        const bandStart = Math.max(1, rampIdx - 1);
        const bandEnd = Math.min(rampLen - 1, rampIdx + 1);
        const band = ramp.slice(bandStart, bandEnd + 1);

        const tx = originX + (col + 0.5) * cellW;
        const ty = originY + (row + 0.5) * cellH;
        const dx = tx - centerX;
        const dy = ty - centerY;
        const distNorm = Math.hypot(dx, dy) / maxDist;
        const angle = Math.atan2(dy, dx);

        cells[i] = {
          col,
          row,
          tx,
          ty,
          x: tx,
          y: ty,
          vx: 0,
          vy: 0,
          lum: lumBoost,
          lumByte,
          trueColor,
          edgeMag,
          char: targetChar,
          displayChar: targetChar,
          band,
          distNorm,
          angle,
          lockDelay: distNorm * 0.45 + (1 - lumBoost) * 0.25 + Math.random() * 0.12,
          phase: Math.random() * Math.PI * 2,
          active: true,
        };
      }
    }

    return {
      cols,
      rows,
      cellW,
      cellH,
      gridW,
      gridH,
      originX,
      originY,
      centerX,
      centerY,
      cells,
    };
  }

  PinkAscii.ImageProcessor = {
    loadImageSource,
    loadDefaultPortrait,
    sampleImageToGrid,
  };
})(window);
