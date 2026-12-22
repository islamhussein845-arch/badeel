const $ = s => document.querySelector(s);
const el = (tag, { data, ...props } = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  Object.assign(e.dataset, data);
  e.append(...kids.filter(k => k != null && k !== false));
  return e;
};
const ICONS = {
  plus: 'M8 3v10M3 8h10', refresh: 'M13 8a5 5 0 1 1-1.5-3.5M13 2.5V5h-2.5', pause: 'M6 3.5v9M10 3.5v9', play: 'M5 3.5 12 8l-7 4.5z',
  sliders: 'M2.5 5h6M12 5h1.5M2.5 11H4M7.5 11h6M10.2 3.3a1.7 1.7 0 1 0 .01 0M5.8 9.3a1.7 1.7 0 1 0 .01 0',
  edit: 'M3 13l.6-2.6L10.8 3.2l2 2L5.6 12.4z', copy: 'M6 6h7v7H6zM10 6V3H3v7h3', trash: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5 5 13h6l.5-8.5',
  open: 'M6 4H3v9h9v-3M8.5 3H13v4.5M13 3 7.5 8.5', pointer: 'M3 3l4 10 1.6-4.4L13 7z', clear: 'M3 4h10M3 8h6M3 12h4M10.5 9.5l3 3M13.5 9.5l-3 3',
};
function icon(name) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', ICONS[name]);
  svg.append(p);
  return svg;
}
document.querySelectorAll('[data-icon]').forEach(b => b.prepend(icon(b.dataset.icon)));

let state = { monitors: [], settings: {}, checking: [] };
let current = location.hash.slice(1), editing = null, topKey = '', logKey = '';
const form = $('#form');
const now = () => state.monitors.find(m => m.id === current);

const ago = t => {
  if (!t) return 'Never';
  const s = Math.round((Date.now() - t) / 1000);
  return s < 60 ? 'Just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`;
};
const status = m => state.checking.includes(m.id) ? 'checking' : m.paused || state.settings.paused ? 'paused' : m.error ? 'error' : m.unread ? 'new' : 'ok';
const LABEL = { checking: 'Checking', paused: 'Paused', error: 'Error', new: 'New change', ok: 'Watching' };
const button = (text, name, onclick, cls = '') => el('button', { onclick, className: cls, data: { k: text } }, icon(name), text);

function ask(text, action, run) {
  $('#askText').textContent = text;
  $('#askYes').textContent = action;
  $('#askYes').onclick = () => { $('#ask').close(); run(); };
  $('#ask').showModal();
}

function renderList() {
  const q = $('#search').value.toLowerCase();
  const found = state.monitors.filter(m => `${m.name} ${m.tag || ''}`.toLowerCase().includes(q));
  const focus = document.activeElement?.dataset.id;
  $('#list').replaceChildren(...found.map(m => {
    const s = status(m);
    return el('button', { className: 'item ' + s + (m.id === current ? ' active' : ''), data: { id: m.id }, onclick: () => select(m.id) },
      el('i'),
      el('span', {}, el('b', { textContent: m.name, dir: 'auto' }),
        el('small', { textContent: (s === 'ok' ? ago(m.checkedAt) : LABEL[s]) + (m.tag ? ' / ' + m.tag : '') })),
      m.unread ? el('em', { textContent: m.unread, title: 'New changes' }) : null);
  }));
  if (!found.length && q) $('#list').append(el('p', { className: 'muted', textContent: 'No monitor matches.' }));
  if (focus) $(`#list [data-id="${focus}"]`)?.focus();
}

