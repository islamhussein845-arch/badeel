// Round 25x25 dot-matrix display (489 dots). glyph(canvas, () => ({ mode, count }))
const GLYPH = (() => {
  const N = 25, C = 12, still = matchMedia('(prefers-reduced-motion: reduce)');
  const rows = {
    0: [14, 17, 17, 17, 17, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
    4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
  };
  const cells = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x - C, y - C) <= 12.5) cells.push([x, y]);

  const inEye = (x, y, h) => Math.abs(y - C) <= h * (1 - ((x - C) / 10.5) ** 2);
  function eye(x, y, t) {
    const beat = t % 6000;
    const h = beat > 5700 ? 0.6 : 5.6;                            // blink
    const look = beat < 2000 ? 0 : beat < 3600 ? -3 : beat < 5000 ? 3 : 0;
    if (h > 1 && Math.hypot(x - C - look, y - C) <= 2.3) return 1;
    const edge = inEye(x, y, h) && !(inEye(x - 1, y, h) && inEye(x + 1, y, h) && inEye(x, y - 1, h) && inEye(x, y + 1, h));
    return edge ? 0.75 : 0;
  }
  function number(x, y, count) {
    const s = String(Math.min(count, 99)), width = s.length * 12 - 2, left = Math.round(C - width / 2) + (s.length > 1 ? 0 : 1);
    const gx = x - left, gy = y - 5, i = Math.floor(gx / 12);
    if (gx < 0 || gy < 0 || gy > 13 || i >= s.length || gx % 12 > 9) return 0;
    return rows[s[i]][gy >> 1] >> (4 - ((gx % 12) >> 1)) & 1;
  }
  // brightness 0..1, negative means red
  function level(x, y, { mode, count }, t) {
    if (mode === 'checking') {
      const d = ((Math.atan2(y - C, x - C) - t / 450) / (2 * Math.PI) % 1 + 1) % 1, r = Math.hypot(x - C, y - C);
      return r < 1.5 ? 1 : Math.max(0, d - 0.55) / 0.45;
    }
    if (mode === 'new') return number(x, y, count);
    if (mode === 'error') return Math.abs(x - C) <= 1 && ((y >= 5 && y <= 14) || (y >= 17 && y <= 19)) ? -1 : 0;
    if (mode === 'paused') return Math.abs(y - C) <= 5 && Math.abs(Math.abs(x - C) - 3) <= 1 ? 0.45 : 0;
    return eye(x, y, t);
  }
  return (canvas, read) => {
    const g = canvas.getContext('2d');
    let last = -1e9;
    const frame = now => {
      if (!canvas.isConnected) return;
      requestAnimationFrame(frame);
      if (now - last < 60) return;
      last = now;
      const size = Math.round(canvas.clientWidth * devicePixelRatio);
      if (!size) return;
      if (canvas.width !== size) canvas.width = canvas.height = size;
      const p = size / N, s = read(), css = getComputedStyle(canvas);
      g.clearRect(0, 0, size, size);
      for (const [x, y] of cells) {
        const v = level(x, y, s, still.matches ? 0 : now);
        g.fillStyle = v < 0 ? css.outlineColor : css.color; // the stylesheet passes red as outline-color
        g.globalAlpha = v < 0 ? 1 : 0.1 + 0.9 * v;
        g.beginPath();
        g.arc((x + 0.5) * p, (y + 0.5) * p, p * 0.38, 0, 7);
        g.fill();
      }
    };
    requestAnimationFrame(frame);
  };
})();
