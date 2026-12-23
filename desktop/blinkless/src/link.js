'use strict';
// Lets a paired phone on the same network read and control the monitors.
// Every message is sealed with AES-256-GCM. The key is only ever shown in the pairing QR code.
const http = require('http');
const os = require('os');
const crypto = require('crypto');

const PORT = 47800, MAX_BODY = 1e6;

function seal(key, value, aad) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(aad));
  return Buffer.concat([iv, c.update(JSON.stringify(value), 'utf8'), c.final(), c.getAuthTag()]);
}
function unseal(key, data, aad) {
  if (data.length < 28) throw new Error('Too short');
  const d = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(data.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(data.subarray(12, -16)), d.final()]).toString('utf8'));
}
// A reply is tied to its request, so an old reply cannot be passed off as a new one.
const replyTo = request => 'res' + request.subarray(0, 12).toString('hex');

// Home addresses first; the .local name still works when the router hands out a new address.
function hosts() {
  const own = Object.values(os.networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map(a => a.address);
  const home = a => /^(192\.168\.|10\.)/.test(a) ? 0 : 1;
  return [...own.sort((a, b) => home(a) - home(b)).slice(0, 4), os.hostname().split('.')[0] + '.local'];
}
const pairingCode = (key, port = PORT) => 'blinkless://pair?' + new URLSearchParams({ h: hosts().join(','), p: port, k: key, n: os.hostname() });

// handle(name, arg) does the work. Requests carry this run's session and a one-time number, so a recorded one cannot be replayed.
function serve({ key, port = PORT, handle, onSeen = () => {}, onError = () => {} }) {
  const secret = Buffer.from(key, 'base64url');
  let session = crypto.randomUUID();
  const used = new Set();
  const server = http.createServer((req, res) => {
    const parts = []; let size = 0;
    req.on('data', d => { size += d.length; if (size > MAX_BODY) req.destroy(); else parts.push(d); });
    req.on('error', () => {});
    req.on('end', async () => {
      const body = Buffer.concat(parts);
      let ask;
      try { if (req.method !== 'POST') throw new Error('POST only'); ask = unseal(secret, body, 'req'); }
      catch { res.writeHead(403).end(); return; }
      let answer;
      if (ask.s !== session) answer = { session };
      else if (typeof ask.n !== 'string' || used.has(ask.n)) { res.writeHead(403).end(); return; }
      else {
        used.add(ask.n);
        if (used.size > 100000) { used.clear(); session = crypto.randomUUID(); }
        onSeen();
        try { answer = { ok: (await handle(ask.name, ask.arg)) ?? null }; } catch (e) { answer = { error: e.message }; }
      }
      res.writeHead(200, { 'content-type': 'application/octet-stream' }).end(seal(secret, answer, replyTo(body)));
    });
  });
  server.requestTimeout = 15000;
  server.on('error', onError);
  server.listen(port, '0.0.0.0');
  return { close() { server.close(); server.closeAllConnections(); }, server };
}

module.exports = { serve, seal, unseal, replyTo, pairingCode, hosts, PORT, newKey: () => crypto.randomBytes(32).toString('base64url') };
