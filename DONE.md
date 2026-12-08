# Revisión autónoma del panel (8-dic-2026, 09:45–10:45)

## Fallos encontrados y arreglados
1. **Privacidad (SQL):** la columna `autor` de la carta (el correo con el que se entra al panel) se podía leer con la clave
   pública (`/rest/v1/carta?select=autor`). Ahora el público solo puede leer `id, datos, actualizado` (permisos por columna) y
   todos los permisos están puestos a mano (los proyectos nuevos de Supabase pueden no darlos solos). SQL validado con el
   analizador real de PostgreSQL (pglast): 34 sentencias correctas. `construir.py --bajar` ya no pide `autor`.
2. **construir.py --bajar se rompía** si el dueño creaba un taco sin foto (`p["foto"]`). Arreglado (igual que la web viva: sin imagen).
3. **Ofertas de portada en la versión estática:** si el dueño borraba u ocultaba el Menú Box, la tarjeta «Menú box 6,50 €»
   seguía en la versión de reserva (solo la viva la escondía). Ahora `construir.py` marca `data-falta` y el CSS la esconde.
4. `id`, horas y extras sin escapar en `construir.py` (datos del panel): escapados.
5. **Nombres larguísimos sin espacios** (80 letras) ensanchaban tarjetas y filas de la web: ahora se parten.
6. **Panel a 320 px:** la pestaña «Historial» salía cortada y los nombres se recortaban («Taco de carn…»). Ahora caben las 4
   pestañas y el nombre se ve entero en 2 líneas.
7. **Precio 0 €** de un plato o variante: el panel lo rechaza («si se ha acabado, quita "Se ve en la web"»). Los extras sí pueden ser 0.
8. **Asistente:** «¿tenéis ofertas?» no contaba los platos con precio tachado si no llevaban la etiqueta «Oferta». Ahora sí.
9. viva.js aceptaba variantes/extras con nombre vacío (la ficha del plato se habría roto): se descartan.
10. **Panel, aviso de error:** salía al final del formulario (en el móvil, varias pantallas abajo). Ahora va fijo encima del pie.
11. **Panel, flechas de ordenar:** salían de colores distintos según la fuente del sistema. Ahora son SVG.
12. Textos de botones antiguos («Guardar cambios», «Listo», «Ninguno (comprobado)») en PANEL.md, LEEME y pruebas: al día.

## Pruebas nuevas
- `pruebas/estatico-vivo.mjs`: con 3 cartas (muy cambiada, sin tacos, vacía) la versión estática de `construir.py` y la viva
  de `viva.js` pintan exactamente lo mismo (tacos, carta, horario, precios de portada y ofertas escondidas).
- El simulador comprueba ahora la respuesta del asistente a «¿tenéis ofertas?».
- Web pública con datos rotos (texto en vez de lista, null, tipos raros, XSS, 80 raciones, nombres de 80 letras) a 320 y 1366: bien.

## Resultado final (todo con el código definitivo)
- Panel de punta a punta: 61/61 · Estática = viva: iguales en 3 cartas · Límites: todo bien
- Asistente 52/52 · Barrido 320/390/1366: 0 hallazgos · Recorridos: 50/50 · Revisor: sin fallos
- 31 escenarios de los agentes: 939 pasos, 0 fallos · 40 escenarios al azar: 778 pasos, 0 fallos
  (la primera tanda al azar se cortó porque se cerró el navegador a mitad; repetida entera, bien)

## Guardado
- Commit local `e165bbb` en kebab-san-roque. **Sin subir a GitHub** (es público: pendiente de que lo autorices).
- 8 lecciones nuevas en `Memoria general/webs` (W0065–W0072, `python web.py nuevo`); sin commit en ese repositorio.

## Pendiente (necesita a una persona)
1. Crear el proyecto de Supabase y pasar su dirección y clave pública (anon): todo está probado contra un Supabase
   simulado, nunca contra el real. Al conectarlo, comprobar sobre todo: los permisos por columna (`?select=autor` con la
   clave pública debe dar error), subir una foto y el correo de «He olvidado la contraseña».
2. Decidir si se sube a GitHub (la web publicada no cambia hasta entonces).
