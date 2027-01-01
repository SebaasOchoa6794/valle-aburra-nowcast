"""Contrasta el radar con los pluviómetros y oculta los ecos fijos del terreno.

La imagen original no se toca: el resultado va en un archivo aparte.
"""
import io
from datetime import datetime, timedelta

import numpy as np
from PIL import Image

import calidad
import config as c

OCULTO, SIN_CONFIRMAR, POSIBLE, CONFIRMADO = range(4)
# La transparencia indica la certeza en el mapa.
OPACIDAD = np.array([0, 125, 190, 255], dtype=np.uint8)


def leer(ruta):
    return np.asarray(Image.open(ruta).convert("RGBA"))


def nivel(rgba):
    """1 débil (azul o verde), 2 medio (amarillo), 3 fuerte (rojo)."""
    r, g, b = (rgba[..., i].astype(int) for i in range(3))
    return np.where((r > 180) & (g < 120), 3, np.where((r > 170) & (b < 130), 2, 1))


def vecinos(mascara):
    """Cuántos píxeles marcados hay en el cuadro de 5 × 5 alrededor de cada uno."""
    borde = np.pad(mascara.astype(int), 2)
    return sum(borde[2 + dy:borde.shape[0] - 2 + dy, 2 + dx:borde.shape[1] - 2 + dx]
               for dy in range(-2, 3) for dx in range(-2, 3))


def coordenadas(forma, limites):
    alto, ancho = forma
    lat = limites["north"] - (np.arange(alto) + .5) / alto * (limites["north"] - limites["south"])
    lon = limites["west"] + (np.arange(ancho) + .5) / ancho * (limites["east"] - limites["west"])
    return lat, lon


def clasificar(actual, historia, estaciones, limites):
    """Clase de cada píxel. `historia` son cuadros recientes, incluido el actual."""
    eco = actual[..., 3] > 0
    clases = np.where(eco, SIN_CONFIRMAR, OCULTO)
    lat, lon = coordenadas(eco.shape, limites)
    seca = np.zeros_like(eco)
    mojada = np.zeros_like(eco)
    for e in estaciones:
        if e["estado"] != "ok":
            continue
        cerca = np.hypot((lon[None, :] - e["lon"]) * 110.7, (lat[:, None] - e["lat"]) * 110.6) <= c.RADIO_RADAR_KM
        (mojada if e["llueve"] else seca)[cerca] = True
    clases[eco & mojada] = CONFIRMADO

    en_duda = eco & seca & ~mojada
    fuerte = nivel(actual) == 3
    if len(historia) >= c.MIN_HISTORIA:
        frecuencia = np.mean([h[..., 3] > 0 for h in historia], axis=0)
        se_mueve = en_duda & (frecuencia < c.FRECUENCIA_FIJA)
        # Un grupo que aparece es una posible lluvia; puntos sueltos son ruido.
        clases[en_duda] = OCULTO
        clases[se_mueve & (vecinos(se_mueve) >= c.MIN_GRUPO)] = POSIBLE
    clases[en_duda & fuerte] = POSIBLE
    return clases


def zonas_posibles(clases, limites, zonas):
    """Comunas o municipios con varios píxeles de posible lluvia."""
    lat, lon = coordenadas(clases.shape, limites)
    cuenta = {}
    for y, x in zip(*np.nonzero(clases == POSIBLE)):
        if c.LAT_MIN <= lat[y] <= c.LAT_MAX and c.LON_MIN <= lon[x] <= c.LON_MAX:
            zona = calidad.zona_de(lon[x], lat[y], zonas)
            cuenta[zona] = cuenta.get(zona, 0) + 1
    return sorted((z for z, n in cuenta.items() if z and n >= c.MIN_PIXELES_ZONA), key=lambda z: (-cuenta[z], z))


def historia_reciente(salida, hora):
    """Cuadros originales de las últimas horas, del más antiguo al más nuevo."""
    cuadros = []
    for dia in (hora - timedelta(days=1), hora):
        for ruta in sorted((salida / f"historico/{dia:%Y-%m-%d}/radar").glob("*.png")):
            momento = datetime.strptime(f"{dia:%Y-%m-%d} {ruta.stem}", "%Y-%m-%d %H%M").replace(tzinfo=calidad.BOGOTA)
            if timedelta() <= hora - momento <= timedelta(hours=c.HORAS_HISTORIA):
                cuadros.append(leer(ruta))
    return cuadros


def filtrar(salida, radar, pluvios, zonas):
    """Devuelve (PNG filtrado, resumen) del último cuadro."""
    hora = datetime.fromisoformat(radar["hora"])
    actual = leer(salida / radar["cuadros"][-1]["archivo"])
    historia = [h for h in historia_reciente(salida, hora) if h.shape == actual.shape]
    estaciones = []
    # Pluviómetros viejos no sirven para desmentir ni confirmar al radar.
    if pluvios and abs(datetime.fromisoformat(pluvios["hora"]) - hora) <= timedelta(minutes=c.DESFASE_MAX_MIN):
        estaciones = pluvios["estaciones"]
    clases = clasificar(actual, historia, estaciones, radar["limites"])
    nueva = actual.copy()
    nueva[..., 3] = OPACIDAD[clases]
    nueva[clases == OCULTO] = 0
    png = io.BytesIO()
    Image.fromarray(nueva).save(png, "PNG", optimize=True)
    eco = actual[..., 3] > 0
    return png.getvalue(), {
        "hora": radar["hora"],
        "cuadros_comparados": len(historia),
        "contrastado": bool(estaciones),
        "pixeles": {"oculto": int((eco & (clases == OCULTO)).sum()),
                    "sin_confirmar": int((clases == SIN_CONFIRMAR).sum()),
                    "posible": int((clases == POSIBLE).sum()),
                    "confirmado": int((clases == CONFIRMADO).sum())},
        "posible_en": zonas_posibles(clases, radar["limites"], zonas),
    }
