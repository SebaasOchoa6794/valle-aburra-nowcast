import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { leer } from '../en-vivo/worker.js';

const A = 'a'.repeat(40), B = 'b'.repeat(40);
test('entrega la versión más nueva, sin repetir pedidos, y avisa si falla', async (t) => {
  let version = A, pedidos = [], caido = false;
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (url) => {
    pedidos.push(url);
    if (caido) return new Response('', { status: 500 });
    return new Response(url.includes('info/refs') ? `003f${B} refs/heads/datos\n003d${version} refs/heads/vivo\n` : `lectura ${url.split('/')[5][0]}`);
  });
  const ir = (ruta, method = 'GET') => worker.fetch(new Request(`https://x.test${ruta}`, { method }));
  assert.equal((await ir('/')).status, 404);
  assert.equal((await ir('/pluvios', 'POST')).status, 405);
  caido = true;
  assert.equal((await ir('/pluvios')).status, 503);
  caido = false; pedidos = [];
  const ya = Date.now();
  assert.equal(await leer(ya), 'lectura a');
  assert.equal(await leer(ya + 5_000), 'lectura a');
  assert.equal(pedidos.length, 2);
  await leer(ya + 30_000);
  assert.equal(pedidos.length, 3);
  version = B;
  assert.equal(await leer(ya + 60_000), 'lectura b');
});
