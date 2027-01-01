// Despertador: le pide a GitHub que capture la lluvia. No tiene dirección pública.
const REPO = 'https://api.github.com/repos/SebaasOchoa6794/valle-aburra-nowcast';
const FLUJO = `${REPO}/actions/workflows/capturar.yml`;

async function pedir(url, token, opciones = {}) {
  return fetch(url, {
    ...opciones,
    signal: AbortSignal.timeout(15_000),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'valle-aburra-despertador',
    },
  });
}

export async function despertar(token) {
  if (!token) throw new Error('falta el secreto GITHUB_TOKEN');
  let ultimo;
  for (let intento = 1; intento <= 3; intento++) {
    try {
      const r = await pedir(`${FLUJO}/dispatches`, token, { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
      await r.body?.cancel();
      if (r.ok) return { intento, estado: r.status };
      ultimo = new Error(`GitHub respondió ${r.status}`);
      // Una llave vencida o sin permiso no se arregla insistiendo.
      if (r.status < 500 && r.status !== 429) break;
    } catch (error) {
      ultimo = error;
    }
    if (intento < 3) await new Promise((listo) => setTimeout(listo, intento * 5_000));
  }
  throw ultimo;
}

export default {
  async scheduled(evento, env) {
    try {
      const r = await despertar(env.GITHUB_TOKEN);
      console.log(JSON.stringify({ mensaje: 'captura solicitada', hora: new Date(evento.scheduledTime).toISOString(), ...r }));
    } catch (error) {
      console.error(JSON.stringify({ mensaje: 'no se pudo solicitar la captura', error: String(error.message ?? error) }));
      throw error;
    }
  },
};
