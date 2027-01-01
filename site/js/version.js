// Una app instalada puede quedar días abierta en segundo plano. Aquí se revisa si hay una versión
// nueva del mapa y, si la hay, se recarga sola sin interrumpir a quien la está usando.
const mia = new URL(import.meta.url).searchParams.get('v');
const CADA_MS = 10 * 60_000;
let revisada = Date.now();

export function debeRecargar(actual, publicada, yaIntentada) {
  return Boolean(actual && publicada && actual !== publicada && publicada !== yaIntentada);
}

export async function revisarVersion(ocupada = () => false, ahora = Date.now()) {
  if (!mia || document.hidden || ahora - revisada < CADA_MS) return;
  revisada = ahora;
  try {
    const r = await fetch(`version.json?${ahora}`, { cache: 'no-store', signal: AbortSignal.timeout(8_000) });
    if (!r.ok) return;
    const { version } = await r.json();
    let intentada = null;
    try { intentada = sessionStorage.getItem('version'); } catch { /* sin almacenamiento */ }
    if (!debeRecargar(mia, version, intentada)) return;
    if (ocupada()) { revisada = 0; return; }
    // Se intenta una sola vez por versión, para no recargar en círculo. Sin dónde anotarlo, no se recarga.
    try { sessionStorage.setItem('version', version); } catch { return; }
    await fetch(location.pathname, { cache: 'reload' });
    location.reload();
  } catch { /* se intenta en la próxima revisión */ }
}
