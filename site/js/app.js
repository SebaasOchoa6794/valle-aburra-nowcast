import { BASE, esEjemplo, leer, repetir } from './datos.js';
import { prepararInstalacion } from './instalar.js';
import { revisarVersion } from './version.js';
import { LIMITES, clase, estimar, leerRadar, pintar } from './superficie.js';

const $ = (id) => document.getElementById(id);
const NOMBRE = { sin_medicion: 'Sin medición', seca: 'Sin lluvia', leve: 'Lluvia leve', moderada: 'Lluvia moderada', fuerte: 'Lluvia fuerte', muy_fuerte: 'Lluvia muy fuerte' };
const COLOR = { sin_medicion: '#55636f', seca: '#9db4c4', leve: '#58b9f2', moderada: '#ffd23d', fuerte: '#ff4f3d', muy_fuerte: '#ff4fe0' };
const numero = (n) => n.toLocaleString('es-CO', { maximumFractionDigits: 1 });
const horaDe = (iso) => new Date(iso).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' });
const minutos = (iso) => Math.max(0, Math.round((Date.now() - new Date(iso)) / 60_000));
const limpio = (t) => { const s = document.createElement('span'); s.textContent = t; return s.innerHTML; };
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

const mapa = L.map('mapa', { zoomControl: false, minZoom: 9, maxZoom: 16, attributionControl: true });
mapa.attributionControl.setPrefix(false).setPosition('topright');
const valle = L.latLngBounds([6.13, -75.66], [6.35, -75.50]);
const marco = L.latLngBounds([LIMITES.sur, LIMITES.oeste], [LIMITES.norte, LIMITES.este]);
mapa.setMaxBounds(marco.pad(0.6));
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 16, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(mapa);

mapa.createPane('tramas').style.zIndex = 300;
mapa.createPane('lluvia').style.zIndex = 320;
mapa.createPane('bordes').style.zIndex = 340;
mapa.createPane('nombres').style.zIndex = 450;
mapa.getPane('nombres').style.pointerEvents = 'none';

const puntos = L.layerGroup().addTo(mapa);
const nombres = L.layerGroup().addTo(mapa);
const centros = {};
let superficie, rayas, radar, forma, yo, datos, capa = 'medida';

function encuadrar() {
  const alto = $('panel').offsetHeight;
  document.documentElement.style.setProperty('--alto-panel', `${alto}px`);
  const ancho = innerWidth >= 800;
  mapa.fitBounds(valle, { paddingTopLeft: [ancho ? 410 : 4, document.querySelector('header').offsetHeight - 24], paddingBottomRight: [4, ancho ? 20 : alto + 4], animate: false });
}

async function dibujarZonas() {
  const zonas = await (await fetch('geo/zonas.geojson')).json();
  L.geoJSON(zonas, {
    pane: 'bordes', renderer: L.svg({ pane: 'bordes' }), interactive: false,
    style: { color: '#dbe6ee', weight: 1, opacity: 0.45, fill: false },
    onEachFeature: (f, l) => { centros[f.properties.nombre] = { centro: l.getBounds().getCenter(), caja: l.getBounds(), tipo: f.properties.tipo }; },
  }).addTo(mapa);
}

function ponerNombres() {
  nombres.clearLayers();
  const ocupadas = [];
  // Primero las zonas más lluviosas: si dos nombres chocan, gana el que más importa.
  for (const z of datos?.pluvios?.zonas ?? []) {
    const c = centros[z.zona];
    if (!c) continue;
    const p = mapa.latLngToContainerPoint(c.centro);
    const w = z.zona.length * 3.6 + 6;
    if (ocupadas.some((o) => Math.abs(o.x - p.x) < o.w + w && Math.abs(o.y - p.y) < 17)) continue;
    ocupadas.push({ x: p.x, y: p.y, w });
    L.marker(c.centro, { pane: 'nombres', interactive: false, keyboard: false, icon: L.divIcon({ className: 'zona', html: `<span>${limpio(z.zona.replace(' (Centro)', ''))}</span>`, iconSize: null }) }).addTo(nombres);
  }
}

function ponerCapa() {
  for (const b of document.querySelectorAll('[data-capa]')) b.setAttribute('aria-pressed', b.dataset.capa === capa);
  const conRadar = capa === 'radar' && radar;
  for (const l of [rayas, superficie]) if (l) conRadar ? l.remove() : l.addTo(mapa);
  $('leyenda-medida').hidden = !!conRadar;
  $('leyenda-radar').hidden = !conRadar;
  if (radar) conRadar ? radar.addTo(mapa) : radar.remove();
  titular();
}

