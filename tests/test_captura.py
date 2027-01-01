import gzip
import io
import json
import sys
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(RAIZ / "captura"), str(RAIZ / "herramientas")]
import calidad  # noqa: E402
import capturar  # noqa: E402
import ejemplo  # noqa: E402
import en_vivo  # noqa: E402
import filtro  # noqa: E402
import informe  # noqa: E402
import radar  # noqa: E402

AHORA = datetime(2026, 12, 31, 21, 30, tzinfo=calidad.BOGOTA)


class Calidad(unittest.TestCase):
    def test_convierte_acumulado_y_recorta(self):
        est, hora = calidad.leer_estaciones(ejemplo.geojson(AHORA, lambda a, b: 2.5), AHORA)
        self.assertTrue(all(e["mmh"] == 10.0 for e in est))
        self.assertNotIn("Samana", {e["municipio"] for e in est})
        self.assertIn("Barbosa", {e["municipio"] for e in est})
        self.assertEqual(hora, AHORA)

    def test_rechaza_respuestas_malas(self):
        pocos = ejemplo.geojson(AHORA, lambda a, b: 0)
        pocos["features"] = pocos["features"][:10]
        futuro = ejemplo.geojson(AHORA + timedelta(hours=1), lambda a, b: 0)
        for malo in ({}, [], {"features": None}, pocos, futuro):
            with self.assertRaises(calidad.DatosInvalidos):
                calidad.leer_estaciones(malo, AHORA)

    def test_valor_imposible_no_es_cero(self):
        datos = ejemplo.geojson(AHORA, lambda a, b: 0)
        for i, v in enumerate((-1, 900, None, "x")):
            datos["features"][i]["properties"]["acumulado_15min"] = v
        est, _ = calidad.leer_estaciones(datos, AHORA)
        self.assertTrue(all(e["mm15"] is None and e["estado"] == "sin_dato" for e in est[:4]))

    def test_cero_rodeado_de_lluvia_es_dudoso(self):
        datos = ejemplo.geojson(AHORA, lambda a, b: 5)
        f = next(x for x in datos["features"] if x["properties"]["nombre"] == "CEFA")
        f["properties"].update(acumulado_15min=0.0, flag_precipitacion="no")
        est, _ = calidad.leer_estaciones(datos, AHORA)
        self.assertEqual([e["nombre"] for e in est if e["estado"] == "dudosa"], ["CEFA"])

    def test_clases(self):
        casos = {None: "sin_medicion", 0: "seca", 1: "leve", 2.5: "moderada", 10: "fuerte", 50: "muy_fuerte"}
        for valor, esperado in casos.items():
            self.assertEqual(calidad.clase(valor), esperado)
        self.assertEqual(calidad.clase(0, llueve=True), "leve")


class Ciclo(unittest.TestCase):
    def test_guarda_todo_y_ordena_zonas(self):
        with tempfile.TemporaryDirectory() as t:
            r = ejemplo.crear(Path(t), AHORA)
            self.assertEqual(r["errores"], {})
            valores = [z["max_mmh"] or 0 for z in r["pluvios"]["zonas"]]
            self.assertEqual(valores, sorted(valores, reverse=True))
            self.assertEqual(len(r["pluvios"]["zonas"]), 30)
            for q in r["radar"]["cuadros"]:
                self.assertTrue((Path(t) / q["archivo"]).exists())
            csv = next(Path(t).glob("historico/*/pluvios/*.gz"))
            self.assertIn(b"codigo,mm15", gzip.decompress(csv.read_bytes()))
            self.assertEqual(list(Path(t).rglob("*.tmp")), [])

    def test_fuente_caida_conserva_lo_anterior(self):
        def caida(url):
            raise OSError("sin conexión")
        with tempfile.TemporaryDirectory() as t:
            bueno = ejemplo.crear(Path(t), AHORA)
            malo = capturar.ciclo(Path(t), AHORA + timedelta(minutes=5), caida)
            self.assertEqual(malo["pluvios"], bueno["pluvios"])
            self.assertEqual(set(malo["errores"]), {"pluvios", "radar"})

    def test_radar_de_otro_servidor_se_rechaza(self):
        lista = {"north": 7, "south": 5, "east": -74, "west": -76,
                 "urls": [{"time": "2026-12-31 21:28", "image": "https://otro.example/a.png"}]}
        with tempfile.TemporaryDirectory() as t, self.assertRaises(calidad.DatosInvalidos):
            capturar.capturar_radar(Path(t), AHORA, lambda u: json.dumps(lista).encode())

    def test_informe_detecta_huecos(self):
        with tempfile.TemporaryDirectory() as t:
            for m in (0, 5, 10, 30):
                ejemplo.crear(Path(t), AHORA + timedelta(minutes=m))
            texto = informe.informe(t)
            self.assertIn("4 de 7 (57.1 %)", texto)
            self.assertIn("Hueco más largo: 20 min", texto)


LIMITES = {"north": 6.5, "south": 6.0, "east": -75.3, "west": -75.8}


