"""Un ciclo: descarga, valida y guarda. Uso: python captura/capturar.py --salida datos"""
import argparse
import gzip
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import calidad  # noqa: E402
import config as c  # noqa: E402
import filtro  # noqa: E402
import radar  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent


def descargar(url):
    for intento in range(c.INTENTOS):
        try:
            pedido = urllib.request.Request(url, headers={"User-Agent": c.AGENTE})
            with urllib.request.urlopen(pedido, timeout=c.ESPERA_S) as r:
                return r.read()
        except OSError:
            if intento == c.INTENTOS - 1:
                raise
            time.sleep(3)


def escribir(ruta, contenido):
    """Escribe en un archivo temporal y lo renombra: nunca queda a medias."""
    ruta.parent.mkdir(parents=True, exist_ok=True)
    temporal = ruta.with_name(ruta.name + ".tmp")
    temporal.write_bytes(contenido)
    os.replace(temporal, ruta)


def leer_zonas():
    return json.loads((RAIZ / "site/geo/zonas.geojson").read_text("utf-8"))


def capturar_pluvios(salida, ahora, traer):
    crudo = json.loads(traer(c.URL_PLUVIOS))
    estaciones, hora = calidad.leer_estaciones(crudo, ahora)
    resumen = calidad.resumir_zonas(estaciones, leer_zonas())
    filas = ["codigo,mm15,llueve,estado"] + [
        f"{e['codigo']},{'' if e['mm15'] is None else e['mm15']},{int(e['llueve'])},{e['estado']}"
        for e in estaciones]
    nombre = f"historico/{hora:%Y-%m-%d}/pluvios/{hora:%H%M%S}.csv.gz"
    escribir(salida / nombre, gzip.compress("\n".join(filas).encode(), mtime=0))
    return {"hora": hora.isoformat(), "estaciones": estaciones, "zonas": resumen}


def capturar_radar(salida, ahora, traer):
    lista = json.loads(traer(c.URL_RADAR))
    limites = {k: float(lista[k]) for k in ("north", "south", "east", "west")}
    cuadros = []
    for item in lista["urls"]:
        hora = datetime.strptime(item["time"], "%Y-%m-%d %H:%M").replace(tzinfo=calidad.BOGOTA)
        if not ahora - timedelta(hours=3) <= hora <= ahora + timedelta(minutes=5):
            continue
        url = urllib.parse.urljoin(item["image"], urllib.parse.urlsplit(item["image"]).path)
        if not url.startswith(c.SERVIDOR_RADAR):
            raise calidad.DatosInvalidos("la lista del radar apunta a otro servidor")
        nombre = f"historico/{hora:%Y-%m-%d}/radar/{hora:%H%M}.png"
        if not (salida / nombre).exists():
            try:
                escribir(salida / nombre, radar.limpiar(traer(url)))
            except (OSError, ValueError) as error:
                print(f"radar {hora:%H:%M}: {error}", file=sys.stderr)
                continue
        cuadros.append({"hora": hora.isoformat(), "archivo": nombre})
    if not cuadros:
        raise calidad.DatosInvalidos("no hay cuadros recientes del radar")
    cuadros.sort(key=lambda q: q["hora"])
    return {"hora": cuadros[-1]["hora"], "limites": limites, "cuadros": cuadros[-c.CUADROS_RADAR:]}


def ciclo(salida, ahora=None, traer=descargar):
    """Ejecuta un ciclo. Si una fuente falla, conserva su último resultado válido."""
    ahora = ahora or datetime.now(calidad.BOGOTA)
    destino = salida / "latest.json"
    try:
        anterior = json.loads(destino.read_text("utf-8"))
    except (OSError, ValueError):
        anterior = {}
    nuevo = {"version": 1, "generado": ahora.isoformat(timespec="seconds"), "errores": {}}
    for nombre, funcion in (("pluvios", capturar_pluvios), ("radar", capturar_radar)):
        try:
            nuevo[nombre] = funcion(salida, ahora, traer)
        except Exception as error:  # una fuente caída no detiene a la otra
            nuevo["errores"][nombre] = f"{type(error).__name__}: {error}"[:200]
            nuevo[nombre] = anterior.get(nombre)
            print(f"{nombre}: {nuevo['errores'][nombre]}", file=sys.stderr)

    if nuevo["radar"] and "radar" not in nuevo["errores"]:
        try:
            png, resumen = filtro.filtrar(salida, nuevo["radar"], nuevo["pluvios"], leer_zonas())
            # El nombre incluye la captura: el mismo cuadro se recalcula con pluviómetros nuevos.
            archivo = f"historico/{ahora:%Y-%m-%d}/radar_filtrado/{ahora:%H%M%S}.png"
            escribir(salida / archivo, png)
            nuevo["radar"]["filtrado"] = {"archivo": archivo, **resumen}
        except Exception as error:
            # Sin filtro no se muestra el radar: es mejor nada que lluvia falsa.
            nuevo["errores"]["filtro"] = f"{type(error).__name__}: {error}"[:200]
            print(f"filtro: {nuevo['errores']['filtro']}", file=sys.stderr)

    registro = salida / f"historico/{ahora:%Y-%m-%d}/registro.csv"
    registro.parent.mkdir(parents=True, exist_ok=True)
    nueva = not registro.exists()
    with registro.open("a", encoding="utf-8") as f:
        if nueva:
            f.write("captura,pluvios_ok,radar_ok,hora_pluvios,hora_radar\n")
        f.write(",".join([nuevo["generado"]] + [str(int(n not in nuevo["errores"])) for n in ("pluvios", "radar")]
                         + [(nuevo[n] or {}).get("hora", "") for n in ("pluvios", "radar")]) + "\n")
    # Va de último: todo lo que menciona ya está guardado.
    escribir(destino, json.dumps(nuevo, ensure_ascii=False, separators=(",", ":")).encode())
    return nuevo


if __name__ == "__main__":
    opciones = argparse.ArgumentParser()
    opciones.add_argument("--salida", type=Path, default=RAIZ / "datos")
    resultado = ciclo(opciones.parse_args().salida)
    if resultado["pluvios"]:
        print(f"{len(resultado['pluvios']['estaciones'])} estaciones, "
              f"{sum(e['llueve'] for e in resultado['pluvios']['estaciones'])} con lluvia")
    sys.exit(1 if {"pluvios", "radar"} <= set(resultado["errores"]) else 0)