function titular() {
  const p = datos?.pluvios;
  if (!p) return;
  const lluviosas = p.zonas.filter((z) => z.con_lluvia > 0);
  const edad = minutos(p.hora);
  if (capa === 'radar') {
    const r = datos.radar;
    $('titular').textContent = `Radar de las ${horaDe(r.hora)}`;
    const posible = r.filtrado.posible_en;
    const que = !r.filtrado.contrastado ? 'sin contrastar con los pluviómetros'
      : posible.length ? `posible lluvia en ${posible.slice(0, 3).join(', ')}`
      : lluviosas.length ? `llueve en ${lluviosas.slice(0, 2).map((z) => z.zona).join(' y ')}`
      : 'sin señales de lluvia sobre las estaciones';
    $('detalle').textContent = `Hace ${minutos(r.hora)} min · ${que}`;
  } else {
    const viejo = edad > 30;
    $('titular').textContent = viejo ? `Los datos son de las ${horaDe(p.hora)}`
      : !lluviosas.length ? 'No se mide lluvia en el valle ahora'
      : `Llueve más en ${lluviosas[0].zona}${lluviosas[1] ? ` y ${lluviosas[1].zona}` : ''}`;
    $('detalle').textContent = viejo ? 'No sabemos si sigue lloviendo igual. Estamos esperando datos nuevos.'
      : `Medido a las ${horaDe(p.hora)}, hace ${edad} min · ${lluviosas.length} de ${p.zonas.filter((z) => z.estaciones).length} zonas con lluvia`;
  }
  const aviso = esEjemplo || BASE === 'ejemplo/' ? 'Ejemplo: esta lluvia es inventada'
    : edad > 15 && edad <= 30 ? 'Datos con retraso' : '';
  $('aviso').textContent = aviso;
  $('aviso').hidden = !aviso;
  const gris = edad > 30 ? 'grayscale(1) opacity(.55)' : '';
  mapa.getPane('lluvia').style.filter = gris;
}