def cuadro(*bloques, color=(30, 180, 30)):
    a = np.zeros((110, 110, 4), np.uint8)
    for y, x in bloques:
        a[y:y + 5, x:x + 5] = (*color, 255)
    return a


def estacion(y, x, llueve, estado="ok"):
    lat, lon = filtro.coordenadas((110, 110), LIMITES)
    return {"lat": lat[y], "lon": lon[x], "llueve": llueve, "estado": estado}


class Filtro(unittest.TestCase):
    FIJO, NUEVO = (50, 50), (55, 50)

    def clase(self, actual, historia, estaciones, lugar):
        return filtro.clasificar(actual, historia, estaciones, LIMITES)[lugar[0] + 2, lugar[1] + 2]

    def test_mancha_fija_con_suelo_seco_se_oculta(self):
        a = cuadro(self.FIJO)
        self.assertEqual(self.clase(a, [a] * 10, [estacion(52, 52, False)], self.FIJO), filtro.OCULTO)

    def test_lluvia_en_el_suelo_confirma_aunque_sea_fija(self):
        a = cuadro(self.FIJO)
        e = [estacion(52, 52, True), estacion(53, 53, False)]
        self.assertEqual(self.clase(a, [a] * 10, e, self.FIJO), filtro.CONFIRMADO)

    def test_eco_que_aparece_es_posible(self):
        a = cuadro(self.FIJO, self.NUEVO)
        h = [cuadro(self.FIJO)] * 9 + [a]
        e = [estacion(52, 52, False)]
        self.assertEqual(self.clase(a, h, e, self.NUEVO), filtro.POSIBLE)
        self.assertEqual(self.clase(a, h, e, self.FIJO), filtro.OCULTO)

    def test_eco_fuerte_nunca_se_oculta(self):
        a = cuadro(self.FIJO, color=(230, 40, 20))
        self.assertEqual(self.clase(a, [a] * 10, [estacion(52, 52, False)], self.FIJO), filtro.POSIBLE)

    def test_sin_estacion_util_queda_sin_confirmar(self):
        a = cuadro(self.FIJO)
        for e in ([], [estacion(5, 5, False)], [estacion(52, 52, False, "dudosa")]):
            self.assertEqual(self.clase(a, [a] * 10, e, self.FIJO), filtro.SIN_CONFIRMAR)

    def test_con_poca_historia_no_se_oculta(self):
        a = cuadro(self.FIJO)
        self.assertEqual(self.clase(a, [a] * 2, [estacion(52, 52, False)], self.FIJO), filtro.SIN_CONFIRMAR)

    def test_original_intacto_y_filtrado_publicado(self):
        with tempfile.TemporaryDirectory() as t:
            r = ejemplo.crear(Path(t), AHORA)["radar"]
            self.assertTrue((Path(t) / r["cuadros"][-1]["archivo"]).exists())
            self.assertTrue((Path(t) / r["filtrado"]["archivo"]).exists())
            self.assertGreater(r["filtrado"]["pixeles"]["confirmado"], 0)


class Radar(unittest.TestCase):
    def test_quita_gris_y_deja_color(self):
        im = Image.new("RGBA", (200, 200), (128, 128, 128, 120))
        im.putpixel((50, 50), (220, 60, 50, 255))
        b = io.BytesIO()
        im.save(b, "PNG")
        r = Image.open(io.BytesIO(radar.limpiar(b.getvalue())))
        self.assertEqual(r.getpixel((50, 50))[3], 255)
        self.assertEqual(r.getpixel((10, 10))[3], 0)


class EnVivo(unittest.TestCase):
    def test_da_lo_mismo_que_la_captura(self):
        crudo = json.dumps(ejemplo.geojson(AHORA, ejemplo.tormenta)).encode()
        vivo = en_vivo.leer(AHORA, lambda url: crudo)["pluvios"]
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(vivo, capturar.capturar_pluvios(Path(d), AHORA, lambda url: crudo))

    def test_espera_al_minuto_par(self):
        for ahora in (0, 49, 50, 51, 119, 120, 1234567):
            pausa = en_vivo.espera(ahora)
            self.assertTrue(0 < pausa <= 120)
            self.assertEqual((ahora + pausa) % 120, 50)

    def test_publica_una_sola_version(self):
        import subprocess
        with tempfile.TemporaryDirectory() as d:
            remoto, local = Path(d) / "r.git", Path(d) / "l"
            subprocess.run(["git", "init", "-q", "--bare", str(remoto)], check=True)
            subprocess.run(["git", "clone", "-q", str(remoto), str(local)], check=True, capture_output=True)
            for k, v in (("user.name", "x"), ("user.email", "x@x")):
                subprocess.run(["git", "-C", str(local), "config", k, v], check=True)
            for n in (1, 2, 3):
                en_vivo.publicar(local, {"n": n})
            ver = lambda *a: subprocess.run(["git", "-C", str(remoto), *a], check=True, capture_output=True, text=True).stdout.strip()
            self.assertEqual(ver("rev-list", "--count", "vivo"), "1")
            self.assertEqual(ver("show", "vivo:pluvios.json"), '{"n":3}')

if __name__ == "__main__":
    unittest.main()
