// Botón "Instalar". En Android abre el aviso del teléfono; donde no se puede, muestra los pasos.
const $ = (id) => document.getElementById(id);

const ICONO = {
  compartir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2"/></svg>',
  mas: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>',
  menu: '<svg style="stroke-width:4" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5h.01M12 12h.01M12 19h.01"/></svg>',
  listo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>',
};
const PASOS = {
  iphone: [
    ['compartir', 'Toca <b>Compartir</b>', 'Si no lo ves, toca primero el botón del menú, al lado de la dirección.'],
    ['mas', 'Baja y toca <b>Agregar a pantalla de inicio</b>', 'Si no aparece, toca “Ver más”.'],
    ['listo', 'Toca <b>Agregar</b>', ''],
  ],
  android: [
    ['menu', 'Toca los <b>tres puntos</b> del navegador', 'Están arriba o abajo, a la derecha.'],
    ['mas', 'Toca <b>Agregar a pantalla principal</b>', 'En algunos celulares dice “Instalar app”.'],
    ['listo', 'Toca <b>Instalar</b> o <b>Agregar</b>', ''],
  ],
  interno: [
    ['menu', 'Toca el <b>menú</b> de esta pantalla', 'Suelen ser tres puntos, arriba o abajo.'],
    ['compartir', 'Elige <b>Abrir en el navegador</b>', 'Puede decir “Abrir en Chrome” o “Abrir en Safari”.'],
    ['listo', 'Toca <b>Instalar</b> otra vez', 'Ahí ya te va a dejar.'],
  ],
};

export function equipo(agente, toques = 0) {
  const iphone = /iPhone|iPad|iPod/.test(agente) || (/Macintosh/.test(agente) && toques > 1);
  const android = /Android/.test(agente);
  // Instagram, Facebook y otras apps abren los enlaces por dentro, y desde ahí no se puede instalar.
  if ((iphone || android) && /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|; wv\)/.test(agente)) return 'interno';
  return iphone ? 'iphone' : android ? 'android' : 'computador';
}

export function prepararInstalacion() {
  const boton = $('instalar'), guia = $('guia');
  const cual = equipo(navigator.userAgent, navigator.maxTouchPoints);
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const mostrar = () => { boton.hidden = instalada || (cual === 'computador' && !window.avisoInstalar); };

  boton.onclick = async () => {
    const aviso = window.avisoInstalar;
    if (aviso) {
      window.avisoInstalar = null; // El navegador solo deja usarlo una vez.
      aviso.prompt();
      if ((await aviso.userChoice).outcome === 'accepted') boton.hidden = true;
      else mostrar();
      return;
    }
    $('pasos').innerHTML = PASOS[cual === 'computador' ? 'android' : cual]
      .map(([icono, texto, ayuda]) => `<li><i>${ICONO[icono]}</i><p>${texto}${ayuda ? `<small>${ayuda}</small>` : ''}</p></li>`).join('');
    $('guia-titulo').textContent = cual === 'interno' ? 'Primero ábrelo en tu navegador' : 'Ponlo en tu celular';
    guia.showModal();
  };
  $('cerrar-guia').onclick = () => guia.close();
  guia.onclick = (e) => { if (e.target === guia) guia.close(); };
  addEventListener('avisoinstalar', mostrar);
  addEventListener('appinstalled', () => { boton.hidden = true; });
  mostrar();
}
