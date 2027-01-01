# Fuente: SIATA

Última revisión: 31 de diciembre de 2026.

## Pluviómetros

- Ruta: `https://geoportal.siata.gov.co/fastgeoapi/geodata/geodataJson/3/pluvios_v2`
- Formato: GeoJSON. Campos usados: `codigo`, `nombre`, `ubicacion`, `fecha_ultima_actualizacion`, `acumulado_15min` (mm), `flag_precipitacion`.
- No permite consultas desde otro sitio web (CORS); por eso existe el capturador.

**Cuidado con la hora.** Las estaciones revisadas compartían la misma marca. Parece la hora del archivo y no la de cada medición, de modo que una estación caída podría verse como 0,0 mm.

## Radar

- Lista: `https://siata.gov.co/data/siata_app/animacion_radar.json`
- Imágenes PNG de 515 × 496 px, cada 5–6 min. Límites: 5,1 a 7,3 de latitud y −76,6 a −74,3 de longitud.
- El equipo fue retirado del geoportal por errores. El 31/12/2026, dos imágenes separadas unos 15 min mostraron la misma mancha junto al radar mientras la tormenta del oriente cambiaba: probable eco fijo del terreno; se oculta con `captura/filtro.py`.

## Uso

No se encontró licencia explícita. Se cita al SIATA, se aclara que la herramienta no es oficial y se consulta una vez cada 5 minutos. Son rutas internas: pueden cambiar sin aviso.
