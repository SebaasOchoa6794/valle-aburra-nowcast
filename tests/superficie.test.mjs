import test from 'node:test';
import assert from 'node:assert/strict';
import { estimar } from '../site/js/superficie.js';

const km = (n) => n / 110.6;
const estacion = (mmh, dx = 0, dy = 0) => ({ lat: 6.15 + km(dy), lon: -75.51 + dx / 110.7, mmh, estado: 'ok' });
const en = (dx, dy, est, radar) => estimar(6.15 + km(dy), -75.51 + dx / 110.7, est, radar);

// Radar de prueba: rojo al occidente de la estación, verde hasta 2 km al oriente y nada más allá.
function radar(color = (x) => (x <= 0.6 ? [230, 50, 40] : x <= 2 ? [60, 200, 60] : null)) {
  const ancho = 60, alto = 60, rgba = new Uint8ClampedArray(ancho * alto * 4);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const c = color((x + 0.5 - 30) / 4);
    if (c) rgba.set([...c, 255], (y * ancho + x) * 4);
  }
  const m = 7.5;
  return { ancho, alto, rgba, limites: { north: 6.15 + km(m), south: 6.15 - km(m), west: -75.51 - m / 110.7, east: -75.51 + m / 110.7 } };
}

test('color pleno hasta 1 km y desvanecido hasta 3 km', () => {
  const e = [estacion(32)];
  assert.equal(en(0.9, 0, e).certeza, 1);
  assert.ok(Math.abs(en(2, 0, e).certeza - 0.5) < 0.01);
  assert.ok(en(2.9, 0, e).certeza < 0.06);
  assert.equal(en(3.1, 0, e), null);
});

test('el radar recorta la forma y baja la clase donde el eco es más débil', () => {
  const e = [estacion(32)], r = radar();
  assert.equal(en(0.5, 0, e, r).clase, 'fuerte');
  assert.equal(en(-2, 0, e, r).clase, 'fuerte');
  assert.equal(en(1.5, 0, e, r).clase, 'leve');
  assert.equal(en(2.5, 0, e, r), null);
});

test('si el radar no ve lluvia en la estación, no se usa', () => {
  assert.deepEqual(en(2, 0, [estacion(32)], radar(() => null)), en(2, 0, [estacion(32)]));
});

test('una estación seca sigue pintando seco a su lado', () => {
  const e = [estacion(32), estacion(0, 3, 0)];
  assert.equal(en(2.9, 0, e).clase, 'seca');
  assert.equal(en(2.5, 0, e, radar()).clase, 'seca');
});

test('una estación con lectura dudosa no pinta', () => {
  assert.equal(en(0, 0, [{ ...estacion(0), estado: 'dudosa' }]), null);
});