function listas() {
  const { zonas } = datos.pluvios;
  const maximo = Math.max(10, ...zonas.map((z) => z.max_mmh ?? 0));
  $('lluviosas').replaceChildren(...zonas.filter((z) => z.con_lluvia > 0).map((z) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<b>${limpio(z.zona)}</b><span class="valor">${NOMBRE[z.clase]} · ${numero(z.max_mmh)} mm/h</span><span class="barra ${z.clase}" style="width:${Math.max(3, z.max_mmh / maximo * 100)}%"></span>`;
    b.onclick = () => { abrir(false); mapa.fitBounds(centros[z.zona].caja, { maxZoom: 13, paddingTopLeft: [0, 90], paddingBottomRight: [0, 190], animate: !reducido }); };
    li.append(b);
    return li;
  }));
  if (!$('lluviosas').children.length) $('lluviosas').innerHTML = '<li>Ninguna zona con lluvia medida.</li>';
  const juntar = (f) => zonas.filter(f).map((z) => z.zona).sort((a, b) => a.localeCompare(b, 'es')).join(', ') || 'Ninguna.';
  $('secas').textContent = juntar((z) => z.estaciones && !z.con_lluvia);
  $('sinmedir').textContent = juntar((z) => !z.estaciones);
}

function pintarPuntos() {
  puntos.clearLayers();
  for (const e of datos.pluvios.estaciones) {
    const c = e.estado === 'ok' ? clase(e.mmh, e.llueve) : 'sin_medicion';
    const texto = e.estado === 'dudosa' ? 'Lectura dudosa: marca cero y alrededor llueve'
      : e.estado === 'sin_dato' ? 'Sin dato' : NOMBRE[c];
    const mojada = c !== 'seca' && c !== 'sin_medicion';
    L.circleMarker([e.lat, e.lon], { radius: mojada ? 5 : 3, color: '#0d1319', weight: 1.2, fillColor: COLOR[c], fillOpacity: 1 })
      .bindPopup(`<strong>${limpio(e.nombre)}</strong>${limpio(e.municipio)}<br>${texto}${e.mmh ? `<br>${numero(e.mm15)} mm en 15 min (media de ${numero(e.mmh)} mm/h)` : ''}`)
      .addTo(puntos);
  }
}

async function actualizar() {
  try {
    const nuevo = await leer();
    if (nuevo.version_datos !== datos?.version_datos) {
      datos = nuevo;
      if (datos.pluvios) {
        forma = await leerRadar(BASE, datos.radar, datos.pluvios.hora);
        const pintado = pintar(datos.pluvios.estaciones, forma);
        superficie?.remove();
        rayas?.remove();
        rayas = L.imageOverlay(pintado.rayas, marco, { pane: 'tramas', opacity: 0.55 });
        superficie = L.imageOverlay(pintado.lluvia, marco, { pane: 'lluvia' });
        pintarPuntos();
        listas();
        ponerNombres();
      }
      radar?.remove();
      radar = null;
      const cuadro = datos.radar?.filtrado;
      const fresco = cuadro && minutos(cuadro.hora) <= 25;
      if (fresco) {
        const l = datos.radar.limites;
        radar = L.imageOverlay(BASE + cuadro.archivo, [[l.south, l.west], [l.north, l.east]], { pane: 'lluvia', opacity: 0.9 });
      } else if (capa === 'radar') capa = 'medida';
      document.querySelector('[data-capa=radar]').disabled = !fresco;
    }
    if (!datos.pluvios) $('titular').textContent = 'Todavía no hay mediciones';
    ponerCapa();
  } catch {
    if (datos) titular();
    else {
      $('titular').textContent = 'No pudimos cargar los datos';
      $('detalle').textContent = 'Revisa tu conexión. Volveremos a intentar en 2 minutos.';
    }
  }
}

// Al tocar una mancha se dice qué se midió, dónde, y que el resto es un cálculo.
mapa.on('click', ({ latlng }) => {
  if (capa !== 'medida' || !datos?.pluvios || !marco.contains(latlng)) return;
  const p = estimar(latlng.lat, latlng.lng, datos.pluvios.estaciones, forma);
  if (!p?.estacion || p.clase === 'seca') return;
  const e = p.estacion;
  L.popup().setLatLng(latlng).setContent(`<strong>${NOMBRE[p.clase]}, estimada</strong>Aquí es un cálculo. A las ${horaDe(datos.pluvios.hora)} se midieron ${numero(e.mmh)} mm/h en ${limpio(e.nombre)}, a ${numero(p.km)} km.`).openOn(mapa);
});

function abrir(si) {
  $('lista').hidden = !si;
  $('abrir').setAttribute('aria-expanded', si);
  $('abrir').textContent = si ? 'Cerrar' : 'Ver todas las zonas';
  if (!si) $('panel').scrollTop = 0;
}
$('abrir').onclick = () => abrir($('lista').hidden);
for (const b of document.querySelectorAll('[data-capa]')) b.onclick = () => { capa = b.dataset.capa; ponerCapa(); };

// La ubicación se usa solo en este navegador. Nunca se envía.
$('ubicar').onclick = () => navigator.geolocation?.getCurrentPosition(({ coords }) => {
  const aqui = [coords.latitude, coords.longitude];
  yo?.remove();
  yo = L.circleMarker(aqui, { radius: 8, color: '#fff', weight: 3, fillColor: '#1f6feb', fillOpacity: 1 }).addTo(mapa);
  if (!marco.contains(aqui)) { yo.bindPopup('Estás fuera del área del mapa').openPopup(); return; }
  mapa.setView(aqui, 13, { animate: !reducido });
  const cerca = datos?.pluvios?.estaciones.filter((e) => e.estado === 'ok').map((e) => ({ e, d: mapa.distance(aqui, [e.lat, e.lon]) / 1000 })).sort((a, b) => a.d - b.d)[0];
  if (cerca) yo.bindPopup(`<strong>${NOMBRE[clase(cerca.e.mmh, cerca.e.llueve)]}</strong>en ${limpio(cerca.e.nombre)}, a ${numero(cerca.d)} km de ti`).openPopup();
}, () => { $('detalle').textContent = 'No pudimos ver tu ubicación. Revisa el permiso del navegador.'; }, { maximumAge: 60_000, timeout: 10_000 });

$('compartir').onclick = async () => {
  const enlace = location.origin + location.pathname;
  const texto = `${$('titular').textContent}. ${$('detalle').textContent}`;
  try {
    if (navigator.share) await navigator.share({ title: document.title, text: texto, url: enlace });
    else { await navigator.clipboard.writeText(`${texto} ${enlace}`); $('detalle').textContent = 'Enlace copiado'; }
  } catch { /* la persona canceló */ }
};

prepararInstalacion();
encuadrar();
await dibujarZonas();
await actualizar();
encuadrar();
ponerNombres();
mapa.on('zoomend', ponerNombres);
repetir(actualizar);
const ocupada = () => !$('lista').hidden || $('guia').open || capa === 'radar' || !!document.querySelector('.leaflet-popup');
document.addEventListener('visibilitychange', () => revisarVersion(ocupada));
setInterval(() => revisarVersion(ocupada), 60_000);
setInterval(titular, 60_000);
