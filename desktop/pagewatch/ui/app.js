const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.filter(k => k != null && k !== false));
  return e;
};
let state = { monitors: [], settings: {}, checking: [] };
let current = location.hash.slice(1), editing = null, drawn = '';
const form = $('#form');

const ago = t => {
  if (!t) return 'never';
  const s = Math.round((Date.now() - t) / 1000);
  return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`;
};
const status = m => state.checking.includes(m.id) ? 'checking' : m.paused || state.settings.paused ? 'paused' : m.error ? 'error' : m.unread ? 'new' : 'ok';
const button = (text, onclick, cls = '') => el('button', { textContent: text, onclick, className: cls });

function renderList() {
  const q = $('#search').value.toLowerCase();
  $('#list').replaceChildren(...state.monitors.filter(m => `${m.name} ${m.tag}`.toLowerCase().includes(q)).map(m =>
    el('button', { className: 'item' + (m.id === current ? ' active' : ''), onclick: () => select(m.id) },
      el('i', { className: 'dot ' + status(m) }),
      el('span', {}, el('b', { textContent: m.name }), el('small', { textContent: `${status(m) === 'ok' ? 'checked ' + ago(m.checkedAt) : status(m)}${m.tag ? ' · ' + m.tag : ''}` })),
      m.unread ? el('em', { textContent: m.unread }) : null)));
}

async function renderMain() {
  const m = state.monitors.find(x => x.id === current);
  const key = JSON.stringify([m && { ...m, checkedAt: m.checkedAt && ago(m.checkedAt) }, m && status(m), state.monitors.length]);
  if (key === drawn) return; // keeps scroll position and open sections
  drawn = key;
  if (!m) {
    $('#main').replaceChildren(el('div', { className: 'empty' }, el('h1', { textContent: state.monitors.length ? 'Pick a monitor' : 'Watch your first page' }),
      el('p', { textContent: 'PageWatch checks pages from this PC and shows a popup when they change.' }),
      button('+ New monitor', () => edit(), 'primary')));
    return;
  }
  const history = await Promise.all((m.history || []).map(async (h, i) => {
    const changes = await pw.call('diff', { a: h.old, b: h.text });
    const shown = changes.filter(c => c.t !== 'same').slice(0, 200);
    return el('details', { open: i === 0, className: 'change' },
      el('summary', {}, el('span', { textContent: new Date(h.at).toLocaleString('en-US') }),
        el('small', { textContent: `+${changes.filter(c => c.t === 'add').length}  −${changes.filter(c => c.t === 'del').length}${h.alert ? '' : ' · no alert'}` })),
      ...shown.map(c => el('div', { className: c.t, dir: 'auto', textContent: (c.t === 'add' ? '+ ' : '− ') + c.s })));
  }));
  if (key !== drawn) return;
  const tile = (label, value) => el('div', { className: 'tile' }, el('small', { textContent: label }), el('b', { textContent: value }));
  $('#main').replaceChildren(...[
    el('h1', { textContent: m.name }),
    el('a', { textContent: m.url, href: '#', onclick: e => { e.preventDefault(); pw.call('open', m.url); } }),
    el('div', { className: 'row' },
      button('Check now', () => pw.call('check', m.id), 'primary'),
      button(m.paused ? 'Resume' : 'Pause', () => pw.call('pause', m.id)),
      button('Edit', () => edit(m)),
      button('Duplicate', () => edit({ ...m, id: null, name: m.name + ' (copy)' })),
      button('Clear history', () => confirm('Clear the change history?') && pw.call('clearHistory', m.id)),
      button('Delete', () => confirm(`Delete "${m.name}"?`) && pw.call('remove', m.id), 'danger')),
    el('div', { className: 'tiles' }, tile('Status', status(m)), tile('Last check', ago(m.checkedAt)), tile('Last change', ago(m.changedAt)), tile('Changes', (m.history || []).length)),
    m.error ? el('p', { className: 'error', textContent: m.error }) : null,
    el('h2', { textContent: 'Change history' }),
    ...(history.length ? history : [el('p', { className: 'muted', textContent: 'No changes yet.' })]),
    el('details', {}, el('summary', { textContent: 'Current watched text' }), el('pre', { dir: 'auto', textContent: m.text || 'Not captured yet.' }))].filter(Boolean));
}

function render() { renderList(); renderMain(); }
function select(id) { current = id; location.hash = id; pw.call('seen', id); render(); }
window.onhashchange = () => { const id = location.hash.slice(1); if (id !== current) select(id); };

const toggleMode = () => $('.pageOnly').hidden = form.mode.value === 'raw';
form.mode.onchange = toggleMode;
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
  toggleMode();
  $('#editor').showModal();
}
const lines = v => v.split('\n').map(s => s.trim()).filter(Boolean);
form.onsubmit = async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(form));
  try {
    const id = await pw.call('save', { ...f, id: editing, include: lines(f.include), exclude: lines(f.exclude), condition: { type: f.ctype, value: f.cvalue } });
    $('#editor').close();
    select(id);
  } catch (err) { $('#formError').textContent = err.message.replace(/^.*?Error: /, ''); }
};
$('#cancel').onclick = () => $('#editor').close();
$('#pick').onclick = async () => {
  try {
    const found = await pw.call('pick', form.url.value);
    if (found) form.include.value = found.join('\n');
  } catch (err) { $('#formError').textContent = err.message.replace(/^.*?Error: /, ''); }
};
$('#add').onclick = () => edit();
$('#search').oninput = renderList;
for (const k of ['paused', 'sound', 'popup', 'startup']) $('#' + k).onchange = e => pw.call('settings', { [k]: e.target.checked });
for (const k of ['test', 'checkAll', 'export', 'import']) $('#' + k).onclick = () => pw.call(k).catch(err => alert(err.message));

const apply = s => { state = s; for (const k of ['paused', 'sound', 'popup', 'startup']) $('#' + k).checked = !!s.settings[k]; render(); };
pw.onState(apply);
pw.call('state').then(s => { apply(s); if (!current && s.monitors[0]) select(s.monitors[0].id); });
setInterval(render, 30000);
