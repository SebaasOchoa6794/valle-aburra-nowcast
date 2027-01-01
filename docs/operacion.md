# Montaje y operación

## Montaje

1. Crea en GitHub un repositorio **público** y vacío llamado `valle-aburra-nowcast`.
2. Sube este proyecto a la rama `main`.
3. En **Settings → Pages → Build and deployment**, elige **GitHub Actions** en *Source*.
4. En **Actions**, abre **Capturar lluvia** y pulsa **Run workflow**. Tarda unos 11 minutos.
5. En **Actions**, abre **Publicar mapa** y pulsa **Run workflow**.
6. Abre `https://TU-USUARIO.github.io/valle-aburra-nowcast/`.

Después todo corre solo. No hay claves ni variables de entorno que configurar.

## Revisar la calidad de la fase 0

```sh
git fetch origin datos
git worktree add datos origin/datos
python captura/informe.py datos
```

Se avanza si los pluviómetros alcanzan el 95 % durante 7 días.

## Detenerlo

En **Actions → Capturar lluvia → ⋯ → Disable workflow**. El mapa avisará que los datos son viejos.

## Problemas frecuentes

| Síntoma | Causa probable | Qué hacer |
| --- | --- | --- |
| «No pudimos cargar los datos» | Aún no existe la rama `datos` o el repositorio es privado | Ejecutar *Capturar lluvia*; hacerlo público |
| «Datos con retraso» | GitHub retrasó la ejecución | Esperar; si es frecuente, pasar a un VPS |
| La captura falla con `DatosInvalidos` | El SIATA cambió el formato | Comparar con `docs/fuentes/siata.md` |
| «Radar en prueba» no se puede pulsar | El último cuadro tiene más de 25 min | Nada; se activa solo |
| La captura dejó de correr | GitHub la desactiva tras 60 días sin actividad | Activarla en *Actions* |

## Volver a generar los límites de zonas

`site/geo/zonas.geojson` une las comunas de Medellín y nueve municipios, simplificados con mapshaper. Solo cambia si cambian los límites oficiales.
