const $ = s => document.querySelector(s);
const el = (tag, { data, ...props } = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  Object.assign(e.dataset, data);
  e.append(...kids.filter(k => k != null && k !== false));
  return e;
};
// Two layers: a translucent shape behind a thin line.
const ICONS = {
  plus: ['M8 1.5a6.5 6.5 0 1 0 .01 0z', 'M8 5v6M5 8h6'],
  refresh: ['M8 4.6a3.4 3.4 0 1 0 .01 0z', 'M13.5 8A5.5 5.5 0 1 1 11.6 3.8M12 1.5v2.7H9.3'],
  pause: ['M3.5 3h3.5v10H3.5zM9 3h3.5v10H9z', 'M5.2 3v10M10.8 3v10'],
  play: ['M6 2 14.5 8 6 14z', 'M3.5 2.8 11 8l-7.5 5.2z'],
  sliders: ['M10.5 1.8a3 3 0 1 0 .01 0zM5.5 8.2a3 3 0 1 0 .01 0z', 'M2 4.8h5.5M13.5 4.8H14M2 11.2h.5M8.5 11.2H14'],
  edit: ['M2 9.5h12V14H2z', 'M3 11.5l.6-2.7 6.8-6.8 2.1 2.1-6.8 6.8z'],
  copy: ['M2 2h8.5v8.5H2z', 'M5.5 5.5H14V14H5.5z'],
  trash: ['M4 5h8l-.7 9H4.7z', 'M2.5 4.5h11M6 4.5V2.3h4v2.2M6.6 7.3v4M9.4 7.3v4'],
  open: ['M2 5h9v9H2z', 'M9 2h5v5M14 2 7 9'],
  pointer: ['M7 2h7v7a5 5 0 0 1-3 4.5L7 8z', 'M2.5 2.5l4.2 10.8 1.7-4.6 4.7-1.7z'],
  clear: ['M8 8h6.5v6.5H8z', 'M2 3.5h11M2 7h6M2 10.5h3.5M9.7 9.7l3.1 3.1M12.8 9.7l-3.1 3.1'],
};
function icon(name) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  ICONS[name].forEach((d, i) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    if (!i) p.setAttribute('class', 'glass');
    svg.append(p);
  });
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
const label = m => { const s = status(m); return s !== 'error' ? LABEL[s] : m.blocked ? 'Site blocked us' : m.down ? 'Not working' : 'Retrying'; };
const nextAt = m => m.retryAt || (m.checkedAt || 0) + m.interval * 1000;
const LABEL = { checking: 'Checking', paused: 'Paused', error: 'Error', new: 'New change', ok: 'Watching' };
// How the owl feels about a monitor.
const WEEK = 7 * 864e5, PETTED = ['love', 'laughing', 'wink', 'surprised', 'flinch', 'angry'];
let pets = 0, petUntil = 0;
function mood(m) {
  if (!m) return 'idle';
  if (Date.now() < petUntil) return PETTED[(pets - 1) % PETTED.length];
  const s = status(m);
  if (s === 'checking') return m.text == null ? 'loading' : 'searching';
  if (s === 'paused') return 'sleeping';
  if (s === 'error') return m.blocked ? 'angry' : !m.down ? 'thinking' : /Selector matched nothing/.test(m.error) ? 'confused' : 'error';
  if (s === 'new') return 'alert';
  if (Date.now() - m.checkedAt < 6000) return 'success';
  return m.changedAt && Date.now() - m.changedAt > WEEK ? 'bored' : 'idle';
}
const button = (text, name, onclick, cls = '') => el('button', { onclick, className: cls, data: { k: text } }, icon(name), text);

function ask(text, action, run, feeling = 'thinking') {
  $('#askOwl').replaceChildren(owlCanvas(feeling));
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
        el('small', { textContent: (s === 'ok' ? ago(m.checkedAt) : label(m)) + (m.tag ? ' / ' + m.tag : '') })),
      m.unread ? el('em', { textContent: m.unread, title: 'New changes' }) : null);
  }));
  if (!found.length && q) $('#list').append(el('div', { className: 'none' }, owlCanvas('confused'), el('p', { textContent: 'No monitor matches.' })));
  if (focus) $(`#list [data-id="${focus}"]`)?.focus();
}

