'use strict';
const { app, BrowserWindow, Tray, Menu, ipcMain, shell, session, nativeImage, screen, dialog, net, Notification, nativeTheme, powerMonitor, powerSaveBlocker } = require('electron');
const fs = require('fs');
const path = require('path');
const { clean, diff, matches, blocked, afterFail } = require('./core');

const link = require('./link');
const qrcode = require('qrcode-generator');

const UI = path.join(__dirname, '..', 'ui');
const MIN_SECONDS = 30, KEEP = 50;
let db, dbFile, win, tray, toast, player, playerReady, quitting = false;
const AUMID = 'com.pagewatch.app'; // unchanged by the rename, so Windows keeps this app's notification and startup settings
const oldData = path.join(app.getPath('appData'), 'PageWatch');
if (fs.existsSync(oldData)) app.setPath('userData', oldData); // the app was called PageWatch before 3.0; keep its monitors
const busy = new Set(), queue = [], alerts = [], shown = new Set();
let working = false, offline = false, wokeAt = 0, awakeId = null, rev = 0, phone = null, phoneSeen = 0, phoneError = '';

const defaults = () => ({ settings: { theme: 'dark', sound: true, startup: true, paused: false, awake: false }, monitors: [] });
function load() {
  dbFile = path.join(app.getPath('userData'), 'pagewatch.json');
  try { db = { ...defaults(), ...JSON.parse(fs.readFileSync(dbFile, 'utf8')) }; }
  catch (e) {
    if (e.code !== 'ENOENT') fs.copyFileSync(dbFile, dbFile + '.broken');
    db = defaults();
  }
}
function save() {
  fs.writeFileSync(dbFile + '.tmp', JSON.stringify(db));
  fs.renameSync(dbFile + '.tmp', dbFile);
  stayAwake();
  rev++;
  if (win && !win.isDestroyed()) win.webContents.send('state', state());
}
const personal = (() => { try { return fs.readdirSync(path.join(UI, 'personal')); } catch { return []; } })();
const state = () => {
  const { linkKey, ...settings } = db.settings; // the phone's key stays in this process
  return { monitors: db.monitors, settings, checking: [...busy], personal, offline, phoneSeen, phoneError };
};
const find = id => db.monitors.find(m => m.id === id);
const isHttp = u => /^https?:\/\//i.test(u || '');

// ---------- checking ----------
function pageWindow(show) {
  const w = new BrowserWindow({ show, width: 1280, height: 900, backgroundColor: '#ffffff', autoHideMenuBar: true,
    webPreferences: { partition: 'persist:watch', sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: !show } });
  w.webContents.setAudioMuted(true);
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  return w;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const timeout = (p, ms) => {
  let t;
  return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('Timed out')), ms); })]).finally(() => clearTimeout(t));
};
const extract = (inc, exc) => `(() => {
  const inc = ${JSON.stringify(inc)}, exc = ${JSON.stringify(exc)};
  const roots = inc.length ? inc.flatMap(s => [...document.querySelectorAll(s)]) : [document.body];
  const hidden = exc.flatMap(s => [...document.querySelectorAll(s)]).map(e => [e, e.style.display]);
  hidden.forEach(([e]) => e.style.display = 'none');
  const text = roots.map(e => e.innerText || e.textContent || '').join('\\n');
  hidden.forEach(([e, d]) => e.style.display = d);
  const boxes = roots.map(e => e.getBoundingClientRect()).filter(b => b.width && b.height);
  const x = Math.max(0, Math.min(...boxes.map(b => b.left)) + scrollX), y = Math.max(0, Math.min(...boxes.map(b => b.top)) + scrollY);
  const box = boxes.length ? { x, y, width: Math.min(1920, Math.max(...boxes.map(b => b.right)) + scrollX - x),
    height: Math.min(4000, Math.max(...boxes.map(b => b.bottom)) + scrollY - y) } : null;
  const captcha = [...document.querySelectorAll('iframe[src*="captcha"],iframe[src*="challenges.cloudflare.com"],iframe[src*="geo.captcha-delivery.com"]')].some(f => f.offsetWidth > 100 && f.offsetHeight > 40);
  return { found: roots.length, text, box, page: { title: document.title, text: (document.body?.innerText || '').slice(0, 5000), captcha } };
})()`;

