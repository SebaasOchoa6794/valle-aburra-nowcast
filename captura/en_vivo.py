"""Lee los pluviómetros cada 2 minutos y los envía a Cloudflare, que los entrega al mapa.

Solo funciona dentro de GitHub Actions. Uso: python captura/en_vivo.py --minutos 13
"""
import argparse
import json
import os
import sys
import time
import urllib.request
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import calidad  # noqa: E402
import capturar  # noqa: E402
import config as c  # noqa: E402

DESTINO = "https://lluvia-en-vivo.sebastian-taborda-ochoa1995.workers.dev/pluvios"
CADA_S = 120
MARGEN_S = 50  # el SIATA publica en los minutos pares y tarda unos segundos


def espera(ahora_s):
    """Segundos hasta la próxima lectura: minuto par más el margen."""
    return (MARGEN_S - ahora_s) % CADA_S or CADA_S


def leer(ahora, traer=capturar.descargar):
    estaciones, hora = calidad.leer_estaciones(json.loads(traer(c.URL_PLUVIOS)), ahora)
    return {"version": 1, "leido": ahora.isoformat(timespec="seconds"),
            "pluvios": {"hora": hora.isoformat(), "estaciones": estaciones,
                        "zonas": calidad.resumir_zonas(estaciones, capturar.leer_zonas())}}


def identificacion(entorno=os.environ):
    """Pide a GitHub una identificación firmada que dura unos minutos. No es una clave guardada."""
    pedido = urllib.request.Request(f"{entorno['ACTIONS_ID_TOKEN_REQUEST_URL']}&audience=lluvia-en-vivo",
                                    headers={"Authorization": f"Bearer {entorno['ACTIONS_ID_TOKEN_REQUEST_TOKEN']}"})
    with urllib.request.urlopen(pedido, timeout=15) as r:
        return json.load(r)["value"]


def publicar(datos):
    cuerpo = json.dumps(datos, ensure_ascii=False, separators=(",", ":")).encode()
    pedido = urllib.request.Request(DESTINO, data=cuerpo, method="PUT", headers={
        "Authorization": f"Bearer {identificacion()}", "Content-Type": "application/json", "User-Agent": c.AGENTE})
    with urllib.request.urlopen(pedido, timeout=20) as r:
        r.read()


def main():
    o = argparse.ArgumentParser()
    o.add_argument("--minutos", type=float, default=13)
    o = o.parse_args()
    fin, anterior, buenas = time.time() + o.minutos * 60, None, 0
    while True:
        try:
            datos = leer(datetime.now(calidad.BOGOTA))
            if datos["pluvios"]["hora"] != anterior:
                publicar(datos)
                anterior = datos["pluvios"]["hora"]
            buenas += 1
            print(datos["leido"], anterior, flush=True)
        except (OSError, ValueError, KeyError) as error:
            print(f"lectura fallida: {error}", file=sys.stderr, flush=True)
        pausa = espera(time.time())
        if time.time() + pausa > fin:
            return 0 if buenas else 1
        time.sleep(pausa)


if __name__ == "__main__":
    sys.exit(main())
