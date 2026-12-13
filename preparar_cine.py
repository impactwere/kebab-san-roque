"""Prepara las imágenes de la portada cinematográfica y del escaparate de tacos.

    python preparar_cine.py            # planos de la portada + recortes de los tacos
    python preparar_cine.py planos     # solo los planos
    python preparar_cine.py recortes   # solo los recortes (rembg, tarda ~1 min)
    python preparar_cine.py ingredientes  # piezas sueltas que flotan (rembg con SAM: un punto dentro de cada pieza)

- Planos (img/cine/): las fotos originales de ../Imágenes/fotos-chatgpt a pantalla completa, en WebP,
  sin versión pequeña: en el móvil vertical las fotos apaisadas se recortan y una pequeña se vería borrosa.
- Recortes (img/recortes/<id del plato>.webp): el plato sin fondo (rembg, modelo isnet-general-use), recortado a su
  caja, en WebP con transparencia. El escaparate busca img/recortes/<id>.webp; si no existe usa la foto normal.

- Ingredientes (img/ingredientes/<nombre>.webp): UNA pieza de una foto (una patata, un nugget…) recortada con SAM a partir
  de un punto dentro de ella. Si sale cortada o con trozos de otra, se mueve el punto.

Para usarlo como plantilla en otro restaurante: cambia PLANOS y RECORTES (nombre de la foto → nombre de salida).
"""
import os
import sys

from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
ORIGEN = os.path.join(AQUI, "..", "Imágenes", "fotos-chatgpt")

# foto original → nombre del plano (en el orden de los capítulos de la portada)
PLANOS = {
    "asador.jpg": "asador",
    "taco-frances-corte.jpg": "relleno",
    "taco-kebab.jpg": "plancha",
    "portada.jpg": "taco",
}
# foto original → id del plato en ficha.json
RECORTES = {
    "taco-kebab.jpg": "taco-kebab",
    "taco-picada.jpg": "taco-picada",
    "taco-salchicha.jpg": "taco-salchicha",
    "taco-nuggets.jpg": "taco-nuggets",
    "taco-pollo.jpg": "taco-pollo",
    "taco-atun.jpg": "taco-atun",
}
# (foto original, nombre, punto x,y dentro de UNA pieza, en píxeles de la foto original)
INGREDIENTES = [
    ("patatas-fritas.jpg", "patata", (552, 200)),
    ("patatas-bravas.jpg", "brava", (953, 677)),
    ("falafel.jpg", "falafel", (476, 752)),
    ("nuggets.jpg", "nugget", (451, 752)),
    ("nuggets.jpg", "nugget-medio", (903, 828)),
    ("jalapenos.jpg", "jalapeno", (752, 803)),
]


def guardar(im, ruta, lado, calidad):
    im = im.copy()
    im.thumbnail((lado, lado), Image.LANCZOS)
    im.save(ruta, "WEBP", quality=calidad, method=6)
    print(f"  {os.path.relpath(ruta, AQUI)}  {im.size[0]}x{im.size[1]}  {os.path.getsize(ruta) // 1024} KB")


def planos():
    dst = os.path.join(AQUI, "img", "cine")
    os.makedirs(dst, exist_ok=True)
    for foto, nombre in PLANOS.items():
        im = Image.open(os.path.join(ORIGEN, foto)).convert("RGB")
        guardar(im, os.path.join(dst, f"{nombre}.webp"), 1600, 74)


def recortes():
    from rembg import new_session, remove

    dst = os.path.join(AQUI, "img", "recortes")
    os.makedirs(dst, exist_ok=True)
    ses = new_session("isnet-general-use")
    for foto, plato in RECORTES.items():
        im = Image.open(os.path.join(ORIGEN, foto)).convert("RGB")
        out = remove(im, session=ses)
        # quita el polvo de alfa casi transparente (halos) antes de recortar a la caja
        a = out.getchannel("A").point(lambda v: 0 if v < 24 else v)
        out.putalpha(a)
        out = out.crop(a.getbbox())
        guardar(out, os.path.join(dst, f"{plato}.webp"), 820, 80)


def ingredientes():
    from rembg import new_session, remove

    dst = os.path.join(AQUI, "img", "ingredientes")
    os.makedirs(dst, exist_ok=True)
    ses = new_session("sam")
    for foto, nombre, (x, y) in INGREDIENTES:
        im = Image.open(os.path.join(ORIGEN, foto)).convert("RGB")
        out = remove(im, session=ses, sam_prompt=[{"type": "point", "data": [x, y], "label": 1}])
        a = out.getchannel("A").point(lambda v: 0 if v < 24 else v)
        out.putalpha(a)
        out = out.crop(a.getbbox())
        guardar(out, os.path.join(dst, f"{nombre}.webp"), 420, 82)


# clips de IA (Dreamina, de ../Vídeos/clips-ia) → vídeos de fondo de cada capítulo: sin audio, bucle sin salto (los
# últimos 0,8 s se funden con el principio). Ordenador: 1280×720. Móvil: recorte vertical 4:5 a todo el alto, sin reducir (más
# nítido en una pantalla en vertical que un 16:9 pequeño ampliado); el número es dónde centrar el recorte (0 izq., 1 der.).
CLIPS = {"1-asador.mp4": ("asador", 0.42), "2-relleno.mp4": ("relleno", 0.55), "3-plancha.mp4": ("plancha", 0.5), "4-taco.mp4": ("taco", 0.62)}
FUNDIDO = 0.8


def videos():
    import subprocess
    org = os.path.join(AQUI, "..", "Vídeos", "clips-ia")
    dst = os.path.join(AQUI, "img", "cine", "video")
    os.makedirs(dst, exist_ok=True)
    for clip, (nombre, centro) in CLIPS.items():
        src = os.path.join(org, clip)
        dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]))
        largo = dur - FUNDIDO
        for escala, crf, suf in (("scale=1280:-2:flags=lanczos", 27, ""), (f"crop=trunc(ih*0.8/2)*2:ih:(iw-ow)*{centro}:0", 26, "-movil")):
            ruta = os.path.join(dst, f"{nombre}{suf}.mp4")
            filtro = (f"[0:v]split[a][b];[a]trim={FUNDIDO}:{dur},setpts=PTS-STARTPTS[x];[b]trim=0:{FUNDIDO},setpts=PTS-STARTPTS[y];"
                      f"[x][y]xfade=transition=fade:duration={FUNDIDO}:offset={largo - FUNDIDO:.3f},"
                      f"{escala},fps=30,format=yuv420p[v]")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-filter_complex", filtro, "-map", "[v]", "-an",
                            "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-profile:v", "high", "-movflags", "+faststart",
                            ruta], check=True)
            print(f"  {os.path.relpath(ruta, AQUI)}  {os.path.getsize(ruta) // 1024} KB")


if __name__ == "__main__":
    que = sys.argv[1] if len(sys.argv) > 1 else "todo"
    if que in ("todo", "planos"):
        planos()
    if que in ("todo", "recortes"):
        recortes()
    if que in ("todo", "ingredientes"):
        ingredientes()
    if que in ("todo", "videos"):
        videos()