async function screenshot(w, box) {
  if (!box || box.width < 1 || box.height < 1) return null;
  try {
    w.webContents.debugger.attach('1.3');
    const r = await timeout(w.webContents.debugger.sendCommand('Page.captureScreenshot',
      { format: 'webp', quality: 80, captureBeyondViewport: true, clip: { ...box, scale: 1 } }), 10000);
    return Buffer.from(r.data, 'base64');
  } catch (e) { console.error('Screenshot failed:', e.message); return null; } // the text check still counts
}
function shotDir(m) {
  if (!/^[\w-]+$/.test(m.id)) throw new Error('Bad monitor id');
  return path.join(app.getPath('userData'), 'shots', m.id);
}
function keepShot(m, image) {
  m.shot = null;
  if (!image) return;
  try {
    fs.mkdirSync(shotDir(m), { recursive: true });
    const name = Date.now() + '.webp';
    fs.writeFileSync(path.join(shotDir(m), name), image);
    m.shot = name; m.shotAt = Date.now();
  } catch (e) { console.error(e); }
}
// Deletes this monitor's screenshots that neither the current text nor the history uses.
function pruneShots(m) {
  const used = new Set([m.shot, ...(m.history || []).flatMap(h => [h.shot, h.oldShot])]);
  try { for (const f of fs.readdirSync(shotDir(m))) if (/^\d+\.webp$/.test(f) && !used.has(f)) fs.unlinkSync(path.join(shotDir(m), f)); }
  catch (e) { if (e.code !== 'ENOENT') console.error(e); }
}

const refused = status => Object.assign(new Error('The site blocked the check' + (status ? ` (HTTP ${status})` : '')), { blocked: true });
async function read(m) {
  if (m.mode === 'raw') { // JSON, RSS, plain text
    const res = await timeout(net.fetch(m.url, { cache: 'no-store' }), 45000);
    if (blocked({ status: res.status })) throw refused(res.status);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return { text: clean(await res.text()), image: null };
  }
  const w = pageWindow(false);
  try {
    let status = 200;
    w.webContents.on('did-navigate', (_e, _u, code) => { status = code; });
    await timeout(w.loadURL(m.url), 45000).catch(e => { if (!/ERR_ABORTED/.test(e.message)) throw e; });
    await sleep((m.delay ?? 3) * 1000);
    if (blocked({ status })) throw refused(status);
    const r = await timeout(w.webContents.executeJavaScript(extract(m.include || [], m.exclude || [])), 15000);
    const gotPart = m.include?.length && clean(r.text); // the part you picked is there, so this is the real page
    if (!gotPart && blocked(r.page)) throw refused();
    if (status >= 400) throw new Error('HTTP ' + status);
    if (!r.found) throw new Error('Selector matched nothing on the page');
    return { text: clean(r.text), image: await screenshot(w, r.box) };
  } finally { w.destroy(); }
}

