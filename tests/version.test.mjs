import test from 'node:test';
import assert from 'node:assert/strict';
import { debeRecargar } from '../site/js/version.js';
test('recarga solo con una versión distinta y una sola vez', () => {
  assert.equal(debeRecargar('a', 'b', null), true);
  assert.equal(debeRecargar('a', 'a', null), false);
  assert.equal(debeRecargar('a', 'b', 'b'), false);
  assert.equal(debeRecargar(null, 'b', null), false);
  assert.equal(debeRecargar('a', undefined, null), false);
});
