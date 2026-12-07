/* Kebab San Roque · página y asistente de la carta (sin servidor: responde con window.FICHA).
   Reglas de Memoria general aplicadas (Restaurante y webs): precio de cada plato aunque vaya mezclado (C0882), variantes y extras
   con el total ya calculado (C0561, C0568), «hoy» con el horario y el estado real (C0432) y la próxima apertura (C0877, C0883),
   nada de alérgenos, cocina, envío, pagos, mesas ni servicios que no estén en la ficha (C0438, C0879, C0894, C0881, W0031),
   ante una reacción alérgica primero el 112 y el teléfono del local (C0526, C0527, C0596), domicilio antes que recogida (C0886),
   todo lo que escribe el visitante se pinta como texto (W0006) y siempre hay salida por WhatsApp con el mensaje ya escrito (W0004). */
(() => {
  'use strict';
  const F = window.FICHA;
  if (!F) return;
  const $ = (s, r = document) => r.querySelector(s);
  const TEL = F.telefono, WA = F.whatsapp;
  const telHref = `tel:+34${TEL.replace(/\D/g, '')}`;
  const waHref = (txt) => `https://wa.me/34${WA.replace(/\D/g, '')}?text=${encodeURIComponent(txt)}`;
  const euros = (x) => `${x.toFixed(2).replace('.', ',')} €`;
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];

  // ------------------------------------------------------------ horario (hora de Madrid)
  function ahoraMadrid() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    const dia = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday);
    return { dia, min: Number(p.hour) * 60 + Number(p.minute) };
  }
  const aMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  function tramo(d) { const h = F.horario[d]; const a = aMin(h.abre); let c = aMin(h.cierra); if (c <= a) c += 1440; return [a, c]; }
  const horaTxt = (h) => (h === '00:00' ? '00:00 (medianoche)' : h);
  function estado() {
    const { dia, min } = ahoraMadrid();
    const [a, c] = tramo(dia);
    if (min >= a && min < c) return { abierto: true, dia, hasta: F.horario[dia].cierra };
    const [ay, cy] = tramo((dia + 6) % 7);
    if (min + 1440 >= ay && min + 1440 < cy) return { abierto: true, dia, hasta: F.horario[(dia + 6) % 7].cierra };
    if (min < a) return { abierto: false, dia, abre: `hoy a las ${F.horario[dia].abre}` };
    const m = (dia + 1) % 7;
    return { abierto: false, dia, abre: `mañana (${F.horario[m].dia.toLowerCase()}) a las ${F.horario[m].abre}` };
  }

  // ------------------------------------------------------------ la página
  function pagina() {
    const e = estado();
    const est = $('#estado');
    if (est) {
      est.dataset.abierto = e.abierto ? 'si' : 'no';
      const h = F.horario[e.dia];
      est.lastElementChild.innerHTML = '';
      const b = document.createElement('b');
      b.textContent = e.abierto ? 'Abierto ahora' : 'Cerrado ahora';
      est.lastElementChild.append(b, document.createTextNode(e.abierto ? ` · hoy de ${h.abre} a ${h.cierra}` : ` · abre ${e.abre}`));
    }
    const fila = document.querySelector(`.horario tr[data-dia="${e.dia}"]`);
    if (fila) fila.classList.add('hoy');
    // chispas de la brasa
    const ch = $('#chispas');
    if (ch && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < 16; i++) {
        const s = document.createElement('span');
        s.style.left = `${20 + Math.random() * 65}%`;
        s.style.animationDelay = `${(Math.random() * 4.6).toFixed(2)}s`;
        s.style.animationDuration = `${(3.6 + Math.random() * 2.4).toFixed(2)}s`;
        s.style.setProperty('--dx', `${Math.round(Math.random() * 80 - 40)}px`);
        ch.append(s);
      }
    }
    // cabecera sólida al salir de la portada
    const cab = $('#cab'), portada = $('#inicio');
    if (cab && portada && 'IntersectionObserver' in window) {
      new IntersectionObserver(([x]) => cab.classList.toggle('solida', !x.isIntersecting), { rootMargin: '-80px 0px 0px 0px' }).observe(portada);
    } else if (cab) cab.classList.add('solida');
    // parte de la carta en la que estás
    const saltos = [...document.querySelectorAll('.saltos a')];
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((xs) => xs.forEach((x) => { if (x.isIntersecting) saltos.forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === `#${x.target.id}` ? 'true' : 'false')); }), { rootMargin: '-45% 0px -50% 0px' });
      saltos.forEach((a) => { const t = document.querySelector(a.getAttribute('href')); if (t && t.classList.contains('bloque')) io.observe(t); });
      // sección actual en el menú de la cabecera
      const menu = [...document.querySelectorAll('.menu a')];
      const io2 = new IntersectionObserver((xs) => xs.forEach((x) => { if (x.isIntersecting) menu.forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === `#${x.target.id}` ? 'true' : 'false')); }), { rootMargin: '-40% 0px -55% 0px' });
      menu.forEach((a) => { const t = document.querySelector(a.getAttribute('href')); if (t) io2.observe(t); });
    }
    // abierto/cerrado en la cabecera
    const pil = $('#pildora');
    if (pil) {
      pil.dataset.abierto = e.abierto ? 'si' : 'no';
      pil.lastElementChild.textContent = e.abierto ? `Abierto hasta las ${e.hasta}` : 'Cerrado ahora';
      pil.hidden = false;
    }
    hojas();
  }

  // ------------------------------------------------------------ animaciones por hojas de fotogramas (como en AJ7)
  // .sprite: gira siempre que se ve (la espada de la portada). .sprite-hover[data-giro]: la imagen fija se cambia por la
  // hoja al pasar el ratón; en pantallas táctiles, mientras la tarjeta está en el centro de la pantalla.
  function hojas() {
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const N = 24, COLS = 6, FILAS = 4;
    const pos = (k) => `${(k % COLS) * 100 / (COLS - 1)}% ${Math.floor(k / COLS) * 100 / (FILAS - 1)}%`;
    const activas = new Set();
    let t0 = 0;
    function bucle(t) {
      if (!activas.size) { t0 = 0; return; }
      if (!t0) t0 = t;
      for (const x of activas) {
        const k = Math.floor((t - x.inicio) / (1000 / x.fps)) % N;
        if (k !== x.k) { x.k = k; x.el.style.backgroundPosition = pos(k); }
      }
      requestAnimationFrame(bucle);
    }
    const arranca = (x) => { if (quieto || activas.has(x)) return; x.inicio = performance.now() - (x.k || 0) * (1000 / x.fps); activas.add(x); if (activas.size === 1) requestAnimationFrame(bucle); };
    const para = (x) => activas.delete(x);
    const carga = (url) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = url; });

    // espada de la portada
    document.querySelectorAll('.sprite[data-hoja]').forEach(async (el) => {
      const url = el.dataset.hoja;
      el.style.backgroundImage = `url("${url}")`;
      el.style.backgroundPosition = pos(0);
      const i = new Image(); i.src = url;
      i.onload = () => el.style.setProperty('--ar', (i.naturalWidth / COLS) / (i.naturalHeight / FILAS));
      const x = { el, fps: +el.dataset.fps || 12, k: 0 };
      if ('IntersectionObserver' in window) new IntersectionObserver(([v]) => (v.isIntersecting ? arranca(x) : para(x))).observe(el);
      else arranca(x);
    });

    // tarjetas con giro de 360°
    const tactil = matchMedia('(hover: none)').matches;
    document.querySelectorAll('[data-giro]').forEach((caja) => {
      const hoja = document.createElement('div');
      hoja.className = 'hoja';
      hoja.setAttribute('aria-hidden', 'true');
      caja.classList.add('sprite-hover');
      caja.append(hoja);
      const x = { el: hoja, fps: 14, k: 0 };
      let lista = null;
      const prepara = () => (lista ||= carga(caja.dataset.giro).then((ok) => { if (ok) { hoja.style.backgroundImage = `url("${caja.dataset.giro}")`; hoja.style.backgroundPosition = pos(0); } return ok; }));
      const on = async () => { if (quieto || !(await prepara())) return; caja.classList.add('anima'); arranca(x); };
      const off = () => { caja.classList.remove('anima'); para(x); x.k = 0; };
      const zona = caja.closest('.plato, .oferta, .taco-foto') || caja;
      if (!tactil) {
        zona.addEventListener('pointerenter', on);
        zona.addEventListener('pointerleave', off);
        zona.addEventListener('focusin', on);
        zona.addEventListener('focusout', off);
      } else if ('IntersectionObserver' in window) {
        new IntersectionObserver(([v]) => (v.isIntersecting ? on() : off()), { rootMargin: '-35% 0px -35% 0px' }).observe(caja);
      }
    });
  }

  // ------------------------------------------------------------ índice de la carta
  const PLATOS = [];
  for (const s of F.secciones) for (const p of s.platos) PLATOS.push({ ...p, sec: s.id });
  const EXTRAS = F.extras;
  const CLAVES = []; // [clave normalizada, [platos]]
  {
    const m = new Map();
    for (const p of PLATOS) for (const k of new Set([p.nombre, ...(p.claves || [])].map(norm))) { if (!m.has(k)) m.set(k, []); m.get(k).push(p); }
    for (const [k, l] of m) CLAVES.push([k, l]);
    CLAVES.sort((a, b) => b[0].length - a[0].length);
  }
  const NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
  function buscaPlatos(t) {
    t = t.replace(/\bmenus\b/g, 'menu').replace(/\btacos\b/g, 'taco').replace(/\bpizzas\b/g, 'pizza').replace(/\bdurums\b/g, 'durum'); // «2 menús kebab»
    const usados = []; const res = [];
    const libre = (i, j) => usados.every(([a, b]) => j <= a || i >= b);
    for (const [k, l] of CLAVES) {
      const re = new RegExp(`(?:^| )(${k.replace(/ /g, ' ')})s?(?= |$)`, 'g'); let m;
      while ((m = re.exec(t))) {
        const i = m.index + (m[0].startsWith(' ') ? 1 : 0), j = i + m[1].length;
        if (!libre(i, j)) continue;
        usados.push([i, j]);
        const antes = t.slice(Math.max(0, i - 12), i).trim().split(' ').pop();
        const cant = Number(antes) > 0 && Number(antes) < 50 ? Number(antes) : NUM[antes] || 1;
        res.push({ i, platos: l, cant });
      }
    }
    return res.sort((a, b) => a.i - b.i);
  }
  const buscaExtras = (t) => EXTRAS.filter((x) => x.claves.some((k) => new RegExp(`(^| )${norm(k)}( |$)`).test(t)));
  function variante(p, t) { return (p.variantes || []).find((v) => v.claves.some((k) => t.includes(norm(k)))); }

  // ------------------------------------------------------------ respuestas
  const R = (texto, extra = {}) => ({ texto, ...extra });
  const btn = (txt, decir) => ({ txt, decir: decir || txt });
  const lnk = (txt, href, wa) => ({ txt, href, wa });
  const MENU_INICIO = [btn('¿Qué me recomiendas?'), btn('¿Qué es un taco francés?'), btn('Precios de los tacos', 'tacos'), btn('¿Abrís hoy?'), btn('¿Dónde estáis?'), btn('Quiero hacer un pedido')];
  const tarjeta = (p, precio, nota) => ({ id: p.id, nombre: p.nombre, foto: p.render ? `3d/${p.render}` : p.foto, precio: precio ?? p.precio, nota: nota ?? p.lleva ?? '' });

  function horarioDe(t) {
    const e = estado();
    const festivo = /\b(festivo|festivos|navidad|nochebuena|nochevieja|ano nuevo|reyes|puente|semana santa|fiestas)\b/.test(t);
    let d = DIAS.findIndex((x) => new RegExp(`\\b${x}\\b`).test(t));
    if (/\bmanana\b/.test(t) && !/\bpor la manana\b/.test(t)) d = (e.dia + 1) % 7;
    if (festivo) return R(`En festivos el horario puede cambiar y no lo tengo confirmado 🙏 Llama al *${TEL}* antes de ir y te lo dicen al momento.\n\nEl horario normal es de *12:30* a *23:30* entre semana (miércoles, viernes y sábado hasta *medianoche*) y el domingo de *14:00* a *22:00*.`, { op: [lnk(`Llamar al ${TEL}`, telHref)] });
    if (d >= 0 && d !== e.dia) { const h = F.horario[d]; return R(`El *${h.dia.toLowerCase()}* abrimos de *${h.abre}* a *${horaTxt(h.cierra)}*.`, { op: [btn('Ver todo el horario', 'horario completo'), btn('¿Dónde estáis?')] }); }
    if (/\b(completo|semana|todos los dias|horarios)\b/.test(t)) return R(`🕐 Horario:\n${F.horario.map((h) => `${h.dia}: *${h.abre} – ${h.cierra}*`).join('\n')}\n\nEn festivos puede cambiar: si vas justo, llama al ${TEL}.`);
    const h = F.horario[e.dia];
    if (e.abierto) return R(`Sí, *ahora estamos abiertos* ✅ Hoy (${h.dia.toLowerCase()}) hasta las *${horaTxt(e.hasta)}*.`, { op: [btn('¿Dónde estáis?'), lnk('Pedir por WhatsApp', waHref('Hola, quería hacer un pedido'), true)] });
    return R(`Ahora mismo *estamos cerrados*. Abrimos *${e.abre}* (hoy, ${h.dia.toLowerCase()}, el horario es de ${h.abre} a ${horaTxt(h.cierra)}).`, { op: [btn('Ver todo el horario', 'horario completo')] });
  }

  function precios(hits, t) {
    const extras = buscaExtras(t);
    const lineas = []; const cards = []; let total = 0; const dudas = [];
    for (const h of hits) {
      if (h.platos.length > 1) { dudas.push(h.platos); continue; }
      const p = h.platos[0]; const v = variante(p, t);
      const pu = v ? v.precio : p.precio; total += pu * h.cant;
      lineas.push(`${h.cant > 1 ? `${h.cant} × ` : ''}*${p.nombre}${v ? ` ${v.nombre}` : ''}*: ${euros(pu)}${h.cant > 1 ? ` (${euros(pu * h.cant)})` : ''}${p.lleva && hits.length === 1 ? `\n${p.lleva}` : ''}`);
      cards.push(tarjeta(p, pu, v ? `${p.nombre} ${v.nombre}` : undefined));
      if (!v && p.variantes?.length && hits.length === 1) lineas.push(`También ${p.variantes.map((x) => `*${x.nombre}*: ${euros(x.precio)}`).join(', ')}.`);
    }
    for (const x of extras) { total += x.precio; lineas.push(`➕ *${x.nombre}*: +${euros(x.precio)}`); }
    if (dudas.length) {
      const l = dudas[0];
      return R(`Tenemos ${l.length} cosas con ese nombre, ¿cuál buscas?\n${l.map((p) => `• *${p.nombre}*: ${euros(p.precio)}${p.lleva ? ` · ${p.lleva}` : ''}`).join('\n')}`, { cards: l.map((p) => tarjeta(p)) });
    }
    const varios = cards.length + extras.length > 1 || hits.some((h) => h.cant > 1);
    const txt = `${lineas.join('\n')}${varios ? `\n\n*Total: ${euros(total)}*` : ''}`;
    const pedido = hits.filter((h) => h.platos.length === 1).map((h) => `${h.cant} × ${h.platos[0].nombre}${variante(h.platos[0], t) ? ` ${variante(h.platos[0], t).nombre}` : ''}`).concat(extras.map((x) => x.nombre.toLowerCase()));
    return R(txt, { cards, op: [lnk('Pedirlo por WhatsApp', waHref(`Hola, quería pedir: ${pedido.join(', ')}`), true), btn('¿Qué más me recomiendas?')] });
  }

  function lista(titulo, platos, nota) {
    return R(`${titulo}\n${platos.map((p) => `• *${p.nombre}*: ${euros(p.precio)}`).join('\n')}${nota ? `\n\n${nota}` : ''}`, { cards: platos.filter((p) => p.render || p.foto).slice(0, 3).map((p) => tarjeta(p)) });
  }
  const sec = (id) => PLATOS.filter((p) => p.sec === id);
  const P = (id) => PLATOS.find((p) => p.id === id);

  function responder(crudo) {
    const t = norm(crudo);
    if (!t) return R('Dime qué te apetece y te ayudo 🙂', { op: MENU_INICIO });
    // seguridad primero
    if (/https?:\/\/|www\.|bit\.ly/i.test(crudo)) return R('Por seguridad no abro enlaces que lleguen por el chat 🔒 ¿Te ayudo con la carta, el horario o cómo llegar?', { op: MENU_INICIO.slice(0, 3) });
    if (/\b(?:\d[ -]?){13,19}\b/.test(crudo) || /\bES\d{2}[ \d]{10,}/i.test(crudo)) return R('🔒 No escribas aquí números de tarjeta ni de cuenta: no hacen falta y este chat no los guarda. El pago se habla directamente con el local.');
    if (/\b(no puedo respirar|me ahogo|se me (ha )?hinchad|hinchazon|reaccion alergica|me ha sentado mal|me he puesto malo|intoxicacion|urgencia|ambulancia|anafila)/.test(t)) {
      return R(`⚠️ Si hay *hinchazón de cara o labios, dificultad para respirar* o va a peor, *llama ya al 112*.\n\nDespués avisa al local de la posible alergia al *${TEL}* para que lo revisen. Desde aquí no puedo valorar síntomas.`, { op: [lnk('Llamar al 112', 'tel:112'), lnk(`Llamar al local`, telHref)] });
    }
    // dietas y alérgenos: solo lo comprobado, y siempre al local
    if (/\b(alerg\w*|gluten|celiac\w*|celiaco|lactosa|intoleran\w*|frutos secos|cacahuete|marisco|huevo|sesamo|trazas)\b/.test(t)) {
      return R(`No tengo la información de alérgenos verificada (ni la de trazas o cómo se cocina cada cosa), así que no te puedo asegurar que algo sea apto 🙏\n\nAntes de pedir, pregunta en el local al *${TEL}*: ellos te dicen qué lleva cada plato.`, { op: [lnk(`Llamar al ${TEL}`, telHref), lnk('Preguntar por WhatsApp', waHref('Hola, tengo una alergia y quería saber qué puedo pedir'), true)] });
    }
    if (/\b(vegetarian\w*|vegan\w*|sin carne|no como carne)\b/.test(t)) {
      return R(`En la carta, sin carne, están:\n• *Menú Falafel*: ${euros(P('menu-falafel').precio)}\n• *Falafel* (6 uds): ${euros(P('falafel').precio)}\n• *Patatas fritas, deluxe o bravas*, *aros de cebolla* y *jalapeños con queso*.\n\nLo que no tengo confirmado es si se fríe todo en el mismo aceite o qué llevan las salsas: si es importante para ti, pregúntalo en el local al ${TEL}.`, { cards: [tarjeta(P('menu-falafel')), tarjeta(P('falafel'))] });
    }
    if (/\bhalal\b/.test(t)) return R(`Ese dato no lo tengo confirmado, y prefiero no decirte algo que no sé. Pregúntalo en el local al *${TEL}* o por WhatsApp.`, { op: [lnk('Preguntar por WhatsApp', waHref('Hola, ¿la carne es halal?'), true)] });
    if (/\b(salsa|salsas)\b/.test(t) && !buscaExtras(t).length) return R(`${F.salsa}\n\nQué salsas hay ese día te lo dicen en el local. Una salsa más cuesta +${euros(EXTRAS.find((x) => x.id === 'dos-salsas').precio)} (dos salsas).`);
    // pedidos: el local los gestiona por WhatsApp o teléfono (no se promete envío ni pago)
    const hits = buscaPlatos(t);
    const quierePedir = /\b(pedir|pedido|encarg\w*|domicilio|a casa|reparto|repart\w*|envio|envias|enviais|llevais|traeis|delivery|glovo|just eat|uber|para llevar|recoger|recogida)\b/.test(t) || /\bquiero (un|una|dos|tres|\d)\b/.test(t);
    if (quierePedir) {
      const domicilio = /\b(domicilio|a casa|reparto|repart\w*|envio|envias|enviais|llevais|traeis|delivery|glovo|just eat|uber)\b/.test(t);
      const lineas = hits.filter((h) => h.platos.length === 1).map((h) => `${h.cant} × ${h.platos[0].nombre}`);
      const msj = lineas.length ? `Hola, quería pedir: ${lineas.join(', ')}` : 'Hola, quería hacer un pedido';
      const base = domicilio
        ? `Los pedidos los coge el local por *WhatsApp (${WA})* o llamando al *${TEL}*. Si llevan a tu zona, el coste y cuánto tardan te lo confirman ellos ahí: yo no lo tengo confirmado.`
        : `Para pedir, escribe al WhatsApp del local (*${WA}*) o llama al *${TEL}*, y lo recoges en la calle San Roque, 1.`;
      const res = lineas.length ? precios(hits, t) : null;
      return R(`${res ? `${res.texto}\n\n` : ''}${base}${lineas.length ? '\n\nTe dejo el mensaje ya escrito 👇' : ''}`, { cards: res?.cards, op: [lnk('Enviar por WhatsApp', waHref(msj), true), lnk(`Llamar al ${TEL}`, telHref)] });
    }
    if (/\b(bizum|tarjeta|efectivo|datafono|pagar|pago)\b/.test(t)) return R(`Las formas de pago no las tengo confirmadas. Pregúntalo al hacer el pedido por WhatsApp (*${WA}*) o en el local.`, { op: [lnk('Preguntar por WhatsApp', waHref('Hola, ¿cómo se puede pagar?'), true)] });
    // horario y sitio
    if (/\b(horario|horarios|abierto|abiertos|abris|abre|abren|abrir|cerrado|cerrais|cierra|cierran|cerrar|hora|hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|festivo|festivos|navidad|nochebuena|nochevieja|reyes)\b/.test(t) && !hits.length) return horarioDe(t);
    if (/\b(donde|direccion|ubicacion|ubicados|llegar|maps|mapa|calle|sitio|local|estais|aparcar|aparcamiento|parking)\b/.test(t)) {
      const park = /\b(aparcar|aparcamiento|parking)\b/.test(t) ? '\n\nSobre aparcamiento no tengo datos del local.' : '';
      return R(`📍 Estamos en la *${F.direccion}*.${park}`, { op: [lnk('Abrir en Google Maps', F.mapa), btn('¿Abrís hoy?')], ir: 'visita' });
    }
    if (/\b(telefono|llamar|llamo|contacto|numero|whatsapp|whats|wasap|movil)\b/.test(t)) return R(`📞 Teléfono: *${TEL}*\n💬 WhatsApp: *${WA}*`, { op: [lnk('Llamar', telHref), lnk('Abrir WhatsApp', waHref('Hola'), true)] });
    if (/\b(reserv\w*|mesa|mesas|grupo|cumpleanos|terraza|wifi|internet|bano|aseo|trona|carrito|accesib\w*|silla de ruedas|tarta|catering)\b/.test(t)) return R(`Eso no lo tengo en la información del local y no quiero inventármelo. Te lo resuelven en un momento al *${TEL}* o por WhatsApp.`, { op: [lnk(`Llamar al ${TEL}`, telHref), lnk('Preguntar por WhatsApp', waHref(`Hola, una pregunta: ${crudo.slice(0, 200)}`), true)] });
    // qué es / recomendaciones
    if (/\b(que es|que son|que lleva|como es|como son|explica)\b/.test(t) && /\btaco|tacos\b/.test(t)) {
      return R('El *taco francés* no es el taco mexicano: es una tortilla de trigo grande, rellena de carne, patatas fritas y salsa, que se cierra y se tuesta a la plancha. Por fuera cruje y por dentro va todo caliente.\n\nPuedes elegir la carne: kebab, carne picada, salchicha, nuggets, pollo o atún.', { cards: [tarjeta(P('taco-kebab'), undefined, 'El más clásico')], op: [btn('Precios de los tacos', 'tacos'), btn('¿Cuál me recomiendas?', 'que taco me recomiendas')] });
    }
    if (/\b(recomiend\w*|recomendacion|aconsej\w*|sugier\w*|que pido|que me pido|que pedir|lo mejor|el mejor|la mejor|mas pedido|mas vendido|especialidad|estrella|primera vez|no se que|hambre)\b/.test(t)) {
      if (/\btaco|tacos\b/.test(t)) return R(`Si es tu primera vez, el *Taco de kebab* (${euros(P('taco-kebab').precio)}): es el clásico de la casa. Si quieres algo distinto, el de *carne picada* o el de *pollo* (${euros(P('taco-pollo').precio)}).\n\nY si tienes mucha hambre, pídelo con *doble carne* (+${euros(2)}).`, { cards: [tarjeta(P('taco-kebab'), undefined, 'El clásico de la casa')], op: [lnk('Pedirlo por WhatsApp', waHref('Hola, quería pedir: 1 × Taco de kebab'), true), btn('Ver todos los tacos', 'tacos')] });
      if (/\b(barat\w*|economic\w*|poco dinero)\b/.test(t)) return responder('lo mas barato');
      return R(`La especialidad de la casa son los *tacos franceses* 🔥\n• Para estrenarte: *Taco de kebab*, ${euros(P('taco-kebab').precio)}\n• Si quieres menú completo con patatas y bebida: *Menú Durum*, ${euros(P('menu-durum').precio)}\n• Para compartir: *Patatas deluxe con queso*, ${euros(6)}`, { cards: [tarjeta(P('taco-kebab'), undefined, 'La especialidad'), tarjeta(P('menu-durum')), tarjeta(P('patatas-deluxe'), 6, 'Con queso')], op: [lnk('Pedir por WhatsApp', waHref('Hola, quería hacer un pedido'), true)] });
    }
    if (/\b(barat\w*|economic\w*|poco dinero|menos de)\b/.test(t)) {
      const l = PLATOS.filter((p) => p.sec !== 'raciones').sort((a, b) => a.precio - b.precio).slice(0, 4);
      return lista('Lo más económico (con patatas y bebida en los menús):', l);
    }
    if (/\b(compartir|para picar|picoteo|entrantes|raciones|racion)\b/.test(t) && !hits.length) return lista('🍟 *Raciones* para picar o compartir:', sec('raciones'), 'Patatas fritas, deluxe y bravas también van *con queso* (+1 €).');
    // precios de platos concretos
    if (hits.length) return precios(hits, t);
    if (/\b(taco|tacos|frances|franceses|frensh)\b/.test(t)) return lista('🌯 *Tacos franceses*:', sec('tacos'), 'Todos con patatas y salsa dentro. Extras: doble carne +2 €, extra de carne +1,50 €.');
    if (/\b(menu|menus|combo|combos)\b/.test(t)) return lista('🍽️ *Menús* (con patatas y bebida):', sec('menus'));
    if (/\b(extra|extras|doble|queso)\b/.test(t) && buscaExtras(t).length === 0) return R(`Extras:\n${EXTRAS.map((x) => `• *${x.nombre}*: +${euros(x.precio)}`).join('\n')}\n\nPatatas fritas, deluxe y bravas *con queso*: +1 €.`);
    if (buscaExtras(t).length) return precios([], t);
    if (/\b(carta|precio|precios|cuanto|cuesta|que teneis|que hay|comida|comer|cenar)\b/.test(t)) return R('La carta tiene *tacos franceses*, *menús* (kebab, durum, box, plato, pizzas, hamburguesa, pollo) y *raciones*. ¿Qué te enseño?', { op: [btn('Tacos', 'tacos'), btn('Menús', 'menus'), btn('Raciones', 'raciones'), btn('Lo más barato', 'lo mas barato')], ir: 'carta' });
    if (/\b(bebida|bebidas|refresco|refrescos|cerveza|agua|coca|pepsi)\b/.test(t)) return R('Los *menús llevan bebida* incluida. Qué bebidas hay ese día te lo dicen en el local; en la carta no vienen detalladas.');
    // palabras sueltas (pollo, ternera, queso…): lo que las lleve
    const palabras = t.split(' ').filter((w) => w.length >= 4);
    const sueltos = PLATOS.filter((p) => palabras.some((w) => norm(`${p.nombre} ${p.lleva || ''}`).split(' ').some((y) => y.startsWith(w.replace(/s$/, '')))));
    if (sueltos.length && sueltos.length <= 14) return lista('Esto es lo que tengo que encaja:', sueltos.slice(0, 8));
    if (/^(hola|buenas|hey|ey|buenos dias|buenas tardes|buenas noches|holi|que tal)\b/.test(t)) return R(`¡Hola! 👋 Soy el asistente de *${F.nombre}*. Te ayudo con la carta, los precios, el horario o cómo llegar. ¿Qué te apetece?`, { op: MENU_INICIO });
    if (/\b(gracias|genial|perfecto|vale|ok|guay)\b/.test(t)) return R('¡A ti! Si te entra hambre, ya sabes dónde estamos 😄', { op: [lnk('Pedir por WhatsApp', waHref('Hola, quería hacer un pedido'), true)] });
    return R(`Eso no lo sé responder con la información que tengo 🙏 Puedo ayudarte con la carta, los precios, el horario o cómo llegar. Si es otra cosa, pregúntalo al local por WhatsApp y te contestan ellos.`, { op: [...MENU_INICIO.slice(0, 3), lnk('Preguntar por WhatsApp', waHref(crudo.slice(0, 300)), true)] });
  }

  // ------------------------------------------------------------ interfaz del chat
  const panel = $('#asis'), boton = $('#asisBtn'), cuerpo = $('#asisCuerpo'), form = $('#asisForm'), entrada = $('#asisTexto');
  const historial = [];
  const GUARDA = 'sanroque-chat';
  function conNegritas(el, texto) { // *así* → <b>, el resto como texto (nunca innerHTML con lo que escribe el visitante)
    String(texto).split(/(\*[^*\n]+\*)/g).forEach((trozo) => {
      if (/^\*[^*]+\*$/.test(trozo)) { const b = document.createElement('b'); b.textContent = trozo.slice(1, -1); el.append(b); } else if (trozo) el.append(document.createTextNode(trozo));
    });
  }
  function irA(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (matchMedia('(max-width: 720px)').matches) cerrar(false);
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    if (el.classList.contains('plato') || el.classList.contains('fila')) { el.classList.remove('destello'); void el.offsetWidth; el.classList.add('destello'); }
  }
  function pinta(m, animar = true) {
    if (m.quien === 'yo') { const d = document.createElement('div'); d.className = 'msj yo'; d.textContent = m.texto; cuerpo.append(d); return; }
    const d = document.createElement('div'); d.className = 'msj bot'; conNegritas(d, m.texto); cuerpo.append(d);
    if (m.cards?.length) {
      const c = document.createElement('div'); c.className = 'tarjetas';
      for (const x of m.cards) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'tarjeta';
        b.setAttribute('aria-label', `Ver ${x.nombre} en la carta`);
        if (x.foto) { const i = document.createElement('img'); i.src = `img/${x.foto}.webp`; i.alt = ''; i.width = 52; i.height = 52; b.append(i); } else { const s = document.createElement('span'); s.className = 'sinfoto'; s.textContent = '🌯'; s.setAttribute('aria-hidden', 'true'); b.append(s); }
        const tx = document.createElement('span'); const n = document.createElement('b'); n.textContent = x.nombre; tx.append(n);
        if (x.nota) { const s = document.createElement('small'); s.textContent = x.nota; tx.append(s); }
        const pr = document.createElement('span'); pr.className = 'pr'; pr.textContent = euros(x.precio);
        b.append(tx, pr); b.addEventListener('click', () => irA(`p-${x.id}`)); c.append(b);
      }
      cuerpo.append(c);
    }
    if (m.op?.length) {
      const o = document.createElement('div'); o.className = 'opciones';
      for (const x of m.op) {
        if (x.href) { const a = document.createElement('a'); a.href = x.href; a.textContent = x.txt; if (/^https?:/.test(x.href)) { a.target = '_blank'; a.rel = 'noopener'; } if (x.wa) a.className = 'wa'; o.append(a); }
        else { const b = document.createElement('button'); b.type = 'button'; b.textContent = x.txt; b.addEventListener('click', () => enviar(x.decir)); o.append(b); }
      }
      cuerpo.append(o);
    }
    if (animar && m.ir) irA(m.ir);
  }
  function guarda() { try { sessionStorage.setItem(GUARDA, JSON.stringify(historial.slice(-30))); } catch (_) { /* sin almacenamiento: no pasa nada */ } }
  function baja() { cuerpo.scrollTop = cuerpo.scrollHeight; }
  let ocupado = false;
  function enviar(texto) {
    texto = String(texto || '').trim().slice(0, 300);
    if (!texto || ocupado) return;
    const visible = texto.replace(/\b(?:\d[ -]?){13,19}\b/g, '•••• (tapado)');
    const yo = { quien: 'yo', texto: visible }; historial.push(yo); pinta(yo); baja();
    ocupado = true;
    const esc = document.createElement('div'); esc.className = 'escribiendo'; esc.setAttribute('aria-label', 'Escribiendo'); esc.innerHTML = '<i></i><i></i><i></i>'; cuerpo.append(esc); baja();
    setTimeout(() => {
      esc.remove();
      let r; try { r = responder(texto); } catch (err) { r = R(`Se me ha liado algo 😅 Pregúntalo al local por WhatsApp (${WA}) y te contestan.`, { op: [lnk('Abrir WhatsApp', waHref(texto), true)] }); }
      const m = { quien: 'bot', ...r }; historial.push(m); pinta(m); guarda(); baja(); ocupado = false;
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420);
  }
  let antesDeAbrir = null;
  function abrir(pregunta) {
    antesDeAbrir = document.activeElement;
    panel.classList.add('abierto'); boton.setAttribute('aria-expanded', 'true');
    if (!cuerpo.childElementCount) {
      let previo = []; try { previo = JSON.parse(sessionStorage.getItem(GUARDA) || '[]'); } catch (_) { previo = []; }
      if (previo.length) { previo.forEach((m) => { historial.push(m); pinta(m, false); }); }
      else { const h = { quien: 'bot', texto: `¡Hola! 👋 Soy el asistente de *${F.nombre}*. Te digo qué lleva cada plato, cuánto cuesta, si estamos abiertos y cómo llegar.\n\n¿Qué te apetece hoy?`, op: MENU_INICIO }; historial.push(h); pinta(h); }
    }
    baja();
    if (pregunta) enviar(pregunta);
    setTimeout(() => entrada.focus({ preventScroll: true }), 60);
  }
  function cerrar(devolverFoco = true) {
    panel.classList.remove('abierto'); boton.setAttribute('aria-expanded', 'false');
    if (devolverFoco) (antesDeAbrir && document.contains(antesDeAbrir) ? antesDeAbrir : boton).focus({ preventScroll: true });
  }
  if (panel && boton) {
    boton.addEventListener('click', () => abrir());
    $('#asisCierra').addEventListener('click', () => cerrar());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('abierto')) cerrar(); });
    form.addEventListener('submit', (e) => { e.preventDefault(); const v = entrada.value; entrada.value = ''; enviar(v); });
    document.querySelectorAll('[data-asis]').forEach((b) => b.addEventListener('click', () => abrir(b.dataset.asis)));
  }
  pagina();
  window.__asistenteSanRoque = responder; // para las pruebas automáticas
})();
