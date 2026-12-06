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
- **Fotos:** sacadas de los carteles del propio local, recortadas y mejoradas (superresolución x4 + limpieza + color);
  la espada y el taco de la portada, además, sin fondo. Scripts en `Proyectos/Kebab San Roque/Imágenes/`.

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
- Mejor aún: fotos propias de los platos reales (las de los carteles son de catálogo y pequeñas).
