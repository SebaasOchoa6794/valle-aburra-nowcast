// Pinta la lluvia. La estación dice qué tan duro llueve; el radar, hasta dónde.
// Color pleno hasta PLENO_KM de una estación con lluvia. Después es un cálculo y se desvanece.
export const LIMITES = { sur: 6.00, norte: 6.55, oeste: -75.75, este: -75.20 };
const RADIO_KM = 3;
const PLENO_KM = 1;
const DESFASE_RADAR_MS = 12 * 60_000;
const ESCALA = ['leve', 'moderada', 'fuerte', 'muy_fuerte'];
const LADO = 480;
const COLORES = {
  seca: [58, 83, 100, 165], leve: [88, 185, 242, 205], moderada: [255, 210, 61, 215],
  fuerte: [255, 79, 61, 225], muy_fuerte: [255, 79, 224, 235],
};

export function clase(mmh, llueve = false) {
  if (mmh === null || mmh === undefined) return 'sin_medicion';
  if (mmh >= 50) return 'muy_fuerte';
  if (mmh >= 10) return 'fuerte';
  if (mmh >= 2.5) return 'moderada';
  return mmh > 0 || llueve ? 'leve' : 'seca';
}

// Lee el radar filtrado. Solo sirve para dar forma si es de la misma hora que los pluviómetros.
export async function leerRadar(base, radar, horaPluvios) {
  const f = radar?.filtrado;
  if (!f?.contrastado || Math.abs(new Date(f.hora) - new Date(horaPluvios)) > DESFASE_RADAR_MS) return null;
  try {
    const r = await fetch(base + f.archivo, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) return null;
    const imagen = await createImageBitmap(await r.blob());
    const lienzo = document.createElement('canvas');
    lienzo.width = imagen.width;
    lienzo.height = imagen.height;
    const ctx = lienzo.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(imagen, 0, 0);
    return { ancho: imagen.width, alto: imagen.height, rgba: ctx.getImageData(0, 0, imagen.width, imagen.height).data, limites: radar.limites };
  } catch { return null; }
}

// Fuerza del eco según su color: 0 azul, 2 verde, 3 amarillo, 4 rojo. -1 donde no hay eco confirmado.
function fuerzas({ rgba, ancho, alto }) {
  const salida = new Float32Array(ancho * alto).fill(-1);
  for (let i = 0; i < salida.length; i++) {
    const [r, g, b, a] = rgba.subarray(i * 4, i * 4 + 4);
    const max = Math.max(r, g, b), dif = max - Math.min(r, g, b);
    if (a < 250 || !dif) continue;
    const tono = max === r ? (g - b) / dif : max === g ? 2 + (b - r) / dif : 4 + (r - g) / dif;
    salida[i] = 4 - Math.min(4, Math.max(0, tono));
  }
  return salida;
}

// Promedia el eco en cerca de 1 km: suaviza los píxeles del radar y rellena huecos sueltos.
function eco(radar, lat, lon) {
  radar.fuerzas ??= fuerzas(radar);
  const { north, south, east, west } = radar.limites;
  const x = (lon - west) / (east - west) * radar.ancho - 0.5;
  const y = (north - lat) / (north - south) * radar.alto - 0.5;
  const kmX = (east - west) * 110.7 / radar.ancho, kmY = (north - south) * 110.6 / radar.alto;
  let hay = 0, suma = 0, total = 0;
  for (let j = Math.round(y) - 2; j <= Math.round(y) + 2; j++) {
    for (let i = Math.round(x) - 2; i <= Math.round(x) + 2; i++) {
      const peso = Math.exp(-(((i - x) * kmX) ** 2 + ((j - y) * kmY) ** 2) / 0.5);
      total += peso;
      const f = i < 0 || j < 0 || i >= radar.ancho || j >= radar.alto ? -1 : radar.fuerzas[j * radar.ancho + i];
      if (f >= 0) { hay += peso; suma += f * peso; }
    }
  }
  return hay >= total / 2 ? suma / hay : null;
}

