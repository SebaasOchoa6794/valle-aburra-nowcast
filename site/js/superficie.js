// Pinta la lluvia alrededor de las estaciones. Más allá de RADIO_KM no se pinta nada.
export const LIMITES = { sur: 6.00, norte: 6.55, oeste: -75.75, este: -75.20 };
const RADIO_KM = 3;
const LADO = 320;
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

// Rayas donde no hay estaciones cerca: no es "seco", es "no sabemos".
export function rayar(estaciones) {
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
  const radio = RADIO_KM / ((LIMITES.este - LIMITES.oeste) * 110.7) * lado;
  for (const e of estaciones) {
    if (e.estado !== 'ok') continue;
    ctx.beginPath();
    ctx.arc((e.lon - LIMITES.oeste) / (LIMITES.este - LIMITES.oeste) * lado, (LIMITES.norte - e.lat) / (LIMITES.norte - LIMITES.sur) * lado, radio * 0.93, 0, 7);
    ctx.fill();
  }
  return lienzo.toDataURL();
}

export function pintar(estaciones) {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = LADO;
  const ctx = lienzo.getContext('2d');
  const imagen = ctx.createImageData(LADO, LADO);
  const kmX = (LIMITES.este - LIMITES.oeste) * 110.7 / LADO;
  const kmY = (LIMITES.norte - LIMITES.sur) * 110.6 / LADO;
  const puntos = estaciones.filter((e) => e.estado === 'ok').map((e) => ({
    x: (e.lon - LIMITES.oeste) / (LIMITES.este - LIMITES.oeste) * LADO,
    y: (LIMITES.norte - e.lat) / (LIMITES.norte - LIMITES.sur) * LADO,
    mmh: e.mmh,
  }));
  for (let y = 0; y < LADO; y++) {
    for (let x = 0; x < LADO; x++) {
      let suma = 0, pesos = 0, cerca = Infinity;
      for (const p of puntos) {
        const d2 = ((p.x - x) * kmX) ** 2 + ((p.y - y) * kmY) ** 2;
        if (d2 > RADIO_KM ** 2) continue;
        if (d2 < cerca) cerca = d2;
        const peso = 1 / (d2 * d2 + 0.02);
        suma += p.mmh * peso;
        pesos += peso;
      }
      if (!pesos) continue;
      const mmh = suma / pesos;
      const [r, g, b, a] = COLORES[clase(mmh < 0.5 ? 0 : mmh)];
      // El borde se desvanece: cuanto más lejos de una estación, menos certeza.
      const borde = Math.min(1, (RADIO_KM - Math.sqrt(cerca)) / 0.9);
      imagen.data.set([r, g, b, a * borde], (y * LADO + x) * 4);
    }
  }
  ctx.putImageData(imagen, 0, 0);
  return lienzo.toDataURL();
}
