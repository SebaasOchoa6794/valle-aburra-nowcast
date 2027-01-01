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
    esperadas = round((horas[-1] - horas[0]).total_seconds() / 60 / PASO_MIN) + 1

    def fuente(campo):
        """Lecturas perdidas y hueco más largo. Cuenta lo que falta entre dos lecturas buenas,
        para que unos segundos de retraso no parezcan una pérdida ni dos seguidas tapen un hueco."""
        buenas = [datetime.fromisoformat(f["captura"]) for f in filas if f[campo] == "1"]
        if not buenas:
            return f"0 de {esperadas} (0.0 %)"
        buenas = sorted(buenas)
        perdidas = sum(max(0, round((b - a).total_seconds() / 60 / PASO_MIN) - 1) for a, b in zip(buenas, buenas[1:]))
        # Lo que falta antes de la primera lectura buena y después de la última.
        perdidas += sum(round(d.total_seconds() / 60 / PASO_MIN) for d in (buenas[0] - horas[0], horas[-1] - buenas[-1]))
        n = esperadas - perdidas
        hueco, inicio = max(((b - a, a) for a, b in zip(buenas, buenas[1:])), default=(timedelta(), buenas[0]))
        return (f"{n} de {esperadas} ({100 * n / esperadas:.1f} %), hueco más largo: "
                f"{hueco.total_seconds() / 60:.0f} min desde {inicio:%Y-%m-%d %H:%M}")
    radares = {f"{r.parent.parent.name} {r.stem}" for r in Path(carpeta).glob("historico/*/radar/*.png")}
    if desde:
        radares = {r for r in radares if r >= desde[:16].replace("T", " ").replace(":", "")}
    return "\n".join([
        f"Periodo: {horas[0]:%Y-%m-%d %H:%M} a {horas[-1]:%Y-%m-%d %H:%M}",
        f"Pluviómetros: {fuente('pluvios_ok')}",
        f"Radar, consultas: {fuente('radar_ok')}",
        f"Radar, imágenes distintas: {len(radares)}",
        "Meta para pasar de fase: 95 % en pluviómetros durante 7 días.",
    ])


if __name__ == "__main__":
    print(informe(sys.argv[1] if len(sys.argv) > 1 else "datos", sys.argv[2] if len(sys.argv) > 2 else None))
