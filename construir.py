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


def medidas(foto: str) -> tuple[int, int]:
    with Image.open(AQUI / "img" / f"{foto}.webp") as im:
        return im.size


def plato(p: dict) -> str:
    foto = ""
    if p.get("foto"):
        w, h = medidas(p["foto"])
        foto = f'<div class="plato-foto"><img src="img/{p["foto"]}.webp" alt="{e(p["nombre"])}" width="{w}" height="{h}" loading="lazy"></div>'
    var = "".join(f'<small>{e(v["nombre"])} {euros(v["precio"])}</small>' for v in p.get("variantes", []) if v["nombre"] == "con queso")
    lleva = f'<p>{e(p["lleva"])}</p>' if p.get("lleva") else ""
    return (f'<article class="plato" id="p-{p["id"]}">{foto}<div><h4>{e(p["nombre"])}</h4>{lleva}'
            f'<span class="pr">{euros(p["precio"])}{var}</span></div></article>')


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
(AQUI / "index.html").write_text(pagina, encoding="utf-8")

publica = {k: v for k, v in F.items() if not k.startswith("_") and k != "porConfirmar"}
(AQUI / "ficha.js").write_text("// Generado por construir.py desde ficha.json: no editar a mano.\nwindow.FICHA = "
                               + json.dumps(publica, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")

# imagen para compartir el enlace (WhatsApp, redes): la espada y el taco sobre la brasa
if not (AQUI / "img" / "compartir.jpg").exists():
    from PIL import ImageDraw, ImageFilter
    lienzo = Image.new("RGB", (1200, 630), (20, 13, 11))
    halo = Image.new("L", (1200, 630), 0)
    ImageDraw.Draw(halo).ellipse((620, 40, 1160, 640), fill=150)
    lienzo.paste(Image.new("RGB", (1200, 630), (255, 107, 26)), (0, 0), halo.filter(ImageFilter.GaussianBlur(90)))
    esp = Image.open(AQUI / "img" / "espada-sin-fondo.webp").convert("RGBA")
    esp = esp.resize((round(esp.width * 600 / esp.height), 600))
    lienzo.paste(esp, (820, 30), esp)
    tac = Image.open(AQUI / "img" / "tacos-cartel-sin-fondo.webp").convert("RGBA").rotate(8, expand=True, resample=Image.BICUBIC)
    tac = tac.resize((round(tac.width * 380 / tac.height), 380))
    lienzo.paste(tac, (560, 230), tac)
    lienzo.save(AQUI / "img" / "compartir.jpg", quality=86)
print("Web construida:", sum(len(s["platos"]) for s in F["secciones"]), "platos")
