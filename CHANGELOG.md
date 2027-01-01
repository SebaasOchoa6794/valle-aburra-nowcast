# Historial de cambios

## 0.6.1 — 2027-01-01

- Corregido el informe de calidad: unos segundos de retraso contaban como lectura perdida, y el hueco más largo no incluía las fallas de la fuente.

## 0.6.0 — 2027-01-01

- Pluviómetros cada 3 minutos, entregados desde Cloudflare, con GitHub como respaldo.
- El mapa abierto consulta cada 2 minutos y se actualiza al volver a la app.
- Las apps instaladas detectan una versión nueva y se recargan solas.

## 0.5.0 — 2027-01-01

- El mapa se puede instalar como ícono en Android, iPhone y computador, con un botón y una guía de tres pasos.
- No usa service worker: así el navegador no guarda una copia vieja del mapa.

## 0.4.1 — 2027-01-01

- Corregido: tras una publicación, el navegador podía mezclar archivos viejos y nuevos y el mapa no abría. Cada publicación lleva ahora su versión en los archivos.
- Si el mapa no arranca en 25 segundos, se avisa.

## 0.4.0 — 2027-01-01

- La lluvia se pinta con color pleno solo hasta 1 km de la estación y se desvanece hasta 3 km.
- El radar da forma a la mancha cuando coincide con la estación.
- Al tocar una mancha se ve la medición de referencia y se aclara que ese punto es un cálculo.

## 0.3.0 — 2026-12-31

- Licencia MIT para el código propio.
- Portada del repositorio en inglés; la versión en español pasa a `README.es.md`.
- Despertador en Cloudflare; el horario de GitHub pasa a ser respaldo.

## 0.2.0 — 2026-12-31

- Filtro del radar: oculta ecos fijos del terreno y distingue lluvia confirmada, posible y sin confirmar.
- El mapa solo muestra el radar filtrado. El original se conserva.

## 0.1.0 — 2026-12-31

- Captura de pluviómetros y radar con control de calidad.
- Mapa con lluvia, zonas secas y zonas sin medición.
- Informe de calidad de la fase 0.
- Documentación inicial.
