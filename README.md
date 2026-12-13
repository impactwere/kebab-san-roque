# Kebab San Roque · propuesta de web (ImpactWere)

Web informativa de demostración para **Kebab San Roque** (tacos franceses y kebab, calle San Roque, Guadalajara).
No es la web oficial del local: lleva un aviso arriba y no se indexa (`noindex`). **Es puramente informativa:** no vende, no recoge pedidos y no lleva a WhatsApp:
enseña la carta con precios, el horario, el mapa y un asistente que responde en el navegador.

- **Publicada:** https://impactwere.github.io/kebab-san-roque/
- **Panel de gestión** (el dueño cambia platos, precios, fotos, ofertas, extras y horario con contraseña + verificación en dos pasos):
  ver `PANEL.md`. Si está conectado (`conexion.js`), la web lee la carta del panel (`viva.js`) y `ficha.json` queda de reserva.
- **Datos:** todo sale de `ficha.json` (carta, precios, horario, teléfonos). Tras cambiarla: `python construir.py`
  (estampa la carta y el horario en `index.html` y escribe `ficha.js` para el asistente).
- **Asistente:** `asistente.js`, sin servidor ni IA externa. Aplica las reglas de `Memoria general` de restaurantes y webs
  (precios con extras y total, horario de hoy, nada de envío/pagos/reservas sin confirmar, 112 ante una reacción,
  y si alguien quiere pedir, explica que la web es informativa y da el teléfono del local). Además: qué lleva cada plato (y «¿y qué lleva?» sobre el último nombrado),
  alérgenos orientativos de un plato siempre con «pregunta en el local» (nunca asegura «sin gluten»), comparar dos platos,
  presupuesto («tengo 8 €», «somos 3 con 25 €»), propuesta para un grupo («somos 4»), lo picante y lo nuevo; sus tarjetas y
  botones abren la ficha del plato.
- **Fotos:** fotos de producto hechas con ChatGPT (encargo en `../Encargo imágenes ChatGPT.md`), originales en
  `../Imágenes/fotos-chatgpt/`; `python preparar_fotos.py` las recorta y pasa a `img/fotos/*.webp`. En el pie se avisa de
  que son orientativas. Ya no hay 3D ni giros (el equipo prefirió fotos fijas apetecibles).
- **Ficha de cada plato** (`carta.js`): al tocar una tarjeta o una fila de tacos se abre un diálogo (en el móvil, hoja que
  sube desde abajo y se cierra arrastrando): foto, etiquetas, precio, descripción, carnes y extras (como información, con su
  precio), «Pregunta al asistente», qué lleva, alérgenos con iconos (orientativos,
  con aviso), «Te puede gustar» y flechas entre platos (también con ← →, y en el móvil deslizando la foto a los lados).
  En el ordenador, bajo la foto, miniaturas de la sección, dirección y horario de hoy. Sin cantidad, total ni botón de pedir.
  `#plato-<id>` en la URL abre esa ficha.
- **Cómo llegar:** botón flotante junto al asistente (y en la barra del móvil) que abre una ventana con abierto/cerrado,
  horario de hoy (y desplegable con toda la semana), dirección, Google Maps, llamar y las reseñas de Google (dejar la tuya / leer opiniones).
- **Etiquetas:** `etiquetas` de cada plato en `ficha.json` (estrella, nuevo, precio, picante, sincarne, compartir, hambre).
- **Iconos:** `img/iconos.svg` (sprite de 34 iconos silueta: alérgenos `al-*`, etiquetas `et-*`, extras `ex-*`, info `in-*`).
  Hay un encargo para ChatGPT (`../Encargo iconos ChatGPT.md`) para sustituirlos por unos dibujados con los mismos nombres.
- **Cabecera:** el enlace de la sección donde estás se marca con una barra que se desliza, hay barra de progreso, y en
  móvil/tableta se esconde al bajar y vuelve al subir, con chips de sección (Ofertas, Tacos, Menús, Raciones…).
- **Opiniones:** solo enlaces a Google (leer y dejar opinión); no se muestran notas ni textos de clientes (W0030); las burbujas
  decorativas solo invitan a opinar («¿Qué tal tu taco?» con estrellas vacías).
- **Carta:** la rejilla de menús acaba en una tarjeta «¿No sabes cuál elegir?» que abre el asistente con la pregunta
  hecha (`data-asis`, la genera `construir.py`); los extras llevan icono (`ex-*`).
- **Portada cinematográfica** (`cine.js` + `cine.css`, sin librerías): la portada mide 4 pantallas y la escena se queda
  pegada mientras el scroll pasa 4 capítulos (`// 01 El asador`, `02 El relleno`, `03 La plancha`, `04 Tu taco`): zoom lento
  de cada foto, fundido con destello de brasa, líneas del título que suben desde una máscara, contador de capítulo, barra de
  progreso, humo y chispas (lienzo a 30 fps, parado si no se ve o si hay una ventana abierta). Los botones «Ver la carta» y
  «Cómo llegar» se ven siempre. Un enlace interno pulsado desde la portada salta casi hasta su destino (no atraviesa los
  capítulos). Sin JavaScript o con «reducir movimiento», portada fija con el primer capítulo. El `<head>` pone `cine-on` antes
  de pintar (sin parpadeo) y lo quita si `cine.js` no arranca en 4 s. Fotos de los capítulos en `img/cine/` (las del 2 al 4 se
  piden al acabar la entrada).
