# Animated ASCII Portrait

A high-performance, 60fps HTML5 Canvas generative ASCII portrait renderer with **True Color** RGB preservation, adaptive edge-preserving sharpening, and swirling code-to-portrait convergence physics.

## Architecture

- `index.html` & `styles/main.css` — Full-bleed dark viewport with a subtle auto-dimming HUD (`H` to toggle).
- `src/config.js` — `True Color`, `Sakura Pink`, and `Crisp B&W` color modes, LUT builders, and HD Portrait / ASCII / Binary character density ramps.
- `src/imageProcessor.js` — High-resolution offscreen canvas sampler with gamma/vibrance compensation for dark-background legibility, 4-neighbor Laplacian edge sharpening, aspect-ratio correction, and view cropping (`Full Photo`, `Right Portrait`, `Left Portrait`).
- `src/asciiEngine.js` — HiDPI Canvas engine driving the code-execution intro, vortex-spring convergence animation, subtle non-edge shimmer, and interactive pointer ripple.
- `src/portraitData.js` — Bundled data-URI module generated from `assets/portrait.jpg` so `index.html` works directly over `file://` without Canvas CORS errors.
- `server.js` — Zero-dependency local HTTP server (`npm start`).

## Running

1. **Direct Browser Open:** Double-click `index.html` to open directly in any modern browser.
2. **Local Server:**
   ```bash
   npm start
   ```
   Then open `http://127.0.0.1:3000/`.

## Shortcuts & Controls

- `Space` — Replay the code-to-portrait reveal animation
- `H` — Hide / show the floating control bar
- `1` / `2` / `3` — Switch between `True Color`, `Sakura Pink`, and `Crisp B&W`
- **Mouse / Touch** — Move across the portrait to ripple the ASCII characters
- **Drag & Drop / Upload** — Render any custom photo in ASCII
