const test = require('node:test');
const assert = require('node:assert');
const link = require('../src/link');

test('a paired phone gets answers; strangers, replays and tampering do not', async () => {
  const key = link.newKey(), secret = Buffer.from(key, 'base64url');
  const s = link.serve({ key, port: 0, handle: (name, arg) => { if (name === 'boom') throw new Error('No'); return { name, arg }; } });
  await new Promise(r => s.server.on('listening', r));
  const url = `http://127.0.0.1:${s.server.address().port}/`;
  const post = async body => { const r = await fetch(url, { method: 'POST', body }); return r.ok ? link.unseal(secret, Buffer.from(await r.arrayBuffer()), link.replyTo(body)) : r.status; };
  const { session } = await post(link.seal(secret, { name: 'x' }, 'req'));
  const one = link.seal(secret, { s: session, n: '1', name: 'list', arg: 5 }, 'req');
  assert.deepEqual(await post(one), { ok: { name: 'list', arg: 5 } });
  assert.equal(await post(one), 403);
  assert.deepEqual(await post(link.seal(secret, { s: session, n: '2', name: 'boom' }, 'req')), { error: 'No' });
  assert.equal(await post(link.seal(Buffer.alloc(32), { s: session, n: '3', name: 'list' }, 'req')), 403);
  const bad = link.seal(secret, { s: session, n: '4', name: 'list' }, 'req'); bad[20] ^= 1;
  assert.equal(await post(bad), 403);
  assert.equal((await fetch(url)).status, 403);
  s.close();
});