function problem(m) {
  const good = m.goodAt ? ` Last good check: ${new Date(m.goodAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}.` : '';
  if (m.blocked) return `${m.error}, or asked if you are human. Blinkless is checking less often and will keep trying.${good} You can open the page in your browser to see it.`;
  return m.down ? `Blinkless can't check this page: ${m.error}.${good} It will keep trying.` : `The last check failed: ${m.error}. Trying again shortly.`;
}
const DOTS = 24;
function renderTop(m) {
  const key = JSON.stringify(m ? [m.id, m.name, m.url, m.tag, m.error, m.blocked, m.down, m.paused, m.interval, (m.history || []).length, status(m), m.unread] : ['none', state.monitors.length]);
  if (key === topKey) return;
  topKey = key;
  const focus = document.activeElement?.dataset.k;
  if (!m) {
    const first = !state.monitors.length;
    $('#top').replaceChildren(el('div', { className: 'empty' }, owlCanvas(first ? 'happy' : 'thinking'),
      el('h1', { textContent: first ? 'No pages yet' : 'Pick a monitor' }),
      el('p', { textContent: first ? 'Add a page. Blinkless checks it from this PC and alerts you when it changes.' : 'Choose one from the list to see its changes.' }),
      first && button('Add your first page', 'plus', () => edit(), 'primary')));
    return;
  }
  const s = status(m);
  const tile = (cls, label, ...kids) => el('section', { className: 'tile ' + cls }, el('small', { textContent: label }), ...kids);
  $('#top').replaceChildren(...[
    el('header', {}, el('h1', { textContent: m.name, dir: 'auto' }),
      el('a', { href: '#', title: m.url, onclick: e => { e.preventDefault(); pw.call('open', m.url); } }, el('span', { textContent: m.url }), icon('open'))),
    el('div', { className: 'bento' },
      el('section', { className: 'tile display ' + s }, 
        el('button', { className: 'pet', title: 'Pet the owl', ariaLabel: 'Pet the owl', data: { k: 'pet' }, onclick: () => { pets++; petUntil = Date.now() + 2600; } }, owlCanvas(() => mood(now()))),
        el('small', { textContent: s === 'new' ? `${m.unread} new change${m.unread > 1 ? 's' : ''}` : label(m) })),
      tile('next', 'Next check', el('strong', { id: 'count' }), el('div', { id: 'dots', className: 'dots' }, ...Array.from({ length: DOTS }, () => el('i')))),
      tile('', 'Changes', el('strong', { textContent: (m.history || []).length })),
      tile('', 'Last change', el('b', { data: { ago: 'changedAt' } })),
      tile('', 'Last check', el('b', { data: { ago: 'checkedAt' } }))),
    m.error && el('p', { className: 'error', role: 'status', textContent: problem(m) }),
    el('div', { className: 'bar' },
      button('Check now', 'refresh', () => pw.call('check', m.id), 'primary'),
      button(m.paused ? 'Resume' : 'Pause', m.paused ? 'play' : 'pause', () => pw.call('pause', m.id)),
      button('Edit', 'edit', () => edit(now())),
      button('Duplicate', 'copy', () => edit({ ...now(), id: null, name: m.name + ' (copy)' })),
      button('Clear history', 'clear', () => ask('Clear the change history?', 'Clear history', () => pw.call('clearHistory', m.id))),
      button('Delete', 'trash', () => ask(`Delete “${m.name}”?`, 'Delete', () => pw.call('remove', m.id), 'sad'), 'danger')),
  ].filter(Boolean));
  if (focus) $(`#top [data-k="${focus}"]`)?.focus();
  clock();
}

function shot(m, name, label) {
  if (!name) return null;
  const img = el('img', { alt: `${label} screenshot of ${m.name}` });
  const box = el('button', { className: 'shot', title: 'Enlarge', data: { name }, onclick: () => { $('#viewer img').src = img.src; $('#viewer img').alt = img.alt; $('#viewer').showModal(); } },
    el('small', { textContent: label }), img);
  pw.call('shot', { id: m.id, name }).then(src => { if (src) img.src = src; else box.remove(); });
  return box;
}
function renderSeen(m) { // the newest screenshot changes on every check, so it updates on its own
  const box = $('#seen');
  if (box && (box.firstChild?.dataset.name || '') !== (m.shot || '')) box.replaceChildren(...[shot(m, m.shot, 'Latest')].filter(Boolean));
}

async function renderLog(m) {
  const key = m ? JSON.stringify([m.id, (m.history || []).map(h => h.at), m.text]) : '';
  if (key === logKey) return m && renderSeen(m); // keeps open sections open
  logKey = key;
  if (!m) return $('#log').replaceChildren();
  const history = await Promise.all((m.history || []).map(async (h, i) => {
    const changes = await pw.call('diff', { a: h.old, b: h.text });
    const count = t => changes.filter(c => c.t === t).length;
    return el('details', { open: i === 0 },
      el('summary', {}, el('span', { textContent: new Date(h.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) }),
        el('small', { textContent: `+${count('add')} / −${count('del')}${h.alert ? '' : ' / no alert'}` })),
      ...changes.filter(c => c.t !== 'same').slice(0, 200).map(c => el('div', { className: c.t },
        el('i', { textContent: c.t === 'add' ? '+' : '−' }), el(c.t === 'add' ? 'ins' : 'del', { dir: 'auto', textContent: c.s }))),
      (h.shot || h.oldShot) && el('div', { className: 'shots' }, shot(m, h.oldShot, 'Before'), shot(m, h.shot, 'After')));
  }));
  if (key !== logKey) return;
  $('#log').replaceChildren(el('h2', { textContent: 'Change history' }),
    ...(history.length ? history : [el('p', { className: 'muted', textContent: 'No changes yet. The first one will appear here.' })]),
    el('h2', { textContent: 'Current text' }),
    el('details', { open: true }, el('summary', {}, el('span', { textContent: 'What Blinkless sees now' }), el('small', { data: { ago: 'checkedAt' } })),
      el('div', { className: 'seen' }, el('pre', { dir: 'auto', textContent: m.text || 'Not captured yet.' }), el('div', { id: 'seen' }))));
  renderSeen(now() || m);
  clock();
}

