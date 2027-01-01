"""Deja en la imagen del radar solo los ecos de color, sin fondo ni anillos grises."""
import io

from PIL import Image, ImageChops


def limpiar(png):
    imagen = Image.open(io.BytesIO(png)).convert("RGBA")
    if min(imagen.size) < 100:
        raise ValueError("la imagen del radar es demasiado pequeña")
    r, g, b, alfa = imagen.split()
    mayor = ImageChops.lighter(ImageChops.lighter(r, g), b)
    menor = ImageChops.darker(ImageChops.darker(r, g), b)
    # Un gris tiene los tres canales casi iguales; un eco, no.
    color = ImageChops.subtract(mayor, menor).point(lambda v: 255 if v > 45 else 0)
    visible = alfa.point(lambda v: 255 if v > 20 else 0)
    imagen.putalpha(ImageChops.darker(color, visible))
    salida = io.BytesIO()
    imagen.save(salida, "PNG", optimize=True)
    return salida.getvalue()