async function check(id) {
  const m = find(id);
  if (!m) return;
  const started = Date.now();
  try {
    const { text, image } = await read(m);
    if (!text) throw new Error('The page returned no text');
    const now = Date.now();
    if (find(id) !== m) return; // edited or deleted while checking
    const wasDown = m.down;
    healthy(m); m.checkedAt = m.goodAt = now;
    const oldShot = m.shot;
    let news = 'Checked: no change.';
    keepShot(m, image);
    if (m.text == null) { m.text = text; news = 'First check done. Watching from now on.'; }
    else if (text !== m.text) {
      const changes = diff(m.text, text);
      const alert = matches(m.condition, text, changes);
      m.history = [{ at: now, old: m.text, text, alert, oldShot, shot: m.shot }, ...(m.history || [])].slice(0, KEEP);
      m.text = text; m.changedAt = now;
      news = alert ? '' : 'Changed, but it did not match your alert rule.';
      if (alert) {
        m.unread = (m.unread || 0) + 1;
        const added = changes.filter(c => c.t === 'add').map(c => c.s).slice(0, 3).join(' · ');
        notify({ id, title: m.name, body: added || 'Content was removed from the page', url: m.url });
        if (isHttp(m.webhook)) net.fetch(m.webhook, { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name: m.name, url: m.url, added }) }).catch(() => {});
      }
    }
    pruneShots(m);
    if (wasDown) report(m, news && 'Working again. ' + news.replace('Checked: no', 'No'));
    else if (m.everyCheck && news) notify({ id, title: m.name, body: news, url: m.url, routine: true, mood: news.startsWith('Changed') ? 'surprised' : 'success' });
  } catch (e) {
    if (find(id) !== m) return;
    const now = Date.now(), lost = /ERR_(INTERNET_DISCONNECTED|NETWORK_CHANGED|NETWORK_IO_SUSPENDED)/.test(e.message);
    if (!net.isOnline() || started - wokeAt < 60000 || wokeAt > started || (lost && (m.waits || 0) < 4)) { // our connection, not the page
      m.waits = (m.waits || 0) + 1; m.retryAt = now + 15000;
      return;
    }
    const next = afterFail(m, e.blocked);
    m.error = e.message; m.blocked = !!e.blocked; m.checkedAt = now;
    m.fails = next.fails; m.retryAt = now + next.wait * 1000;
    if (next.warn) { m.down = true; report(m); }
    else if (m.everyCheck) notify({ id, title: m.name, body: 'Check failed: ' + e.message, url: m.url, routine: true, mood: /Selector matched nothing/.test(e.message) ? 'confused' : 'error' });
  }
}
function healthy(m) {
  m.error = null; m.blocked = m.down = false; m.fails = m.waits = 0; m.retryAt = null;
}
// "Stopped working" and "working again" messages. Ones close together share an alert, so an outage does not send one per monitor.
const reports = new Map();
function report(m, good) {
  if (good === '') return void reports.delete(m.id); // its change alert already shows that it works
  if (!reports.size) setTimeout(sendReports, 10000);
  if (good && reports.get(m.id) === null) reports.delete(m.id); // failed and recovered before anyone was told
  else reports.set(m.id, good || null);
}
function sendReports() {
  const all = [...reports].map(([id, good]) => ({ m: find(id), good })).filter(r => r.m);
  reports.clear();
  for (const list of [all.filter(r => !r.good), all.filter(r => r.good)]) {
    if (!list.length) continue;
    const { m, good } = list[0], names = list.map(r => r.m.name).join(', ');
    if (list.length > 1) notify({ title: `${list.length} monitors ${good ? 'are working again' : 'stopped working'}`, group: true, body: names, mood: good ? 'success' : 'error' });
    else if (good) notify({ id: m.id, title: m.name, body: good, url: m.url, mood: 'success' });
    else notify({ id: m.id, title: m.name, url: m.url, mood: m.blocked ? 'angry' : /Selector matched nothing/.test(m.error) ? 'confused' : 'error',
      body: `${m.blocked ? 'This site is blocking the checks.' : "Couldn't check this page."}${m.goodAt ? ' Last good check: ' + new Date(m.goodAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) + '.' : ''}` });
  }
}
function enqueue(id) {
  if (busy.has(id)) return;
  busy.add(id); queue.push(id); save(); drain();
}
async function drain() {
  if (working) return;
  working = true;
  while (queue.length) {
    const id = queue.shift();
    try { await check(id); } catch (e) { console.error(e); }
    busy.delete(id); save();
  }
  working = false;
}
function tick() {
  if (offline === net.isOnline()) { offline = !offline; save(); }
  const now = Date.now();
  if (db.settings.paused || offline || now - wokeAt < 10000) return; // after sleep, give the connection a moment
  for (const m of db.monitors)
    if (!m.paused && now >= (m.retryAt || (m.checkedAt || 0) + m.interval * 1000)) enqueue(m.id);
}

function stayAwake() {
  const want = !!db.settings.awake && !db.settings.paused && db.monitors.some(m => !m.paused);
  if (want === (awakeId !== null)) return;
  if (want) awakeId = powerSaveBlocker.start('prevent-app-suspension');
  else { powerSaveBlocker.stop(awakeId); awakeId = null; }
}

