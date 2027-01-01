// Recibe de GitHub la última lectura de los pluviómetros y la entrega al mapa.
// Solo puede escribir el flujo capturar.yml de este repositorio: GitHub firma una identificación
// temporal en cada envío y aquí se comprueba la firma. No hay claves guardadas.
const REPO = 'SebaasOchoa6794/valle-aburra-nowcast';
const FLUJO = `${REPO}/.github/workflows/capturar.yml@refs/heads/main`;
const EMISOR = 'https://token.actions.githubusercontent.com';
const AUDIENCIA = 'lluvia-en-vivo';
const PAGINA = 'https://sebaasochoa6794.github.io';
const MAX_LETRAS = 200_000;

const bytes = (b64) => Uint8Array.from(atob(b64.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const leerJson = (b64) => JSON.parse(new TextDecoder().decode(bytes(b64)));

// Claves públicas de GitHub. Son iguales para todos y cambian poco.
let claves = { revisadas: 0, lista: [] };

async function clavePublica(kid) {
  if (!claves.lista.some((k) => k.kid === kid) || Date.now() - claves.revisadas > 3_600_000) {
    const r = await fetch(`${EMISOR}/.well-known/jwks`, { signal: AbortSignal.timeout(8_000) });
    if (!r.ok) {
      await r.body?.cancel();
      throw new Error(`no se pudieron leer las claves de GitHub: ${r.status}`);
    }
    claves = { revisadas: Date.now(), lista: (await r.json()).keys };
  }
  return claves.lista.find((k) => k.kid === kid);
}

export async function esDelCapturador(autorizacion, ahora = Date.now()) {
  const partes = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(autorizacion ?? '');
  if (!partes) return false;
  let cabecera, datos;
  try { [cabecera, datos] = [leerJson(partes[1]), leerJson(partes[2])]; } catch { return false; }
  if (cabecera.alg !== 'RS256' || datos.iss !== EMISOR || datos.aud !== AUDIENCIA) return false;
  if (datos.repository !== REPO || datos.workflow_ref !== FLUJO) return false;
  if (!(datos.exp * 1000 > ahora && (datos.nbf ?? 0) * 1000 <= ahora + 60_000)) return false;
  const publica = await clavePublica(cabecera.kid);
  if (!publica) return false;
  const tipo = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const clave = await crypto.subtle.importKey('jwk', { kty: publica.kty, n: publica.n, e: publica.e }, tipo, false, ['verify']);
  return crypto.subtle.verify(tipo, clave, bytes(partes[3]), new TextEncoder().encode(`${partes[1]}.${partes[2]}`));
}

function valida(texto, ahora = Date.now()) {
  try {
    const d = JSON.parse(texto);
    return d.version === 1 && d.pluvios.estaciones.length >= 50 && Array.isArray(d.pluvios.zonas)
      && Date.parse(d.pluvios.hora) <= ahora + 5 * 60_000;
  } catch { return false; }
}

async function guardar(peticion, env) {
  if (!await esDelCapturador(peticion.headers.get('Authorization'))) return new Response('No autorizado', { status: 401 });
  if (Number(peticion.headers.get('Content-Length')) > MAX_LETRAS) return new Response('Muy grande', { status: 413 });
  const texto = await peticion.text();
  if (texto.length > MAX_LETRAS || !valida(texto)) return new Response('Lectura no válida', { status: 422 });
  await env.LLUVIA.put('pluvios', texto);
  return new Response(null, { status: 204 });
}

async function entregar(env) {
  const cabeceras = { 'Access-Control-Allow-Origin': PAGINA, 'X-Content-Type-Options': 'nosniff' };
  const cuerpo = await env.LLUVIA.get('pluvios', { type: 'stream', cacheTtl: 30 });
  if (!cuerpo) return new Response('Todavía no hay lecturas', { status: 503, headers: { ...cabeceras, 'Cache-Control': 'no-store' } });
  return new Response(cuerpo, { headers: { ...cabeceras, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=20' } });
}

export default {
  async fetch(peticion, env) {
    if (new URL(peticion.url).pathname !== '/pluvios') return new Response('No existe', { status: 404 });
    try {
      if (peticion.method === 'GET' || peticion.method === 'HEAD') return await entregar(env);
      if (peticion.method === 'PUT') return await guardar(peticion, env);
    } catch (error) {
      console.error(JSON.stringify({ mensaje: 'fallo', metodo: peticion.method, error: String(error.message ?? error) }));
      return new Response('Intenta más tarde', { status: 503, headers: { 'Access-Control-Allow-Origin': PAGINA } });
    }
    return new Response('Método no permitido', { status: 405, headers: { Allow: 'GET, HEAD, PUT' } });
  },
};
