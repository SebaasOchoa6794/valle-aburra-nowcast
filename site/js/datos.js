// De dónde se leen los datos y cada cuánto.
const CADA_MS = 5 * 60_000;
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const esEjemplo = new URLSearchParams(location.search).has('ejemplo');

// En usuario.github.io/repositorio, los datos están en la rama "datos" del mismo repositorio.
function origen() {
  if (esEjemplo || local) return 'ejemplo/';
  const usuario = location.hostname.split('.')[0];
  const repositorio = location.pathname.split('/')[1];
  return `https://raw.githubusercontent.com/${usuario}/${repositorio}/datos/`;
}
export const BASE = origen();

export async function leer() {
  const r = await fetch(`${BASE}latest.json`, { cache: 'no-cache', signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const datos = await r.json();
  if (datos.version !== 1) throw new Error('versión desconocida');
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
      programar(CADA_MS + Math.random() * 45_000);
    }, ms);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(reloj);
    else programar(Math.max(0, ultima + CADA_MS - Date.now()));
  });
  programar(CADA_MS + Math.random() * 45_000);
}