// ---------- alerts ----------
// Windows only shows toasts for apps that have a Start menu shortcut carrying their app ID.
function registerToasts() {
  if (process.platform !== 'win32') return;
  app.setAppUserModelId(AUMID);
  if (!app.isPackaged) return;
  const menu = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'), link = path.join(menu, 'Blinkless.lnk');
  fs.rmSync(path.join(menu, 'PageWatch.lnk'), { force: true }); // the shortcut this app made under its old name
  shell.writeShortcutLink(link, fs.existsSync(link) ? 'replace' : 'create',
    { target: process.execPath, appUserModelId: AUMID, description: 'Blinkless' });
}
function windowsNotify(a, fallback) {
  if (!Notification.isSupported()) return fallback();
  const n = new Notification({ title: a.title, body: a.body, icon: path.join(UI, 'brand', `owl-${a.mood || 'alert'}.png`), silent: true }); // the app plays its own sound
  shown.add(n); // a collected notification loses its click handler
  if (shown.size > 20) shown.delete(shown.values().next().value);
  n.on('click', () => actions.openAlert(a));
  n.on('failed', fallback);
  n.show();
}
function notify(a) {
  if (db.settings.phone && (a.id !== undefined || a.group)) {
    db.log = [...(db.log || []), { n: db.seq = (db.seq || 0) + 1, at: Date.now(), id: a.id, title: a.title, body: a.body, url: a.url, mood: a.mood }].slice(-100);
  }
  const extra = db.settings.popup;
  windowsNotify(a, () => { if (!extra) popup(a); });
  if (extra) popup(a);
  playSound();
}
async function playSound() {
  if (!db.settings.sound) return;
  const tone = db.settings.tone !== 'chime' && personal.includes('sound.mp3') ? 'gta' : 'chime';
  if (!player || player.isDestroyed()) {
    player = new BrowserWindow({ show: false, width: 200, height: 100, skipTaskbar: true,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false } });
    playerReady = player.loadFile(path.join(UI, 'player.html'));
  }
  await playerReady;
  player.webContents.send('state', { tone });
}
function popup(a) {
  const old = a.routine ? alerts.findIndex(x => x.routine && x.id === a.id) : -1;
  if (old >= 0) alerts.splice(old, 1); // one card per monitor for routine results
  alerts.unshift({ ...a, at: Date.now() });
  alerts.length = Math.min(alerts.length, 4);
  showToast();
}
function showToast() {
  const area = screen.getPrimaryDisplay().workArea;
  const width = 390, height = Math.min(56 + alerts.length * 92, area.height - 24);
  const bounds = { x: area.x + area.width - width - 12, y: area.y + area.height - height - 12, width, height };
  const send = () => { toast.setBounds(bounds); toast.webContents.send('state', { alerts }); toast.showInactive(); toast.moveTop(); };
  if (toast && !toast.isDestroyed()) return toast.webContents.isLoading() ? undefined : send();
  toast = new BrowserWindow({ ...bounds, show: false, frame: false, resizable: false, skipTaskbar: true, alwaysOnTop: true,
    backgroundColor: paper(), webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  toast.setAlwaysOnTop(true, 'screen-saver');
  toast.loadFile(path.join(UI, 'toast.html')).then(send);
}
function dismiss() { alerts.length = 0; if (toast && !toast.isDestroyed()) toast.hide(); }

// ---------- phone ----------
const forPhone = {
  list({ rev: known } = {}) {
    const now = `${db.seq || 0}.${rev}`;
    if (known === now) return { same: true };
    return { rev: now, now: Date.now(), offline, paused: !!db.settings.paused, checking: [...busy],
      monitors: db.monitors.map(({ history, text, ...m }) => ({ ...m, changes: (history || []).length, captured: text != null })) };
  },
  monitor: id => find(id) || null,
  alerts: ({ after } = {}) => ({ last: db.seq || 0, alerts: after == null ? [] : (db.log || []).filter(a => a.n > after) }),
  hosts: () => link.hosts(),
};
for (const k of ['save', 'remove', 'pause', 'check', 'checkAll', 'seen', 'clearHistory', 'shot']) forPhone[k] = arg => actions[k](arg);
function applyPhone() {
  phone?.close(); phone = null; phoneError = '';
  if (!db.settings.phone) return;
  db.settings.linkKey ||= link.newKey();
  phone = link.serve({
    key: db.settings.linkKey,
    handle(name, arg) {
      if (!Object.hasOwn(forPhone, name)) throw new Error('Not allowed');
      return forPhone[name](arg ?? undefined);
    },
    onSeen() { const quiet = Date.now() - phoneSeen > 60000; phoneSeen = Date.now(); if (quiet && win && !win.isDestroyed()) win.webContents.send('state', state()); },
    onError(e) { phoneError = e.code === 'EADDRINUSE' ? 'Another program is using port ' + link.PORT + '.' : e.message; save(); },
  });
}

// ---------- app ----------
function icon() {
  return nativeImage.createFromPath(path.join(UI, 'icon.png'));
}
function show(id) {
  if (!win || win.isDestroyed()) {
    win = new BrowserWindow({ width: 1180, height: 760, minWidth: 900, minHeight: 560, title: 'Blinkless', icon: icon(),
      backgroundColor: paper(), autoHideMenuBar: true,
      titleBarStyle: 'hidden', titleBarOverlay: titleBar(), webPreferences: { preload: path.join(__dirname, 'preload.js') } });
    win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); } });
    win.loadFile(path.join(UI, 'index.html'), { hash: id || '' });
  } else if (id) win.webContents.executeJavaScript(`location.hash=${JSON.stringify(id)}`);
  win.show(); win.focus();
}
const paper = () => nativeTheme.shouldUseDarkColors ? '#000000' : '#f2f2f2';
const titleBar = () => ({ color: paper(), symbolColor: nativeTheme.shouldUseDarkColors ? '#ffffff' : '#000000', height: 36 });
function applyTheme() {
  const t = db.settings.theme;
  nativeTheme.themeSource = ['system', 'light'].includes(t) ? t : 'dark';
}
function repaint() {
  for (const w of [win, toast]) if (w && !w.isDestroyed()) w.setBackgroundColor(paper());
  if (win && !win.isDestroyed()) win.setTitleBarOverlay(titleBar());
}
function applyStartup() {
  if (process.platform === 'win32' && app.isPackaged)
    app.setLoginItemSettings({ openAtLogin: db.settings.startup, args: ['--hidden'] });
}