function clock() {
  const m = now();
  if (!m || !$('#count')) return;
  const s = status(m), total = Math.max(1000, nextAt(m) - (m.checkedAt || 0)), left = Math.max(0, nextAt(m) - Date.now());
  const sec = Math.ceil(left / 1000), two = n => String(n).padStart(2, '0'), h = Math.floor(sec / 3600);
  const time = s === 'paused' ? '--:--' : s === 'checking' ? '00:00' : (h ? h + ':' : '') + two(Math.floor(sec / 60) % 60) + ':' + two(sec % 60);
  $('#count').replaceChildren(...[...time].map(c => el('span', { textContent: c, className: c === ':' ? 'colon' : '' }))); // fixed widths stop it jittering
  const lit = s === 'paused' ? 0 : s === 'checking' ? DOTS : Math.floor((1 - left / total) * DOTS);
  [...$('#dots').children].forEach((d, i) => d.classList.toggle('on', i < lit));
  document.querySelectorAll('[data-ago]').forEach(e => { e.textContent = ago(m[e.dataset.ago]); });
}

function render() { const m = now(); $('#offline').hidden = !state.offline; renderList(); renderTop(m); renderLog(m); clock(); }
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
  form.everyCheck.checked = !!m.everyCheck;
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
const TOGGLES = ['paused', 'popup', 'startup', 'awake', 'phone'];
$('#tone').onchange = async e => {
  const tone = e.target.value;
  await pw.call('settings', tone === 'off' ? { sound: false } : { sound: true, tone });
  pw.call('playSound');
};
function renderSettings(s) {
  for (const k of TOGGLES) $('#' + k).checked = !!s.settings[k];
  $(`[name=theme][value=${s.settings.theme || 'dark'}]`).checked = true;
  if (!$('#tone').options.length) { // the choices never change while the app runs
    const tones = [...(s.personal.includes('sound.mp3') ? [['gta', 'GTA V Online']] : []), ['chime', 'Blinkless chime'], ['off', 'Off']];
    $('#tone').append(...tones.map(([value, textContent]) => el('option', { value, textContent })));
  }
  $('#tone').value = s.settings.sound ? s.settings.tone || $('#tone').options[0].value : 'off';
  applyFonts(s);
  renderPairing(s);
}
let paired = false;
async function renderPairing(s, fresh) {
  $('#pairing').hidden = !s.settings.phone;
  $('#phoneState').textContent = s.phoneError || (s.phoneSeen ? 'Phone connected. Last seen: ' + ago(s.phoneSeen).toLowerCase() + '.' : 'No phone connected yet.');
  $('#phoneState').className = s.phoneError ? 'error' : '';
  if (paired === !!s.settings.phone && !fresh) return;
  paired = !!s.settings.phone;
  const rows = await pw.call('pairing');
  if (!rows) return;
  const c = $('#qr'), n = rows.length + 8, g = c.getContext('2d'); // 4 light modules on each side, always dark on white so phones can read it
  c.width = c.height = n * 6;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  rows.forEach((r, y) => [...r].forEach((v, x) => { if (v === '1') g.fillRect((x + 4) * 6, (y + 4) * 6, 6, 6); }));
}
$('#unpair').onclick = () => ask('Make a new code? Your phone will need to scan it again.', 'New code', async () => { await pw.call('unpair'); renderPairing(state, true); });
for (const k of TOGGLES) $('#' + k).onchange = e => pw.call('settings', { [k]: e.target.checked });
document.querySelectorAll('[name=theme]').forEach(r => { r.onchange = () => pw.call('settings', { theme: r.value }); });
for (const k of ['test', 'checkAll', 'export', 'import']) $('#' + k).onclick = () => pw.call(k).catch(err => ask(err.message.replace(/^.*?Error: /, ''), 'OK', () => {}, 'error'));

const apply = s => { state = s; renderSettings(s); render(); };
pw.onState(apply);
pw.call('state').then(s => { apply(s); if (!current && s.monitors[0]) select(s.monitors[0].id); });
setInterval(clock, 1000);
setInterval(renderList, 30000);