const DOTS = 24;
function renderTop(m) {
  const key = JSON.stringify(m ? [m.id, m.name, m.url, m.tag, m.error, m.paused, m.interval, (m.history || []).length, status(m), m.unread] : ['none', state.monitors.length]);
  if (key === topKey) return;
  topKey = key;
  const focus = document.activeElement?.dataset.k;
  const canvas = el('canvas', { className: 'glyph' });
  canvas.setAttribute('role', 'img');
  if (!m) {
    canvas.setAttribute('aria-label', 'PageWatch');
    const first = !state.monitors.length;
    $('#top').replaceChildren(el('div', { className: 'empty' }, canvas,
      el('h1', { textContent: first ? 'No pages yet' : 'Pick a monitor' }),
      el('p', { textContent: first ? 'Add a page. PageWatch checks it from this PC and alerts you when it changes.' : 'Choose one from the list to see its changes.' }),
      first && button('Add your first page', 'plus', () => edit(), 'primary')));
    return GLYPH(canvas, () => ({ mode: 'ok' }));
  }
  const s = status(m);
  canvas.setAttribute('aria-label', `Status: ${LABEL[s]}${m.unread ? ', ' + m.unread + ' new' : ''}`);
  const tile = (cls, label, ...kids) => el('section', { className: 'tile ' + cls }, el('small', { textContent: label }), ...kids);
  $('#top').replaceChildren(...[
    el('header', {}, el('h1', { textContent: m.name, dir: 'auto' }),
      el('a', { href: '#', title: m.url, onclick: e => { e.preventDefault(); pw.call('open', m.url); } }, el('span', { textContent: m.url }), icon('open'))),
    el('div', { className: 'bento' },
      el('section', { className: 'tile display ' + s }, canvas, el('small', { textContent: LABEL[s] })),
      tile('next', 'Next check', el('strong', { id: 'count' }), el('div', { id: 'dots', className: 'dots' }, ...Array.from({ length: DOTS }, () => el('i')))),
      tile('', 'Changes', el('strong', { textContent: (m.history || []).length })),
      tile('', 'Last change', el('b', { data: { ago: 'changedAt' } })),
      tile('', 'Last check', el('b', { data: { ago: 'checkedAt' } }))),
    m.error && el('p', { className: 'error', role: 'status', textContent: `The last check failed: ${m.error}. PageWatch will try again at the next check.` }),
    el('div', { className: 'bar' },
      button('Check now', 'refresh', () => pw.call('check', m.id), 'primary'),
      button(m.paused ? 'Resume' : 'Pause', m.paused ? 'play' : 'pause', () => pw.call('pause', m.id)),
      button('Edit', 'edit', () => edit(now())),
      button('Duplicate', 'copy', () => edit({ ...now(), id: null, name: m.name + ' (copy)' })),
      button('Clear history', 'clear', () => ask('Clear the change history?', 'Clear history', () => pw.call('clearHistory', m.id))),
      button('Delete', 'trash', () => ask(`Delete “${m.name}”?`, 'Delete', () => pw.call('remove', m.id)), 'danger')),
  ].filter(Boolean));
  GLYPH(canvas, () => ({ mode: s, count: m.unread }));
  if (focus) $(`#top [data-k="${focus}"]`)?.focus();
  clock();
}

async function renderLog(m) {
  const key = m ? JSON.stringify([m.id, (m.history || []).map(h => h.at), m.text]) : '';
  if (key === logKey) return; // keeps open sections open
  logKey = key;
  if (!m) return $('#log').replaceChildren();
  const history = await Promise.all((m.history || []).map(async (h, i) => {
    const changes = await pw.call('diff', { a: h.old, b: h.text });
    const count = t => changes.filter(c => c.t === t).length;
    return el('details', { open: i === 0 },
      el('summary', {}, el('span', { textContent: new Date(h.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) }),
        el('small', { textContent: `+${count('add')} / −${count('del')}${h.alert ? '' : ' / no alert'}` })),
      ...changes.filter(c => c.t !== 'same').slice(0, 200).map(c => el('div', { className: c.t },
        el('i', { textContent: c.t === 'add' ? '+' : '−' }), el(c.t === 'add' ? 'ins' : 'del', { dir: 'auto', textContent: c.s }))));
  }));
  if (key !== logKey) return;
  $('#log').replaceChildren(el('h2', { textContent: 'Change history' }),
    ...(history.length ? history : [el('p', { className: 'muted', textContent: 'No changes yet. The first one will appear here.' })]),
    el('h2', { textContent: 'Current text' }),
    el('details', {}, el('summary', {}, el('span', { textContent: 'What PageWatch sees now' })), el('pre', { dir: 'auto', textContent: m.text || 'Not captured yet.' })));
}

