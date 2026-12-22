const test = require('node:test');
const assert = require('node:assert');
const { clean, diff, matches } = require('../src/core');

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
