// Entrega la última lectura de los pluviómetros sin la copia de 5 minutos de GitHub.
// Busca la versión más nueva de la rama "vivo" y la pide por su número, que nunca está atrasado.
const REPO = 'SebaasOchoa6794/valle-aburra-nowcast';
const PAGINA = 'https://sebaasochoa6794.github.io';
const FRESCO_MS = 20_000;

// Dato público, igual para todos. Se guarda un momento para no preguntarle a GitHub en cada visita.
let ultima = { revisada: 0, version: '', texto: '' };

async function pedir(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'valle-aburra-en-vivo' }, signal: AbortSignal.timeout(8_000) });
  if (r.ok) return r.text();
  await r.body?.cancel();
  throw new Error(`GitHub respondió ${r.status}`);
}

export async function leer(ahora = Date.now()) {
  if (ultima.texto && ahora - ultima.revisada < FRESCO_MS) return ultima.texto;
  const ramas = await pedir(`https://github.com/${REPO}.git/info/refs?service=git-upload-pack`);
  const version = /([0-9a-f]{40}) refs\/heads\/vivo\n/.exec(ramas)?.[1];
  if (!version) throw new Error('no existe la rama vivo');
  const texto = version === ultima.version ? ultima.texto
    : await pedir(`https://raw.githubusercontent.com/${REPO}/${version}/pluvios.json`);
  ultima = { revisada: ahora, version, texto };
  return texto;
}

export default {
  async fetch(peticion) {
    const cabeceras = { 'Access-Control-Allow-Origin': PAGINA, 'X-Content-Type-Options': 'nosniff' };
    if (new URL(peticion.url).pathname !== '/pluvios') return new Response('No existe', { status: 404, headers: cabeceras });
    if (peticion.method !== 'GET' && peticion.method !== 'HEAD') return new Response('Solo lectura', { status: 405, headers: { ...cabeceras, Allow: 'GET, HEAD' } });
    try {
      return new Response(await leer(), { headers: { ...cabeceras, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=20' } });
    } catch (error) {
      console.error(JSON.stringify({ mensaje: 'sin lectura', error: String(error.message ?? error) }));
      return new Response('Sin lectura por ahora', { status: 503, headers: { ...cabeceras, 'Cache-Control': 'no-store' } });
    }
  },
};
