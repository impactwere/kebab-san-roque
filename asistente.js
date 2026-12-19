/* Kebab San Roque · página y asistente de la carta (sin servidor: responde con window.FICHA).
   Reglas de Memoria general aplicadas (Restaurante y webs): precio de cada plato aunque vaya mezclado (C0882), variantes y extras
   con el total ya calculado (C0561, C0568), «hoy» con el horario y el estado real (C0432) y la próxima apertura (C0877, C0883),
   nada de alérgenos, cocina, envío, pagos, mesas ni servicios que no estén en la ficha (C0438, C0879, C0894, C0881, W0031),
   ante una reacción alérgica primero el 112 y el teléfono del local (C0526, C0527, C0596), domicilio antes que recogida (C0886),
   todo lo que escribe el visitante se pinta como texto (W0006). La web es solo informativa: no se piden ni se encargan platos
   desde aquí, ni se manda a WhatsApp; si alguien quiere pedir o preguntar algo que no sabemos, se le da el teléfono del local. */
(() => {
  'use strict';
  const F = window.FICHA;
  if (!F) return;
  const $ = (s, r = document) => r.querySelector(s);
  const TEL = F.telefono;
  const telHref = `tel:+34${TEL.replace(/\D/g, '')}`;
  const euros = (x) => `${x.toFixed(2).replace('.', ',')} €`;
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
    }
    // abierto/cerrado en la cabecera
    const pil = $('#pildora');
    if (pil) {
      pil.dataset.abierto = e.abierto ? 'si' : 'no';
      pil.lastElementChild.textContent = e.abierto ? `Abierto hasta las ${e.hasta}` : 'Cerrado ahora';
      pil.hidden = false;
    }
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
  const MENU_INICIO = [btn('¿Qué me recomiendas?'), btn('¿Qué es un taco francés?'), btn('Durum o kebab, ¿cuál?', 'diferencia entre menu durum y menu kebab'), btn('Tengo 8 €, ¿qué pido?', 'tengo 8 euros que pido'), btn('Somos 4', 'somos 4 personas'), btn('¿Abrís hoy?'), btn('¿Dónde estáis?')];
  const tarjeta = (p, precio, nota) => ({ id: p.id, nombre: p.nombre, foto: p.foto, precio: precio ?? p.precio, nota: nota ?? p.lleva ?? '' });

  function horarioDe(t) {
    const e = estado();
    const festivo = /\b(festivo|festivos|navidad|nochebuena|nochevieja|ano nuevo|reyes|puente|semana santa|fiestas)\b/.test(t);
    let d = DIAS.findIndex((x) => new RegExp(`\\b${x}\\b`).test(t));
    if (/\bmanana\b/.test(t) && !/\bpor la manana\b/.test(t)) d = (e.dia + 1) % 7;
    if (festivo) return R(`En festivos el horario puede cambiar y no lo tengo confirmado 🙏 Llama al *${TEL}* antes de ir y te lo dicen al momento.\n\nEl horario normal es de *12:30* a *23:30* entre semana (miércoles, viernes y sábado hasta *medianoche*) y el domingo de *14:00* a *22:00*.`, { op: [lnk(`Llamar al ${TEL}`, telHref)] });
    if (d >= 0 && d !== e.dia) { const h = F.horario[d]; return R(`El *${h.dia.toLowerCase()}* abrimos de *${h.abre}* a *${horaTxt(h.cierra)}*.`, { op: [btn('Ver todo el horario', 'horario completo'), btn('¿Dónde estáis?')] }); }
    if (/\b(completo|semana|todos los dias|horarios)\b/.test(t)) return R(`🕐 Horario:\n${F.horario.map((h) => `${h.dia}: *${h.abre} – ${h.cierra}*`).join('\n')}\n\nEn festivos puede cambiar: si vas justo, llama al ${TEL}.`);
    const h = F.horario[e.dia];
    if (e.abierto) return R(`Sí, *ahora estamos abiertos* ✅ Hoy (${h.dia.toLowerCase()}) hasta las *${horaTxt(e.hasta)}*.`, { op: [btn('¿Dónde estáis?'), btn('¿Qué me recomiendas?')] });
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
    return R(txt, { cards, op: [btn('¿Qué más me recomiendas?')] });
  }

  function lista(titulo, platos, nota) {
    return R(`${titulo}\n${platos.map((p) => `• *${p.nombre}*: ${euros(p.precio)}`).join('\n')}${nota ? `\n\n${nota}` : ''}`, { cards: platos.filter((p) => p.foto).slice(0, 3).map((p) => tarjeta(p)) });
  }
  const sec = (id) => PLATOS.filter((p) => p.sec === id);
  const P = (id) => PLATOS.find((p) => p.id === id);
  const hay = (...ids) => ids.every((id) => P(id));
  const exPr = (id) => { const x = EXTRAS.find((y) => y.id === id); return x ? euros(x.precio) : null; };
  const estrellas = () => { const l = PLATOS.filter((p) => (p.etiquetas || []).includes('estrella')); return l.length ? l : ['tacos', 'menus', 'raciones'].map((s) => sec(s)[0]).filter(Boolean); };
  // «con queso»: el suplemento real sale de las variantes de la carta
  const quesoTxt = () => { const l = PLATOS.filter((p) => (p.variantes || []).some((v) => v.nombre === 'con queso')); return l.length ? `*Con queso*: ${l.map((p) => `${p.nombre.toLowerCase()} ${euros(p.variantes.find((v) => v.nombre === 'con queso').precio)}`).join(', ')}.` : ''; };
  const fichaBtn = (p, txt) => ({ txt: txt || `Ver la ficha de ${p.nombre}`, ficha: p.id });
  const ALERG = F.alergenos || {};
  const ALERG_CLAVES = { gluten: /\b(gluten|celiac\w*|trigo)\b/, lacteos: /\b(lact\w*|leche|queso|lacteo\w*)\b/, huevo: /\b(huevo|huevos)\b/, pescado: /\b(pescado|pescados)\b/,
    moluscos: /\b(molusco\w*|calamar\w*)\b/, crustaceos: /\b(crustace\w*|marisco\w*|gamba\w*)\b/, soja: /\b(soja)\b/, sesamo: /\b(sesamo)\b/, mostaza: /\b(mostaza)\b/,
    'frutos-secos': /\b(frutos secos|frutos de cascara|nuez|nueces|almendra\w*|avellana\w*|pistacho\w*)\b/, cacahuetes: /\b(cacahuete\w*|mani)\b/, apio: /\b(apio)\b/, sulfitos: /\b(sulfito\w*)\b/, altramuces: /\b(altramu\w*)\b/ };
  const etq = (p) => (p.etiquetas || []).map((x) => F.etiquetas?.[x]?.txt).filter(Boolean);
  let ultimo = null; // último plato del que se habló, para «¿y qué lleva?»
  function platosDe(hits) { const v = []; for (const h of hits) for (const p of h.platos) if (!v.includes(p)) v.push(p); return v; }

  function queLleva(p) {
    ultimo = p;
    const et = etq(p);
    return R(`*${p.nombre}* · ${euros(p.precio)}${et.length ? ` · ${et.join(' · ')}` : ''}\n${p.desc || ''}\n\nLleva: ${(p.ingredientes || []).join(', ').toLowerCase()}.${p.carnes ? `\nCarne a elegir: ${p.carnes.join(', ').toLowerCase()}.` : ''}${p.conExtras ? `\nExtras: doble carne +2 €, extra de carne +1,50 €.` : ''}`,
      { cards: [tarjeta(p)], op: [fichaBtn(p), btn(`Alérgenos del ${p.nombre}`, `alergenos del ${p.nombre}`)] });
  }
  function alergenosDe(lista) {
    const l = lista.slice(0, 3); ultimo = l[0];
    const filas = l.map((p) => `• *${p.nombre}*: ${(p.alergenos || []).length ? p.alergenos.map((a) => (ALERG[a] || a).toLowerCase()).join(', ') : Array.isArray(p.alergenos) ? 'ninguno de los 14 principales en la receta' : 'sin datos todavía, pregúntalo en el local'}`);
    return R(`Según la ficha (orientativa, *el local aún no la ha confirmado*):\n${filas.join('\n')}\n\nTodo se hace en la misma cocina y freidora, así que puede haber trazas: no te puedo asegurar que sea apto. Si tienes una alergia, pregúntalo antes en el local al *${TEL}*.`,
      { cards: l.map((p) => tarjeta(p)), op: [...l.slice(0, 2).map((p) => fichaBtn(p)), lnk(`Llamar al ${TEL}`, telHref)] });
  }
  function compara(a, b) {
    ultimo = b;
    const linea = (p) => `• *${p.nombre}* · ${euros(p.precio)}\n  ${p.desc || p.lleva || ''}`;
    const dif = Math.abs(a.precio - b.precio);
    const barato = a.precio < b.precio ? a : b;
    const soloA = (a.ingredientes || []).filter((x) => !(b.ingredientes || []).includes(x)).slice(0, 2);
    const soloB = (b.ingredientes || []).filter((x) => !(a.ingredientes || []).includes(x)).slice(0, 2);
    const conBebida = [a, b].filter((p) => /bebida/i.test(p.lleva || '') || (p.ingredientes || []).includes('Bebida'));
    let txt = `${linea(a)}\n${linea(b)}\n\n`;
    txt += dif < 0.01 ? `Cuestan *lo mismo*.` : `El *${barato.nombre}* sale *${euros(dif)} más barato*.`;
    if (soloA.length || soloB.length) txt += `\nLa diferencia: ${soloA.length ? `el ${a.nombre} lleva ${soloA.join(' y ').toLowerCase()}` : ''}${soloA.length && soloB.length ? '; ' : ''}${soloB.length ? `el ${b.nombre} lleva ${soloB.join(' y ').toLowerCase()}` : ''}.`;
    if (conBebida.length === 1) txt += `\nSolo el *${conBebida[0].nombre}* incluye patatas y bebida.`;
    else if (conBebida.length === 2) txt += `\nLos dos son menú con bebida.`;
    const estrella = [a, b].find((p) => (p.etiquetas || []).includes('estrella'));
    if (estrella) txt += `\nSi dudas, el *${estrella.nombre}* es el plato estrella de la casa.`;
    return R(txt, { cards: [tarjeta(a), tarjeta(b)], op: [fichaBtn(a), fichaBtn(b)] });
  }
  const NUMS = { una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
  function presupuesto(euro, gente) {
    const porCabeza = euro / gente;
    const opciones = PLATOS.filter((p) => p.sec !== 'raciones' && p.precio <= porCabeza + 0.001).sort((x, y) => y.precio - x.precio);
    if (!opciones.length) {
      const min = PLATOS.filter((p) => p.sec !== 'raciones').sort((x, y) => x.precio - y.precio)[0];
      const r = PLATOS.filter((p) => p.sec === 'raciones' && p.precio <= porCabeza + 0.001).sort((x, y) => y.precio - x.precio);
      return R(`Con ${euros(euro)}${gente > 1 ? ` para ${gente}` : ''} no llega para un menú (el más económico es el *${min.nombre}*, ${euros(min.precio)}).${r.length ? `\n\nSí da para una ración: ${r.slice(0, 3).map((p) => `*${p.nombre}* (${euros(p.precio)})`).join(', ')}.` : ''}`, { cards: [tarjeta(min)] });
    }
    const top = opciones.slice(0, 4);
    const sobra = porCabeza - top[0].precio;
    const racion = gente > 1 ? PLATOS.filter((p) => p.sec === 'raciones' && p.precio <= euro - top[0].precio * gente + 0.001).sort((x, y) => y.precio - x.precio)[0] : null;
    let txt = `Con ${euros(euro)}${gente > 1 ? ` para ${gente} (${euros(porCabeza)} por persona)` : ''} te da para:\n${top.map((p) => `• *${p.nombre}*: ${euros(p.precio)}${p.lleva ? ` · ${p.lleva}` : ''}`).join('\n')}`;
    if (gente > 1 && racion) txt += `\n\nY si pedís ${gente} × ${top[0].nombre} (${euros(top[0].precio * gente)}), aún os llega para unas *${racion.nombre}* (${euros(racion.precio)}) para compartir: total *${euros(top[0].precio * gente + racion.precio)}*.`;
    else if (gente === 1 && sobra >= 1) txt += `\n\nCon el *${top[0].nombre}* aún te sobran ${euros(sobra)}${EXTRAS.find((x) => x.id === 'doble-carne' && sobra >= x.precio) ? `: da para *doble carne* (+${exPr('doble-carne')})` : ''}.`;
    return R(txt, { cards: top.slice(0, 3).map((p) => tarjeta(p)), op: [fichaBtn(top[0]), btn('¿Qué me recomiendas?')] });
  }
  function paraGrupo(n) {
    const tacos = Math.ceil(n / 2), menus = n - tacos;
    const tk = P('taco-kebab') || sec('tacos')[0] || sec('menus')[0], md = P('menu-durum') || sec('menus')[0] || tk;
    const rs = sec('raciones'), rac = (n >= 4 ? [P('patatas-deluxe') || rs[0], P('alitas') || rs[1]] : [P('patatas-deluxe') || rs[0]]).filter((x, i, l) => x && l.indexOf(x) === i);
    if (!tk) return R(`Ahora mismo no tengo la carta a mano. Llama al *${TEL}* y os preparan algo para ${n}.`, { op: [lnk(`Llamar al ${TEL}`, telHref)] });
    const total = tacos * tk.precio + menus * md.precio + rac.reduce((t, p) => t + p.precio, 0);
    return R(`Para *${n}* os propongo:\n• ${tacos} × *${tk.nombre}* (${euros(tk.precio)})${tk.id === 'taco-kebab' ? ': el plato estrella' : ''}\n${menus ? `• ${menus} × *${md.nombre}* (${euros(md.precio)})${md.sec === 'menus' ? ', con patatas y bebida' : ''}\n` : ''}${rac.map((p) => `• 1 × *${p.nombre}* para compartir (${euros(p.precio)})`).join('\n')}\n\n*Total: ${euros(total)}* (${euros(total / n)} por persona).`,
      { cards: [tk, md, rac[0]].filter((x, i, l) => x && l.indexOf(x) === i).map((x) => tarjeta(x)), op: [btn('Lo más barato', 'lo mas barato')] });
  }

  function responder(crudo) {
    const t = norm(crudo);
    if (!t) return R('Dime qué te apetece y te ayudo 🙂', { op: MENU_INICIO });
    // seguridad primero
    if (/https?:\/\/|www\.|bit\.ly/i.test(crudo)) return R('Por seguridad no abro enlaces que lleguen por el chat 🔒 ¿Te ayudo con la carta, el horario o cómo llegar?', { op: MENU_INICIO.slice(0, 3) });
    if (/\b(?:\d[ -]?){13,19}\b/.test(crudo) || /\bES\d{2}[ \d]{10,}/i.test(crudo)) return R('🔒 No escribas aquí números de tarjeta ni de cuenta: no hacen falta y este chat no los guarda. El pago se habla directamente con el local.');
    if (/\b(no puedo respirar|me ahogo|se me (ha )?hinchad|hinchazon|reaccion alergica|me ha sentado mal|me he puesto malo|intoxicacion|urgencia|ambulancia|anafila)/.test(t)) {
      return R(`⚠️ Si hay *hinchazón de cara o labios, dificultad para respirar* o va a peor, *llama ya al 112*.\n\nDespués avisa al local de la posible alergia al *${TEL}* para que lo revisen. Desde aquí no puedo valorar síntomas.`, { op: [lnk('Llamar al 112', 'tel:112'), lnk(`Llamar al local`, telHref)] });
    }
    const hits0 = buscaPlatos(t);
    let nombrados = platosDe(hits0);
    const anafora = !nombrados.length && ultimo && /^(y |e )?(que|cuanto|cuales|tiene|lleva|alergenos|ingredientes|y eso|de que)\b/.test(t) && t.split(' ').length <= 6;
    if (anafora) nombrados = [ultimo];
    // dietas y alérgenos: los de la ficha, siempre como orientativos y al local (C0595, C0562)
    const preguntaAlergia = /\b(alerg\w*|gluten|celiac\w*|celiaco|lactosa|intoleran\w*|frutos secos|cacahuete|marisco|huevo|sesamo|trazas|soja|mostaza|pescado|molusco\w*)\b/.test(t);
    if (preguntaAlergia && nombrados.length && !/\b(celiac\w*|celiaco)\b/.test(t)) return alergenosDe(nombrados);
    if (preguntaAlergia) {
      return R(`No tengo la información de alérgenos verificada por el local (ni la de trazas o cómo se cocina cada cosa), así que no te puedo asegurar que algo sea apto 🙏\n\nEn la ficha de cada plato tienes sus alérgenos *orientativos*, pero antes de comer pregunta en el local al *${TEL}*: ellos te dicen qué lleva cada plato.`, { op: [lnk(`Llamar al ${TEL}`, telHref)] });
    }
    if (/\b(vegetarian\w*|vegan\w*|sin carne|no como carne)\b/.test(t)) {
      if (!hay('menu-falafel', 'falafel')) { const l = PLATOS.filter((p) => (p.etiquetas || []).includes('sincarne')); return l.length ? lista('🌱 Sin carne, en la carta:', l, `Si es importante para ti cómo se cocina, pregúntalo en el local al ${TEL}.`) : R(`No tengo marcado ningún plato sin carne en la carta. Pregúntalo en el local al *${TEL}*.`, { op: [lnk(`Llamar al ${TEL}`, telHref)] }); }
      return R(`En la carta, sin carne, están:\n• *Menú Falafel*: ${euros(P('menu-falafel').precio)}\n• *Falafel* (6 uds): ${euros(P('falafel').precio)}\n• *Patatas fritas, deluxe o bravas*, *aros de cebolla* y *jalapeños con queso*.\n\nLo que no tengo confirmado es si se fríe todo en el mismo aceite o qué llevan las salsas: si es importante para ti, pregúntalo en el local al ${TEL}.`, { cards: [tarjeta(P('menu-falafel')), tarjeta(P('falafel'))] });
    }
    if (/\bhalal\b/.test(t)) return R(`Ese dato no lo tengo confirmado, y prefiero no decirte algo que no sé. Pregúntalo en el local o al *${TEL}*.`, { op: [lnk(`Llamar al ${TEL}`, telHref)] });
    if (/\b(salsa|salsas)\b/.test(t) && !buscaExtras(t).length) return R(`${F.salsa}\n\nQué salsas hay ese día te lo dicen en el local. Una salsa más cuesta +${euros(EXTRAS.find((x) => x.id === 'dos-salsas').precio)} (dos salsas).`);
    // comparar dos platos
    const unicos = platosDe(hits0.filter((h) => h.platos.length === 1));
    if (unicos.length >= 2 && /\b(diferencia\w*|compar\w*|vs|versus|mejor|cual|que me pido|o)\b/.test(t)) return compara(unicos[0], unicos[1]);
    // qué lleva / ingredientes / cómo es un plato concreto
    if (/\b(que lleva|que llevan|lleva|llevan|ingrediente\w*|de que es|de que son|como es|como son|que tiene|que trae|que viene|descripcion|ficha|ensena\w*|ver)\b/.test(t) && nombrados.length && !/\btaco frances|tacos franceses|que es un taco\b/.test(t)) {
      if (nombrados.length > 1 && !anafora) return R(`¿De cuál te digo lo que lleva?\n${nombrados.slice(0, 4).map((p) => `• *${p.nombre}*: ${euros(p.precio)}`).join('\n')}`, { cards: nombrados.slice(0, 3).map((p) => tarjeta(p)), op: nombrados.slice(0, 3).map((p) => btn(p.nombre, `que lleva el ${p.nombre}`)) });
      return queLleva(nombrados[0]);
    }
    // presupuesto: «tengo 10 euros», «somos 3 con 25 €»
    const dinero = /(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|eur|pavos|napos)\b/.exec(t);
    const gente = (() => { const m = /\b(?:para|somos|seremos|semos)\s+(\d+|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b(?:\s+personas?)?/.exec(t); if (!m) return 0; return Number(m[1]) || NUMS[m[1]] || 0; })();
    if (dinero && (gente >= 2 || /\b(tengo|tenemos|con|presupuesto|menos de|hasta|maximo|gastar|llevo|llevamos|me llega|nos llega|da para|que puedo|que podemos|que me pido|que pido|que pedimos|entre todos)\b/.test(t))) return presupuesto(Number(dinero[1].replace(',', '.')), Math.max(1, gente));
    if (gente >= 2 && !hits0.length && !/\b(reserv\w*|mesa|mesas)\b/.test(t)) return paraGrupo(Math.min(gente, 12));
    if (/\b(picante|picantes|pique|picar fuerte|pica)\b/.test(t) && !hits0.length) { const l = PLATOS.filter((p) => (p.etiquetas || []).includes('picante')); return lista('🌶️ Lo que pica:', l, 'Y cualquier plato lo puedes pedir con salsa picante: dilo al pedir.'); }
    // ofertas: los platos que el dueño marca con la etiqueta «Oferta» en el panel (con el precio de antes si lo puso)
    if (/\b(oferta\w*|promo\w*|descuento\w*|rebaja\w*)\b/.test(t) && !hits0.length) { const l = PLATOS.filter((p) => (p.etiquetas || []).includes('oferta') || p.precioAntes > p.precio); /* con etiqueta o con precio tachado */ if (l.length) return R(`🏷️ En oferta ahora:\n${l.map((p) => `• *${p.nombre}*: ${euros(p.precio)}${p.precioAntes > p.precio ? ` (antes ${euros(p.precioAntes)})` : ''}`).join('\n')}`, { cards: l.slice(0, 3).map((p) => tarjeta(p)), op: [fichaBtn(l[0])] }); }
    if (/\b(nuevo|nuevos|novedad\w*|ultimo que|recien)\b/.test(t) && !hits0.length) { const l = PLATOS.filter((p) => (p.etiquetas || []).includes('nuevo')); if (l.length) return R(`✨ Lo nuevo de la carta: ${l.map((p) => `*${p.nombre}* (${euros(p.precio)})`).join(', ')}.\n${l[0].desc || ''}`, { cards: l.map((p) => tarjeta(p)), op: [fichaBtn(l[0])] }); }
    // pedidos: la web es informativa; no se pide desde aquí (ni se promete envío ni pago)
    const hits = hits0;
    const quierePedir = /\b(pedir|pedido|encarg\w*|domicilio|a casa|reparto|repart\w*|envio|envias|enviais|llevais|traeis|delivery|glovo|just eat|uber|para llevar|recoger|recogida)\b/.test(t) || /\bquiero (un|una|dos|tres|\d)\b/.test(t);
    if (quierePedir) {
      const lineas = hits.filter((h) => h.platos.length === 1);
      const res = lineas.length ? precios(hits, t) : null;
      return R(`${res ? `${res.texto}\n\n` : ''}Esta web es solo informativa: desde aquí no se hacen pedidos. Si quieres saber si preparan para llevar o a domicilio, llama al local al *${TEL}* o pásate por la calle San Roque, 1.`, { cards: res?.cards, op: [lnk(`Llamar al ${TEL}`, telHref), btn('¿Dónde estáis?')] });
    }
    if (/\b(bizum|tarjeta|efectivo|datafono|pagar|pago)\b/.test(t)) return R(`Las formas de pago no las tengo confirmadas. Pregúntalo en el local o al *${TEL}*.`, { op: [lnk(`Llamar al ${TEL}`, telHref)] });
    // horario y sitio
    if (/\b(horario|horarios|abierto|abiertos|abris|abre|abren|abrir|cerrado|cerrais|cierra|cierran|cerrar|hora|hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|festivo|festivos|navidad|nochebuena|nochevieja|reyes)\b/.test(t) && !hits.length) return horarioDe(t);
    if (/\b(donde|direccion|ubicacion|ubicados|llegar|maps|mapa|calle|sitio|local|estais|aparcar|aparcamiento|parking)\b/.test(t)) {
      const park = /\b(aparcar|aparcamiento|parking)\b/.test(t) ? '\n\nSobre aparcamiento no tengo datos del local.' : '';
      return R(`📍 Estamos en la *${F.direccion}*.${park}`, { op: [lnk('Abrir en Google Maps', F.mapa), btn('¿Abrís hoy?')], ir: 'visita' });
    }
    // pedir una persona va antes que nada (si no, «persona» casaba con los menús «para 2 personas»): siempre hay un humano detrás
    if (/\b(hablar|habla|hable|atienda|atender|pasame|pasa me|ponme|contactar)\b.{0,25}\b(persona|humano|alguien|encargad[oa]|camarer[oa]|duen[oa]|local)\b|\bpersona real\b|\b(un|una) humano\b|\bno quiero (un|una|al) (bot|maquina|robot)\b/.test(t)) return R(`Claro: llama o escribe al local y te atiende una persona 📞 *${TEL}* (por confirmar). Yo soy un asistente automático y solo sé lo que pone en la carta.`, { op: [lnk(`Llamar al ${TEL}`, telHref)] });
    if (/\b(telefono|llamar|llamo|contacto|numero|whatsapp|whats|wasap|movil)\b/.test(t)) return R(`📞 Teléfono del local: *${TEL}*\n📍 Calle San Roque, 1 · Guadalajara`, { op: [lnk('Llamar', telHref), btn('¿Abrís hoy?')] });
    if (/\b(reserv\w*|mesa|mesas|grupo|cumpleanos|terraza|wifi|internet|bano|aseo|trona|carrito|accesib\w*|silla de ruedas|tarta|catering)\b/.test(t)) return R(`Eso no lo tengo en la información del local y no quiero inventármelo. Te lo resuelven en un momento al *${TEL}*.`, { op: [lnk(`Llamar al ${TEL}`, telHref)] });
    // qué es / recomendaciones
    if (/\b(que es|que son|que lleva|como es|como son|explica)\b/.test(t) && /\btaco|tacos\b/.test(t)) {
      return R('El *taco francés* no es el taco mexicano: es una tortilla de trigo grande, rellena de carne, patatas fritas y salsa, que se cierra y se tuesta a la plancha. Por fuera cruje y por dentro va todo caliente.\n\nPuedes elegir la carne: kebab, carne picada, salchicha, nuggets, pollo o atún.', { cards: P('taco-kebab') ? [tarjeta(P('taco-kebab'), undefined, 'El más clásico')] : [], op: [btn('Precios de los tacos', 'tacos'), btn('¿Cuál me recomiendas?', 'que taco me recomiendas')] });
    }
    if (/\b(recomiend\w*|recomendacion|aconsej\w*|sugier\w*|que pido|que me pido|que pedir|lo mejor|el mejor|la mejor|mas pedido|mas vendido|especialidad|estrella|primera vez|no se que|hambre)\b/.test(t)) {
      if (/\btaco|tacos\b/.test(t) && !hay('taco-kebab', 'taco-pollo')) return sec('tacos').length ? lista('🌯 *Tacos franceses*:', sec('tacos'), exPr('doble-carne') ? `Si tienes mucha hambre, pídelo con *doble carne* (+${exPr('doble-carne')}).` : '') : R('Ahora mismo no hay tacos en la carta. ¿Te enseño los menús?', { op: [btn('Menús', 'menus')] });
      if (/\btaco|tacos\b/.test(t)) return R(`Si es tu primera vez, el *Taco de kebab* (${euros(P('taco-kebab').precio)}): es el clásico de la casa. Si quieres algo distinto, el de *carne picada* o el de *pollo* (${euros(P('taco-pollo').precio)}).${exPr('doble-carne') ? `\n\nY si tienes mucha hambre, pídelo con *doble carne* (+${exPr('doble-carne')}).` : ''}`, { cards: [tarjeta(P('taco-kebab'), undefined, 'El clásico de la casa')], op: [fichaBtn(P('taco-kebab')), btn('Ver todos los tacos', 'tacos')] });
      if (/\b(barat\w*|economic\w*|poco dinero)\b/.test(t)) return responder('lo mas barato');
      if (/\b(menu|menus)\b/.test(t) && !hay('menu-durum', 'menu-kebab', 'menu-box')) return sec('menus').length ? lista('🍽️ *Menús* (con patatas y bebida):', sec('menus')) : R('Ahora mismo no hay menús en la carta.');
      if (/\b(menu|menus)\b/.test(t)) {
        const [d, k, bx] = ['menu-durum', 'menu-kebab', 'menu-box'].map(P);
        return R(`Todos los menús llevan *patatas y bebida*. Según lo que te apetezca:\n• En pan de pita: *Menú Kebab*, ${euros(k.precio)}\n• Enrollado y tostado: *Menú Durum*, ${euros(d.precio)}\n• El más económico: *Menú Box* (patatas con la carne por encima), ${euros(bx.precio)}\n\nEn todos eliges pollo, ternera o mixto.`,
          { cards: [tarjeta(k), tarjeta(d), tarjeta(bx, undefined, 'El más económico')], op: [fichaBtn(k), btn('Durum o kebab, ¿cuál?', 'diferencia entre menu durum y menu kebab')] });
      }
      if (!hay('taco-kebab', 'menu-durum', 'patatas-deluxe')) { const l = estrellas(); return l.length ? lista('🔥 Lo que más te recomiendo:', l) : R(`Ahora mismo no tengo la carta a mano. Llama al *${TEL}*.`); }
      const dq = (P('patatas-deluxe').variantes || []).find((v) => v.nombre === 'con queso');
      return R(`La especialidad de la casa son los *tacos franceses* 🔥\n• Para estrenarte: *Taco de kebab*, ${euros(P('taco-kebab').precio)}\n• Si quieres menú completo con patatas y bebida: *Menú Durum*, ${euros(P('menu-durum').precio)}\n• Para compartir: *Patatas deluxe${dq ? ' con queso' : ''}*, ${euros(dq ? dq.precio : P('patatas-deluxe').precio)}`, { cards: [tarjeta(P('taco-kebab'), undefined, 'La especialidad'), tarjeta(P('menu-durum')), tarjeta(P('patatas-deluxe'), dq ? dq.precio : undefined, dq ? 'Con queso' : undefined)], op: [btn('Ver todos los tacos', 'tacos'), btn('Durum o kebab, ¿cuál?', 'diferencia entre menu durum y menu kebab')] });
    }
    if (/\b(barat\w*|economic\w*|poco dinero|menos de)\b/.test(t)) {
      const l = PLATOS.filter((p) => p.sec !== 'raciones').sort((a, b) => a.precio - b.precio).slice(0, 4);
      return lista('Lo más económico (con patatas y bebida en los menús):', l);
    }
    if (/\b(compartir|para picar|picoteo|entrantes|raciones|racion)\b/.test(t) && !hits.length) return lista('🍟 *Raciones* para picar o compartir:', sec('raciones'), quesoTxt());
    // precios de platos concretos
    if (hits.length) { if (unicos.length === 1) ultimo = unicos[0]; const r = precios(hits, t); if (unicos.length === 1 && hits.length === 1) r.op = [fichaBtn(unicos[0]), ...(r.op || [])].slice(0, 3); return r; }
    if (/\b(taco|tacos|frances|franceses|frensh)\b/.test(t)) return lista('🌯 *Tacos franceses*:', sec('tacos'), `Todos con patatas y salsa dentro.${exPr('doble-carne') ? ` Extras: doble carne +${exPr('doble-carne')}` : ''}${exPr('extra-carne') ? `, extra de carne +${exPr('extra-carne')}` : ''}.`);
    if (/\b(menu|menus|combo|combos)\b/.test(t)) return lista('🍽️ *Menús* (con patatas y bebida):', sec('menus'));
    if (/\b(extra|extras|doble|queso)\b/.test(t) && buscaExtras(t).length === 0) return R(`Extras:\n${EXTRAS.map((x) => `• *${x.nombre}*: +${euros(x.precio)}`).join('\n')}${quesoTxt() ? `\n\n${quesoTxt()}` : ''}`);
    if (buscaExtras(t).length) return precios([], t);
    if (/\b(carta|precio|precios|cuanto|cuesta|que teneis|que hay|comida|comer|cenar)\b/.test(t)) return R(`La carta tiene *tacos franceses*, *menús*${sec('menus').length ? ` (${sec('menus').slice(0, 7).map((p) => p.nombre.replace(/^menú\s+/i, '').toLowerCase()).join(', ')})` : ''} y *raciones*. ¿Qué te enseño?`, { op: [btn('Tacos', 'tacos'), btn('Menús', 'menus'), btn('Raciones', 'raciones'), btn('Lo más barato', 'lo mas barato')], ir: 'carta' });
    if (/\b(bebida|bebidas|refresco|refrescos|cerveza|agua|coca|pepsi)\b/.test(t)) return R('Los *menús llevan bebida* incluida. Qué bebidas hay ese día te lo dicen en el local; en la carta no vienen detalladas.');
    // palabras sueltas (pollo, ternera, queso…): lo que las lleve
    const palabras = t.split(' ').filter((w) => w.length >= 4);
    const sueltos = PLATOS.filter((p) => palabras.some((w) => norm(`${p.nombre} ${p.lleva || ''}`).split(' ').some((y) => y.startsWith(w.replace(/s$/, '')))));
    if (sueltos.length && sueltos.length <= 14) return lista('Esto es lo que tengo que encaja:', sueltos.slice(0, 8));
    if (/^(hola|buenas|hey|ey|buenos dias|buenas tardes|buenas noches|holi|que tal)\b/.test(t)) return R(`¡Hola! 👋 Soy el asistente automático de *${F.nombre}*. Te ayudo con la carta, los precios, el horario o cómo llegar. ¿Qué te apetece?`, { op: MENU_INICIO });
    if (/\b(gracias|genial|perfecto|vale|ok|guay)\b/.test(t)) return R('¡A ti! Si te entra hambre, ya sabes dónde estamos 😄', { op: [btn('¿Dónde estáis?')] });
    return R(`Eso no lo sé responder con la información que tengo 🙏 Puedo ayudarte con la carta, los precios, el horario o cómo llegar. Si es otra cosa, pregúntalo en el local o al *${TEL}*.`, { op: [...MENU_INICIO.slice(0, 3), lnk(`Llamar al ${TEL}`, telHref)] });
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
        b.setAttribute('aria-label', `Ver la ficha de ${x.nombre}`);
        if (x.foto) { const i = document.createElement('img'); i.src = window.SR_FOTO(x.foto); i.alt = ''; i.width = 52; i.height = 52; b.append(i); } else { const s = document.createElement('span'); s.className = 'sinfoto'; s.textContent = '🌯'; s.setAttribute('aria-hidden', 'true'); b.append(s); }
        const tx = document.createElement('span'); const n = document.createElement('b'); n.textContent = x.nombre; tx.append(n);
        const et = (P(x.id)?.etiquetas || [])[0], etd = et && F.etiquetas?.[et];
        if (etd) { const e = document.createElement('i'); e.className = `etq-mini etq-${et}`; e.textContent = etd.txt; n.append(' ', e); }
        if (x.nota) { const s = document.createElement('small'); s.textContent = x.nota; tx.append(s); }
        const pr = document.createElement('span'); pr.className = 'pr'; pr.textContent = euros(x.precio);
        b.append(tx, pr); b.addEventListener('click', () => { if (window.__abreFicha) { if (matchMedia('(max-width: 720px)').matches) cerrar(false); window.__abreFicha(x.id, b); } else irA(`p-${x.id}`); }); c.append(b);
      }
      cuerpo.append(c);
    }
    if (m.op?.length) {
      const o = document.createElement('div'); o.className = 'opciones';
      for (const x of m.op) {
        if (x.href) { const a = document.createElement('a'); a.href = x.href; a.textContent = x.txt; if (/^https?:/.test(x.href)) { a.target = '_blank'; a.rel = 'noopener'; } if (x.wa) a.className = 'wa'; o.append(a); }
        else if (x.ficha) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ficha-op'; b.textContent = x.txt; b.addEventListener('click', () => { if (matchMedia('(max-width: 720px)').matches) cerrar(false); window.__abreFicha && window.__abreFicha(x.ficha, b); }); o.append(b); }
        else { const b = document.createElement('button'); b.type = 'button'; b.textContent = x.txt; b.addEventListener('click', () => enviar(x.decir)); o.append(b); }
      }
      cuerpo.append(o);
    }
    if (animar && m.ir) irA(m.ir);
  }
  function guarda() { try { sessionStorage.setItem(GUARDA, JSON.stringify(historial.slice(-30))); } catch (_) { /* sin almacenamiento: no pasa nada */ } }
  function baja() { cuerpo.scrollTop = cuerpo.scrollHeight; }
  // tras una respuesta larga, la pregunta queda arriba a la vista en vez de cortada bajo la cabecera
  function bajaRespuesta() {
    const yo = [...cuerpo.querySelectorAll('.msj.yo')].pop();
    const tope = yo ? yo.offsetTop - 12 : Infinity;
    cuerpo.scrollTop = Math.min(cuerpo.scrollHeight, tope);
  }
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
      let r; try { r = responder(texto); } catch (err) { r = R(`Se me ha liado algo 😅 Pregúntalo en el local o al *${TEL}*.`, { op: [lnk(`Llamar al ${TEL}`, telHref)] }); }
      const m = { quien: 'bot', ...r }; historial.push(m); pinta(m); guarda(); bajaRespuesta(); ocupado = false;
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420);
  }
  let antesDeAbrir = null;
  function abrir(pregunta) {
    antesDeAbrir = document.activeElement;
    panel.classList.add('abierto'); boton.setAttribute('aria-expanded', 'true');
    if (!cuerpo.childElementCount) {
      let previo = []; try { previo = JSON.parse(sessionStorage.getItem(GUARDA) || '[]'); } catch (_) { previo = []; }
      if (previo.length) { previo.forEach((m) => { historial.push(m); pinta(m, false); }); }
      else { const h = { quien: 'bot', texto: `¡Hola! 👋 Soy el asistente automático de *${F.nombre}*. Te digo qué lleva cada plato y cuánto cuesta, te comparo dos platos o te busco algo según lo que quieras gastar.\n\n¿Qué te apetece hoy?`, op: MENU_INICIO }; historial.push(h); pinta(h); }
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
  window.__estadoSanRoque = estado;
  window.__abreAsistente = abrir;
  window.__asistenteSanRoque = responder; // para las pruebas automáticas
})();
