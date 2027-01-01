# Arquitectura

```mermaid
flowchart TD
  T[Cloudflare: despertador cada 15 min] --> C
  P[Pluviómetros SIATA] --> C[captura/capturar.py]
  R[Radar SIATA] --> C
  C --> Q{¿Pasa el control de calidad?}
  Q -- sí --> D[Rama datos: histórico y latest.json]
  Q -- no --> A[Se conserva el último dato válido]
  A --> D
  D --> N[Navegador]
  W[GitHub Pages: site/] --> N
```

- El navegador lee un archivo. Nunca consulta al SIATA.
- Cada captura es un commit: todo entra junto o no entra.
- Los archivos históricos no se modifican. `latest.json` contiene los pluviómetros y solo menciona imágenes ya guardadas.
- Si cae una fuente, la otra continúa. El error queda en `errores` y en `registro.csv`.
- El navegador calcula la antigüedad: más de 15 min es retraso; más de 30 min, los datos se ven grises.

## Límite de este montaje

GitHub guarda los archivos en caché unos 5 minutos, así que el mapa puede ir 10 a 15 minutos por detrás. Es suficiente para el piloto. La versión pública usará Cloudflare R2, según el análisis aprobado.
