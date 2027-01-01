# Montaje y operación

## Montaje

1. Crea en GitHub un repositorio **público** y vacío llamado `valle-aburra-nowcast`.
2. Sube este proyecto a la rama `main`.
3. En **Settings → Pages → Build and deployment**, elige **GitHub Actions** en *Source*.
4. En **Actions**, abre **Capturar lluvia** y pulsa **Run workflow**. Tarda unos 11 minutos.
5. En **Actions**, abre **Publicar mapa** y pulsa **Run workflow**.
6. Abre `https://TU-USUARIO.github.io/valle-aburra-nowcast/`.

Después todo corre solo. La única clave es la del despertador.

## Revisar la calidad de la fase 0

```sh
git fetch origin datos
git worktree add datos origin/datos
python captura/informe.py datos 2026-12-31T23:00   # desde que funciona el despertador
```

Se avanza si los pluviómetros alcanzan el 95 % durante 7 días.

## Despertador

`lluvia-despertador` es un Worker de Cloudflare que lanza *Capturar lluvia* en los minutos 1, 16, 31 y 46. Su código está en `despertador/`. El horario de GitHub queda como respaldo y no repite si hubo una captura en los últimos 12 minutos.

Necesita un secreto llamado `GITHUB_TOKEN`: una llave *fine-grained* de GitHub limitada a este repositorio, con permiso **Actions: Read and write**. La actual se creó sin vencimiento. Para anularla, bórrala en GitHub. Para cambiarla, crea otra y reemplázala en **Workers & Pages → lluvia-despertador → Settings → Variables and Secrets**.

## Detenerlo

En **Actions → Capturar lluvia → ⋯ → Disable workflow**. El despertador seguirá intentándolo y GitHub lo rechazará; para apagarlo también, borra su *Cron Trigger* en Cloudflare. El mapa avisará que los datos son viejos.

## Problemas frecuentes

| Síntoma | Causa probable | Qué hacer |
| --- | --- | --- |
| «No pudimos cargar los datos» | Aún no existe la rama `datos` o el repositorio es privado | Ejecutar *Capturar lluvia*; hacerlo público |
| «Datos con retraso» | La llave se borró o GitHub está saturado | Revisar los registros de `lluvia-despertador` en Cloudflare: 401 indica llave anulada |
| La captura falla con `DatosInvalidos` | El SIATA cambió el formato | Comparar con `docs/fuentes/siata.md` |
| «Radar en prueba» no se puede pulsar | El último cuadro tiene más de 25 min | Nada; se activa solo |
| La captura dejó de correr | GitHub la desactiva tras 60 días sin actividad | Activarla en *Actions* |

## Volver a generar los límites de zonas

`site/geo/zonas.geojson` une las comunas de Medellín y nueve municipios, simplificados con mapshaper. Solo cambia si cambian los límites oficiales.
