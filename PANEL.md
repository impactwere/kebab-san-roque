# Panel de gestión de la carta (Kebab San Roque)

**Dirección:** https://impactwere.github.io/kebab-san-roque/gestion-rfdpt7cwmi/
No hay ningún enlace a ella en la web, no se indexa (`noindex`) y no envía la dirección a otras webs (`no-referrer`).
Ojo: el repositorio es público, así que la dirección se puede encontrar. **La seguridad no depende de eso**, sino de esto:

| Capa | Dónde se comprueba |
|---|---|
| Correo + contraseña | Supabase Auth (con límite de intentos) |
| Verificación en dos pasos (código de 6 cifras de Google/Microsoft Authenticator, TOTP) | Supabase Auth: la sesión solo llega a `aal2` con el código |
| Solo correos autorizados | Base de datos: tabla `admins` + función `es_admin()` en las reglas (RLS) de la carta, el historial y las fotos |
| La web pública | Solo puede **leer** la carta (clave pública `anon`) |

Aunque alguien se salte la página del panel y hable directamente con el servidor, sin una sesión de dos pasos de un correo
de `admins` el servidor no le deja guardar nada ni subir fotos.

## Qué puede hacer el dueño
- Platos (tacos, menús, raciones): añadir, editar, borrar, ordenar con ↑ ↓, ocultar (agotado o de temporada).
- Nombre, precio, **precio de antes** (se ve tachado), precio de las variantes («con queso», «doble»), **una sola etiqueta** (Oferta, Plato estrella, Nuevo, Mejor precio,
  Picante, Sin carne, Para compartir, Mucha hambre), foto (se recorta cuadrada a 720 px en WebP y se sube sola), línea corta,
  descripción, qué lleva, carnes, alérgenos, si admite extras y palabras con las que lo busca el asistente.
- Alérgenos: si no marca nada, la web dice «pregunta en el local» (nunca «no lleva ninguno»); «No lleva ninguno (seguro)» lo afirma. Un plato o variante no puede costar 0 € (para quitarlo, «Se ve en la web»).
- Extras (nombre y precio) y horario.
- Todo se prepara y se guarda de una vez («Hecho» en cada plato y luego «Guardar y publicar»); la web lo enseña en cuanto se recarga.
- Historial: las 60 últimas versiones guardadas; «Recuperar» la carga para revisarla y guardarla.
- La sesión se cierra al cerrar la pestaña y tras 30 minutos sin tocar nada.

## Puesta en marcha (una vez, ~15 min, lo hace ImpactWere)
1. Crear un proyecto gratis en https://supabase.com (región Europa, p. ej. Frankfurt). Nombre: `kebab-san-roque`.
2. **SQL Editor** → pegar `supabase/instalar.sql`, cambiar `correo-del-dueno@ejemplo.com` por el correo del dueño → Run.
3. **Authentication → Sign In / Providers → Email:** desactivar **«Allow new users to sign up»** (nadie se puede registrar solo).
   Dejar activado «Confirm email». En **Passwords**: mínimo 10 caracteres y, si está, «Prevent use of leaked passwords».
4. **Authentication → Multi-Factor:** comprobar que **TOTP** está activado (viene activado).
5. **Authentication → URL Configuration:** Site URL = `https://impactwere.github.io/kebab-san-roque/gestion-rfdpt7cwmi/`
   y añadir la misma en Redirect URLs (para el correo de «He olvidado la contraseña»).
6. **Authentication → Users → Add user → Create new user:** correo del dueño, una contraseña provisional, «Auto confirm».
   Se la damos en persona y **entra con nosotros delante ese mismo día**: al entrar la primera vez activa los dos pasos con
   el QR (hasta ese momento, quien supiera la contraseña podría activar su propio móvil). Después puede cambiarla en «Contraseña».
7. **Project Settings → API:** copiar la *Project URL* y la clave **anon / publishable** (NUNCA la `service_role` / secret)
   a `conexion.js`. Push.
8. Entrar en el panel → «Cargar la carta actual» → «Guardar y publicar». Desde ese momento la web usa la carta del panel.

El correo del dueño (columna `autor`) no se puede leer con la clave pública: el SQL da permiso solo a `id, datos, actualizado`.
**Plan gratis:** Supabase pausa los proyectos gratis tras unos días sin uso; si pasa, la web sigue enseñando la carta de
`ficha.json` (la última bajada con `--bajar`) y el panel no deja entrar hasta reactivarlo en supabase.com.

Añadir o quitar a alguien: en el SQL Editor, `insert into public.admins values ('correo@...');` /
`delete from public.admins where email = '...';` (y crearle o borrarle el usuario en Authentication → Users).
**Si el dueño pierde el móvil:** Authentication → Users → su usuario → borrar su factor MFA; la próxima vez le saldrá un QR nuevo.

## Cómo funciona por dentro
- `conexion.js`: dirección y clave pública. Vacío = la web funciona como siempre, solo con `ficha.json`.
- `viva.js`: pide la carta (máx. 2,5 s), la valida, la pinta igual que `construir.py` y arranca `carta.js` y `asistente.js`.
  Si el servidor no contesta, se queda la carta de `ficha.json` que ya viene en la página.
- `gestion-rfdpt7cwmi/`: el panel (`panel.js`, `panel.css` y `supabase.js` 2.120.0 copiado aquí, sin CDN).
- `python construir.py --bajar`: copia en `ficha.json` la carta del panel y reconstruye (para que la versión de reserva
  quede igual; hacerlo de vez en cuando y push).
- Simulador de dueños: `node pruebas/simulador.mjs http://127.0.0.1:8795 pruebas/escenarios/*.json` (escenarios escritos por
  agentes: con prisa, torpe/malicioso, cambio de temporada, vaciar la carta, semana de ofertas) y `--aleatorio N --semilla S`.
  Lleva su propio modelo de la carta y compara lo guardado y la web pública (carta, portada, ficha, asistente). Ver `pruebas/escenarios/LEEME.md`.
- Estática = viva: `node pruebas/estatico-vivo.mjs http://127.0.0.1:8795` (construye una copia con una carta muy cambiada
  y comprueba que `construir.py` pinta lo mismo que `viva.js`; también qué ofertas se esconden si falta su plato).
- Límites: `node pruebas/limites.mjs http://127.0.0.1:8795` (cartas rotas o extremas: sin errores, sin XSS, nada se sale a 320/1366).
- Prueba: `node pruebas/panel.mjs http://127.0.0.1:8795 [capturas]` (Supabase simulado, sin red: entrar, dos pasos,
  permisos, editar, foto, guardar, web pública con lo guardado, servidor caído y datos dañinos).
