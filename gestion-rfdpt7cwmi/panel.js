/* Kebab San Roque · panel de gestión de la carta.
   Entrar: correo + contraseña (Supabase Auth) y después código de 6 cifras de una app autenticadora (TOTP). La primera vez se
   activa con un QR. Solo pasan los correos de la tabla `admins` y solo con sesión de dos pasos: lo comprueba la base de datos
   (supabase/instalar.sql, función es_admin), no esta página. Los cambios se preparan aquí y se guardan de una vez.
   Todo lo que se pinta pasa por textContent o esc() (W0006). */
(() => {
  'use strict';
  if (window.top !== window.self) { document.body.textContent = ''; return; } // nada de cargar el panel dentro de otra web
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const euros = (x) => `${Number(x).toFixed(2).replace('.', ',')} €`;
  const C = window.SR_CONEXION || {};
  const BASE = window.FICHA || {};
  const SECC = { tacos: 'Tacos franceses', menus: 'Menús', raciones: 'Raciones' };
  const INACTIVIDAD = 30 * 60 * 1000;

  $('#cuerpo').hidden = false;
  const vistas = ['entrar', 'alta', 'codigo', 'clave', 'nopermiso', 'config', 'editor'];
  function ver(v) {
    for (const x of vistas) $(`#v-${x}`).hidden = x !== v;
    // el cursor va al primer campo (correo, código…) y solo si no hay ninguno, al título; y no se lo quita a quien ya está escribiendo
    const foco = (v !== 'alta' && $(`#v-${v} input:not([type=hidden]):not(.sr)`)) || $(`#v-${v} h1`); // en «alta» primero se lee y se escanea el QR
    if (foco && v !== 'editor') { if (foco.tagName === 'H1') foco.tabIndex = -1; foco.focus(); }
  }
  const msg = (id, t, ok) => { const m = $(`#${id}`); m.textContent = t || ''; m.classList.toggle('ok', !!ok); };
  const anuncia = (t) => { $('#anuncio').textContent = t; };

  if (!C.url || !C.clave || !window.supabase) { ver('config'); return; }
  const sb = window.supabase.createClient(C.url, C.clave, {
    auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
  });

  // ------------------------------------------------------------ enseñar / ocultar contraseña
  $$('[data-ver]').forEach((b) => b.addEventListener('click', () => {
    const i = $(`#${b.dataset.ver}`); const v = i.type === 'password';
    i.type = v ? 'text' : 'password'; b.textContent = v ? 'Ocultar' : 'Ver'; b.setAttribute('aria-pressed', String(v));
  }));
  const ocupado = (form, si, txt) => { const b = $('button[type=submit]', form); if (si) { b.dataset.txt = b.textContent; b.textContent = txt || 'Un momento…'; } else if (b.dataset.txt) b.textContent = b.dataset.txt; b.disabled = si; };

  // ------------------------------------------------------------ entrar
  let recuperando = /type=recovery/.test(location.hash);
  $('#f-entrar').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#e-correo').value.trim().toLowerCase(); const password = $('#e-clave').value;
    if (!email || !password) { msg('m-entrar', 'Escribe tu correo y tu contraseña.'); return; }
    ocupado(e.target, true, 'Entrando…'); msg('m-entrar', '');
    try {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) { msg('m-entrar', /rate|many/i.test(error.message) ? 'Demasiados intentos. Espera unos minutos.' : 'Correo o contraseña incorrectos.'); return; }
      $('#e-clave').value = '';
      await siguiente();
    } catch { msg('m-entrar', 'No hay conexión con el servidor. Prueba otra vez.'); } finally { ocupado(e.target, false); }
  });
  $('#b-olvido').addEventListener('click', () => { const f = $('#f-olvido'); f.hidden = !f.hidden; if (!f.hidden) { $('#o-correo').value = $('#e-correo').value; $('#o-correo').focus(); } });
  $('#f-olvido').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#o-correo').value.trim().toLowerCase(); if (!email) return;
    ocupado(e.target, true, 'Enviando…');
    try { await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }); } catch { /* misma respuesta siempre */ }
    ocupado(e.target, false);
    msg('m-olvido', 'Si ese correo tiene acceso, te llegará el enlace en unos minutos (mira también en «spam»).', true);
  });

  // ------------------------------------------------------------ dos pasos
  let factorId = null;
  async function siguiente() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { ver('entrar'); return; }
    const { data: nivel, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) { ver('entrar'); return; }
    if (nivel.currentLevel === 'aal2') { await dentro(); return; }
    const { data: f } = await sb.auth.mfa.listFactors();
    const verificado = (f?.totp || []).find((x) => x.status === 'verified');
    if (verificado) { factorId = verificado.id; if ($('#v-codigo').hidden) { $('#c-codigo').value = ''; msg('m-codigo', ''); ver('codigo'); } return; } // si ya se ve, no borrar lo que esté escribiendo
    // primera vez: quitar altas a medias y crear una nueva con su QR
    for (const x of (f?.all || [])) if (x.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: x.id });
    const { data: alta, error: e2 } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Kebab San Roque', issuer: 'Kebab San Roque' });
    if (e2) { msg('m-entrar', 'No se pudo preparar la verificación en dos pasos. Prueba otra vez.'); await sb.auth.signOut(); ver('entrar'); return; }
    factorId = alta.id;
    $('#a-qr').src = alta.totp.qr_code;
    $('#a-secreto').textContent = alta.totp.secret;
    $('#a-codigo').value = ''; msg('m-alta', '');
    ver('alta');
  }
  async function verifica(input, aviso, form) {
    const code = $(input).value.replace(/\D/g, '');
    if (code.length !== 6) { msg(aviso, 'El código tiene 6 cifras.'); return; }
    ocupado(form, true, 'Comprobando…');
    try {
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) { msg(aviso, /rate|many/i.test(error.message) ? 'Demasiados intentos. Espera unos minutos.' : 'Código incorrecto o caducado. Escribe el que salga ahora en la app.'); $(input).select(); return; }
      $(input).value = '';
      await dentro();
    } catch { msg(aviso, 'No hay conexión con el servidor. Prueba otra vez.'); } finally { ocupado(form, false); }
  }
  $('#f-alta').addEventListener('submit', (e) => { e.preventDefault(); verifica('#a-codigo', 'm-alta', e.target); });
  $('#f-codigo').addEventListener('submit', (e) => { e.preventDefault(); verifica('#c-codigo', 'm-codigo', e.target); });
  for (const id of ['#a-codigo', '#c-codigo']) $(id).addEventListener('input', (e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); e.target.value = v; if (v.length === 6) e.target.form.requestSubmit(); });

  async function salir() {
    if (sucio && !confirm('Tienes cambios sin guardar. ¿Salir igualmente?')) return;
    sucio = false;
    await sb.auth.signOut().catch(() => {});
    datos = null; ver('entrar');
  }
  $$('[data-salir]').forEach((b) => b.addEventListener('click', salir));

  // ------------------------------------------------------------ contraseña nueva (enlace del correo o desde el panel)
  let claveVuelve = 'editor';
  $('#b-menu-clave').addEventListener('click', () => { claveVuelve = 'editor'; ver('clave'); });
  $('#b-clave-vuelve').addEventListener('click', () => ver(claveVuelve));
  $('#f-clave').addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = $('#n-clave').value, b = $('#n-clave2').value;
    if (a.length < 10) { msg('m-clave', 'Mínimo 10 caracteres.'); return; }
    if (a !== b) { msg('m-clave', 'Las dos contraseñas no coinciden.'); return; }
    ocupado(e.target, true, 'Guardando…');
    const { error } = await sb.auth.updateUser({ password: a });
    ocupado(e.target, false);
    if (error) { msg('m-clave', /weak|pwned|leaked/i.test(error.message) ? 'Esa contraseña es demasiado fácil o ha salido en filtraciones. Elige otra.' : 'No se pudo cambiar. Prueba otra vez.'); return; }
    $('#n-clave').value = ''; $('#n-clave2').value = ''; msg('m-clave', '');
    recuperando = false;
    anuncia('Contraseña cambiada');
    if (datos) { ver('editor'); estado(sucio ? 'Contraseña cambiada · tienes cambios sin guardar' : 'Contraseña cambiada'); } else await dentro(true);
  });

  // ------------------------------------------------------------ dentro: comprobar permiso y cargar la carta
  let datos = null, leido = null, sucio = false;
  async function dentro(saltaClave) {
    const { data: ok, error } = await sb.rpc('es_admin');
    if (error || ok !== true) { await sb.auth.signOut().catch(() => {}); ver('nopermiso'); return; }
    if (recuperando && !saltaClave) { claveVuelve = 'editor'; history.replaceState(null, '', location.pathname); ver('clave'); return; }
    const { data: { user } } = await sb.auth.getUser();
    $('#quien').textContent = user?.email || '';
    ver('editor');
    await cargar();
    vigila();
  }
  async function cargar() {
    const { data, error } = await sb.from('carta').select('datos, actualizado').eq('id', 1).maybeSingle();
    if (error) { estado('No se pudo leer la carta. Recarga la página.', true); return; }
    if (!data) {
      datos = { secciones: [], extras: [], etiquetas: BASE.etiquetas || {}, horario: [] }; leido = null;
      $('#semilla').hidden = false;
    } else { datos = data.datos; leido = data.actualizado; $('#semilla').hidden = true; }
    datos.etiquetas = { ...(BASE.etiquetas || {}), ...(datos.etiquetas || {}) };
    marca(false); pinta();
  }
  $('#b-semilla').addEventListener('click', () => {
    datos = JSON.parse(JSON.stringify({ secciones: BASE.secciones, extras: BASE.extras, etiquetas: BASE.etiquetas, horario: BASE.horario }));
    for (const s of datos.secciones) for (const p of s.platos) p.etiquetas = (p.etiquetas || []).slice(0, 1);
    $('#semilla').hidden = true; marca(true); pinta();
  });

  // ------------------------------------------------------------ pestañas
  $$('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-tab]').forEach((x) => x.removeAttribute('aria-current')); b.setAttribute('aria-current', 'page');
    $$('.tab').forEach((t) => { t.hidden = t.id !== `t-${b.dataset.tab}`; });
    if (b.dataset.tab === 'historial') historial();
  }));

  // ------------------------------------------------------------ pintar
  const fotoSrc = (f) => (!f ? '' : /^https:\/\//.test(f) ? f : `../img/${f}.webp`);
  const etqTxt = (p) => { const k = (p.etiquetas || [])[0]; return k && datos.etiquetas[k] ? datos.etiquetas[k].txt : ''; };
  function pinta() { pintaPlatos(); pintaExtras(); pintaHorario(); }
  // flecha dibujada (el carácter ↑ salía con colores distintos según la fuente del sistema)
  const FLECHA = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function pintaPlatos() {
    const caja = $('#secciones');
    caja.innerHTML = datos.secciones.map((s, si) => `<section class="seccion"><div class="seccion-cab"><h2>${esc(SECC[s.id] || s.titulo)}</h2><button type="button" class="btn btn-peq" data-nuevo="${si}">+ Añadir plato</button></div>
      <ul class="platos">${s.platos.map((p, pi) => `<li class="plato${p.oculto ? ' oculto' : ''}">
        <button type="button" class="plato-abre" data-edita="${si}.${pi}">
          ${p.foto ? `<img src="${esc(fotoSrc(p.foto))}" alt="" width="56" height="56" loading="lazy">` : '<span class="sinfoto" aria-hidden="true">📷</span>'}
          <span class="plato-n"><b>${esc(p.nombre)}</b><span class="plato-meta">${p.precioAntes > p.precio ? `<s>${euros(p.precioAntes)}</s> ` : ''}${euros(p.precio)}${etqTxt(p) ? ` <span class="chip">${esc(etqTxt(p))}</span>` : ''}${p.oculto ? ' <span class="chip chip-gris">Oculto</span>' : ''}</span></span>
          <span class="editar" aria-hidden="true"><span class="editar-txt">Editar</span> ✎</span>
        </button>
        <span class="mover"><button type="button" data-sube="${si}.${pi}" aria-label="Subir ${esc(p.nombre)}" ${pi === 0 ? 'disabled' : ''}>${FLECHA}</button><button type="button" data-baja="${si}.${pi}" aria-label="Bajar ${esc(p.nombre)}" ${pi === s.platos.length - 1 ? 'disabled' : ''}><span class="abajo">${FLECHA}</span></button></span>
      </li>`).join('')}</ul></section>`).join('');
  }
  $('#secciones').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const par = (v) => v.split('.').map(Number);
    if (b.dataset.edita) { const [si, pi] = par(b.dataset.edita); editaPlato(si, pi); }
    else if (b.dataset.nuevo) editaPlato(Number(b.dataset.nuevo), -1);
    else if (b.dataset.sube || b.dataset.baja) {
      const [si, pi] = par(b.dataset.sube || b.dataset.baja); const l = datos.secciones[si].platos; const j = b.dataset.sube ? pi - 1 : pi + 1;
      [l[pi], l[j]] = [l[j], l[pi]]; marca(true); pintaPlatos();
      const otro = $(`[data-${b.dataset.sube ? 'sube' : 'baja'}="${si}.${j}"]`); (otro && !otro.disabled ? otro : $(`[data-edita="${si}.${j}"]`)).focus();
      anuncia(`${l[j].nombre} movido`);
    }
  });

  function pintaExtras() {
    $('#extras').innerHTML = datos.extras.map((x, i) => `<div class="fila-simple"><label for="x-n${i}" class="sr">Nombre del extra</label><input id="x-n${i}" data-xn="${i}" value="${esc(x.nombre)}" maxlength="60">
      <label for="x-p${i}" class="sr">Precio de ${esc(x.nombre)}</label><span class="euro"><input id="x-p${i}" data-xp="${i}" value="${esc(String(x.precio).replace('.', ','))}" inputmode="decimal" maxlength="6"> €</span></div>`).join('');
  }
  $('#extras').addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.xn !== undefined) { const v = t.value.trim().slice(0, 60).trim(); if (v) datos.extras[t.dataset.xn].nombre = v; else t.value = datos.extras[t.dataset.xn].nombre; }
    if (t.dataset.xp !== undefined) { const v = precio(t.value); if (v === null) { t.value = String(datos.extras[t.dataset.xp].precio).replace('.', ','); anuncia('Precio no válido'); return; } datos.extras[t.dataset.xp].precio = v; }
    marca(true);
  });
  function pintaHorario() {
    $('#horario').innerHTML = datos.horario.map((d, i) => `<div class="fila-simple"><b>${esc(d.dia)}</b>
      <label class="sr" for="h-a${i}">${esc(d.dia)}: abre</label><input type="time" id="h-a${i}" data-ha="${i}" value="${esc(d.abre)}" required>
      <span aria-hidden="true">–</span>
      <label class="sr" for="h-c${i}">${esc(d.dia)}: cierra</label><input type="time" id="h-c${i}" data-hc="${i}" value="${esc(d.cierra)}" required></div>`).join('');
  }
  $('#horario').addEventListener('change', (e) => {
    const t = e.target;
    // una hora vacía o rara no se guarda: el campo vuelve a enseñar la que había
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.value)) { t.value = datos.horario[t.dataset.ha ?? t.dataset.hc][t.dataset.ha !== undefined ? 'abre' : 'cierra']; anuncia('Hora no válida'); return; }
    if (t.dataset.ha !== undefined) datos.horario[t.dataset.ha].abre = t.value;
    if (t.dataset.hc !== undefined) datos.horario[t.dataset.hc].cierra = t.value;
    marca(true);
  });

  // ------------------------------------------------------------ editar un plato
  const dlg = $('#d-plato');
  const precio = (v) => { const s = String(v).trim().replace('€', '').replace(',', '.').trim(); if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return null; return Math.round(Number(s) * 100) / 100; };
  // los mismos límites que acepta la web (viva.js): 30 elementos de 120 letras como mucho
  const lista = (v, sep) => v.split(sep).map((x) => x.trim().slice(0, 120).trim()).filter(Boolean).slice(0, 30);
  const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'plato';
  let ed = null; // { si, pi, p, fotoNueva }
  $('#p-alergenos').innerHTML = Object.entries(BASE.alergenos || {}).map(([k, v]) => `<label><input type="checkbox" value="${esc(k)}"> ${esc(typeof v === 'string' ? v : v.txt || k)}</label>`).join('')
    + '<label class="ninguno"><input type="checkbox" value="" id="p-sin-alerg"> No lleva ninguno (seguro)</label>';
  // «Ninguno» y un alérgeno no pueden ir a la vez; sin marcar nada, la web dice «pregunta en el local»
  $('#p-alergenos').addEventListener('change', (e) => { if (e.target.id === 'p-sin-alerg') { if (e.target.checked) $$('#p-alergenos input:not(#p-sin-alerg)').forEach((c) => { c.checked = false; }); } else if (e.target.checked) $('#p-sin-alerg').checked = false; });

  function editaPlato(si, pi) {
    const nuevo = pi < 0;
    const p = nuevo ? { id: '', nombre: '', precio: 0, etiquetas: [], conExtras: si !== 2, claves: [] } : JSON.parse(JSON.stringify(datos.secciones[si].platos[pi]));
    ed = { si, pi, p, fotoNueva: null };
    $('#dp-titulo').textContent = nuevo ? `Nuevo plato · ${SECC[datos.secciones[si].id] || ''}` : 'Editar plato';
    $('#p-nombre').value = p.nombre;
    $('#p-precio').value = nuevo ? '' : String(p.precio).replace('.', ',');
    $('#p-antes').value = p.precioAntes ? String(p.precioAntes).replace('.', ',') : '';
    $('#p-visible').checked = !p.oculto;
    $('#p-lleva').value = p.lleva || '';
    $('#p-desc').value = p.desc || '';
    $('#p-ingr').value = (p.ingredientes || []).join('\n');
    $('#p-carnes').value = (p.carnes || []).join(', ');
    $('#p-extras').checked = !!p.conExtras;
    $('#p-claves').value = (p.claves || []).join(', ');
    const actual = (p.etiquetas || [])[0] || '';
    $('#p-etiquetas').innerHTML = [['', { txt: 'Ninguna' }], ...Object.entries(datos.etiquetas)].map(([k, v]) => `<label class="radio${k ? ` etq-${esc(k)}` : ''}"><input type="radio" name="etiqueta" value="${esc(k)}" ${k === actual ? 'checked' : ''}> <span>${esc(v.txt)}</span></label>`).join('');
    // variantes que ya trae el plato («con queso», «doble»): se puede cambiar su precio
    $('#p-variantes').innerHTML = (p.variantes || []).map((v, i) => `<div><label for="p-var${i}">Precio ${esc(v.nombre)} (€)</label><input id="p-var${i}" data-var="${i}" inputmode="decimal" maxlength="8" value="${esc(String(v.precio).replace('.', ','))}"></div>`).join('');
    $$('#p-alergenos input').forEach((c) => { c.checked = c.id === 'p-sin-alerg' ? Array.isArray(p.alergenos) && !p.alergenos.length : (p.alergenos || []).includes(c.value); });
    pintaFoto(p.foto);
    msg('m-plato', ''); msg('m-foto', '');
    $('#b-borrar').hidden = nuevo; delete $('#b-borrar').dataset.seguro; $('#b-borrar').textContent = 'Borrar plato';
    dlg.showModal();
    setTimeout(() => $('#p-nombre').focus(), 30);
  }
  function pintaFoto(f) {
    const img = $('#p-foto-img'); const src = fotoSrc(f);
    img.hidden = !src; $('#p-foto-no').hidden = !!src; if (src) img.src = src; else img.removeAttribute('src');
  }
  $$('[data-cierra]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  $('#f-plato').addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = $('#p-nombre').value.trim().replace(/\s+/g, ' ').slice(0, 80).trim();
    const pr = precio($('#p-precio').value);
    const antesTxt = $('#p-antes').value.trim(); const antes = antesTxt ? precio(antesTxt) : null;
    if (!nombre) { msg('m-plato', 'Ponle un nombre.'); $('#p-nombre').focus(); return; }
    if (pr === null) { msg('m-plato', 'El precio no es válido (por ejemplo 8,90).'); $('#p-precio').focus(); return; }
    if (pr === 0) { msg('m-plato', 'El precio no puede ser 0 €. Si se ha acabado, quita «Se ve en la web».'); $('#p-precio').focus(); return; }
    if (antesTxt && (antes === null || antes <= pr)) { msg('m-plato', 'El precio de antes tiene que ser mayor que el de ahora (o déjalo vacío).'); $('#p-antes').focus(); return; }
    const vars = $$('#p-variantes input').map((i) => precio(i.value));
    const vMal = vars.findIndex((v) => !v); // ni vacío ni 0 €
    if (vMal >= 0) { msg('m-plato', `El precio «${ed.p.variantes[vMal].nombre}» no es válido.`); $(`#p-var${vMal}`).focus(); return; }
    if ($('#m-foto').dataset.subiendo) { msg('m-plato', 'Espera a que termine de subir la foto.'); return; }
    const { si, pi, p } = ed;
    const todos = datos.secciones.flatMap((s) => s.platos);
    if (!p.id) { let id = slug(nombre), n = 2; while (todos.some((x) => x.id === id) || (datos.extras || []).some((x) => x.id === id)) id = `${slug(nombre)}-${n++}`; p.id = id; }
    p.nombre = nombre; p.precio = pr;
    if (antes) p.precioAntes = antes; else delete p.precioAntes;
    const et = ($('input[name=etiqueta]:checked') || {}).value || '';
    p.etiquetas = et ? [et] : [];
    if ($('#p-visible').checked) delete p.oculto; else p.oculto = true;
    const txt = (k, v) => { if (v) p[k] = v; else delete p[k]; };
    txt('lleva', $('#p-lleva').value.trim().slice(0, 120).trim()); txt('desc', $('#p-desc').value.trim().slice(0, 600).trim());
    const ing = lista($('#p-ingr').value, /\n/); if (ing.length) p.ingredientes = ing; else delete p.ingredientes;
    const car = lista($('#p-carnes').value, ','); if (car.length) p.carnes = car; else delete p.carnes;
    const al = $$('#p-alergenos input:checked:not(#p-sin-alerg)').map((c) => c.value);
    if (al.length || $('#p-sin-alerg').checked) p.alergenos = al; else delete p.alergenos;
    p.conExtras = $('#p-extras').checked;
    if (p.variantes) p.variantes = p.variantes.map((v, i) => ({ ...v, precio: vars[i] }));
    const cl = lista($('#p-claves').value.toLowerCase(), ','); p.claves = cl.length ? cl : [nombre.toLowerCase()];
    if (!p.claves.includes(nombre.toLowerCase())) p.claves = [nombre.toLowerCase(), ...p.claves].slice(0, 30);
    if (ed.fotoNueva) { p.foto = ed.fotoNueva.url; p.fotoW = ed.fotoNueva.w; p.fotoH = ed.fotoNueva.h; }
    const l = datos.secciones[si].platos;
    if (pi < 0) l.push(p); else l[pi] = p;
    dlg.close(); marca(true); pintaPlatos();
    const i = pi < 0 ? l.length - 1 : pi; const b = $(`[data-edita="${si}.${i}"]`); if (b) { b.focus(); b.scrollIntoView({ block: 'nearest' }); }
    anuncia(`${nombre}: cambiado. Pulsa «Guardar y publicar» para que salga en la web`);
  });

  $('#b-borrar').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Seguro? Pulsa otra vez'; return; }
    const { si, pi } = ed; const [x] = datos.secciones[si].platos.splice(pi, 1);
    dlg.close(); marca(true); pintaPlatos(); anuncia(`${x.nombre} borrado (no se quita de la web hasta que guardes)`);
  });

  // foto: recorte cuadrado de 720 px en WebP (o JPEG si el navegador no sabe), y se sube ya a la carpeta «fotos»
  $('#p-foto').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) { msg('m-foto', 'Eso no es una imagen.'); return; }
    if (f.size > 25e6) { msg('m-foto', 'La imagen es demasiado grande (máximo 25 MB).'); return; }
    const m = $('#m-foto'); m.dataset.subiendo = '1'; msg('m-foto', 'Preparando la foto…', true);
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
      const L = 720, lado = Math.min(bmp.width, bmp.height);
      const cv = document.createElement('canvas'); cv.width = L; cv.height = L;
      const cx = cv.getContext('2d'); cx.imageSmoothingQuality = 'high';
      cx.drawImage(bmp, (bmp.width - lado) / 2, (bmp.height - lado) / 2, lado, lado, 0, 0, L, L);
      let blob = await new Promise((r) => cv.toBlob(r, 'image/webp', 0.84));
      if (!blob || blob.type !== 'image/webp') blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.86));
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      const nombre = `${slug(ed.p.id || $('#p-nombre').value)}-${Date.now().toString(36)}.${ext}`;
      msg('m-foto', 'Subiendo…', true);
      const { error } = await sb.storage.from('fotos').upload(nombre, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
      if (error) throw error;
      const url = sb.storage.from('fotos').getPublicUrl(nombre).data.publicUrl;
      ed.fotoNueva = { url, w: L, h: L };
      $('#p-foto-img').hidden = false; $('#p-foto-no').hidden = true; $('#p-foto-img').src = URL.createObjectURL(blob);
      msg('m-foto', 'Foto lista. Pulsa «Hecho» y luego «Guardar y publicar».', true);
    } catch (err) {
      msg('m-foto', /security|policy|403|row-level/i.test(String(err?.message)) ? 'No tienes permiso para subir fotos. Vuelve a entrar.' : 'No se pudo subir la foto. Prueba con otra o más tarde.');
    } finally { delete m.dataset.subiendo; }
  });

  // ------------------------------------------------------------ guardar
  function estado(t, mal) { const e = $('#estado'); e.textContent = t; e.classList.toggle('mal', !!mal); }
  function marca(s) {
    sucio = s;
    $('#b-guardar').disabled = !s; $('#b-descartar').hidden = !s;
    $('#guardar').classList.toggle('pendiente', s);
    estado(s ? 'Sin publicar' : 'Todo publicado');
  }
  window.addEventListener('beforeunload', (e) => { if (sucio) { e.preventDefault(); e.returnValue = ''; } });
  $('#b-descartar').addEventListener('click', async () => { if (confirm('¿Descartar los cambios sin guardar?')) { await cargar(); anuncia('Cambios descartados'); } });
  $('#b-guardar').addEventListener('click', async () => {
    const b = $('#b-guardar'); b.disabled = true; b.textContent = 'Guardando…';
    try {
      const { data: ahora, error: e1 } = await sb.from('carta').select('actualizado').eq('id', 1).maybeSingle();
      if (e1) throw e1;
      if ((ahora?.actualizado || null) !== leido && !confirm('Alguien ha guardado la carta desde otro sitio mientras editabas. ¿Guardar la tuya encima?')) { b.disabled = false; return; }
      const fila = { id: 1, datos: { secciones: datos.secciones, extras: datos.extras, etiquetas: datos.etiquetas, horario: datos.horario } };
      const { data, error } = await sb.from('carta').upsert(fila).select('actualizado').single();
      if (error) throw error;
      leido = data.actualizado; marca(false);
      estado(`Guardado a las ${new Date(leido).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}. La web ya lo enseña.`);
      anuncia('Guardado');
    } catch (err) {
      const auth = /JWT|jwt|401|403|row-level|policy/i.test(String(err?.message || err?.code));
      estado(auth ? 'La sesión ha caducado: sal y vuelve a entrar (no cierres esta pestaña si no quieres perder los cambios).' : 'No se pudo guardar. Revisa la conexión y prueba otra vez.', true);
      b.disabled = false;
    } finally { b.textContent = 'Guardar y publicar'; }
  });

  // ------------------------------------------------------------ historial
  async function historial() {
    const ul = $('#historial'); ul.innerHTML = '<li>Cargando…</li>';
    const { data, error } = await sb.from('carta_historial').select('n, guardado, autor, datos').order('n', { ascending: false }).limit(20);
    if (error) { ul.innerHTML = '<li>No se pudo leer el historial.</li>'; return; }
    if (!data.length) { ul.innerHTML = '<li>Aún no hay versiones anteriores.</li>'; return; }
    ul.innerHTML = data.map((h) => `<li><span><b>${esc(new Date(h.guardado).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }))}</b> · ${esc(h.autor || '')} · ${h.datos.secciones.reduce((t, s) => t + s.platos.length, 0)} platos</span><button type="button" class="btn btn-2 btn-peq" data-recupera="${h.n}">Recuperar</button></li>`).join('');
    ul.onclick = (e) => {
      const b = e.target.closest('[data-recupera]'); if (!b) return;
      const h = data.find((x) => String(x.n) === b.dataset.recupera);
      datos = JSON.parse(JSON.stringify(h.datos)); datos.etiquetas = { ...(BASE.etiquetas || {}), ...(datos.etiquetas || {}) };
      marca(true); pinta(); $('[data-tab=platos]').click();
      estado('Versión recuperada: revisa y pulsa «Guardar y publicar».');
    };
  }

  // ------------------------------------------------------------ salir solo tras 30 min sin tocar nada
  let reloj = null, vigilando = false;
  function vigila() {
    if (vigilando) return;
    vigilando = true;
    const reinicia = () => { clearTimeout(reloj); reloj = setTimeout(async () => { if (sucio) { estado('Llevas un rato sin tocar nada: guarda los cambios antes de irte.', true); return; } await sb.auth.signOut().catch(() => {}); ver('entrar'); msg('m-entrar', 'Hemos cerrado la sesión tras 30 minutos sin actividad.'); }, INACTIVIDAD); };
    for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, reinicia, { passive: true });
    reinicia();
  }

  sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') recuperando = true; });
  siguiente().catch(() => ver('entrar'));
})();
