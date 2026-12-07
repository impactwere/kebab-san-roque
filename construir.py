"""Construye la web desde ficha.json: estampa en index.html la lista de tacos, la carta y el horario,
y escribe ficha.js (los mismos datos para el asistente). Si cambia un precio: editar ficha.json y `python construir.py`."""
import html
import json
import re
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).parent
F = json.loads((AQUI / "ficha.json").read_text(encoding="utf-8"))
e = html.escape


def euros(x: float) -> str:
    return f"{x:.2f}".replace(".", ",") + " €"


def medidas(ruta: str) -> tuple[int, int]:
    with Image.open(AQUI / "img" / ruta) as im:
        return im.size


def plato(p: dict) -> str:
    foto = giro = ""
    if p.get("render"):
        ruta = f'3d/{p["render"]}.webp'
        w, h = medidas(ruta)
        con_giro = p.get("giro") and (AQUI / "img" / "3d" / f'giro-{p["render"]}.webp').exists()
        giro = f' data-giro="img/3d/giro-{p["render"]}.webp"' if con_giro else ""
        foto = (f'<div class="plato-foto"{giro}><img src="img/{ruta}" alt="{e(p["nombre"])}" width="{w}" height="{h}" loading="lazy" decoding="async"></div>')
    elif p.get("foto"):
        w, h = medidas(f'{p["foto"]}.webp')
        foto = f'<div class="plato-foto"><img src="img/{p["foto"]}.webp" alt="{e(p["nombre"])}" width="{w}" height="{h}" loading="lazy"></div>'
    var = "".join(f'<small>{e(v["nombre"])} {euros(v["precio"])}</small>' for v in p.get("variantes", []) if v["nombre"] == "con queso")
    lleva = f'<p>{e(p["lleva"])}</p>' if p.get("lleva") else ""
    return (f'<article class="plato{" con-giro" if giro else ""}" id="p-{p["id"]}">{foto}<div class="plato-txt"><h4>{e(p["nombre"])}</h4>{lleva}</div>'
            f'<span class="pr">{euros(p["precio"])}{var}</span></article>')


def carta() -> str:
    partes = []
    for s in F["secciones"]:
        if s["id"] == "tacos":
            continue  # los tacos tienen su sección propia (#taco)
        partes.append(f'<div class="bloque" id="b-{s["id"]}"><div class="bloque-cab"><h3>{e(s["titulo"])}</h3><p>{e(s["nota"])}</p></div>'
                      f'<div class="platos">{"".join(plato(p) for p in s["platos"])}</div></div>')
    extras = "".join(f'<div class="extra" id="p-{x["id"]}"><span>{e(x["nombre"])}</span><span class="pr">+{euros(x["precio"])}</span></div>' for x in F["extras"])
    partes.append(f'<div class="bloque" id="b-extras"><div class="bloque-cab"><h3>Extras</h3><p>Para cualquier taco, durum o menú.</p></div>'
                  f'<div class="extras">{extras}</div><p class="salsa"><span aria-hidden="true">🥫</span>{e(F["salsa"])}</p></div>')
    return "\n".join(partes)


def tacos() -> str:
    s = next(x for x in F["secciones"] if x["id"] == "tacos")
    return "".join(f'<div class="fila" id="p-{p["id"]}"><span>{e(p["nombre"])}</span><span class="puntos" aria-hidden="true"></span><span class="pr">{euros(p["precio"])}</span></div>' for p in s["platos"])


def horario() -> str:
    filas = "".join(f'<tr data-dia="{i}"><td>{e(d["dia"])}</td><td>{d["abre"]} – {d["cierra"]}</td></tr>' for i, d in enumerate(F["horario"]))
    return f'<table><caption class="sr">Horario de apertura</caption><tbody>{filas}</tbody></table>'


def estampa(txt: str, marca: str, contenido: str) -> str:
    patron = re.compile(rf"(<!-- {marca}:inicio -->)[\s\S]*?(<!-- {marca}:fin -->)")
    assert len(patron.findall(txt)) == 1, marca
    return patron.sub(lambda m: f"{m.group(1)}\n{contenido}\n{m.group(2)}", txt)


pagina = (AQUI / "index.html").read_text(encoding="utf-8")
for marca, contenido in (("tacos", tacos()), ("carta", carta()), ("horario", horario())):
    pagina = estampa(pagina, marca, contenido)
# animaciones escritas a mano (ofertas, taco): data-giro solo si la hoja existe; si no, data-giro-falta (se recupera al renderizarla)
pagina = re.sub(r'data-giro(?:-falta)?="(img/3d/[^"]+)"',
                lambda m: f'data-giro{"" if (AQUI / m.group(1)).exists() else "-falta"}="{m.group(1)}"', pagina)
(AQUI / "index.html").write_text(pagina, encoding="utf-8")

publica = {k: v for k, v in F.items() if not k.startswith("_") and k != "porConfirmar"}
(AQUI / "ficha.js").write_text("// Generado por construir.py desde ficha.json: no editar a mano.\nwindow.FICHA = "
                               + json.dumps(publica, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")

print("Web construida:", sum(len(s["platos"]) for s in F["secciones"]), "platos")

# imagen para compartir el enlace (WhatsApp, redes): python construir.py --compartir
import sys
if "--compartir" in sys.argv:
    from PIL import ImageDraw, ImageFilter, ImageFont
    lienzo = Image.new("RGB", (1200, 630), (20, 13, 11))
    halo = Image.new("L", (1200, 630), 0)
    ImageDraw.Draw(halo).ellipse((560, 20, 1180, 700), fill=170)
    lienzo.paste(Image.new("RGB", (1200, 630), (255, 107, 26)), (0, 0), halo.filter(ImageFilter.GaussianBlur(110)))
    def pega(nombre, alto, xy):
        im = Image.open(AQUI / "img" / "3d" / f"{nombre}.webp").convert("RGBA")
        im = im.resize((round(im.width * alto / im.height), alto), Image.LANCZOS)
        lienzo.paste(im, xy, im)
    pega("espada-foto", 600, (820, 30))
    pega("fritas", 250, (1010, 380))
    pega("taco", 420, (560, 250))
    d = ImageDraw.Draw(lienzo)
    def fuente(n, t):
        for f in (n, "C:/Windows/Fonts/impact.ttf"):
            try:
                return ImageFont.truetype(f, t)
            except OSError:
                pass
        return ImageFont.load_default()
    titulo = fuente("C:/Windows/Fonts/impact.ttf", 92)
    d.text((64, 110), "TACOS FRANCESES", font=titulo, fill=(255, 255, 255))
    d.text((64, 210), "Y KEBAB", font=titulo, fill=(255, 140, 50))
    d.text((66, 330), "Calle San Roque, 1 · Guadalajara", font=fuente("C:/Windows/Fonts/segoeuib.ttf", 34), fill=(243, 169, 176))
    d.rounded_rectangle((64, 410, 380, 486), 38, fill=(211, 32, 46))
    d.text((92, 424), "Desde 8,90 €", font=fuente("C:/Windows/Fonts/segoeuib.ttf", 38), fill=(255, 255, 255))
    lienzo.save(AQUI / "img" / "compartir.jpg", quality=86)
    print("img/compartir.jpg")
