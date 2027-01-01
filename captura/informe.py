"""Mide la fase 0: qué tan completas fueron las capturas. Uso: python captura/informe.py datos [desde, p. ej. 2026-12-31T23:00]"""
import csv
import sys
from datetime import datetime, timedelta
from pathlib import Path

PASO_MIN = 5


def informe(carpeta, desde=None):
    filas = []
    for ruta in sorted(Path(carpeta).glob("historico/*/registro.csv")):
        with ruta.open(encoding="utf-8") as f:
            filas += list(csv.DictReader(f))
    if desde:
        filas = [f for f in filas if f["captura"] >= desde]
    if not filas:
        return "Todavía no hay capturas."
    horas = sorted(datetime.fromisoformat(f["captura"]) for f in filas)
    periodo = (horas[-1] - horas[0]).total_seconds() / 60
    esperadas = int(periodo // PASO_MIN) + 1
    # Se cuentan intervalos de 5 min cubiertos, para que dos capturas seguidas no tapen un hueco.
    def cubiertos(campo):
        return len({int((datetime.fromisoformat(f["captura"]) - horas[0]).total_seconds() // (PASO_MIN * 60))
                    for f in filas if f[campo] == "1"})
    radares = {f"{r.parent.parent.name} {r.stem}" for r in Path(carpeta).glob("historico/*/radar/*.png")}
    if desde:
        radares = {r for r in radares if r >= desde[:16].replace("T", " ").replace(":", "")}
    hueco = max((b - a for a, b in zip(horas, horas[1:])), default=timedelta())
    linea = lambda n: f"{n} de {esperadas} ({min(100, 100 * n / esperadas):.1f} %)"
    return "\n".join([
        f"Periodo: {horas[0]:%Y-%m-%d %H:%M} a {horas[-1]:%Y-%m-%d %H:%M}",
        f"Pluviómetros: {linea(cubiertos('pluvios_ok'))}",
        f"Radar, consultas: {linea(cubiertos('radar_ok'))}",
        f"Radar, imágenes distintas: {len(radares)}",
        f"Hueco más largo: {hueco.total_seconds() / 60:.0f} min",
        "Meta para pasar de fase: 95 % en pluviómetros durante 7 días.",
    ])


if __name__ == "__main__":
    print(informe(sys.argv[1] if len(sys.argv) > 1 else "datos", sys.argv[2] if len(sys.argv) > 2 else None))
