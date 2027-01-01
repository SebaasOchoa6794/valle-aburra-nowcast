# Seguridad y costes

- **Coste del piloto:** 0 USD, sin medio de pago registrado. Antes de dejarlo fijo hay que confirmar que las condiciones de GitHub Actions admiten esta ejecución continua.
- **Credenciales:** una, guardada como secreto en Cloudflare. Solo puede manejar las automatizaciones de este repositorio. Nunca se escribe en el código. Cada ejecución de GitHub usa además un permiso temporal.
- **Despertador:** 96 ejecuciones al día y 1 de los 5 horarios del plan gratis de Cloudflare. No tiene dirección pública.
- **Ubicación:** se usa solo en el navegador. No se guarda ni se envía.
- **Terceros:** las calles vienen de OpenStreetMap, cuyo servidor recibe la zona del mapa que se mira. Antes de la apertura pública se reemplazarán por teselas propias.
- **Datos externos:** se valida formato, rango y hora; los textos se escapan antes de mostrarse y el radar solo se acepta desde `siata.gov.co`.
- **Tope aprobado después del piloto:** 10 USD al mes.
