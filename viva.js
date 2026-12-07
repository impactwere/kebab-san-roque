/* Kebab San Roque · carta en vivo. La página ya trae la carta de ficha.json (construir.py); si hay conexión con el panel de
   gestión (conexion.js), se pide la carta que guardó el dueño y se vuelven a pintar los tacos, la carta y el horario con ella
   antes de arrancar carta.js y asistente.js (que leen window.FICHA). Si el servidor tarda o falla, se queda la de siempre.
   Lo que llega del servidor se valida y se escapa entero antes de pintarlo (W0006). */
(() => {
  'use strict';
  const C = window.SR_CONEXION || {};
  const F = window.FICHA;
  const RAIZ_FOTOS = C.url ? `${C.url}/storage/v1/object/public/fotos/` : null;
  window.SR_FOTO = (f) => (/^https:\/\//.test(f) ? f : `img/${f}.webp`);

  const arranca = () => {
    for (const src of ['carta.js', 'asistente.js']) {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      document.body.append(s);
    }
  };
  if (!F || !C.url || !C.clave) { arranca(); return; }

  const euros = (x) => `${x.toFixed(2).replace('.', ',')} €`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n, c = 'ico') => `<svg class="${c}" aria-hidden="true"><use href="img/iconos.svg#${n}"/></svg>`;
  const ID = /^[a-z0-9-]{1,60}$/;
  const num = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x < 1000;
  const txt = (x, max = 600) => typeof x === 'string' && x.length <= max;

  // ------------------------------------------------------------ validar lo que llega (lo raro se quita, no se pinta)
  function limpia(d) {
    if (!d || !Array.isArray(d.secciones) || !d.secciones.length) return null;
    const et = {};
    for (const [k, v] of Object.entries(d.etiquetas || F.etiquetas)) if (ID.test(k) && v && txt(v.txt, 40) && ID.test(v.ico || '')) et[k] = { txt: v.txt, ico: v.ico };
    const fotoOk = (f) => typeof f === 'string' && (/^fotos\/[a-z0-9-]{1,60}$/.test(f) || (f.startsWith(RAIZ_FOTOS) && /^[\w./-]+$/.test(f.slice(RAIZ_FOTOS.length))));
    const lista = (l, max) => (Array.isArray(l) ? l.filter((x) => txt(x, 120)).slice(0, max) : undefined);
    const secciones = [];
    for (const s of d.secciones) {
      const orig = F.secciones.find((x) => x.id === s?.id);
      if (!orig || !Array.isArray(s.platos)) continue;
      const platos = [];
      for (const p of s.platos.slice(0, 80)) {
        if (!p || !ID.test(p.id) || !txt(p.nombre, 80) || !p.nombre.trim() || !num(p.precio) || p.oculto) continue;
        const q = { id: p.id, nombre: p.nombre, precio: p.precio };
        if (num(p.precioAntes) && p.precioAntes > p.precio) q.precioAntes = p.precioAntes;
        if (fotoOk(p.foto)) { q.foto = p.foto; q.fotoW = num(p.fotoW) ? p.fotoW : 720; q.fotoH = num(p.fotoH) ? p.fotoH : 720; }
        for (const k of ['lleva', 'desc', 'gancho']) if (txt(p[k]) && p[k].trim()) q[k] = p[k];
        for (const k of ['claves', 'ingredientes', 'carnes']) { const l = lista(p[k], 30); if (l && l.length) q[k] = l; }
        if (Array.isArray(p.alergenos)) q.alergenos = (lista(p.alergenos, 14) || []).filter((x) => F.alergenos[x]);
        q.etiquetas = (lista(p.etiquetas, 1) || []).filter((x) => et[x]);
        if (typeof p.conExtras === 'boolean') q.conExtras = p.conExtras;
        if (Array.isArray(p.variantes)) q.variantes = p.variantes.filter((v) => v && txt(v.nombre, 60) && num(v.precio)).slice(0, 6).map((v) => ({ nombre: v.nombre, precio: v.precio }));
        if (!q.claves) q.claves = [q.nombre.toLowerCase()];
        platos.push(q);
      }
      secciones.push({ ...orig, platos });
    }
    if (!secciones.length) return null;
    const extras = Array.isArray(d.extras) ? d.extras.filter((x) => x && ID.test(x.id) && txt(x.nombre, 60) && num(x.precio)).map((x) => ({ ...F.extras.find((y) => y.id === x.id), id: x.id, nombre: x.nombre, precio: x.precio, claves: lista(x.claves, 10) || [x.nombre.toLowerCase()] })) : F.extras;
    const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
    const horario = Array.isArray(d.horario) && d.horario.length === 7 && d.horario.every((h) => h && HORA.test(h.abre) && HORA.test(h.cierra))
      ? F.horario.map((h, i) => ({ ...h, abre: d.horario[i].abre, cierra: d.horario[i].cierra })) : F.horario;
    return { secciones, extras, etiquetas: et, horario };
  }

  // ------------------------------------------------------------ pintar (lo mismo que construir.py)
  const TONOS = { oferta: '#e8590c', picante: '#d92b1f', sincarne: '#3d8b3d', estrella: '#e09b00', nuevo: '#1d8696', precio: '#2b8a4c', hambre: '#e8590c', compartir: '#d07a0a' };
  const TONO_SEC = { tacos: '#e4572e', menus: '#c81e2b', raciones: '#c7780f' };
  const tono = (p, sec) => TONOS[(p.etiquetas || []).find((x) => TONOS[x])] || TONO_SEC[sec] || '#d3202e';
  const etiquetas = (p) => (p.etiquetas || []).map((x) => { const t = F.etiquetas[x]; return `<span class="etq etq-${x}">${ico(`et-${t.ico}`)}${esc(t.txt)}</span>`; }).join('');
  const precio = (p) => (p.precioAntes ? `<s class="antes"><span class="sr">Antes </span>${euros(p.precioAntes)}</s>` : '') + euros(p.precio);

  function plato(p) {
    let foto = '';
    if (p.foto) {
      const et = etiquetas(p);
      foto = `<div class="plato-foto"><img src="${esc(window.SR_FOTO(p.foto))}" alt="" width="${p.fotoW}" height="${p.fotoH}" loading="lazy" decoding="async">${et ? `<div class="etqs">${et}</div>` : ''}<span class="plato-mas" aria-hidden="true">${ico('in-ver')}</span></div>`;
    }
    const v = (p.variantes || []).filter((x) => x.nombre === 'con queso').map((x) => `<small>${esc(x.nombre)} ${euros(x.precio)}</small>`).join('');
    return `<article class="plato" id="p-${p.id}" style="--tono:${p.tono}">${foto}<div class="plato-txt"><h4><span><button type="button" class="abre" data-abre="${p.id}">${esc(p.nombre)}</button></span></h4>${p.lleva ? `<p>${esc(p.lleva)}</p>` : ''}</div>`
      + `<span class="pr">${precio(p)}${v}</span></article>`;
  }
  const hueco = () => `<div class="plato-asis"><span class="plato-asis-ico">${ico('in-chat')}</span><h4>¿No sabes cuál elegir?</h4><p>El asistente te compara dos menús o te busca algo según lo que quieras gastar.</p>`
    + '<button type="button" class="btn" data-asis="¿Qué menú me recomiendas?">Preguntar<span class="solo-pc"> al asistente</span></button></div>';
  function carta() {
    const partes = F.secciones.filter((s) => s.id !== 'tacos').map((s) => `<div class="bloque" id="b-${s.id}"><div class="bloque-cab"><h3>${esc(s.titulo)}</h3><p>${esc(s.nota || '')}</p></div>`
      + `<div class="platos">${s.platos.map(plato).join('')}${s.id === 'menus' ? hueco() : ''}</div></div>`);
    const exIco = { 'solo-carne': 'ex-carne', 'extra-carne': 'ex-carne', 'doble-carne': 'ex-doble', 'dos-salsas': 'ex-salsa' };
    const extras = F.extras.map((x) => `<div class="extra" id="p-${x.id}"><span>${ico(exIco[x.id] || 'in-mas')}${esc(x.nombre)}</span><span class="pr">+${euros(x.precio)}</span></div>`).join('');
    partes.push(`<div class="bloque" id="b-extras"><div class="bloque-cab"><h3>Extras</h3><p>Para cualquier taco, durum o menú.</p></div><div class="extras">${extras}</div><p class="salsa"><span aria-hidden="true">🥫</span>${esc(F.salsa)}</p></div>`);
    return partes.join('\n');
  }
  function tacos() {
    const s = F.secciones.find((x) => x.id === 'tacos');
    return s ? s.platos.map((p) => `<button type="button" class="fila" id="p-${p.id}" data-abre="${p.id}">${p.foto ? `<img src="${esc(window.SR_FOTO(p.foto))}" alt="" width="44" height="44" loading="lazy" decoding="async">` : ''}`
      + `<span class="fila-n">${esc(p.nombre)}${etiquetas(p)}</span><span class="puntos" aria-hidden="true"></span><span class="pr">${precio(p)}</span></button>`).join('') : '';
  }
  const horario = () => `<table><caption class="sr">Horario de apertura</caption><tbody>${F.horario.map((d, i) => `<tr data-dia="${i}"><td>${esc(d.dia)}</td><td>${d.abre} – ${d.cierra}</td></tr>`).join('')}</tbody></table>`;

  // sustituye lo que hay entre <!-- marca:inicio --> y <!-- marca:fin -->
  function entre(marca, html) {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_COMMENT);
    let ini = null, fin = null;
    while (w.nextNode()) {
      const v = w.currentNode.nodeValue.trim();
      if (v === `${marca}:inicio`) ini = w.currentNode;
      else if (v === `${marca}:fin`) fin = w.currentNode;
    }
    if (!ini || !fin || ini.parentNode !== fin.parentNode) return;
    while (ini.nextSibling && ini.nextSibling !== fin) ini.nextSibling.remove();
    const r = document.createRange();
    r.selectNode(fin);
    fin.before(r.createContextualFragment(html));
  }

  function aplica(d) {
    Object.assign(F, d);
    for (const s of F.secciones) for (const p of s.platos) p.tono = tono(p, s.id);
    entre('tacos', tacos());
    entre('carta', carta());
    entre('horario', horario());
    document.documentElement.dataset.carta = 'viva';
  }

  const ctl = new AbortController();
  const corte = setTimeout(() => ctl.abort(), 2500);
  fetch(`${C.url}/rest/v1/carta?id=eq.1&select=datos`, { headers: { apikey: C.clave, Authorization: `Bearer ${C.clave}` }, signal: ctl.signal, cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((filas) => { const d = limpia(filas && filas[0] && filas[0].datos); if (d) aplica(d); })
    .catch(() => {})
    .finally(() => { clearTimeout(corte); arranca(); });
})();