- **Escaparate de tacos** (misma pieza): el taco recortado sin fondo sobre un panel que cambia de color por taco, con su nombre
  gigante de fondo; al pasar por una fila de la lista (o tocar su miniatura en el móvil) sale girando y entra el nuevo. Lee
  nombre y precio de las filas (también de la carta viva del panel). Recortes en `img/recortes/<id>.webp`; si un plato no
  tiene recorte, sale su foto redonda. Colores por plato: `TEMAS` en `cine.js`.
- **Efectos de toda la página** (también en `cine.js`/`cine.css`): humo por WebGL (`<canvas class="humo-gl"
  data-humo="brasa|carta|vapor|fuego">`, a 45 % de resolución y 30 fps, solo si se ve; sin WebGL queda el humo de CSS),
  ingredientes recortados que flotan con paralaje (`<div class="sabor" data-sabor>` con `<img data-x data-y data-z data-r>`;
  en la portada estallan en «El relleno»), marquesina de dos filas que se mueve y se inclina con el scroll (`data-cinta`),
  cifras que cuentan (`.cifras`, `data-cuenta="platos|tacos|dias"`, recalculadas de la carta), carta en oscuro con foco de
  luz e inclinación en las tarjetas, títulos que se revelan desde una máscara y cierre con fuego y chispas. Con una ventana
  abierta encima (ficha, cómo llegar, asistente) todo se congela (`html.cine-pausa`).
- **Vídeos de la portada:** cada capítulo tiene su clip de IA en bucle y sin sonido (`data-video="img/cine/video/<n>.mp4"`
  en `.cine-plano`; en pantallas de hasta 720 px se usa `<n>-movil.mp4`, un recorte vertical). Se crean al acabar la
  entrada, entran fundidos sobre la foto y solo se reproduce el del capítulo visible; fuera de la portada, con una ventana
  abierta, con la pestaña oculta, con reducir movimiento o con ahorro de datos, no se reproducen (queda la foto). Los clips
  se generaron en Dreamina desde las fotos de los planos (`../Vídeos/clips-ia`) y se preparan con
  `python preparar_cine.py videos`.
- **Fotos que fallan:** `cine.js` reintenta una vez cualquier foto que no llegue, y a los ~3,5 s de cargar descarga y
  decodifica por adelantado las fotos diferidas de la carta.
- **Imágenes de la portada, recortes e ingredientes:** `python preparar_cine.py` (planos desde `../Imágenes/fotos-chatgpt`;
  recortes con rembg `isnet-general-use`; ingredientes con rembg `sam` a partir de un punto dentro de cada pieza).
- **Como plantilla para otro restaurante:** copiar `cine.js`, `cine.css` y el bloque `<section class="portada cine">` del
  `index.html`; cambiar fotos (`PLANOS`/`RECORTES` de `preparar_cine.py`), textos de los capítulos y `TEMAS`. El escaparate solo
  necesita una lista de botones `.fila[data-abre=<id>]` con `.fila-n` (nombre) y `.pr` (precio).
- **Ofertas:** solo precios reales de la carta (Menú Box 6,50 €, tacos desde 8,90 €, Menú Kebab 6,90 €).
- **Vídeo:** `node pruebas/video-fijo.mjs http://127.0.0.1:8795 salida.mp4` hace el recorrido fotograma a fotograma
  (30 fps siempre, aunque el PC vaya cargado; tarda unos 9 min) y `VELOCIDAD=1 python ../Vídeos/montaje/montar.py salida.mp4
  ../Vídeos/Kebab-San-Roque-web.mp4` le pone la música y la tarjeta final. Versión vertical del móvil (1080×1920, con los toques
  marcados): `node pruebas/video-movil.mjs http://127.0.0.1:8795 movil.mp4` y `FORMATO=vertical VELOCIDAD=1 python
  ../Vídeos/montaje/montar.py movil.mp4 ../Vídeos/Kebab-San-Roque-web-movil.mp4` (tarjeta: `node cierre.mjs vertical`). `pruebas/video.mjs` graba en tiempo real (más
  rápido de hacer, pero se entrecorta si el PC está ocupado; se monta con la velocidad por defecto, 1,25).

## Pruebas
```
python pruebas/servidor.py . 8795
set CHROME=<chrome.exe o chrome-headless-shell.exe>
node pruebas/asistente.mjs http://127.0.0.1:8795     # 47 preguntas de clientes + la interfaz del chat
node pruebas/barrido.mjs http://127.0.0.1:8795 --paginas index --anchos 320,360,390,768,1024,1366,1920
node pruebas/revisar.mjs .
```

## Por confirmar con el dueño antes de entregar
- Horario (sacado de las fichas públicas de Google) y festivos.
- «Uno de los dos sitios de Guadalajara con tacos franceses» (lo dijo el equipo).
- Si hacen envío a domicilio y si aceptan Bizum/tarjeta (la web no lo promete).
- Alérgenos e ingredientes de cada plato (en `ficha.json` son orientativos, puestos por nosotros), halal, sin gluten.
- Etiquetas: qué es «Nuevo» (puesto a la pizza turca como ejemplo) y el resto.
- Mejor aún: fotos propias de los platos reales para sustituir las de ChatGPT (o mezclarlas).
