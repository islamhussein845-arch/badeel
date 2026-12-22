'use strict';
const lines = t => String(t || '').split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
const clean = t => lines(t).join('\n');

// Line diff (LCS). Returns [{t:'same'|'add'|'del', s}]
function diff(a, b) {
  const x = lines(a), y = lines(b);
  let p = 0;
  while (p < x.length && p < y.length && x[p] === y[p]) p++;
  let q = 0;
  while (q < x.length - p && q < y.length - p && x[x.length - 1 - q] === y[y.length - 1 - q]) q++;
  const m = x.slice(p, x.length - q), n = y.slice(p, y.length - q);
  const same = s => ({ t: 'same', s }), add = s => ({ t: 'add', s }), del = s => ({ t: 'del', s });
  let mid;
  if (m.length * n.length > 4e6) mid = [...m.map(del), ...n.map(add)];
  else {
    const L = Array.from({ length: m.length + 1 }, () => new Uint32Array(n.length + 1));
    for (let i = m.length - 1; i >= 0; i--)
      for (let j = n.length - 1; j >= 0; j--)
        L[i][j] = m[i] === n[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    mid = [];
    let i = 0, j = 0;
    while (i < m.length || j < n.length) {
      if (i < m.length && j < n.length && m[i] === n[j]) { mid.push(same(m[i])); i++; j++; }
      else if (i < m.length && (j >= n.length || L[i + 1][j] >= L[i][j + 1])) mid.push(del(m[i++]));
      else mid.push(add(n[j++]));
    }
  }
  return [...x.slice(0, p).map(same), ...mid, ...x.slice(x.length - q).map(same)];
}

const numbers = t => (String(t).replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(\.\d+)?/g) || []).map(Number);

// Should this change raise an alert?
function matches(cond, newText, changes) {
  const type = (cond && cond.type) || 'any';
  const value = String((cond && cond.value) || '');
  const hay = newText.toLowerCase(), needle = value.toLowerCase();
  const added = changes.filter(c => c.t === 'add').map(c => c.s).join('\n');
  switch (type) {
    case 'contains': return hay.includes(needle);
    case 'not_contains': return !hay.includes(needle);
    case 'added': return added.toLowerCase().includes(needle);
    case 'regex': return new RegExp(value, 'im').test(newText);
    case 'below': return numbers(newText).some(v => v < Number(value));
    case 'above': return numbers(newText).some(v => v > Number(value));
    default: return true;
  }
}

module.exports = { clean, diff, matches };
