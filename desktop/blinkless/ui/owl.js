// Draws the mascot as live dots. owl(canvas, () => mood) keeps running while the canvas is on the page.
const owl = (() => {
  const LEFT = 2, TOP = 0, SIZE = 27, still = matchMedia('(prefers-reduced-motion: reduce)');
  const cache = {};
  const frames = mood => cache[mood] ??= OWLS[mood][1].map(([ms, ink, red]) => {
    const rows = [ink, red].map(s => s.split('.').map(h => parseInt(h, 16))), dots = [];
    rows.forEach((r, isRed) => r.forEach((bits, y) => { for (let x = 0; x < 31; x++) if (bits >> (30 - x) & 1) dots.push([x - LEFT, y - TOP, isRed]); }));
    return { ms, dots };
  });
  return (canvas, read) => {
    const g = canvas.getContext('2d');
    let mood, start = 0, drawn = '';
    const step = now => {
      if (!canvas.isConnected) return;
      requestAnimationFrame(step);
      const next = read();
      if (next !== mood) { mood = next; start = now; }
      const list = frames(mood);
      let i = OWLS[mood][0];
      if (!still.matches) {
        let t = (now - start) % list.reduce((n, f) => n + f.ms, 0);
        for (i = 0; t >= list[i].ms; i++) t -= list[i].ms;
      }
      const size = Math.round(canvas.clientWidth * devicePixelRatio), css = getComputedStyle(canvas);
      const key = [mood, i, size, css.color].join();
      if (!size || key === drawn) return;
      drawn = key;
      canvas.width = canvas.height = size;
      const p = size / SIZE;
      for (const [x, y, isRed] of list[i].dots) {
        g.fillStyle = isRed ? css.outlineColor : css.color; // the stylesheet passes red as outline-color
        g.beginPath();
        g.arc((x + 0.5) * p, (y + 0.5) * p, p * 0.42, 0, 7);
        g.fill();
      }
    };
    requestAnimationFrame(step);
  };
})();
const owlCanvas = (mood, cls = '') => {
  const c = document.createElement('canvas');
  c.className = 'owl ' + cls;
  c.setAttribute('aria-hidden', 'true');
  owl(c, typeof mood === 'function' ? mood : () => mood);
  return c;
};
