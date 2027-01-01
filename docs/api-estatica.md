# Formato de los datos

Rama `datos`:

```
latest.json
historico/AAAA-MM-DD/registro.csv
historico/AAAA-MM-DD/pluvios/HHMMSS.csv.gz
historico/AAAA-MM-DD/radar/HHMM.png
```

`latest.json`, versión 1:

| Campo | Contenido |
| --- | --- |
| `version` | `1`. Cambia si se rompe la compatibilidad |
| `generado` | Hora de la captura |
| `errores` | Fuente y motivo, si alguna falló |
| `pluvios.hora` | Hora del archivo del SIATA |
| `pluvios.estaciones[]` | `codigo`, `nombre`, `municipio`, `lat`, `lon`, `mm15`, `mmh`, `llueve`, `estado` (`ok`, `dudosa`, `sin_dato`), `zona` |
| `pluvios.zonas[]` | `zona`, `max_mmh`, `clase`, `estaciones`, `con_lluvia`; de más a menos lluvia |
| `radar.limites` | Norte, sur, este y oeste de la imagen |
| `radar.cuadros[]` | `hora` y `archivo`; el último es el más reciente |

Todas las horas llevan zona horaria de Colombia (−05:00).
