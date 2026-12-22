const test = require('node:test');
const assert = require('node:assert');
const { clean, diff, matches, blocked, afterFail } = require('../src/core');

test('clean ignores whitespace noise', () => assert.equal(clean(' a \n\n  b   c '), 'a\nb c'));
test('diff finds added and removed lines', () => {
  const d = diff('a\nb\nc', 'a\nc\nd');
  assert.deepEqual(d.filter(x => x.t !== 'same'), [{ t: 'del', s: 'b' }, { t: 'add', s: 'd' }]);
});
test('conditions', () => {
  const d = diff('Price 1,200', 'Price 900\nIMAX 9pm');
  assert.ok(matches({ type: 'any' }, 'x', d));
  assert.ok(matches({ type: 'added', value: 'imax' }, 'Price 900\nIMAX 9pm', d));
  assert.ok(matches({ type: 'below', value: '1000' }, 'Price 900', d));
  assert.ok(!matches({ type: 'above', value: '1000' }, 'Price 900', d));
  assert.ok(!matches({ type: 'contains', value: '4DX' }, 'Price 900', d));
});
test('block pages are recognised, real pages are not', () => {
  assert.ok(blocked({ status: 403 }) && blocked({ status: 429 }));
  assert.ok(blocked({ title: 'Just a moment...', text: 'Verifying you are human. This may take a few seconds.' }));
  assert.ok(blocked({ text: 'Press and hold', captcha: true }));
  assert.ok(!blocked({ title: 'VOX Cinemas', text: 'Thu 24 Dec\nMAX 3:00pm' }));
  assert.ok(!blocked({ title: 'Film news', text: 'security check at the door. '.repeat(100) }));
  assert.ok(!blocked({ status: 404, text: 'Not found' }));
});
test('failures retry quietly, warn once, and back off when blocked', () => {
  const run = (m, isBlocked, n) => Array.from({ length: n }, () => { const r = afterFail(m, isBlocked); m.fails = r.fails; m.down ||= r.warn; return [r.wait, r.warn]; });
  assert.deepEqual(run({ interval: 600 }, false, 4), [[60, false], [60, false], [600, true], [600, false]]);
  assert.deepEqual(run({ interval: 30 }, true, 5), [[600, false], [1200, true], [2400, false], [3600, false], [3600, false]]);
  assert.deepEqual(run({ interval: 86400 }, true, 2), [[600, false], [86400, true]]);
});
