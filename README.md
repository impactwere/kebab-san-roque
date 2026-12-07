# Kebab San Roque · propuesta de web (ImpactWere)

Web informativa de demostración para **Kebab San Roque** (tacos franceses y kebab, calle San Roque, Guadalajara).
No es la web oficial del local: lleva un aviso arriba y no se indexa (`noindex`). No vende ni recoge pedidos:
enseña la carta con precios, el horario, el mapa y un asistente que responde en el navegador.

- **Publicada:** https://impactwere.github.io/kebab-san-roque/
- **Datos:** todo sale de `ficha.json` (carta, precios, horario, teléfonos). Tras cambiarla: `python construir.py`
  (estampa la carta y el horario en `index.html` y escribe `ficha.js` para el asistente).
- **Asistente:** `asistente.js`, sin servidor ni IA externa. Aplica las reglas de `Memoria general` de restaurantes y webs
  (precios con extras y total, horario de hoy, nada de alérgenos/envío/pagos/reservas sin confirmar, 112 ante una reacción,
  pedido ya redactado para el WhatsApp del local).
- **Imágenes 3D:** cada plato de la carta es un modelo de Blender hecho con código (`Proyectos/Kebab San Roque/3D/`:
  `kebab3d.py` materiales y taco/espada, `platos.py` el resto de la carta, `render_kebab.py` renders y vueltas de 360°,
  `exportar.py` → `img/3d/`). La espada de la portada usa la foto real del cartel del local envuelta en un modelo con su
  silueta. Las tarjetas con «360°» giran al pasar el ratón (en el móvil, al pasar por el centro de la pantalla), con hojas
  de 24 fotogramas como en AJ7; con «reducir movimiento» se quedan quietas. En el pie se avisa de que son ilustraciones.
- **Opiniones:** solo enlaces a Google (leer y dejar opinión); no se muestran notas ni textos de clientes (W0030).
- **Ofertas:** solo precios reales de la carta (Menú Box 6,50 €, tacos desde 8,90 €, Menú Kebab 6,90 €).
- **Vídeo:** `node pruebas/video.mjs http://127.0.0.1:8795 salida.mp4 [--movil]` graba un recorrido de la web.

## Pruebas
```
python pruebas/servidor.py . 8795
set CHROME=<chrome.exe o chrome-headless-shell.exe>
node pruebas/asistente.mjs http://127.0.0.1:8795     # 34 preguntas de clientes + la interfaz del chat
node pruebas/barrido.mjs http://127.0.0.1:8795 --paginas index --anchos 320,360,390,768,1024,1366,1920
node pruebas/revisar.mjs .
```

## Por confirmar con el dueño antes de entregar
- Horario (sacado de las fichas públicas de Google) y festivos.
- «Uno de los dos sitios de Guadalajara con tacos franceses» (lo dijo el equipo).
- Si hacen envío a domicilio y si aceptan Bizum/tarjeta (la web no lo promete).
- Alérgenos, halal, opciones sin gluten (el asistente deriva siempre al local).
- Mejor aún: fotos propias de los platos reales para sustituir las ilustraciones 3D (o mezclarlas).
