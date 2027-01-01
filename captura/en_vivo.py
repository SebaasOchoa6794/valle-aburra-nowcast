"""Lee los pluviómetros cada 2 minutos y los publica en la rama "vivo".

La rama tiene una sola versión, que se reemplaza en cada lectura: no acumula historia.
Uso: python captura/en_vivo.py --carpeta vivo --minutos 13
"""
import argparse
import json
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import calidad  # noqa: E402
import capturar  # noqa: E402
import config as c  # noqa: E402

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


def publicar(carpeta, datos):
    capturar.escribir(carpeta / "pluvios.json", json.dumps(datos, ensure_ascii=False, separators=(",", ":")).encode())
    git = ["git", "-C", str(carpeta)]
    subprocess.run([*git, "add", "pluvios.json"], check=True, timeout=30)
    arbol = subprocess.run([*git, "write-tree"], check=True, capture_output=True, text=True, timeout=30).stdout.strip()
    version = subprocess.run([*git, "commit-tree", arbol, "-m", "Lectura en vivo"], check=True, capture_output=True, text=True, timeout=30).stdout.strip()
    subprocess.run([*git, "push", "-qf", "origin", f"{version}:refs/heads/vivo"], check=True, timeout=60)


def main():
    o = argparse.ArgumentParser()
    o.add_argument("--carpeta", type=Path, required=True)
    o.add_argument("--minutos", type=float, default=13)
    o = o.parse_args()
    fin, anterior, buenas = time.time() + o.minutos * 60, None, 0
    while True:
        try:
            datos = leer(datetime.now(calidad.BOGOTA))
            if datos["pluvios"]["hora"] != anterior:
                publicar(o.carpeta, datos)
                anterior = datos["pluvios"]["hora"]
            buenas += 1
            print(datos["leido"], anterior, flush=True)
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            print(f"lectura fallida: {error}", file=sys.stderr, flush=True)
        pausa = espera(time.time())
        if time.time() + pausa > fin:
            return 0 if buenas else 1
        time.sleep(pausa)


if __name__ == "__main__":
    sys.exit(main())