// Qué se pinta en un punto: { clase, certeza de 0 a 1, estación de referencia } o null si nadie mide.
export function estimar(lat, lon, estaciones, radar = null) {
  let suma = 0, pesos = 0, cerca = Infinity, mojada = null, dMojada = Infinity;
  for (const e of estaciones) {
    if (e.estado !== 'ok') continue;
    const d = Math.hypot((e.lon - lon) * 110.7, (e.lat - lat) * 110.6);
    if (d > RADIO_KM) continue;
    cerca = Math.min(cerca, d);
    if (e.mmh > 0 && d < dMojada) { mojada = e; dMojada = d; }
    const peso = 1 / (d ** 4 + 0.02);
    suma += e.mmh * peso;
    pesos += peso;
  }
  if (!pesos) return null;
  const mmh = suma / pesos;
  const borde = Math.min(1, (RADIO_KM - cerca) / 0.9);
  const haySeca = estaciones.some((e) => e.estado === 'ok' && !(e.mmh > 0) && Math.hypot((e.lon - lon) * 110.7, (e.lat - lat) * 110.6) <= RADIO_KM);
  const seca = haySeca ? { clase: 'seca', certeza: borde } : null;
  if (mmh < 0.5 || !mojada) return seca ?? { clase: clase(mmh), certeza: borde * 0.5, estacion: mojada, km: dMojada };
  const punto = { clase: clase(mmh), certeza: 1, estacion: mojada, km: dMojada };
  if (dMojada <= PLENO_KM) return punto;
  const lejos = (dMojada - PLENO_KM) / (RADIO_KM - PLENO_KM);
  const referencia = radar === null ? null : eco(radar, mojada.lat, mojada.lon);
  // Si el radar no ve la lluvia que mide la estación, no sirve para darle forma.
  if (referencia === null) return { ...punto, certeza: 1 - lejos };
  const aqui = eco(radar, lat, lon);
  if (aqui === null) return seca;
  // Donde el eco es más débil que sobre la estación, la clase baja un paso por cada paso del color.
  const baja = Math.max(0, Math.round(referencia - aqui));
  return { ...punto, clase: ESCALA[Math.max(0, ESCALA.indexOf(punto.clase) - baja)], certeza: Math.min(1 - 0.7 * lejos, (RADIO_KM - dMojada) / 0.9) };
}

export function pintar(estaciones, radar = null) {
  const lienzo = document.createElement('canvas');
  const medido = document.createElement('canvas');
  lienzo.width = lienzo.height = medido.width = medido.height = LADO;
  const ctx = lienzo.getContext('2d'), ctxMedido = medido.getContext('2d');
  const imagen = ctx.createImageData(LADO, LADO), mascara = ctx.createImageData(LADO, LADO);
  for (let y = 0; y < LADO; y++) {
    const lat = LIMITES.norte - (y + 0.5) / LADO * (LIMITES.norte - LIMITES.sur);
    const fila = estaciones.filter((e) => Math.abs(e.lat - lat) * 110.6 <= RADIO_KM);
    for (let x = 0; x < LADO; x++) {
      const p = estimar(lat, LIMITES.oeste + (x + 0.5) / LADO * (LIMITES.este - LIMITES.oeste), fila, radar);
      if (!p) continue;
      const [r, g, b, a] = COLORES[p.clase];
      const i = (y * LADO + x) * 4;
      imagen.data.set([r, g, b, a * p.certeza], i);
      mascara.data[i + 3] = 255 * p.certeza;
    }
  }
  ctx.putImageData(imagen, 0, 0);
  ctxMedido.putImageData(mascara, 0, 0);
  return { lluvia: lienzo.toDataURL(), rayas: rayar(medido) };
}

// Rayas donde nadie mide: no es "seco", es "no sabemos". Aparecen a medida que baja la certeza.
function rayar(medido) {
  const lado = 1400;
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = lado;
  const ctx = lienzo.getContext('2d');
  ctx.strokeStyle = '#6b7a87';
  ctx.lineWidth = 2;
  for (let i = -lado; i < lado; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, lado);
    ctx.lineTo(i + lado, 0);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(medido, 0, 0, lado, lado);
  return lienzo.toDataURL();
}
