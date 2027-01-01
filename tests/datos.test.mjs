import test from 'node:test';
import assert from 'node:assert/strict';
import { combinar } from '../site/js/datos.js';

const base = { version: 1, generado: 'g1', errores: {}, pluvios: { hora: '2027-01-01T15:10:03-05:00', de: 'github' }, radar: { hora: 'r' } };
const vivo = (hora) => ({ version: 1, pluvios: { hora, de: 'vivo' } });

test('usa los pluviómetros más recientes y conserva el radar', () => {
  const d = combinar(base, vivo('2027-01-01T15:14:03-05:00'));
  assert.equal(d.pluvios.de, 'vivo');
  assert.deepEqual(d.radar, base.radar);
  assert.notEqual(d.version_datos, combinar(base, null).version_datos);
});
test('si la lectura en vivo falla o es más vieja, usa GitHub', () => {
  assert.equal(combinar(base, null).pluvios.de, 'github');
  assert.equal(combinar(base, vivo('2027-01-01T15:00:03-05:00')).pluvios.de, 'github');
  assert.equal(combinar(base, vivo('nada')).pluvios.de, 'github');
});
test('si GitHub falla, muestra los pluviómetros sin radar', () => {
  const d = combinar(null, vivo('2027-01-01T15:14:03-05:00'));
  assert.equal(d.pluvios.de, 'vivo');
  assert.equal(d.radar, null);
});
test('si fallan los dos, avisa', () => assert.equal(combinar(null, null), null));
