"""Fotos de la carta (hechas con ChatGPT a partir de `Encargo imágenes ChatGPT.md`) → img/fotos/<n>.webp optimizadas.
   python preparar_fotos.py      (lee ../Imágenes/fotos-chatgpt/*.jpg)"""
from pathlib import Path
from PIL import Image

AQUI = Path(__file__).parent
ORIGEN = AQUI.parent / "Imágenes" / "fotos-chatgpt"
DESTINO = AQUI / "img" / "fotos"
DESTINO.mkdir(parents=True, exist_ok=True)
ANCHO = {"portada": 1800, "taco-frances-corte": 1200, "asador": 600}   # el resto, cuadradas a 720

for f in sorted(ORIGEN.glob("*.jpg")):
    n = f.stem
    im = Image.open(f).convert("RGB")
    if n == "compartir":
        continue   # la imagen para compartir la hace `python construir.py --compartir` (foto + texto)
    w = ANCHO.get(n, 720)
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    ruta = DESTINO / f"{n}.webp"
    im.save(ruta, "WEBP", quality=80 if n != "portada" else 78, method=6)
    print(ruta.name, im.size, ruta.stat().st_size // 1024, "KB")
    if n == "portada":   # versión para el móvil (srcset)
        m = Image.open(f).convert("RGB"); m = m.resize((900, round(m.height * 900 / m.width)), Image.LANCZOS)
        m.save(DESTINO / "portada-900.webp", "WEBP", quality=78, method=6)
