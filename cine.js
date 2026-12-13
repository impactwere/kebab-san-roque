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

    const objetivo = () => {
      const r = sec.getBoundingClientRect(), recorrido = sec.offsetHeight - innerHeight;
      return recorrido > 0 ? clamp(-r.top / recorrido) * (n - 1) : 0;
    };

    const pinta = (ahora) => {
      const e = clamp((ahora - t0) / ENTRADA);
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
      barras.forEach((b, i) => { b.style.transform = `scaleX(${clamp(c - i + 1).toFixed(3)})`; });
      const act = Math.round(c);
      etapas.forEach((l, i) => l.classList.toggle('ahora', i === act));
      sec.classList.toggle('pasado', c > 0.06);
      return e < 1;
    };

    const bucle = (ahora) => {
      pedido = 0;
      // con una ventana abierta encima no se pinta; al cerrarla, cine-pausa se quita y se vuelve a pedir
      if (raiz.classList.contains('cine-pausa')) return;
      meta = objetivo();
      c += (meta - c) * 0.16;
      if (Math.abs(meta - c) < 0.0005) c = meta;
      mx += (tmx - mx) * 0.08; my += (tmy - my) * 0.08;
      const entrando = pinta(ahora);
      if (visible && (entrando || c !== meta || Math.abs(tmx - mx) > 0.002 || Math.abs(tmy - my) > 0.002)) pedir();
    };
    const pedir = () => { if (!pedido) pedido = requestAnimationFrame(bucle); };

    addEventListener('scroll', pedir, { passive: true });
    new MutationObserver(() => { if (!raiz.classList.contains('cine-pausa')) pedir(); }).observe(raiz, { attributes: true, attributeFilter: ['class'] });
    addEventListener('resize', pedir, { passive: true });
    if (fino.matches) {
      sec.addEventListener('pointermove', (ev) => { tmx = (ev.clientX / innerWidth) * 2 - 1; tmy = (ev.clientY / innerHeight) * 2 - 1; pedir(); }, { passive: true });
    }
    // un enlace interno pulsado desde la portada (Ver la carta, menú…) no atraviesa los capítulos a toda prisa:
    // se salta al instante a una pantalla del destino y el desplazamiento suave hace solo ese último tramo
    document.addEventListener('click', (ev) => {
      const a = ev.target.closest?.('a[href^="#"]');
      if (!a || ev.defaultPrevented || a.getAttribute('href').length < 2) return;
      const dest = document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
      if (!dest || sec.contains(dest)) return;
      const fin = sec.offsetTop + sec.offsetHeight - innerHeight, y = dest.getBoundingClientRect().top + scrollY;
      if (scrollY < fin && y > fin) scrollTo({ top: Math.max(fin, y - innerHeight), behavior: 'instant' });
    }, true);
    // si llega un enlace a una sección (#carta…), no hay que reproducir la entrada: se salta
    c = meta = objetivo();
    pedir();

    // las fotos de los capítulos 2 a 4 se piden al acabar la entrada (o al primer scroll), no compitiendo con la carga
    let pedidas = false;
    const pideFotos = () => {
      if (pedidas) return;
      pedidas = true;
      $$('img[data-src]', sec).forEach((im) => { im.src = im.dataset.src; delete im.dataset.src; });
    };
    addEventListener('scroll', pideFotos, { passive: true, once: true });
    setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(pideFotos, { timeout: 1500 }) : pideFotos()), ENTRADA + 300);
    if (c > 0.01) pideFotos();

    const chispas = lienzo ? brasas(lienzo, () => mezcla(CHISPAS, c)) : null;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([x]) => {
        visible = x.isIntersecting;
        if (visible) { pedir(); chispas && chispas.sigue(); } else chispas && chispas.para();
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

  const arranca = () => {
    pausas();
    $$('[data-cine]').forEach(portada);
    $$('[data-escaparate]').forEach(escaparate);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arranca); else arranca();
})();
