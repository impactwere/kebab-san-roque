/* =====================================================================================================
   cine.js · portada cinematográfica por capítulos y escaparate de platos. Sin librerías.

   PORTADA  <section class="portada cine" data-cine> con .cine-plano[data-plano=i] (fotos) y .cine-cap[data-cap=i]
            (textos). La sección mide n pantallas; la escena se queda pegada (sticky) y el scroll pasa los
            capítulos: zoom lento de cada foto, fundido con destello de brasa, líneas del título que suben desde
            una máscara, contador de capítulo, barra de progreso, humo y chispas (lienzo a 30 fps como mucho).
   ESCAPARATE  .escaparate[data-escaparate] junto a una lista de .fila[data-abre=<id>]: al pasar por una fila (o
            tocar su miniatura) el plato recortado sale girando, entra el nuevo, el panel cambia de color y el
            nombre gigante de fondo se cambia. Busca img/recortes/<id>.webp; si no existe, usa la foto de la fila.

   Con «reducir movimiento» la portada se queda fija (estado final, W0018) y el escaparate cambia sin animar.
   Para otro restaurante: cambiar las fotos y textos en el HTML y los colores de TEMAS. Nada más.
   ===================================================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ss = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const sale = (v) => 1 - Math.pow(1 - clamp(v), 3);
  const rebote = (v) => { v = clamp(v); const c = 1.7; return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); };
  const mezcla = (arr, c) => { const i = clamp(Math.floor(c), 0, arr.length - 1), j = Math.min(arr.length - 1, i + 1); return arr[i] + (arr[j] - arr[i]) * ss(c - i); };
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const fino = matchMedia('(hover: hover) and (pointer: fine)');

  /* ------------------------------------------------------------------ portada ------------------------------ */
  function portada(sec) {
    const raiz = document.documentElement;
    if (quieto.matches) { raiz.classList.remove('cine-on'); return; }
    raiz.classList.add('cine-on');
    sec.classList.add('vivo');

    const planos = $$('.cine-plano', sec), caps = $$('.cine-cap', sec), n = caps.length;
    sec.style.setProperty('--n', n);
    const lineas = caps.map((c) => $$('.ln > span', c));
    const sueltos = caps.map((c) => $$('.cine-marca, .entrada, .cine-p', c));
    const sellos = caps.map((c) => $('.sello', c));
    const rueda = $$('.hud-rueda span', sec), barras = $$('.cine-barra i', sec), etapas = $$('.cine-barra li', sec);
    const luz = $('.cine-luz', sec), humo = $('.cine-humo', sec), lienzo = $('.cine-chispas', sec);
    const sab = $('[data-sabor="cine"]', sec), piezas = sab ? sabores(sab) : [];
    // por capítulo: cuánto humo y cuántas chispas (asador y plancha, más)
    const HUMO = [0.55, 0.3, 0.75, 0.4], CHISPAS = [1, 0.35, 1.15, 0.55];

    const medir = () => {
      const cab = $('#cab'), av = $('.aviso');
      if (cab) sec.style.setProperty('--cab-h', cab.offsetHeight + 'px');
      if (av) sec.style.setProperty('--av-h', av.offsetHeight + 'px');
    };
    medir();
    addEventListener('resize', medir, { passive: true });

    let c = 0, meta = 0, mx = 0, my = 0, tmx = 0, tmy = 0, visible = true, pedido = 0;
    const t0 = performance.now();
    const ENTRADA = 1500;

    // los capítulos pasan solos (DURA ms cada uno) mientras la portada se ve; la barra de abajo enseña cuánto queda y
    // lleva a cualquiera de ellos. Al acabar el último vuelve al primero repitiendo la entrada (fundido desde negro).
    const DURA = 5600;
    let act = 0, avance = 0, ultimo = performance.now(), t0r = t0;
    const ir = (i, ahora = performance.now()) => {
      if (i >= n || i < 0) { act = 0; c = meta = 0; t0r = ahora; } else act = i;
      avance = 0;
    };
    const objetivo = () => act;

    const pinta = (ahora) => {
      const e = clamp((ahora - t0r) / ENTRADA);
      // planos: zoom lento durante su capítulo y fundido de entrada; los tapados se ocultan
      const op = planos.map((p, i) => (i === 0 ? 1 : ss((c - i + 0.7) / 0.4)));
      planos.forEach((p, i) => {
        const k = c - i;
        let s = 1.2 - 0.12 * clamp((k + 1) / 2);
        if (i === 0) s += (1 - sale(e)) * 0.16;
        const tapado = op[i + 1] === 1;
        p.style.visibility = tapado || op[i] === 0 ? 'hidden' : '';
        p.style.opacity = i === 0 ? sale(e * 1.4) : op[i];
        p.style.transform = `translate3d(${(-mx * 14).toFixed(1)}px, ${(-my * 10).toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
      });
      // destello de brasa en cada cambio de plano
      let pico = 0;
      for (let i = 1; i < n; i++) pico = Math.max(pico, 1 - Math.abs(c - i + 0.5) / 0.32);
      if (luz) luz.style.opacity = (0.12 + 0.8 * clamp(pico)).toFixed(3);
      if (humo) humo.style.opacity = mezcla(HUMO, c).toFixed(3);

      // ingredientes: llegan estallando desde el centro en «El relleno» y pasan rozando la cámara en «La plancha»
      if (piezas.length) {
        const W = innerWidth, H = innerHeight;
        piezas.forEach((q, j) => {
          const a = ss((c - 0.5 - j * 0.04) / 0.5), b = ss((c - 1.75 - j * 0.05) / 0.7);
          const o = a * (1 - b);
          q.im.style.visibility = o < 0.01 ? 'hidden' : '';
          if (o < 0.01) return;
          const dx = (q.x - 50) / 100 * W, dy = (q.y - 50) / 100 * H, ab = 1 - rebote(a);
          const tx = -dx * ab + dx * b * 0.9 - mx * 26 * q.z, ty = -dy * ab + dy * b * 0.6 - b * 120 * q.z - my * 18 * q.z;
          const sc = q.z * (0.35 + 0.65 * sale(a)) * (1 + b * 1.6);
          q.im.style.opacity = o.toFixed(3);
          q.im.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${(q.r + (c - 1) * 70 * (j % 2 ? 1 : -1)).toFixed(1)}deg) scale(${sc.toFixed(3)})`;
        });
      }

      // textos: cada línea sube desde su máscara al llegar y se va hacia arriba al pasar
      caps.forEach((cap, i) => {
        const k = c - i, ultimo = i === n - 1;
        const llega = i === 0 ? 1 : ss((k + 0.5) / 0.3);
        const va = ultimo ? 0 : ss((k - 0.3) / 0.3);
        const oculto = llega === 0 || va === 1;
        cap.style.visibility = oculto ? 'hidden' : 'visible';
        if (oculto) return;
        lineas[i].forEach((l, j) => {
          const a = i === 0 ? sale((e * ENTRADA - 250 - j * 120) / 800) : ss((k + 0.5 - j * 0.06) / 0.3);
          const b = ultimo ? 0 : ss((k - 0.3 - j * 0.04) / 0.3);
          l.style.transform = `translate3d(0, ${((1 - a) * 108 - b * 108).toFixed(2)}%, 0)`;
        });
        const vis = (i === 0 ? sale((e * ENTRADA - 600) / 700) : llega) * (1 - va);
        sueltos[i].forEach((s) => {
          s.style.opacity = vis.toFixed(3);
          s.style.transform = `translate3d(${(mx * 6).toFixed(1)}px, ${((1 - vis) * 18).toFixed(1)}px, 0)`;
        });
        const se = sellos[i];
        if (se) {
          const a = ss((k + 0.35) / 0.35);
          se.style.transform = `scale(${(0.35 + 0.65 * rebote(a)).toFixed(3)}) rotate(${((1 - a) * -30).toFixed(1)}deg)`;
          se.style.opacity = a.toFixed(3);
        }
      });

      // contador de capítulo, barra y aviso de «desliza»
      const f = c - Math.floor(c), pos = Math.floor(c) + ss((f - 0.35) / 0.3);
      rueda.forEach((r) => { r.style.transform = `translate3d(0, ${(-pos * 100).toFixed(2)}%, 0)`; });
      barras.forEach((b, i) => { b.style.transform = `scaleX(${(i < act ? 1 : i === act ? avance : 0).toFixed(3)})`; });
      etapas.forEach((l, i) => l.classList.toggle('ahora', i === act));
      return e < 1;
    };

    const bucle = (ahora) => {
      pedido = 0;
      // con una ventana abierta encima no se pinta; al cerrarla, cine-pausa se quita y se vuelve a pedir
      if (raiz.classList.contains('cine-pausa')) { ultimo = ahora; return; }
      // el reloj de los capítulos solo corre con la portada a la vista
      const dt = Math.min(100, ahora - ultimo); ultimo = ahora;
      if (visible && !document.hidden && ahora - t0r > ENTRADA * 0.6) {
        avance += dt / DURA;
        if (avance >= 1) ir(act + 1, ahora);
      }
      meta = objetivo();
      c += (meta - c) * 0.16;
      if (Math.abs(meta - c) < 0.0005) c = meta;
      mx += (tmx - mx) * 0.08; my += (tmy - my) * 0.08;
      const entrando = pinta(ahora);
      if (vids.length) mueveVideos();
      if (visible) pedir();
    };
    const pedir = () => { if (!pedido) pedido = requestAnimationFrame(bucle); };

    addEventListener('scroll', () => { pedir(); sec.classList.toggle('pasado', scrollY > 40); }, { passive: true });
    etapas.forEach((l, i) => l.addEventListener('click', () => { ir(i); pedir(); }));
    new MutationObserver(() => { if (!raiz.classList.contains('cine-pausa')) pedir(); }).observe(raiz, { attributes: true, attributeFilter: ['class'] });
    addEventListener('resize', pedir, { passive: true });
    if (fino.matches) {
      sec.addEventListener('pointermove', (ev) => { tmx = (ev.clientX / innerWidth) * 2 - 1; tmy = (ev.clientY / innerHeight) * 2 - 1; pedir(); }, { passive: true });
    }
    pedir();
    // un enlace interno lejano (Ver la carta, menú…) no recorre media página a cámara lenta: salta casi hasta el destino
    // y el desplazamiento suave hace solo el último tramo
    document.addEventListener('click', (ev) => {
      const a = ev.target.closest?.('a[href^="#"]');
      if (!a || ev.defaultPrevented || a.getAttribute('href').length < 2) return;
      const dest = document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
      if (!dest) return;
      const y = dest.getBoundingClientRect().top + scrollY;
      if (Math.abs(y - scrollY) > innerHeight * 1.5) scrollTo({ top: y - (y > scrollY ? 1 : -1) * innerHeight * 0.6, behavior: 'instant' });
    }, true);

    // las fotos de los capítulos 2 a 4 se piden al acabar la entrada (o al primer scroll), no compitiendo con la carga
    let pedidas = false;
    const pideFotos = () => {
      if (pedidas) return;
      pedidas = true;
      $$('img[data-src]', sec).forEach((im) => { im.src = im.dataset.src; delete im.dataset.src; });
    };
    setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(pideFotos, { timeout: 1500 }) : pideFotos()), ENTRADA + 300);

    // vídeos de cada capítulo (data-video="ruta.mp4"; en pantallas pequeñas, ruta-movil.mp4). Se crean al acabar la
    // entrada, entran fundidos sobre la foto cuando ya se mueven y solo se reproduce el del capítulo que se ve.
    // Con ahorro de datos o reducir movimiento no se cargan: queda la foto.
    const ahorro = navigator.connection && (navigator.connection.saveData || /(^|-)2g$/.test(navigator.connection.effectiveType || ''));
    const vids = [];
    const creaVideos = () => {
      if (vids.length || ahorro) return;
      const movil = matchMedia('(max-width: 720px)').matches;
      planos.forEach((p, i) => {
        if (!p.dataset.video) return;
        const v = document.createElement('video');
        v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
        v.preload = i === 0 ? 'auto' : 'metadata';
        v.disablePictureInPicture = true;
        v.addEventListener('playing', () => v.classList.add('listo'), { once: true });
        v.addEventListener('error', () => v.remove(), { once: true });
        v.src = movil ? p.dataset.video.replace(/\.mp4$/, '-movil.mp4') : p.dataset.video;
        p.appendChild(v);
        vids[i] = v;
      });
      mueveVideos();
    };
    const mueveVideos = () => {
      if (!vids.length) return;
      const quieta = !visible || raiz.classList.contains('cine-pausa') || document.hidden;
      vids.forEach((v, i) => {
        if (!v || !v.isConnected) return;
        const ve = !quieta && planos[i].style.visibility !== 'hidden' && +planos[i].style.opacity > 0.02;
        if (ve && v.paused) { if (v.preload !== 'auto') v.preload = 'auto'; v.play().catch(() => {}); }
        else if (!ve && !v.paused) v.pause();
      });
    };
    setTimeout(creaVideos, ENTRADA - 400);
    document.addEventListener('visibilitychange', mueveVideos);
    new MutationObserver(mueveVideos).observe(raiz, { attributes: true, attributeFilter: ['class'] });

    const chispas = lienzo ? brasas(lienzo, () => mezcla(CHISPAS, c)) : null;
    const glc = $('.humo-gl', sec);
    if (glc && humoGL(glc, { intensidad: () => mezcla(HUMO, c) * 1.6 })) sec.classList.add('con-gl');
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([x]) => {
        visible = x.isIntersecting;
        if (visible) { pedir(); chispas && chispas.sigue(); } else chispas && chispas.para();
        mueveVideos();
      }).observe(sec);
    } else chispas && chispas.sigue();
    quieto.addEventListener?.('change', () => location.reload());
  }

  /* chispas que suben del asador: un sprite con brillo pintado una vez y dibujado escalado (barato) */
  function brasas(lienzo, intensidad) {
    const raiz = document.documentElement;
    const ctx = lienzo.getContext('2d');
    if (!ctx) return null;
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 32;
    const sc = sprite.getContext('2d'), g = sc.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.25, 'rgba(255,170,60,.9)'); g.addColorStop(0.6, 'rgba(255,80,20,.25)'); g.addColorStop(1, 'rgba(255,60,10,0)');
    sc.fillStyle = g; sc.fillRect(0, 0, 32, 32);

    let w = 0, h = 0, dpr = 1, vivo = false, ultimo = 0, id = 0, acumula = 0;
    const MAX = innerWidth < 720 ? 38 : 80;
    const parts = [];
    const ajusta = () => {
      dpr = Math.min(1.5, devicePixelRatio || 1);
      w = lienzo.clientWidth; h = lienzo.clientHeight;
      lienzo.width = Math.round(w * dpr); lienzo.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const nace = () => parts.push({ x: Math.random() * w, y: h + 10, vx: (Math.random() - 0.5) * 18, vy: -(40 + Math.random() * 110), r: 2 + Math.random() * 6, v: 0, dura: 2.2 + Math.random() * 3.2, s: Math.random() * 6.28 });
    const paso = (t) => {
      id = 0;
      if (!vivo) return;
      id = requestAnimationFrame(paso);
      // con una ventana abierta encima (ficha, cómo llegar, asistente) no se dibuja: nadie lo ve
      if (t - ultimo < 33 || raiz.classList.contains('cine-pausa')) return;
      const dt = Math.min(0.05, (t - ultimo) / 1000 || 0.033);
      ultimo = t;
      const I = intensidad();
      acumula += dt * MAX * 0.45 * I;
      while (acumula >= 1 && parts.length < MAX * I + 4) { nace(); acumula -= 1; }
      if (acumula > 4) acumula = 0;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.v += dt;
        if (p.v > p.dura) { parts.splice(i, 1); continue; }
        p.x += (p.vx + Math.sin(p.v * 2.6 + p.s) * 22) * dt;
        p.y += p.vy * dt;
        const a = Math.sin(Math.PI * (p.v / p.dura));
        ctx.globalAlpha = a * 0.9;
        const r = p.r * (1 - p.v / p.dura * 0.5);
        ctx.drawImage(sprite, p.x - r, p.y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    };
    ajusta();
    addEventListener('resize', ajusta, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) api.para(); else if (vivo === false && api.quiere) api.sigue(); });
    const api = {
      quiere: false,
      sigue() { api.quiere = true; if (vivo || document.hidden) return; vivo = true; ultimo = performance.now(); id = requestAnimationFrame(paso); },
      para() { vivo = false; if (id) cancelAnimationFrame(id); id = 0; if (!document.hidden) api.quiere = false; },
    };
    return api;
  }

  /* ------------------------------------------------------------------ escaparate ---------------------------- */
  // un color por plato (panel de fondo); los que no estén aquí toman uno de RESERVA por orden
  const TEMAS = {
    'taco-kebab': '#8f1d22', 'taco-picada': '#6b2416', 'taco-salchicha': '#9a3f0e',
    'taco-nuggets': '#9c6a0a', 'taco-pollo': '#a9531a', 'taco-atun': '#1b4f6b',
  };
  const RESERVA = ['#7a1f3d', '#2f5d3a', '#5a2d82', '#7c4a12'];

  function escaparate(box) {
    const lista = box.closest('section')?.querySelector('.lista-tacos') || $('.lista-tacos');
    if (!lista) return;
    if (window.CSS && CSS.registerProperty) {
      try { CSS.registerProperty({ name: '--tema', syntax: '<color>', inherits: true, initialValue: '#8f1d22' }); } catch (e) { /* ya registrada */ }
      box.style.transition = '--tema .7s cubic-bezier(.4, 0, .2, 1)';
    }
    const flota = $('.esc-flota', box), img = $('.esc-img', box), palabra = $('.esc-palabra span', box);
    const num = $('.esc-num', box), peg = $('.pegatina', box), minis = $('.esc-minis', box), aviso = $('[data-esc-aviso]', box);
    let filas = [], actual = '', ocupado = null, espera = 0;
    const marca = document.head.appendChild(document.createElement('style'));

    const nombre = (f) => (f.querySelector('.fila-n')?.firstChild?.textContent || '').trim();
    const precio = (f) => (f.querySelector('.pr')?.textContent || '').trim();
    const corto = (t) => t.replace(/^taco\s+(de\s+)?/i, '').replace(/^carne\s+/i, '');
    const recorte = (id) => `img/recortes/${id}.webp`;
    const tema = (id, i) => TEMAS[id] || RESERVA[i % RESERVA.length];
    const tamPalabra = (t) => { if (palabra) palabra.style.fontSize = Math.round(clamp(box.clientWidth * 1.75 / Math.max(4, t.length), 70, 300)) + 'px'; };

    const carga = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => {}).then(() => ok(true)) : ok(true)); im.onerror = () => ok(false); im.src = src; });

    const lee = () => {
      filas = $$('.fila[data-abre]', lista).filter((f) => !f.hidden && f.offsetParent !== null);
      if (!minis) return;
      minis.textContent = '';
      filas.forEach((f, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.id = f.dataset.abre;
        b.setAttribute('aria-label', `Ver ${nombre(f)}`);
        b.setAttribute('aria-pressed', String(f.dataset.abre === actual));
        const im = document.createElement('img');
        im.alt = ''; im.width = 44; im.height = 44; im.loading = 'lazy'; im.decoding = 'async';
        im.src = recorte(f.dataset.abre);
        im.onerror = () => { im.onerror = null; im.src = f.querySelector('img')?.src || ''; im.style.objectFit = 'cover'; im.style.width = im.style.height = '100%'; };
        b.append(im);
        b.addEventListener('click', () => { muestra(i, true); });
        minis.append(b);
      });
      minis.hidden = filas.length < 2;
      box.classList.toggle('con-minis', filas.length > 1);
      const ya = filas.findIndex((f) => f.dataset.abre === actual);
      // si la carta viva cambió nombre o precio del plato que se enseña, se vuelve a leer de su fila
      if (ya >= 0) pon(filas[ya], ya, img.currentSrc || img.src);
      else if (filas.length) { actual = ''; muestra(0, false, true); }
    };

    const pon = (f, i, src) => {
      const id = f.dataset.abre, n = nombre(f);
      if (img.src !== new URL(src, location.href).href) img.src = src;
      img.alt = n;
      img.classList.toggle('sin-recorte', !src.endsWith(recorte(id)));
      if (palabra) { palabra.textContent = corto(n); tamPalabra(corto(n)); }
      if (num) num.innerHTML = `<b>${String(i + 1).padStart(2, '0')}</b>/${String(filas.length).padStart(2, '0')}`;
      if (peg) {
        const b = peg.querySelector('b');
        peg.firstChild.textContent = n;
        if (b) { b.textContent = precio(f); b.dataset.pr = id; }
      }
      box.style.setProperty('--tema', tema(id, i));
      // la fila del plato que se enseña se resalta con una regla propia (sin tocar el HTML de la carta)
      marca.textContent = f.id ? `.lista-tacos #${CSS.escape(f.id)} { background: #fff; box-shadow: inset 3px 0 0 ${tema(id, i)}; }` : '';
      minis && $$('button', minis).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
    };

    async function muestra(i, anuncia, primero) {
      let f = filas[i];
      if (!f || f.dataset.abre === actual) return;
      const antes = filas.findIndex((x) => x.dataset.abre === actual);
      const dir = antes < 0 || i > antes ? 1 : -1;
      actual = f.dataset.abre;
      const yo = (ocupado = {});
      const src = (await carga(recorte(actual))) ? recorte(actual) : (f.querySelector('img')?.src || recorte(actual));
      if (yo !== ocupado) return;
      // mientras cargaba la imagen, la carta viva pudo repintar las filas: se usa la fila de ahora
      const ya = filas.findIndex((x) => x.dataset.abre === actual);
      if (ya >= 0) { f = filas[ya]; i = ya; }
      if (anuncia && aviso) aviso.textContent = `${nombre(f)}, ${precio(f)}`;
      if (primero || quieto.matches || !flota.animate) { pon(f, i, src); return; }
      const fuera = flota.animate([
        { transform: 'translate3d(0,0,0) rotate(0) scale(1)', opacity: 1 },
        { transform: `translate3d(${-34 * dir}%, 6%, 0) rotate(${-20 * dir}deg) scale(.72)`, opacity: 0 },
      ], { duration: 240, easing: 'cubic-bezier(.5, 0, .9, .4)', fill: 'forwards' });
      palabra && palabra.animate([{ transform: 'translate3d(0,0,0)', opacity: 1 }, { transform: `translate3d(${-8 * dir}%,0,0)`, opacity: 0 }], { duration: 240, easing: 'ease-in', fill: 'forwards' });
      await fuera.finished.catch(() => {});
      if (yo !== ocupado) return;
      const ya2 = filas.findIndex((x) => x.dataset.abre === actual);
      if (ya2 >= 0) { f = filas[ya2]; i = ya2; }
      pon(f, i, src);
      fuera.cancel();
      flota.animate([
        { transform: `translate3d(${40 * dir}%, -8%, 0) rotate(${24 * dir}deg) scale(.7)`, opacity: 0 },
        { transform: `translate3d(${-3 * dir}%, 1%, 0) rotate(${-3 * dir}deg) scale(1.04)`, opacity: 1, offset: 0.7 },
        { transform: 'translate3d(0,0,0) rotate(0) scale(1)', opacity: 1 },
      ], { duration: 620, easing: 'cubic-bezier(.2, .7, .3, 1)' });
      palabra && palabra.getAnimations().forEach((a) => a.cancel());
      palabra && palabra.animate([{ transform: `translate3d(${10 * dir}%,0,0)`, opacity: 0 }, { transform: 'translate3d(0,0,0)', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    }

    const desde = (ev) => {
      const f = ev.target.closest?.('.fila[data-abre]');
      if (!f) return;
      const i = filas.indexOf(f);
      if (i < 0) return;
      clearTimeout(espera);
      espera = setTimeout(() => muestra(i, false), ev.type === 'focusin' ? 0 : 70);
    };
    if (fino.matches) lista.addEventListener('mouseover', desde);
    lista.addEventListener('focusin', desde);

    lee();
    // la carta viva (panel) puede volver a pintar las filas: se rehacen las miniaturas
    new MutationObserver(() => { clearTimeout(lee.t); lee.t = setTimeout(lee, 50); }).observe(lista, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    addEventListener('resize', () => palabra && tamPalabra(palabra.textContent), { passive: true });
    // precarga los recortes cuando el escaparate se acerca a la pantalla
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { filas.forEach((f) => carga(recorte(f.dataset.abre))); io.disconnect(); } }, { rootMargin: '400px' });
      io.observe(box);
    }
  }

  /* con una ventana abierta encima (ficha, cómo llegar, asistente) se congela todo lo que se mueve detrás:
     nadie lo ve y su fondo difuminado tendría que volver a calcularse en cada fotograma */
  function pausas() {
    const raiz = document.documentElement;
    const mira = () => raiz.classList.toggle('cine-pausa', !!document.querySelector('dialog[open], .asis.abierto'));
    const mo = new MutationObserver(mira);
    $$('dialog, .asis').forEach((d) => mo.observe(d, { attributes: true, attributeFilter: ['open', 'class'] }));
  }

  /* ------------------------------------------------------------------ humo y fuego (WebGL) ------------------ */
  // Ruido fractal deformado (domain warping) que sube: humo de brasa, vapor o llamas. Se pinta a ~45 % de resolución
  // (el escalado lo suaviza, que al humo le sienta bien), a 30 fps como mucho y solo cuando se ve. Sin WebGL: null y
  // se queda el humo de CSS de reserva. Con «reducir movimiento», un solo fotograma quieto.
  const PRESETS = {
    brasa: { c1: [0.42, 0.34, 0.31], c2: [1.0, 0.55, 0.24], dens: 0.62, vel: 1, modo: 0, esc: 2.2 },
    carta: { c1: [0.36, 0.28, 0.26], c2: [0.95, 0.42, 0.18], dens: 0.42, vel: 0.8, modo: 0, esc: 1.8 },
    vapor: { c1: [1.0, 0.97, 0.94], c2: [1.0, 0.9, 0.8], dens: 0.5, vel: 1.4, modo: 2, esc: 2.6 },
    fuego: { c1: [0.5, 0.04, 0.02], c2: [1.0, 0.5, 0.1], dens: 1, vel: 1.6, modo: 1, esc: 2.4 },
  };
  const FRAG = `precision mediump float;
uniform vec2 r; uniform float t, s, dens, modo, esc, k; uniform vec3 c1, c2; uniform vec2 m;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; mat2 R = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) { v += a * n(p); p = R * p * 2.03; a *= 0.5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / r;
  vec2 p = uv * vec2(r.x / r.y, 1.0) * esc;
  float tt = t * 0.07;
  if (modo > 0.5 && modo < 1.5) { p *= vec2(1.0, 0.55); p.y -= t * 0.45; } else { p.y -= tt * 1.6 + s * 0.35; }
  vec2 q = vec2(fbm(p + vec2(0.0, tt)), fbm(p + vec2(5.2, 1.3) - tt * 0.6));
  vec2 w = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + tt * 0.9 + m * 0.25), fbm(p + 3.0 * q + vec2(8.3, 2.8)));
  float f = fbm(p + 3.2 * w);
  if (modo > 0.5 && modo < 1.5) {
    float fl = f * 1.15 - uv.y * 1.35 + 0.28;
    float a = smoothstep(0.0, 0.45, fl);
    vec3 col = mix(c1, c2, smoothstep(0.08, 0.55, fl));
    col = mix(col, vec3(1.0, 0.86, 0.55), smoothstep(0.5, 0.95, fl));
    gl_FragColor = vec4(col * a * k, a * 0.92 * k);
  } else {
    float masc = modo > 1.5 ? smoothstep(0.95, 0.15, uv.y) * smoothstep(0.0, 0.25, uv.y) * (1.0 - smoothstep(0.18, 0.5, abs(uv.x - 0.5)))
                             : smoothstep(1.1, 0.05, uv.y) * 0.75 + 0.25;
    float a = smoothstep(0.42, 0.98, f) * dens * masc * k;
    vec3 col = mix(c1, c2, smoothstep(0.35, 1.0, f) * (1.0 - uv.y * 0.6));
    gl_FragColor = vec4(col * a, a);
  }
}`;

  function humoGL(lienzo, opc = {}) {
    const P = Object.assign({}, PRESETS[lienzo.dataset.humo] || PRESETS.brasa, opc);
    let gl;
    try { gl = lienzo.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    if (!gl) return null;
    const sh = (tipo, src) => { const o = gl.createShader(tipo); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
    const vs = sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }');
    const fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    const pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (nombre) => gl.getUniformLocation(pr, nombre);
    const U = { r: u('r'), t: u('t'), s: u('s'), dens: u('dens'), modo: u('modo'), esc: u('esc'), k: u('k'), c1: u('c1'), c2: u('c2'), m: u('m') };
    gl.uniform1f(U.dens, P.dens); gl.uniform1f(U.modo, P.modo); gl.uniform1f(U.esc, P.esc);
    gl.uniform3fv(U.c1, P.c1); gl.uniform3fv(U.c2, P.c2);
    const ESCALA = innerWidth < 720 ? 0.38 : 0.45;
    const ajusta = () => {
      const w = Math.max(2, Math.round(lienzo.clientWidth * ESCALA)), h = Math.max(2, Math.round(lienzo.clientHeight * ESCALA));
      if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(U.r, w, h);
    };
    const raiz = document.documentElement, t0 = performance.now() - Math.random() * 20000;
    let vivo = false, id = 0, ultimo = 0, mx = 0, my = 0;
    const pinta = (ahora) => {
      ajusta();
      gl.uniform1f(U.t, ((ahora - t0) / 1000) * P.vel);
      gl.uniform1f(U.s, scrollY / innerHeight);
      gl.uniform1f(U.k, opc.intensidad ? clamp(opc.intensidad(), 0, 1.5) : 1);
      gl.uniform2f(U.m, mx, my);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const paso = (ahora) => {
      id = 0;
      if (!vivo) return;
      id = requestAnimationFrame(paso);
      if (ahora - ultimo < 33 || raiz.classList.contains('cine-pausa') || document.hidden) return;
      ultimo = ahora;
      pinta(ahora);
    };
    if (fino.matches) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
    addEventListener('resize', () => { if (!vivo) pinta(performance.now()); }, { passive: true });
    lienzo.classList.add('gl-listo');
    if (quieto.matches) { requestAnimationFrame(pinta); return { sigue() {}, para() {} }; }
    const api = {
      sigue() { if (vivo) return; vivo = true; id = requestAnimationFrame(paso); },
      para() { vivo = false; if (id) cancelAnimationFrame(id); id = 0; },
    };
    if ('IntersectionObserver' in window) new IntersectionObserver(([x]) => (x.isIntersecting ? api.sigue() : api.para()), { rootMargin: '120px' }).observe(lienzo);
    else api.sigue();
    return api;
  }

  /* ------------------------------------------------------------------ ingredientes que flotan ---------------- */
  // <div class="sabor" data-sabor> con <img data-x data-y data-z data-r>: posición en % de la sección, profundidad
  // (0,4 lejos y borroso … 1,6 cerca y borroso), giro. Se desplazan con el scroll según su profundidad (paralaje),
  // se mecen solos y siguen un poco al ratón. data-sabor="cine" los gobierna la portada (estallan en «El relleno»).
  function sabores(grupo) {
    const piezas = $$('img', grupo).map((im, i) => ({
      im, x: +im.dataset.x || 50, y: +im.dataset.y || 50, z: +im.dataset.z || 1, r: +im.dataset.r || 0, f: i * 1.7,
    }));
    piezas.forEach((p) => {
      p.im.style.left = p.x + '%'; p.im.style.top = p.y + '%';
      p.im.style.setProperty('--z', p.z);
      if (p.z < 0.6) p.im.classList.add('lejos');
      if (p.z > 1.35) p.im.classList.add('cerca');
    });
    if (grupo.dataset.sabor === 'cine') return piezas;
    if (quieto.matches) return piezas;
    const sec = grupo.parentElement;
    let visible = false, id = 0, mx = 0, my = 0;
    const paso = (ahora) => {
      id = 0;
      if (!visible) return;
      id = requestAnimationFrame(paso);
      if (document.documentElement.classList.contains('cine-pausa')) return;
      const r = sec.getBoundingClientRect();
      const p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      const t = ahora / 1000;
      piezas.forEach((q) => {
        const y = p * q.z * 140 + Math.sin(t * 0.8 + q.f) * 8 * q.z - my * 14 * q.z;
        const x = Math.cos(t * 0.6 + q.f) * 6 * q.z - mx * 18 * q.z;
        q.im.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(q.r + p * 40 * q.z + Math.sin(t * 0.5 + q.f) * 6).toFixed(1)}deg) scale(${q.z})`;
      });
    };
    if (fino.matches) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
    new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible && !id) id = requestAnimationFrame(paso); }, { rootMargin: '100px' }).observe(sec);
    return piezas;
  }

  /* ------------------------------------------------------------------ cifras que cuentan --------------------- */
  // [data-cuenta="platos|tacos"] se recalcula de la carta (también la viva del panel); el resto cuenta hasta su número.
  function cifras(sec) {
    const nums = $$('[data-cuenta]', sec);
    const real = (el) => {
      const q = el.dataset.cuenta;
      if (q === 'platos') return new Set($$('[data-abre]').map((x) => x.dataset.abre)).size || +el.textContent;
      if (q === 'tacos') return $$('.lista-tacos .fila[data-abre]').length || +el.textContent;
      return +el.textContent;
    };
    const fija = () => nums.forEach((el) => { const v = real(el); if (v) el.textContent = v; });
    fija();
    setTimeout(fija, 2500);
    if (quieto.matches) return;
    let hecho = false;
    new IntersectionObserver(([x], io) => {
      if (!x.isIntersecting || hecho) return;
      hecho = true; io.disconnect();
      sec.classList.add('cuenta');
      nums.forEach((el, i) => {
        const fin = real(el), t0 = performance.now() + i * 140;
        const paso = (ahora) => {
          const a = clamp((ahora - t0) / 1400);
          el.textContent = Math.round(fin * sale(a));
          if (a < 1) requestAnimationFrame(paso); else el.textContent = fin;
        };
        el.textContent = '0';
        requestAnimationFrame(paso);
      });
    }, { threshold: 0.35 }).observe(sec);
  }

  /* ------------------------------------------------------------------ marquesina ligada al scroll ------------ */
  function marquesina(cinta) {
    const pistas = $$('.cinta-pista', cinta);
    if (quieto.matches || !pistas.length) return;
    cinta.classList.add('viva');
    let x = 0, ultimoY = scrollY, vel = 0, visible = false, id = 0, antes = 0;
    const paso = (ahora) => {
      id = 0;
      if (!visible) return;
      id = requestAnimationFrame(paso);
      const dt = Math.min(0.05, (ahora - (antes || ahora)) / 1000); antes = ahora;
      const dy = scrollY - ultimoY; ultimoY = scrollY;
      vel += (dy - vel) * 0.12;
      x += 40 * dt + dy * 0.6;
      const sesgo = clamp(vel * 0.35, -10, 10);
      pistas.forEach((p, i) => {
        const w = p.scrollWidth / 2 || 1, d = i % 2 ? 1 : -1;
        const off = ((x * (i % 2 ? 0.8 : 1)) % w + w) % w;
        p.style.transform = `translate3d(${(d < 0 ? -off : off - w).toFixed(1)}px, 0, 0) skewX(${(-sesgo * d).toFixed(2)}deg)`;
      });
    };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !id) { antes = 0; ultimoY = scrollY; id = requestAnimationFrame(paso); } }).observe(cinta);
  }

  /* ------------------------------------------------------------------ tarjetas: foco de luz e inclinación ----- */
  function tarjetas(cont) {
    if (!fino.matches || quieto.matches) return;
    let act = null;
    cont.addEventListener('pointermove', (e) => {
      const t = e.target.closest?.('.plato');
      if (act && act !== t) { act.style.transform = ''; act.classList.remove('foco'); }
      act = t;
      if (!t) return;
      const r = t.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      t.style.setProperty('--fx', (px * 100).toFixed(1) + '%');
      t.style.setProperty('--fy', (py * 100).toFixed(1) + '%');
      t.style.transform = `perspective(900px) rotateX(${((0.5 - py) * 7).toFixed(2)}deg) rotateY(${((px - 0.5) * 9).toFixed(2)}deg) translateY(-6px)`;
      t.classList.add('foco');
    }, { passive: true });
    cont.addEventListener('pointerleave', () => { if (act) { act.style.transform = ''; act.classList.remove('foco'); act = null; } });
  }

  /* ------------------------------------------------------------------ títulos que se revelan ----------------- */
  function revelados() {
    if (quieto.matches || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('rev-visto'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
    $$('main .titulo, .bloque-cab h3, .cifra, [data-revela]').forEach((el) => {
      if (el.closest('.cine')) return;
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) return;
      el.classList.add('rev');
      io.observe(el);
    });
  }

  /* ------------------------------------------------------------------ fotos que fallan: se reintenta --------- */
  // Si una foto no llega (red lenta, despliegue a medias), se pide otra vez una sola vez; las de la carta se empiezan a
  // descargar cuando la página está tranquila, para que al llegar a la carta ya estén.
  function fotos() {
    const reintenta = (im) => {
      if (im.dataset.reint || !im.getAttribute('src')) return;
      im.dataset.reint = '1';
      const src = im.getAttribute('src');
      setTimeout(() => { im.src = src + (src.includes('?') ? '&' : '?') + 'r=' + Date.now(); }, 600);
    };
    document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') reintenta(e.target); }, true);
    $$('img').forEach((im) => { if (im.complete && im.naturalWidth === 0 && im.getAttribute('src')) reintenta(im); });
    // se descargan y se decodifican por adelantado, de una en una, para que al llegar ya estén pintadas
    // (con una copia en memoria: no se toca la etiqueta, para que la carta estática y la viva sigan siendo iguales)
    const adelanta = () => $$('img[loading="lazy"]').forEach((im, i) => setTimeout(() => {
      if (im.complete && im.naturalWidth) return;
      const copia = new Image();
      copia.decoding = 'async';
      copia.src = im.currentSrc || im.src;
      if (copia.decode) copia.decode().catch(() => {});
    }, i * 90));
    const luego = () => setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(adelanta, { timeout: 3000 }) : adelanta()), 3500);
    if (document.readyState === 'complete') luego(); else addEventListener('load', luego, { once: true });
  }

  const arranca = () => {
    pausas();
    fotos();
    $$('[data-cine]').forEach(portada);
    $$('[data-escaparate]').forEach(escaparate);
    $$('.humo-gl').forEach((c) => { if (!c.closest('.cine') && humoGL(c)) c.parentElement.classList.add('con-gl'); });
    $$('[data-sabor]:not([data-sabor="cine"])').forEach(sabores);
    $$('.cifras').forEach(cifras);
    $$('[data-cinta]').forEach(marquesina);
    $$('.platos').forEach(tarjetas);
    $$('.chispas-fin').forEach((l) => {
      if (quieto.matches) return;
      const b = brasas(l, () => 1.1);
      if (b) new IntersectionObserver(([x]) => (x.isIntersecting ? b.sigue() : b.para())).observe(l);
    });
    revelados();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arranca); else arranca();
})();
