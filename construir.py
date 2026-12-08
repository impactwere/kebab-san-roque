"""Construye la web desde ficha.json: estampa en index.html la lista de tacos, la carta y el horario,
y escribe ficha.js (los mismos datos para el asistente). Si cambia un precio: editar ficha.json y `python construir.py`."""
import html
import json
import re
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).parent
CARTA_PANEL = ("secciones", "extras", "etiquetas", "horario")  # lo que el dueño cambia desde el panel de gestión


def bajar_del_panel() -> None:
    """python construir.py --bajar: copia en ficha.json la carta que el dueño ha guardado en el panel (Supabase),
    para que la versión estática de la web (la que se ve si el servidor no responde) quede igual."""
    import urllib.request
    con = (AQUI / "conexion.js").read_text(encoding="utf-8")
    url = re.search(r"url:\s*'([^']*)'", con).group(1)
    clave = re.search(r"clave:\s*'([^']*)'", con).group(1)
    if not url:
        raise SystemExit("conexion.js no tiene la dirección de Supabase")
    pet = urllib.request.Request(f"{url}/rest/v1/carta?id=eq.1&select=datos,actualizado",
                                 headers={"apikey": clave, "Authorization": f"Bearer {clave}"})
    filas = json.loads(urllib.request.urlopen(pet, timeout=20).read())
    if not filas:
        raise SystemExit("El panel aún no tiene carta guardada")
    ficha = json.loads((AQUI / "ficha.json").read_text(encoding="utf-8"))
    for k in CARTA_PANEL:
        if k in filas[0]["datos"]:
            ficha[k] = filas[0]["datos"][k]
    (AQUI / "ficha.json").write_text(json.dumps(ficha, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Carta bajada del panel (guardada el {filas[0]['actualizado'][:16]})")


import sys
if "--bajar" in sys.argv:
    bajar_del_panel()
F = json.loads((AQUI / "ficha.json").read_text(encoding="utf-8"))
for _s in F["secciones"]:  # los platos ocultos desde el panel (agotados, de temporada) no salen en la web
    _s["platos"] = [x for x in _s["platos"] if not x.get("oculto")]
e = html.escape


def euros(x: float) -> str:
    return f"{x:.2f}".replace(".", ",") + " €"


def foto_src(f: str) -> str:
    """Las fotos de la web están en img/; las que sube el dueño desde el panel son una dirección https completa."""
    return f if f.startswith("https://") else f"img/{f}.webp"


def precio_html(p: dict) -> str:
    antes = p.get("precioAntes")
    return (f'<s class="antes"><span class="sr">Antes </span>{euros(antes)}</s>' if antes and antes > p["precio"] else "") + euros(p["precio"])


def medidas(ruta: str) -> tuple[int, int]:
    with Image.open(AQUI / "img" / ruta) as im:
        return im.size


def ico(nombre: str, clase: str = "ico") -> str:
    return f'<svg class="{clase}" aria-hidden="true"><use href="img/iconos.svg#{nombre}"/></svg>'


def etiquetas(p: dict) -> str:
    et = [F["etiquetas"][x] | {"id": x} for x in p.get("etiquetas", [])]
    return "".join(f'<span class="etq etq-{x["id"]}">{ico("et-" + x["ico"])}{e(x["txt"])}</span>' for x in et)


def hueco_asistente() -> str:
    """Tarjeta que cierra la rejilla de menús: invita a preguntar al asistente cuál elegir."""
    return ('<div class="plato-asis"><span class="plato-asis-ico">' + ico("in-chat") + '</span>'
            '<h4>¿No sabes cuál elegir?</h4><p>El asistente te compara dos menús o te busca algo según lo que quieras gastar.</p>'
            '<button type="button" class="btn" data-asis="¿Qué menú me recomiendas?">Preguntar<span class="solo-pc"> al asistente</span></button></div>')


TONOS = {"oferta": "#e8590c", "picante": "#d92b1f", "sincarne": "#3d8b3d", "estrella": "#e09b00", "nuevo": "#1d8696", "precio": "#2b8a4c",
         "hambre": "#e8590c", "compartir": "#d07a0a"}
TONO_SEC = {"tacos": "#e4572e", "menus": "#c81e2b", "raciones": "#c7780f"}


def tono(p: dict, sec: str) -> str:
    """Color propio de cada plato según su carácter (picante, sin carne, estrella…) o, si no tiene, el de su sección."""
    for et in p.get("etiquetas", []):
        if et in TONOS:
            return TONOS[et]
    return TONO_SEC.get(sec, "#d3202e")


def plato(p: dict) -> str:
    foto = ""
    et_sin_foto = "" if p.get("foto") or not p.get("etiquetas") else f'<div class="etqs">{etiquetas(p)}</div>'
    if p.get("foto"):
        w, h = (p.get("fotoW", 720), p.get("fotoH", 720)) if p["foto"].startswith("https://") else medidas(f'{p["foto"]}.webp')
        p["fotoW"], p["fotoH"] = w, h
        et = etiquetas(p)
        foto = (f'<div class="plato-foto"><img src="{e(foto_src(p["foto"]))}" alt="" width="{w}" height="{h}" loading="lazy" decoding="async">'
                f'{f"<div class=\"etqs\">{et}</div>" if et else ""}<span class="plato-mas" aria-hidden="true">{ico("in-ver")}</span></div>')
    var = "".join(f'<small>{e(v["nombre"])} {euros(v["precio"])}</small>' for v in p.get("variantes", []) if v["nombre"] == "con queso")
    lleva = f'<p>{e(p["lleva"])}</p>' if p.get("lleva") else ""
    estilo = f' style="--tono:{p["tono"]}"' if p.get("tono") else ""
    return (f'<article class="plato" id="p-{e(p["id"])}"{estilo}>{foto}<div class="plato-txt">{et_sin_foto}<h4><span><button type="button" class="abre" data-abre="{e(p["id"])}">{e(p["nombre"])}</button></span></h4>{lleva}</div>'
            f'<span class="pr">{precio_html(p)}{var}</span></article>')


def carta() -> str:
    partes = []
    for s in F["secciones"]:
        if s["id"] == "tacos":
            continue  # los tacos tienen su sección propia (#taco)
        partes.append(f'<div class="bloque" id="b-{s["id"]}"><div class="bloque-cab"><h3>{e(s["titulo"])}</h3><p>{e(s["nota"])}</p></div>'
                      f'<div class="platos">{"".join(plato(p) for p in s["platos"])}{hueco_asistente() if s["id"] == "menus" else ""}</div></div>')
    ex_ico = {"solo-carne": "ex-carne", "extra-carne": "ex-carne", "doble-carne": "ex-doble", "dos-salsas": "ex-salsa"}
    extras = "".join(f'<div class="extra" id="p-{e(x["id"])}"><span>{ico(ex_ico.get(x["id"], "in-mas"))}{e(x["nombre"])}</span><span class="pr">+{euros(x["precio"])}</span></div>' for x in F["extras"])
    partes.append(f'<div class="bloque" id="b-extras"><div class="bloque-cab"><h3>Extras</h3><p>Para cualquier taco, durum o menú.</p></div>'
                  f'<div class="extras">{extras}</div><p class="salsa"><span aria-hidden="true">🥫</span>{e(F["salsa"])}</p></div>')
    return "\n".join(partes)


def tacos() -> str:
    s = next(x for x in F["secciones"] if x["id"] == "tacos")
    filas = []
    for p in s["platos"]:
        et = etiquetas(p)
        img = f'<img src="{e(foto_src(p["foto"]))}" alt="" width="44" height="44" loading="lazy" decoding="async">' if p.get("foto") else ""  # un taco nuevo del panel puede no tener foto
        filas.append(f'<button type="button" class="fila" id="p-{e(p["id"])}" data-abre="{e(p["id"])}">{img}'
                     f'<span class="fila-n">{e(p["nombre"])}{et}</span><span class="puntos" aria-hidden="true"></span><span class="pr">{precio_html(p)}</span></button>')
    return "".join(filas)


def horario() -> str:
    filas = "".join(f'<tr data-dia="{i}"><td>{e(d["dia"])}</td><td>{e(d["abre"])} – {e(d["cierra"])}</td></tr>' for i, d in enumerate(F["horario"]))
    return f'<table><caption class="sr">Horario de apertura</caption><tbody>{filas}</tbody></table>'


def tacos_txt(l: list) -> str:
    if not l:
        return ""
    pr = [x["precio"] for x in l]
    mn, mx = min(pr), max(pr)
    if mn == mx:
        return f"Todos a {euros(mn)}."
    b = [re.sub(r"^taco\s+", "", x["nombre"], flags=re.I) for x in l if x["precio"] == mn]
    quien = f"{', '.join(b[:-1])} o {b[-1]}" if len(b) > 1 else b[0]
    t = f"{quien}. Los demás, a {euros(mx)}." if all(x in (mn, mx) for x in pr) else f"{quien}; los demás, hasta {euros(mx)}."
    return t[0].upper() + t[1:] if re.match(r"de ", t, re.I) else f"Desde {euros(mn)}: {t}"


def sueltos(txt: str) -> str:
    """Precios fuera de la carta (portada, ofertas, pegatina, ventajas), marcados con data-pr / data-desde / data-extra."""
    platos = {p["id"]: p for s in F["secciones"] for p in s["platos"]}
    sec = {s["id"]: s["platos"] for s in F["secciones"]}

    def fmt(x, f):
        s = euros(x)
        return s.replace("\u00a0€", "") if f == "n" else s.replace("\u00a0", "") if f == "e" else s

    def cambia(m):
        etiqueta, tipo, ref = m.group(1).replace(" data-falta", ""), m.group(3), m.group(4)  # se vuelve a decidir en cada construcción
        f = (re.search(r'data-fmt="(\w)"', etiqueta) or [None, None])[1]
        if tipo == "pr" and ref in platos:
            return etiqueta + fmt(platos[ref]["precio"], f) + m.group(6)
        if tipo == "desde" and sec.get(ref):
            return etiqueta + fmt(min(x["precio"] for x in sec[ref]), f) + m.group(6)
        if tipo == "extra":
            x = next((y for y in F["extras"] if y["id"] == ref), None)
            if x:
                return etiqueta + "+" + euros(x["precio"]) + m.group(6)
        # el plato ya no está (borrado u oculto en el panel): la caja que lo anuncia se esconde por CSS (:has([data-falta]))
        return etiqueta[:-1] + " data-falta>" + m.group(5) + m.group(6)
    txt = re.sub(r'(<(\w+)[^>]*?\sdata-(pr|desde|extra)="([^"]+)"[^>]*>)(.*?)(</\2>)', cambia, txt)
    txt = re.sub(r"(<p data-tacos-txt>)(.*?)(</p>)", lambda m: m.group(1) + e(tacos_txt(sec.get("tacos", []))) + m.group(3), txt)
    if sec.get("tacos"):
        txt = re.sub(r'(Tacos franceses desde )[\d,]+\u00a0€', lambda m: m.group(1) + euros(min(x["precio"] for x in sec["tacos"])), txt)
    return txt


def estampa(txt: str, marca: str, contenido: str) -> str:
    patron = re.compile(rf"(<!-- {marca}:inicio -->)[\s\S]*?(<!-- {marca}:fin -->)")
    assert len(patron.findall(txt)) == 1, marca
    return patron.sub(lambda m: f"{m.group(1)}\n{contenido}\n{m.group(2)}", txt)


for _s in F["secciones"]:
    for _p in _s["platos"]:
        _p["tono"] = tono(_p, _s["id"])
pagina = (AQUI / "index.html").read_text(encoding="utf-8")
for marca, contenido in (("tacos", tacos()), ("carta", carta()), ("horario", horario())):
    pagina = estampa(pagina, marca, contenido)
pagina = sueltos(pagina)
(AQUI / "index.html").write_text(pagina, encoding="utf-8")

publica = {k: v for k, v in F.items() if not k.startswith("_") and k != "porConfirmar"}
(AQUI / "ficha.js").write_text("// Generado por construir.py desde ficha.json: no editar a mano.\nwindow.FICHA = "
                               + json.dumps(publica, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")

print("Web construida:", sum(len(s["platos"]) for s in F["secciones"]), "platos")

# imagen para compartir el enlace (WhatsApp, redes): python construir.py --compartir
if "--compartir" in sys.argv:
    from PIL import ImageDraw, ImageFilter, ImageFont
    # la foto del bodegón (Imágenes/fotos-chatgpt/compartir.jpg) con el texto encima, a la izquierda oscurecida
    lienzo = Image.open(AQUI.parent / "Imágenes" / "fotos-chatgpt" / "compartir.jpg").convert("RGB").resize((1200, 630), Image.LANCZOS)
    sombra = Image.linear_gradient("L").rotate(90).resize((1200, 630))   # 255 a la izquierda → 0 a la derecha
    lienzo.paste(Image.new("RGB", (1200, 630), (14, 9, 7)), (0, 0), sombra.point(lambda v: min(235, int(v * 1.25))))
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
