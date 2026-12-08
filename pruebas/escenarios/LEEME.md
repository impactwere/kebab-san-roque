# Escenarios del simulador del panel

Cada archivo `.json` es un escenario o una lista de escenarios. El simulador (`pruebas/simulador.mjs`) entra en el panel
(con el Supabase simulado: correo, contraseña y código ya resueltos), carga la carta actual de la web y guarda, y después
hace los `pasos` uno a uno como una persona. Lleva su propio modelo de cómo debe quedar la carta y lo compara:
tras cada `guardar` con lo guardado, y en cada `comprobar` con lo que enseña la web pública (orden, nombres, precios,
precio de antes, etiquetas, fotos, ocultos, extras, horario, ficha de cada plato, asistente).

```
python pruebas/servidor.py . 8795          (ya suele estar en marcha)
set CHROME=C:/Users/lanza/.cache/hyperframes/chrome/chrome-headless-shell/win64-158.0.8127.88/chrome-headless-shell-win64/chrome-headless-shell.exe
node pruebas/simulador.mjs http://127.0.0.1:8795 pruebas/escenarios/mi-escenario.json --avisos
```

## Formato
```json
[{ "nombre": "dueño con prisa", "ancho": 390, "pasos": [
  { "hacer": "editar", "plato": "taco-kebab", "campos": { "precio": "9,50", "antes": "10,50", "etiqueta": "oferta" } },
  { "hacer": "nuevo", "seccion": "raciones", "campos": { "nombre": "Nachos", "precio": "4,5", "foto": true, "ninguno": true } },
  { "hacer": "guardar" },
  { "hacer": "comprobar" }
]}]
```
`ancho`: 390 (móvil), 360, 1366 (ordenador).

### Acciones (`hacer`)
| acción | datos | qué hace |
|---|---|---|
| `editar` | `plato`, `campos` | abre el plato, cambia esos campos y pulsa «Hecho» |
| `nuevo` | `seccion` (`tacos`, `menus`, `raciones`), `campos` | «+ Añadir plato» en esa sección |
| `cancelar` | `plato`, `campos` | abre, cambia y cierra con ✕ (no debe cambiar nada) |
| `borrar` | `plato` | «Borrar plato» dos veces |
| `subir` / `bajar` | `plato` | flechas ↑ ↓ |
| `extra` | `indice` (0-3), `nombre`, `precio` | pestaña Extras |
| `horario` | `dia` (0 = lunes … 6 = domingo), `abre`, `cierra` («HH:MM») | pestaña Horario |
| `guardar` | | «Guardar y publicar» |
| `descartar` | | «Descartar» |
| `recuperar` | `indice` (0 = la versión anterior a la última guardada) | Historial → Recuperar |
| `comprobar` | | abre la web pública y la compara con lo GUARDADO |

`plato`: el id (`taco-kebab`, `taco-picada`, `taco-salchicha`, `taco-nuggets`, `taco-pollo`, `taco-atun`, `menu-kebab`,
`menu-durum`, `menu-box`, `menu-plato`, `carne-patatas`, `menu-falafel`, `pizza`, `pizza-turca`, `menu-hamburguesa`,
`menu-pollo-frito`, `menu-alitas`, `patatas-fritas`, `patatas-deluxe`, `patatas-bravas`, `falafel`, `jalapenos`, `aros`,
`alitas`, `nuggets`, `tiras`, `muslos`, `empanadas`, `calamares`) o
`"nombre:Nachos"` (nombre exacto, sirve para platos nuevos).

### `campos`
`nombre`, `precio`, `antes` (precio de antes; `""` lo quita), `etiqueta` (`""`, `oferta`, `estrella`, `nuevo`, `precio`,
`picante`, `sincarne`, `compartir`, `hambre`), `visible` (true/false), `lleva`, `desc`, `ingredientes` (uno por línea, con
`\n`), `carnes` (separadas por comas), `alergenos` (lista: `gluten`, `crustaceos`, `huevo`, `pescado`, `cacahuetes`, `soja`,
`lacteos`, `frutos`, `apio`, `mostaza`, `sesamo`, `sulfitos`, `altramuces`, `moluscos`), `ninguno` (true = «Ninguno
(comprobado)»), `extras` (admite extras), `claves` (palabras para el asistente, por comas), `foto` (true = sube una foto),
`variantes` (precio de las variantes que ya tiene el plato: `{"con queso": "5,00"}` en `patatas-fritas`, `{"doble": "8,50"}` en `menu-hamburguesa`).
Los textos se escriben tal cual: el simulador ya sabe qué debe aceptar y qué rechazar (precio vacío o raro, precio de
antes menor que el actual, nombre vacío…).

## Qué significa cada resultado
- `✓`: todo lo que se hizo quedó bien en el panel, en lo guardado y en la web.
- `FALLO …`: algo no cuadra. El texto dice qué se esperaba y qué salió, y el paso que lo provocó.
- `aviso …` (con `--avisos`): no es fallo (por ejemplo, el asistente no reconoce un nombre inventado).
