// Injected into the page being picked. Resolves with CSS selectors, or null if cancelled.
new Promise(done => {
  const picked = new Map();
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;z-index:2147483647;left:50%;bottom:16px;transform:translateX(-50%);background:#000;color:#fff;font:14px Segoe UI,sans-serif;padding:8px 8px 8px 18px;border-radius:99px;border:1px solid #2e2e2e;display:flex;gap:10px;align-items:center;white-space:nowrap';
  const label = document.createElement('span');
  const button = (text, bg, fn) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = `background:${bg};color:${bg === '#fff' ? '#000' : '#fff'};border:0;border-radius:99px;padding:8px 16px;cursor:pointer;font-weight:600`;
    b.onclick = fn;
    return b;
  };
  const count = () => label.textContent = `Click parts of the page to watch (${picked.size} selected)`;
  const unique = s => document.querySelectorAll(s).length === 1;
  const selector = el => {
    const path = [];
    for (let e = el; e && e.nodeType === 1 && e !== document.documentElement; e = e.parentElement) {
      if (e.id && unique('#' + CSS.escape(e.id))) { path.unshift('#' + CSS.escape(e.id)); break; }
      let part = e.localName, i = 1;
      for (let s = e; (s = s.previousElementSibling);) if (s.localName === e.localName) i++;
      path.unshift(e === document.body ? part : `${part}:nth-of-type(${i})`);
    }
    return path.join(' > ');
  };
  let hover;
  const over = e => {
    if (hover && !picked.has(hover)) hover.style.outline = '';
    hover = bar.contains(e.target) ? null : e.target;
    if (hover && !picked.has(hover)) hover.style.outline = '2px dashed #f0323c';
  };
  const click = e => {
    if (bar.contains(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const el = e.target;
    if (picked.has(el)) { picked.delete(el); el.style.outline = ''; }
    else { picked.set(el, selector(el)); el.style.outline = '3px solid #f0323c'; }
    count();
  };
  const finish = value => {
    document.removeEventListener('mouseover', over, true);
    document.removeEventListener('click', click, true);
    picked.forEach((_s, el) => el.style.outline = '');
    bar.remove(); done(value);
  };
  document.addEventListener('mouseover', over, true);
  document.addEventListener('click', click, true);
  bar.append(label, button('Use selection', '#fff', () => finish([...picked.values()])), button('Cancel', '#1f1f1f', () => finish(null)));
  count();
  document.body.append(bar);
})
