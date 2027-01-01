"""Crea datos de ejemplo para ver el mapa sin internet. La lluvia es inventada."""
import io
import json
import math
import sys
from datetime import datetime
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "captura"))
import calidad  # noqa: E402
import capturar  # noqa: E402

CELDAS = [(6.295, -75.545, 2.6, 15.5), (6.235, -75.53, 2.2, 6.0), (6.165, -75.64, 2.4, 2.6), (6.38, -75.49, 2.5, 1.2)]


def geojson(hora, mm_en):
    rasgos = []
    for linea in (RAIZ / "tests/fixtures/estaciones.csv").read_text("utf-8").splitlines():
        codigo, nombre, lugar, lon, lat = linea.split("|")
        mm = mm_en(float(lat), float(lon))
        rasgos.append({"type": "Feature",
                       "geometry": {"type": "Point", "coordinates": [float(lon), float(lat)]},
                       "properties": {"codigo": int(codigo), "nombre": nombre, "ubicacion": lugar,
                                      "fecha_ultima_actualizacion": f"{hora:%Y-%m-%d %H:%M:%S}",
                                      "acumulado_15min": mm, "flag_precipitacion": "yes" if mm else "no"}})
    return {"type": "FeatureCollection", "features": rasgos}


def tormenta(lat, lon):
    mm = sum(pico * math.exp(-(calidad.distancia_km(lat, lon, a, b) / r) ** 2) for a, b, r, pico in CELDAS)
    return round(round(mm / 0.254) * 0.254, 3) if mm >= 0.2 else 0.0


def imagen_radar():
    ancho, alto = 515, 496
    im = Image.new("RGBA", (ancho, alto), (130, 130, 130, 90))
    d = ImageDraw.Draw(im)
    for a, b, r, pico in CELDAS:
        for escala, color in ((1.5, (60, 200, 60)), (1, (240, 220, 50)), (.55, (230, 50, 40))):
            if escala < 1 and pico < 5:
                continue
            x, y = (b + 76.6) / 2.3 * ancho, (7.3 - a) / 2.2 * alto
            k = r * escala / .49
            d.ellipse((x - k, y - k, x + k, y + k), fill=(*color, 255))
    salida = io.BytesIO()
    im.save(salida, "PNG")
    return salida.getvalue()


def crear(salida, ahora):
    lista = {"north": 7.3, "south": 5.1, "east": -74.3, "west": -76.6,
             "urls": [{"time": f"{ahora:%Y-%m-%d %H:%M}", "image": "https://siata.gov.co/newpage/../data/radar/10/x.png"}]}

    def traer(url):
        if "pluvios" in url:
            return json.dumps(geojson(ahora, tormenta)).encode()
        return json.dumps(lista).encode() if url.endswith("json") else imagen_radar()
    return capturar.ciclo(salida, ahora, traer)


if __name__ == "__main__":
    crear(Path(sys.argv[1]), datetime.now(calidad.BOGOTA))
