"""Convierte la respuesta del SIATA en estaciones limpias y zonas resumidas."""
import math
import statistics
from datetime import datetime, timedelta, timezone

import config as c

BOGOTA = timezone(timedelta(hours=-5))


class DatosInvalidos(ValueError):
    """La fuente respondió, pero no se puede confiar en el contenido."""


def distancia_km(lat1, lon1, lat2, lon2):
    x = (lon2 - lon1) * 111.32 * math.cos(math.radians((lat1 + lat2) / 2))
    return math.hypot(x, (lat2 - lat1) * 110.6)


def hora_bogota(texto):
    return datetime.strptime(texto, "%Y-%m-%d %H:%M:%S").replace(tzinfo=BOGOTA)


def leer_estaciones(geojson, ahora):
    """Devuelve (estaciones, hora del archivo). Lanza DatosInvalidos si falla el control."""
    if not isinstance(geojson, dict) or not isinstance(geojson.get("features"), list):
        raise DatosInvalidos("la respuesta no es un GeoJSON")
    estaciones, horas, vistos = [], [], set()
    for f in geojson["features"]:
        try:
            p = f["properties"]
            lon, lat = (float(v) for v in f["geometry"]["coordinates"][:2])
            codigo = int(p["codigo"])
            hora = hora_bogota(p["fecha_ultima_actualizacion"])
        except (KeyError, TypeError, ValueError):
            continue
        if not (c.LAT_MIN <= lat <= c.LAT_MAX and c.LON_MIN <= lon <= c.LON_MAX):
            continue
        if codigo in vistos:
            continue
        vistos.add(codigo)
        horas.append(hora)
        mm = p.get("acumulado_15min")
        valido = isinstance(mm, (int, float)) and not isinstance(mm, bool) and 0 <= mm <= c.MAX_MM_15MIN
        mm = round(float(mm), 3) if valido else None
        estaciones.append({
            "codigo": codigo,
            "nombre": str(p.get("nombre", "")).replace(" - Pluviometro", "").strip(),
            "municipio": str(p.get("ubicacion", "")).strip(),
            "lat": lat, "lon": lon,
            "mm15": mm,
            # Media de 15 minutos expresada por hora. No es intensidad instantánea.
            "mmh": None if mm is None else round(mm * 4, 1),
            "llueve": p.get("flag_precipitacion") == "yes" or bool(mm),
            "estado": "ok" if valido else "sin_dato",
        })
    if len(estaciones) < c.MIN_ESTACIONES:
        raise DatosInvalidos(f"solo llegaron {len(estaciones)} estaciones del valle")
    hora = max(horas)
    if hora > ahora + timedelta(minutes=5):
        raise DatosInvalidos("la hora del archivo está en el futuro")
    marcar_dudosas(estaciones)
    return estaciones, hora


def marcar_dudosas(estaciones):
    """Un cero rodeado de lluvia clara puede ser una estación caída."""
    validas = [e for e in estaciones if e["mm15"] is not None]
    dudosas = []
    for e in validas:
        if e["mm15"] > 0 or e["llueve"]:
            continue
        vecinas = [v["mm15"] for v in validas if v is not e
                   and distancia_km(e["lat"], e["lon"], v["lat"], v["lon"]) <= c.RADIO_VECINAS_KM]
        if len(vecinas) >= c.MIN_VECINAS and statistics.median(vecinas) >= c.MM_VECINAS:
            dudosas.append(e)
    for e in dudosas:
        e["estado"] = "dudosa"


def clase(mmh, llueve=False):
    if mmh is None:
        return "sin_medicion"
    if mmh >= c.MUY_FUERTE:
        return "muy_fuerte"
    if mmh >= c.FUERTE:
        return "fuerte"
    if mmh >= c.MODERADA:
        return "moderada"
    return "leve" if mmh > 0 or llueve else "seca"


def _dentro(lon, lat, anillo):
    adentro, j = False, len(anillo) - 1
    for i, (xi, yi) in enumerate(anillo):
        xj, yj = anillo[j]
        if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi:
            adentro = not adentro
        j = i
    return adentro


def zona_de(lon, lat, zonas):
    """Nombre de la comuna o municipio que contiene el punto, o None."""
    for f in zonas["features"]:
        g = f["geometry"]
        poligonos = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        for anillos in poligonos:
            if _dentro(lon, lat, anillos[0]) and not any(_dentro(lon, lat, h) for h in anillos[1:]):
                return f["properties"]["nombre"]
    return None


def resumir_zonas(estaciones, zonas):
    """Una fila por zona, de más a menos lluvia. Las zonas sin estación se declaran."""
    grupos = {f["properties"]["nombre"]: [] for f in zonas["features"]}
    for e in estaciones:
        e["zona"] = zona_de(e["lon"], e["lat"], zonas)
        if e["zona"] and e["estado"] == "ok":
            grupos[e["zona"]].append(e)
    filas = []
    for nombre, grupo in grupos.items():
        maxima = max((e["mmh"] for e in grupo), default=None)
        con_lluvia = sum(e["llueve"] for e in grupo)
        filas.append({"zona": nombre, "max_mmh": maxima, "clase": clase(maxima, con_lluvia > 0),
                      "estaciones": len(grupo), "con_lluvia": con_lluvia})
    return sorted(filas, key=lambda z: (-(z["max_mmh"] if z["max_mmh"] is not None else -1),
                                        -z["con_lluvia"], z["zona"]))
