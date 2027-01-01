// De dónde se leen los datos y cada cuánto.
const CADA_MS = 2 * 60_000;
const GITHUB_CADA_MS = 4.5 * 60_000;
const EN_VIVO = 'https://lluvia-en-vivo.sebastian-taborda-ochoa1995.workers.dev/pluvios';
const lugar = globalThis.location ?? { hostname: 'localhost', search: '', pathname: '/' };
const local = ['localhost', '127.0.0.1'].includes(lugar.hostname);
export const esEjemplo = new URLSearchParams(lugar.search).has('ejemplo');

// En usuario.github.io/repositorio, los datos están en la rama "datos" del mismo repositorio.
function origen() {
  if (esEjemplo || local) return 'ejemplo/';
  const usuario = lugar.hostname.split('.')[0];
  const repositorio = lugar.pathname.split('/')[1];
  return `https://raw.githubusercontent.com/${usuario}/${repositorio}/datos/`;
}
export const BASE = origen();

async function pedir(url, espera) {
  const r = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(espera) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const datos = await r.json();
  if (datos.version !== 1) throw new Error('versión desconocida');
  return datos;
}

// Se queda con los pluviómetros más recientes. Devuelve null si ninguna fuente respondió.
export function combinar(base, vivo) {
  if (!base && !vivo?.pluvios) return null;
  const datos = { ...(base ?? { version: 1, generado: '', errores: {}, radar: null }) };
  const hora = (p) => Date.parse(p?.hora) || 0;
  if (hora(vivo?.pluvios) > hora(datos.pluvios)) datos.pluvios = vivo.pluvios;
  datos.version_datos = `${datos.generado}|${datos.pluvios?.hora}`;
  return datos;
}

let guardado = null, guardadoEn = 0;

// GitHub trae el radar y es el respaldo. Cloudflare trae los pluviómetros con menos demora.
export async function leer() {
  const tocaGithub = !guardado || Date.now() - guardadoEn > GITHUB_CADA_MS;
  const [base, vivo] = await Promise.allSettled([
    tocaGithub ? pedir(`${BASE}latest.json`, 20_000) : guardado,
    BASE === 'ejemplo/' ? null : pedir(EN_VIVO, 8_000),
  ]);
  if (base.status === 'fulfilled' && tocaGithub) { guardado = base.value; guardadoEn = Date.now(); }
  const datos = combinar(base.value ?? guardado, vivo.value);
  if (!datos) throw base.reason;
  return datos;
}

// Repite la lectura con una variación al azar. Se detiene con la pestaña oculta.
export function repetir(tarea) {
  let reloj;
  let ultima = Date.now();
  const programar = (ms) => {
    clearTimeout(reloj);
    reloj = setTimeout(async () => {
      if (document.hidden) return;
      ultima = Date.now();
      await tarea();
      programar(CADA_MS + Math.random() * 20_000);
    }, ms);
  };
  // Al volver a la app se actualiza de una vez: en segundo plano el celular la pausa.
  const volver = () => {
    if (document.hidden) clearTimeout(reloj);
    else programar(Date.now() - ultima > 30_000 ? 0 : CADA_MS);
  };
  document.addEventListener('visibilitychange', volver);
  addEventListener('pageshow', (e) => { if (e.persisted) volver(); });
  addEventListener('online', volver);
  programar(CADA_MS + Math.random() * 20_000);
}
