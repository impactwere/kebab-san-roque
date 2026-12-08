/* Kebab San Roque · la página: ficha de cada plato (diálogo al pulsar una tarjeta, como en AJ7), ventana «Cómo llegar»
   con las reseñas, y la cabecera que sigue a la sección en la que estás. Datos: window.FICHA (ficha.js, sale de ficha.json).
   Web puramente informativa: la ficha enseña precio, opciones, qué lleva y alérgenos; no se pide nada desde aquí.
   Reglas: alérgenos siempre como orientativos y remitiendo al local (C0595, C0562); nada de lo que se pinta viene del visitante (W0006). */
(() => {
  'use strict';
  const F = window.FICHA;
  if (!F) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const movil = () => matchMedia('(max-width: 720px)').matches;
  const euros = (x) => `${x.toFixed(2).replace('.', ',')} €`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n, c = 'ico') => `<svg class="${c}" aria-hidden="true"><use href="img/iconos.svg#${n}"/></svg>`;

  const SECC = { tacos: 'Tacos franceses', menus: 'Menús · con patatas y bebida', raciones: 'Raciones · para picar o compartir' };
  const PLATOS = [];
  for (const s of F.secciones) for (const p of s.platos) PLATOS.push({ ...p, sec: s.id });
  const P = (id) => PLATOS.find((p) => p.id === id);
  const etiquetas = (p) => (p.etiquetas || []).map((x) => { const t = F.etiquetas[x]; return `<span class="etq etq-${x}">${ico(`et-${t.ico}`)}${esc(t.txt)}</span>`; }).join('');

  // ------------------------------------------------------------ ficha de un plato
  const dlg = $('#ficha'), caja = $('#fichaC');
  let actual = null, origen = null;

  function relacionados(p) {
    const misma = PLATOS.filter((x) => x.sec === p.sec && x.id !== p.id);
    const i = PLATOS.findIndex((x) => x.id === p.id);
    const orden = misma.sort((a, b) => Math.abs(PLATOS.indexOf(a) - i) - Math.abs(PLATOS.indexOf(b) - i));
    const otra = PLATOS.find((x) => x.sec === (p.sec === 'raciones' ? 'tacos' : 'raciones') && (x.etiquetas || []).length);
    return [...orden.slice(0, 2), otra].filter(Boolean);
  }
  // tres datos rápidos de cada plato, sacados de su ficha (unidades, carnes, extras, alérgenos)
  function datos(p, al) {
    const d = [];
    const u = /(\d+)\s*(unidades|alitas|piezas)/i.exec(p.lleva || '');
    if (u) {
      d.push(['in-ingredientes', u[1], u[2].toLowerCase()]);
      d.push(['in-mas', euros(p.precio / +u[1]), /alitas|piezas/i.test(u[2]) ? 'cada una' : 'cada unidad']);
    }
    if ((p.carnes || []).length) d.push(['ex-carne', p.carnes.length, p.carnes.length === 1 ? 'carne' : 'carnes a elegir']);
    if (p.conExtras) d.push(['in-mas', F.extras.length, 'extras posibles']);
    if ((p.ingredientes || []).length) d.push(['in-ingredientes', p.ingredientes.length, 'ingredientes']);
    const sel = d.slice(0, 2).concat(Array.isArray(p.alergenos) ? [['in-aviso', al.length, al.length === 1 ? 'alérgeno' : 'alérgenos']] : []);
    return `<ul class="f-datos">${sel.map(([i, n, t]) => `<li>${ico(i)}<b>${n}</b><span>${esc(t)}</span></li>`).join('')}</ul>`;
  }
  function pinta(p) {
    actual = p;
    caja.style.setProperty('--tono', p.tono || '#d3202e');
    caja.style.setProperty('--foto', `url("${window.SR_FOTO(p.foto)}")`);
    const hermanos = PLATOS.filter((x) => x.sec === p.sec); const i = hermanos.indexOf(p);
    const ant = hermanos[(i - 1 + hermanos.length) % hermanos.length], sig = hermanos[(i + 1) % hermanos.length];
    const al = p.alergenos || [];
    const extras = p.conExtras ? F.extras : [];
    const exIco = { 'solo-carne': 'ex-carne', 'extra-carne': 'ex-carne', 'doble-carne': 'ex-doble', 'dos-salsas': 'ex-salsa' };
    caja.innerHTML = `
      <div class="f-asa" aria-hidden="true"></div>
      <button class="cerrar" type="button" data-cierra aria-label="Cerrar la ficha"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <div class="f-media">
        <div class="f-foto"><img src="${esc(window.SR_FOTO(p.foto))}" alt="${esc(p.nombre)}" width="720" height="720">${(p.etiquetas || []).length ? `<div class="etqs">${etiquetas(p)}</div>` : ''}</div>
        <div class="f-pasar">
          <button type="button" data-ir="${ant.id}" aria-label="Anterior: ${esc(ant.nombre)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
          <span class="f-num">${i + 1} / ${hermanos.length}</span>
          <div class="f-tiras" role="group" aria-label="Más platos de ${esc(SECC[p.sec] || 'esta sección')}">${hermanos.map((x) => `<button type="button" data-ir="${x.id}" ${x === p ? 'aria-current="true"' : ''} aria-label="${esc(x.nombre)}" title="${esc(x.nombre)}"><img src="${esc(window.SR_FOTO(x.foto))}" alt="" width="56" height="56" loading="lazy"></button>`).join('')}</div>
          <button type="button" data-ir="${sig.id}" aria-label="Siguiente: ${esc(sig.nombre)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
        </div>
        ${info('f-info-pc')}
      </div>
      <div class="f-txt">
        <span class="f-sec">${esc(SECC[p.sec] || '')}</span>
        <h2 id="fichaT">${esc(p.nombre)}</h2>
        ${p.gancho ? `<p class="f-gancho">${esc(p.gancho)}</p>` : ''}
        <div class="f-precio"><b>${p.precioAntes > p.precio ? `<s class="antes"><span class="sr">Antes </span>${euros(p.precioAntes)}</s> ` : ''}${euros(p.precio)}</b>${p.lleva ? `<span>${esc(p.lleva)}</span>` : ''}</div>
        ${datos(p, al)}
        <p class="f-desc">${esc(p.desc || '')}</p>
        ${p.carnes ? `<div class="f-grupo"><h3>Carne a elegir</h3><ul class="chips chips-info" aria-label="Carne">${p.carnes.map((c) => `<li class="chip">${esc(c)}</li>`).join('')}</ul></div>` : ''}
        ${(p.variantes || []).length ? `<div class="f-grupo"><h3>También</h3><ul class="chips chips-info">${p.variantes.map((v) => `<li class="chip">${esc(v.nombre[0].toUpperCase() + v.nombre.slice(1))} <small>${euros(v.precio)}</small></li>`).join('')}</ul></div>` : ''}
        ${extras.length ? `<div class="f-grupo"><h3>Extras</h3><ul class="chips chips-info extras">${extras.map((x) => `<li class="chip">${ico(exIco[x.id] || 'in-mas')}${esc(x.nombre)} <small>+${euros(x.precio)}</small></li>`).join('')}</ul></div>` : ''}
        <button type="button" class="f-asis" data-pregunta="${esc(p.nombre)}">${ico('in-chat')}¿Dudas? Pregunta al asistente por este plato</button>
        ${info('f-info-movil')}
        ${(p.ingredientes || []).length ? `<div class="f-bloque"><h3>${ico('in-ingredientes')}Qué lleva</h3><ul class="f-lleva">${p.ingredientes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        <div class="f-bloque f-alerg"><h3>${ico('in-aviso')}Alérgenos</h3>
          ${al.length ? `<ul>${al.map((a) => `<li>${ico(`al-${a}`)}<span>${esc(F.alergenos[a])}</span></li>`).join('')}</ul>` : Array.isArray(p.alergenos) ? '<p class="f-sin">No lleva ninguno de los 14 alérgenos principales en su receta.</p>' : '<p class="f-sin">Aún no tenemos los alérgenos de este plato: pregunta en el local.</p>'}
          <p class="f-aviso">${esc(F.avisoAlergenos)}</p>
        </div>
        <div class="f-bloque"><h3>Te puede gustar</h3><div class="f-rel">${relacionados(p).map((x) => `<button type="button" data-ir="${x.id}"><img src="${esc(window.SR_FOTO(x.foto))}" alt="" width="64" height="64" loading="lazy"><span><b>${esc(x.nombre)}</b><small>${euros(x.precio)}</small></span></button>`).join('')}</div></div>
      </div>`;
    caja.scrollTop = 0;
    const tira = $('.f-tiras', caja), yo = tira && $('[aria-current]', tira);
    if (yo) tira.scrollLeft = yo.offsetLeft - tira.clientWidth / 2 + yo.offsetWidth / 2;
  }
  function info(cl) {
    return `<div class="f-info ${cl}">
          <div>${ico('in-pin')}<span><b>Dónde</b>Calle San Roque, 1 · Guadalajara</span></div>
          <div>${ico('in-reloj')}<span><b>Hoy</b><span class="f-hoy">${esc(hoyTxt())}</span></span></div>
        </div>`;
  }
  function hoyTxt() {
    const e = window.__estadoSanRoque ? window.__estadoSanRoque() : null;
    if (!e) return 'Abrimos todos los días';
    const h = F.horario[e.dia];
    return e.abierto ? `Abierto hasta las ${e.hasta}` : `Cerrado · abre ${e.abre}`;
  }
  function abre(id, desde) {
    const p = P(id); if (!p || !dlg) return;
    if (dlg.open) { cambia(p); return; }
    origen = desde || null;
    pinta(p);
    if (origen && !movil() && !quieto()) { // la ficha nace de la tarjeta pulsada
      const r = origen.getBoundingClientRect();
      caja.style.setProperty('--ox', `${r.left + r.width / 2 - innerWidth / 2}px`);
      caja.style.setProperty('--oy', `${r.top + r.height / 2 - innerHeight / 2}px`);
    } else { caja.style.removeProperty('--ox'); caja.style.removeProperty('--oy'); }
    document.documentElement.classList.add('con-ficha');
    dlg.showModal();
    dlg.classList.remove('sale'); void dlg.offsetWidth; dlg.classList.add('entra');
    history.replaceState(null, '', `#plato-${id}`);
  }
  function cambia(p) {
    if (!p || p === actual) return;
    if (quieto()) { pinta(p); return; }
    // dirección: dentro de la misma sección, hacia donde está el plato; si no, sube
    const lista = PLATOS.filter((x) => x.sec === actual.sec), a = lista.indexOf(actual), b = lista.indexOf(p);
    const dir = b < 0 ? 'sube' : (b > a ? 'izq' : 'der');
    caja.dataset.dir = dir; caja.classList.add('cambia');
    setTimeout(() => { pinta(p); caja.classList.remove('cambia'); caja.classList.add('llega'); setTimeout(() => caja.classList.remove('llega'), 320); }, 160);
    history.replaceState(null, '', `#plato-${p.id}`);
  }
  function cierra() {
    if (!dlg.open) return;
    const fin = () => { dlg.close(); dlg.classList.remove('sale', 'entra'); caja.style.transform = ''; document.documentElement.classList.remove('con-ficha'); if (origen && document.contains(origen)) origen.focus({ preventScroll: true }); };
    history.replaceState(null, '', location.pathname + location.search);
    if (quieto()) { fin(); return; }
    dlg.classList.add('sale'); setTimeout(fin, 230);
  }
  if (dlg) {
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); cierra(); });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) { cierra(); return; }
      const t = e.target.closest('button, a'); if (!t) return;
      if (t.matches('[data-cierra]')) cierra();
      else if (t.dataset.ir) cambia(P(t.dataset.ir));
      else if (t.dataset.pregunta) { const n = t.dataset.pregunta; cierra(); setTimeout(() => window.__abreAsistente && window.__abreAsistente(`¿Qué lleva el ${n} y qué alérgenos tiene?`), 260); }
    });
    dlg.addEventListener('keydown', (e) => {
      if (e.target.closest('input, textarea')) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const b = $(`.f-pasar > button:${e.key === 'ArrowRight' ? 'last' : 'first'}-of-type`, caja); if (b) { e.preventDefault(); b.click(); } }
    });
    // móvil: deslizar la foto a los lados cambia de plato
    let sx = null, sy = 0;
    caja.addEventListener('touchstart', (e) => { const f = e.target.closest('.f-foto'); sx = f && e.touches.length === 1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
    caja.addEventListener('touchend', (e) => {
      if (sx === null) return; const t = e.changedTouches[0], dx = t.clientX - sx, dyy = t.clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dyy) * 1.5) { const b = $(`.f-pasar > button:${dx < 0 ? 'last' : 'first'}-of-type`, caja); if (b) b.click(); }
    });
    // móvil: la hoja se cierra arrastrándola hacia abajo desde arriba
    let y0 = null, dy = 0;
    caja.addEventListener('touchstart', (e) => { y0 = caja.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
    caja.addEventListener('touchmove', (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 0 && movil()) caja.style.transform = `translateY(${dy}px)`; }, { passive: true });
    caja.addEventListener('touchend', () => { if (y0 === null) return; y0 = null; if (dy > 110 && movil()) cierra(); else caja.style.transform = ''; });
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-abre], a[data-plato], .plato');
    if (!t || e.defaultPrevented || e.target.closest('dialog')) return;
    const id = t.dataset.abre || t.dataset.plato || (t.id || '').replace(/^p-/, '');
    if (!P(id)) return;
    e.preventDefault();
    abre(id, t.closest('.plato, .oferta, .fila') || t);
  });
  window.__abreFicha = abre;
  const enlace = /^#plato-(.+)$/.exec(location.hash); if (enlace && P(enlace[1])) setTimeout(() => abre(enlace[1]), 200);

  // ------------------------------------------------------------ ventana «Cómo llegar» (y reseñas)
  const ubi = $('#ubi');
  function abreUbi(e) {
    if (!ubi) return;
    if (e) e.preventDefault();
    const est = window.__estadoSanRoque ? window.__estadoSanRoque() : null;
    if (est) {
      const h = F.horario[est.dia];
      const s = $('#ubiEstado'); s.dataset.abierto = est.abierto ? 'si' : 'no';
      s.textContent = est.abierto ? `Abierto hasta las ${est.hasta}` : `Cerrado · abre ${est.abre}`;
      $('#ubiHoy').textContent = `Hoy (${h.dia.toLowerCase()}): de ${h.abre} a ${h.cierra === '00:00' ? 'medianoche' : h.cierra}`;
      const sem = $('#ubiSemana');
      if (sem) sem.innerHTML = F.horario.map((x, k) => `<li${k === est.dia ? ' class="hoy"' : ''}><span>${esc(x.dia)}${k === est.dia ? ' · hoy' : ''}</span><b>${esc(x.abre)} – ${esc(x.cierra)}</b></li>`).join('');
    }
    document.documentElement.classList.add('con-ficha');
    ubi.showModal(); ubi.classList.remove('sale'); void ubi.offsetWidth; ubi.classList.add('entra');
  }
  function cierraUbi() { if (!ubi.open) return; const fin = () => { ubi.close(); ubi.classList.remove('sale', 'entra'); document.documentElement.classList.remove('con-ficha'); }; if (quieto()) fin(); else { ubi.classList.add('sale'); setTimeout(fin, 200); } }
  if (ubi) {
    $('#ubiBtn')?.addEventListener('click', () => abreUbi());
    $$('[data-ubi]').forEach((a) => a.addEventListener('click', abreUbi));
    ubi.addEventListener('cancel', (e) => { e.preventDefault(); cierraUbi(); });
    ubi.addEventListener('click', (e) => { if (e.target === ubi || e.target.closest('[data-cierra]')) cierraUbi(); });
  }

  // ------------------------------------------------------------ las fotos que aún no han cargado entran con un fundido
  $$('.plato-foto img, .fila img, .oferta-img img').forEach((img) => {
    if (img.complete && img.naturalWidth) return;
    img.classList.add('carga');
    const listo = () => img.classList.toggle('carga', false);
    img.addEventListener('load', listo, { once: true }); img.addEventListener('error', listo, { once: true });
  });

  // ------------------------------------------------------------ las tarjetas aparecen escalonadas al llegar a ellas
  if ('IntersectionObserver' in window && !quieto()) {
    const piezas = $$('.plato, .oferta, .fila, .ventajas li, .f-rel button').filter((el) => el.getBoundingClientRect().top > innerHeight);
    piezas.forEach((el) => el.classList.add('por-ver'));
    const io = new IntersectionObserver((xs) => {
      const nuevos = xs.filter((x) => x.isIntersecting).map((x) => x.target);
      nuevos.forEach((el, k) => { el.style.setProperty('--d', `${Math.min(k, 6) * 60}ms`); el.classList.add('visto'); io.unobserve(el); setTimeout(() => el.classList.remove('por-ver', 'visto'), 800 + Math.min(k, 6) * 60); });
    }, { rootMargin: '0px 0px -8% 0px' });
    piezas.forEach((el) => io.observe(el));
  }

  // ------------------------------------------------------------ cabecera: sección actual, progreso y se recoge al bajar
  const cab = $('#cab');
  const enlaces = $$('.menu a[href^="#"], .secc-movil a');
  const ind = $('.menu-ind'), prog = $('.cab-prog i'), secc = $('.secc-movil');
  const objetivos = [...new Set(enlaces.map((a) => a.getAttribute('href')))].map((h) => document.querySelector(h)).filter(Boolean);
  let activo = null, yPrev = scrollY, pend = false;
  function marca(id) {
    if (id === activo) return; activo = id;
    for (const a of enlaces) {
      const h = a.getAttribute('href').slice(1);
      const t = document.getElementById(h);
      const dentro = h === id || (t && document.getElementById(id) && t.contains(document.getElementById(id)));
      a.setAttribute('aria-current', dentro ? 'true' : 'false');
    }
    const a = $('.menu a[aria-current="true"]');
    if (ind) { if (a) { ind.style.width = `${a.offsetWidth}px`; ind.style.transform = `translateX(${a.offsetLeft}px)`; ind.classList.add('ve'); } else ind.classList.remove('ve'); }
    const m = secc && $('a[aria-current="true"]', secc);
    if (m && secc.scrollWidth > secc.clientWidth) secc.scrollTo({ left: m.offsetLeft - (secc.clientWidth - m.offsetWidth) / 2, behavior: quieto() ? 'auto' : 'smooth' });
  }
  const mideCab = () => { const fila = $('.cab-in'); if (cab && fila) cab.style.setProperty("--recoge", `-${fila.offsetHeight - 8}px`); };
  mideCab(); addEventListener('resize', mideCab);
  function alScroll() {
    pend = false;
    const y = scrollY, alto = (cab?.offsetHeight || 70) + 40;
    let id = null;
    for (const t of objetivos) { const r = t.getBoundingClientRect(); if (r.top - alto <= 0 && r.bottom - alto > 0) id = t.id; }
    // dentro de la carta, el bloque más concreto (menús, raciones, extras) gana a «carta»
    marca(id);
    if (prog) prog.style.transform = `scaleX(${Math.min(1, y / Math.max(1, document.documentElement.scrollHeight - innerHeight))})`;
    if (cab) {
      const baja = y > yPrev + 4, sube = y < yPrev - 4;
      if (baja && y > 500 && !document.documentElement.classList.contains('con-ficha')) cab.classList.add('recogida');
      else if (sube || y < 300) cab.classList.remove('recogida');
    }
    const fl = $('.flotan');
    // en el móvil, dentro de la portada el asistente va en pequeño (no tapa el texto); fuera, se encoge al bajar
    const portada = $('.portada'), enPortada = matchMedia('(max-width: 720px), (max-height: 520px)').matches && portada && y < portada.offsetHeight - innerHeight * 0.35;
    if (fl) { if (enPortada || (y > yPrev + 4 && y > 600)) fl.classList.add('mini'); else if (y < yPrev - 4 || y < 400) fl.classList.remove('mini'); }
    yPrev = y;
  }
  addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(alScroll); } }, { passive: true });
  addEventListener('resize', () => { activo = null; alScroll(); });
  alScroll();
})();
