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

**Lectura en vivo.** GitHub guarda sus archivos en caché hasta 5 minutos. Para evitar esa demora, `captura/en_vivo.py` lee los pluviómetros cada 3 minutos y los envía al Worker `lluvia-en-vivo` de Cloudflare, que los entrega al mapa. El mapa usa la lectura más reciente de las dos fuentes: si Cloudflare falla, sigue con GitHub; si falla GitHub, sigue sin radar. El Worker no lee el SIATA directamente porque la conexión desde Cloudflare falló con error 522 en la mayoría de los intentos. La versión pública usará Cloudflare R2, según el análisis aprobado.