async function pick(url) {
  if (!isHttp(url)) throw new Error('Enter a full http(s) address first');
  const w = pageWindow(true);
  w.setTitle('Blinkless: select what to watch');
  const script = fs.readFileSync(path.join(__dirname, 'picker.js'), 'utf8');
  return new Promise(resolve => {
    const inject = () => w.webContents.executeJavaScript(script).then(r => { resolve(r); w.destroy(); }).catch(() => {});
    w.webContents.on('did-finish-load', inject);
    w.on('closed', () => resolve(null));
    w.loadURL(url).catch(() => {});
  });
}

const actions = {
  state: () => state(),
  save(data) {
    if (!isHttp(data.url)) throw new Error('The address must start with http:// or https://');
    if (data.condition?.type === 'regex') new RegExp(data.condition.value);
    const fields = {
      name: String(data.name || '').trim() || new URL(data.url).hostname, url: data.url.trim(),
      mode: data.mode === 'raw' ? 'raw' : 'page',
      include: data.include || [], exclude: data.exclude || [],
      interval: Math.max(MIN_SECONDS, Number(data.interval) || 600),
      delay: Math.min(60, Math.max(0, Number(data.delay) || 0)),
      condition: data.condition || { type: 'any' }, webhook: String(data.webhook || '').trim(),
      tag: String(data.tag || '').trim(), everyCheck: !!data.everyCheck,
    };
    let m = find(data.id);
    if (!m) { m = { id: require('crypto').randomUUID(), history: [], ...fields }; db.monitors.push(m); }
    else {
      const source = x => JSON.stringify([x.url, x.mode, x.include, x.exclude]);
      const reset = source(m) !== source(fields);
      m = Object.assign({}, m, fields, reset ? { text: null, goodAt: null } : {});
      healthy(m);
      db.monitors[db.monitors.findIndex(x => x.id === m.id)] = m;
    }
    m.checkedAt = 0;
    busy.delete(m.id);
    enqueue(m.id);
    return m.id;
  },
  shot({ id, name }) {
    const m = find(id);
    if (!m || !/^\d+\.webp$/.test(name)) return null;
    try { return 'data:image/webp;base64,' + fs.readFileSync(path.join(shotDir(m), name), 'base64'); } catch { return null; }
  },
  remove(id) {
    const m = find(id);
    if (m) pruneShots({ id: m.id });
    db.monitors = db.monitors.filter(m => m.id !== id); save();
  },
  pause(id) { const m = find(id); if (m) m.paused = !m.paused; save(); },
  check(id) { enqueue(id); },
  checkAll() { db.monitors.filter(m => !m.paused).forEach(m => enqueue(m.id)); },
  seen(id) { const m = find(id); if (m && m.unread) { m.unread = 0; save(); } },
  clearHistory(id) { const m = find(id); if (m) { m.history = []; m.unread = 0; pruneShots(m); } save(); },
  diff: ({ a, b }) => diff(a, b),
  pick,
  settings(s) {
    const { linkKey, ...rest } = s;
    Object.assign(db.settings, rest); applyTheme(); applyStartup();
    if ('phone' in rest) applyPhone();
    save();
  },
  pairing() { // the QR code as rows of 0 and 1
    if (!db.settings.phone) return null;
    const qr = qrcode(0, 'M');
    qr.addData(link.pairingCode(db.settings.linkKey)); qr.make();
    const n = qr.getModuleCount();
    return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => +qr.isDark(y, x)).join(''));
  },
  unpair() { db.settings.linkKey = link.newKey(); phoneSeen = 0; applyPhone(); save(); },
  playSound,
  open(url) { if (isHttp(url)) shell.openExternal(url); },
  test() { notify({ title: 'Test alert', body: 'Alerts are working on this PC.', mood: 'wink' }); },
  openAlert(a) { dismiss(); show(a.id); if (a.url) actions.open(a.url); },
  dismiss,
  async export() {
    const r = await dialog.showSaveDialog(win, { defaultPath: 'blinkless-backup.json' });
    if (r.filePath) fs.writeFileSync(r.filePath, JSON.stringify(db.monitors, null, 2));
  },
  async import() {
    const r = await dialog.showOpenDialog(win, { filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] });
    if (!r.filePaths[0]) return;
    const list = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (!Array.isArray(list)) throw new Error('Not a Blinkless backup');
    for (const m of list)
      if (m && /^[\w-]+$/.test(m.id) && isHttp(m.url) && !find(m.id)) db.monitors.push({ history: [], interval: 600, ...m });
    save();
  },
};

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => show());
  app.on('before-quit', () => { quitting = true; });
  app.on('window-all-closed', () => {}); // keeps running in the tray
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    load();
    applyTheme();
    nativeTheme.on('updated', repaint);
    try { registerToasts(); } catch (e) { console.error(e); }
    ipcMain.handle('pw', (e, name, arg) => {
      if (!e.senderFrame.url.startsWith('file:') || !Object.hasOwn(actions, name)) throw new Error('Not allowed');
      return actions[name](arg);
    });
    const watch = session.fromPartition('persist:watch');
    watch.setUserAgent(watch.getUserAgent().replace(/ (Electron|blinkless|Blinkless)\/\S+/g, ''));
    watch.setPermissionRequestHandler((_w, _p, cb) => cb(false));
    watch.on('will-download', e => e.preventDefault());
    tray = new Tray(nativeImage.createFromPath(path.join(UI, 'tray.png')));
    tray.setToolTip('Blinkless');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open Blinkless', click: () => show() },
      { label: 'Check all now', click: () => actions.checkAll() },
      { label: 'Quit', click: () => app.quit() },
    ]));
    tray.on('click', () => show());
    applyStartup();
    applyPhone();
    stayAwake();
    powerMonitor.on('resume', () => { wokeAt = Date.now(); });
    if (!process.argv.includes('--hidden')) show();
    setInterval(tick, 5000);
    tick();
  });
}
