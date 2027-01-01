import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import worker from '../en-vivo/worker.js';

const REPO = 'SebaasOchoa6794/valle-aburra-nowcast';
const github = generateKeyPairSync('rsa', { modulusLength: 2048 });
const otro = generateKeyPairSync('rsa', { modulusLength: 2048 });
const s = () => Math.floor(Date.now() / 1000);
const bueno = () => ({ iss: 'https://token.actions.githubusercontent.com', aud: 'lluvia-en-vivo', repository: REPO,
  workflow_ref: `${REPO}/.github/workflows/capturar.yml@refs/heads/main`, nbf: s() - 10, exp: s() + 300 });
function credencial(cambios = {}, llave = github.privateKey, cabecera = { alg: 'RS256', kid: 'k1' }) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const texto = `${b(cabecera)}.${b({ ...bueno(), ...cambios })}`;
  return `Bearer ${texto}.${sign('sha256', Buffer.from(texto), llave).toString('base64url')}`;
}
const lectura = (hora = new Date().toISOString(), n = 60) => JSON.stringify({ version: 1, pluvios: { hora, estaciones: Array(n).fill({}), zonas: [] } });

test('solo el capturador puede escribir', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ keys: [{ ...github.publicKey.export({ format: 'jwk' }), kid: 'k1' }] }));
  let guardado = null;
  const env = { LLUVIA: { put: async (_, v) => { guardado = v; }, get: async () => guardado } };
  const ir = (method, Authorization, body, ruta = '/pluvios') => worker.fetch(new Request(`https://x.test${ruta}`, { method, body, headers: Authorization ? { Authorization } : {} }), env);

  assert.equal((await ir('GET')).status, 503);
  for (const mala of [undefined, 'Bearer a.b.c', credencial({ repository: 'otro/repo' }), credencial({ aud: 'otra' }),
    credencial({ workflow_ref: `${REPO}/.github/workflows/otro.yml@refs/heads/main` }),
    credencial({ workflow_ref: `${REPO}/.github/workflows/capturar.yml@refs/heads/rama` }),
    credencial({ exp: s() - 1 }), credencial({ iss: 'https://malo.example' }), credencial({}, otro.privateKey),
    credencial({}, github.privateKey, { alg: 'none', kid: 'k1' }), credencial({}, github.privateKey, { alg: 'RS256', kid: 'k2' })]) {
    assert.equal((await ir('PUT', mala, lectura())).status, 401);
  }
  const ok = credencial();
  for (const malo of ['{}', 'x', lectura(undefined, 10), lectura(new Date(Date.now() + 3_600_000).toISOString()), `"${'x'.repeat(200_001)}"`]) {
    assert.ok([413, 422].includes((await ir('PUT', ok, malo)).status));
  }
  assert.equal(guardado, null);
  const l = lectura();
  assert.equal((await ir('PUT', ok, l)).status, 204);
  assert.equal(await (await ir('GET')).text(), l);
  assert.equal((await ir('POST', ok, l)).status, 405);
  assert.equal((await ir('GET', undefined, undefined, '/')).status, 404);
});