function clock() {
  const m = now();
  if (!m || !$('#count')) return;
  const s = status(m), total = m.interval * 1000, left = Math.max(0, (m.checkedAt || 0) + total - Date.now());
  const sec = Math.ceil(left / 1000), two = n => String(n).padStart(2, '0'), h = Math.floor(sec / 3600);
  $('#count').textContent = s === 'paused' ? '--:--' : s === 'checking' ? '00:00' : (h ? h + ':' : '') + two(Math.floor(sec / 60) % 60) + ':' + two(sec % 60);
  const lit = s === 'paused' ? 0 : s === 'checking' ? DOTS : Math.floor((1 - left / total) * DOTS);
  [...$('#dots').children].forEach((d, i) => d.classList.toggle('on', i < lit));
  document.querySelectorAll('[data-ago]').forEach(e => { e.textContent = ago(m[e.dataset.ago]); });
}

function render() { const m = now(); renderList(); renderTop(m); renderLog(m); clock(); }
function select(id) { current = id; location.hash = id; $('#main').scrollTop = 0; pw.call('seen', id); render(); }
window.onhashchange = () => { const id = location.hash.slice(1); if (id !== current) select(id); };

function toggleFields() {
  $('.pageOnly').hidden = form.mode.value === 'raw';
  $('#valueField').hidden = form.ctype.value === 'any';
}
form.mode.onchange = form.ctype.onchange = toggleFields;
function edit(m = {}) {
  editing = m.id || null;
  form.reset();
  for (const k of ['url', 'name', 'tag', 'mode', 'interval', 'delay', 'webhook']) if (m[k] != null) form.elements[k].value = m[k];
  form.include.value = (m.include || []).join('\n');
  form.exclude.value = (m.exclude || []).join('\n');
  form.ctype.value = m.condition?.type || 'any';
  form.cvalue.value = m.condition?.value || '';
  $('#formTitle').textContent = editing ? 'Edit monitor' : 'New monitor';
  $('#formError').textContent = '';
  toggleFields();
  $('#editor').showModal();
}
const lines = v => v.split('\n').map(s => s.trim()).filter(Boolean);
const formError = err => { $('#formError').textContent = err.message.replace(/^.*?Error: /, ''); };
form.onsubmit = async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(form));
  try {
    const id = await pw.call('save', { ...f, id: editing, include: lines(f.include), exclude: lines(f.exclude), condition: { type: f.ctype, value: f.cvalue } });
    $('#editor').close();
    select(id);
  } catch (err) { formError(err); }
};
$('#pick').onclick = async () => {
  $('#formError').textContent = '';
  try {
    const found = await pw.call('pick', form.url.value);
    if (found) form.include.value = found.join('\n');
  } catch (err) { formError(err); }
};
document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$('#add').onclick = () => edit();
$('#openSettings').onclick = () => $('#settings').showModal();
$('#search').oninput = renderList;
const TOGGLES = ['paused', 'sound', 'popup', 'startup'];
for (const k of TOGGLES) $('#' + k).onchange = e => pw.call('settings', { [k]: e.target.checked });
document.querySelectorAll('[name=theme]').forEach(r => { r.onchange = () => pw.call('settings', { theme: r.value }); });
for (const k of ['test', 'checkAll', 'export', 'import']) $('#' + k).onclick = () => pw.call(k).catch(err => ask(err.message.replace(/^.*?Error: /, ''), 'OK', () => {}));

const apply = s => { state = s; for (const k of TOGGLES) $('#' + k).checked = !!s.settings[k]; $(`[name=theme][value=${s.settings.theme || 'dark'}]`).checked = true; render(); };
pw.onState(apply);
pw.call('state').then(s => { apply(s); if (!current && s.monitors[0]) select(s.monitors[0].id); });
setInterval(clock, 1000);
setInterval(renderList, 30000);
