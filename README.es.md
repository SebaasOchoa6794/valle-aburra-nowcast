# Valle de Aburrá Nowcast

[English version](README.md)

Mapa comunitario de la lluvia medida en Medellín y el Valle de Aburrá. Distingue dónde llueve más, dónde está seco y dónde no hay medición.

**Estado: fase 0.** Se capturan pluviómetros y radar del SIATA cada 5 minutos para medir su calidad. Todavía no hay pronóstico.

No es una herramienta oficial ni reemplaza los avisos del SIATA.

## Cómo está organizado

| Carpeta | Qué contiene |
| --- | --- |
| `captura/` | Descarga, control de calidad y guardado (Python) |
| `despertador/` | Worker de Cloudflare que lanza la captura cada 15 min |
| `site/` | El mapa: HTML, CSS y JavaScript |
| `tests/` | Pruebas automáticas |
| `herramientas/` | Lluvia de ejemplo para ver el mapa sin internet |
| `docs/` | Documentación y decisiones |
| `.github/workflows/` | Captura cada 15 min (3 tomas) y publicación del mapa |

Los datos no están en `main`: viven en la rama `datos`, que se crea sola.

## Documentación

- [Montaje y operación](docs/operacion.md)
- [Arquitectura](docs/arquitectura.md)
- [Fuente: SIATA](docs/fuentes/siata.md)
- [Metodología y limitaciones](docs/metodologia.md)
- [Formato de los datos](docs/api-estatica.md)
- [Seguridad y costes](docs/seguridad-y-costes.md)
- [Decisiones](docs/adr/README.md)
- [Historial de cambios](CHANGELOG.md)

## Verlo en un computador

Requiere Python 3.12 o superior.

```sh
pip install -r requirements.txt
python -m unittest discover -s tests
herramientas/ver.sh   # http://127.0.0.1:8123/
```

## Licencia

El código propio del proyecto usa la [licencia MIT](LICENSE). No cubre los datos del SIATA, los límites geográficos, el mapa base ni Leaflet, que conservan sus propias condiciones.
