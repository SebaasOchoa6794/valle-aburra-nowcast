"""Valores que se pueden ajustar sin tocar el resto del código."""

URL_PLUVIOS = "https://geoportal.siata.gov.co/fastgeoapi/geodata/geodataJson/3/pluvios_v2"
URL_RADAR = "https://siata.gov.co/data/siata_app/animacion_radar.json"
SERVIDOR_RADAR = "https://siata.gov.co/"
AGENTE = "ValleAburraNowcast/0.1 (proyecto comunitario; una consulta cada 3 min)"

ESPERA_S = 20          # tiempo máximo por descarga
INTENTOS = 2

# Zona visible. Es mayor que el valle para incluir Barbosa y el sur de Caldas.
LAT_MIN, LAT_MAX = 6.00, 6.55
LON_MIN, LON_MAX = -75.75, -75.20

MIN_ESTACIONES = 50    # con menos, la respuesta se considera incompleta
MAX_MM_15MIN = 60.0    # por encima de esto la lectura se descarta

# Cortes de intensidad media en 15 min, en mm/h
MODERADA, FUERTE, MUY_FUERTE = 2.5, 10.0, 50.0

# Estación dudosa: marca cero y sus vecinas tienen lluvia clara
RADIO_VECINAS_KM = 2.5
MIN_VECINAS = 3
MM_VECINAS = 2.0

CUADROS_RADAR = 6      # cuadros recientes que se ofrecen al mapa

# Filtro del radar
RADIO_RADAR_KM = 3.0       # alcance de un pluviómetro para confirmar o desmentir un eco
HORAS_HISTORIA = 6
MIN_HISTORIA = 6           # cuadros necesarios para saber si una mancha es fija
FRECUENCIA_FIJA = 0.35     # presente en más del 35 % de los cuadros: eco del terreno
MIN_GRUPO = 15             # de 25 píxeles vecinos; menos es ruido del radar
MIN_PIXELES_ZONA = 4       # cerca de 1 km²
DESFASE_MAX_MIN = 20
