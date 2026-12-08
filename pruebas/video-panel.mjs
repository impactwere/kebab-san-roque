// Vídeo del panel de gestión: ordenador (1280×720) y móvil (390×844) grabados A LA VEZ, paso a paso, fotograma a fotograma
// (W0063: no depende de lo rápido que vaya el PC). Cada acción se hace en las dos pantallas en el mismo fotograma.
// Usa el Supabase simulado (sb-falso.mjs): no toca ningún servidor real. La «foto subida» es una foto de verdad de img/fotos.
//   python pruebas/servidor.py . 8795   y   CHROME=<chrome.exe> node pruebas/video-panel.mjs [url] [carpeta-salida]
// Deja en la carpeta: d/f00000.jpg… (ordenador), m/f00000.jpg… (móvil) y pasos.json (rótulo de cada paso y su fotograma).
import fs from 'node:fs';
import path from 'node:path';
import { requiere } from './barrido.mjs';
import { FALSO, CONEXION, PANEL, URL_SB } from './sb-falso.mjs';

const puppeteer = requiere('puppeteer-core');
const base = (process.argv[2] || 'http://127.0.0.1:8795').replace(/\/$/, '');
const OUT = path.resolve(process.argv[3] || 'video-panel');
const FPS = 30;
const FOTO = fs.readFileSync('img/fotos/taco-frances-corte.webp');
const ficha = JSON.parse(fs.readFileSync('ficha.json', 'utf8'));
const CARTA = { secciones: ficha.secciones, extras: ficha.extras, etiquetas: ficha.etiquetas, horario: ficha.horario };
for (const s of CARTA.secciones) for (const p of s.platos) p.etiquetas = (p.etiquetas || []).slice(0, 1);
fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ['d', 'm']) fs.mkdirSync(path.join(OUT, d), { recursive: true });

// en cada página: reloj propio de las animaciones y un cursor (flecha en el ordenador, toque en el móvil) que también se ve
// encima de las ventanas modales (se mete dentro del <dialog> abierto, que va en la capa superior)
const PREP = `(() => {
  const reloj = new WeakMap();
  window.__avanza = (ms) => { for (const a of document.getAnimations()) { let t = reloj.get(a); t = t === undefined ? 0 : t + ms; reloj.set(a, t); try { a.pause(); a.currentTime = t; } catch {} } };
  window.__cursor = (x, y, movil, toque) => {
    let c = document.getElementById('__cur');
    if (!c) {
      c = document.createElement('div'); c.id = '__cur';
      c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;';
      c.innerHTML = movil
        ? '<div style="position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.55);border:3px solid rgba(27,18,16,.55);box-shadow:0 4px 14px rgba(0,0,0,.3)"></div>'
        : '<svg width="26" height="34" viewBox="0 0 26 34" style="position:absolute;left:-3px;top:-2px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))"><path d="M3 2 L3 27 L9.5 21 L14 31 L18.5 29 L14 19.5 L23 19.5 Z" fill="#111" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg><div class="__onda" style="position:absolute;left:-18px;top:-18px;width:36px;height:36px;border-radius:50%;border:3px solid #d3202e;opacity:0"></div>';
    }
    const par = document.querySelector('dialog[open]') || document.body;
    if (c.parentNode !== par) par.append(c);
    c.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    if (movil) { c.firstChild.style.opacity = toque; c.firstChild.style.transform = 'scale(' + (1.25 - toque * 0.25) + ')'; }
    else { const o = c.querySelector('.__onda'); o.style.opacity = toque; o.style.transform = 'scale(' + (1.6 - toque * 0.6) + ')'; }
  };
  document.documentElement.style.scrollBehavior = 'auto';
})();`;

const b = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true, args: ['--hide-scrollbars', '--font-render-hinting=none'] });
async function pantalla(movil) {
  const ctx = await b.createBrowserContext();   // cada pantalla con su propio «navegador»: no comparten sesión ni carta
  const p = await ctx.newPage();
  await p.setViewport(movil ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1280, height: 720, deviceScaleFactor: 1.5 });
  await p.evaluateOnNewDocument(PREP);
  p.on('dialog', (d) => d.accept());
  const s = { p, movil, dir: path.join(OUT, movil ? 'm' : 'd'), x: movil ? 300 : 1100, y: movil ? 700 : 600, toque: 0, carta: null, visible: !movil };
  await p.setRequestInterception(true);
  p.on('request', (q) => {
    const u = q.url();
    if (u.endsWith('/conexion.js')) return q.respond({ status: 200, contentType: 'text/javascript', body: CONEXION });
    if (u.endsWith(`/${PANEL}/supabase.js`)) return q.respond({ status: 200, contentType: 'text/javascript', body: FALSO });
    if (u.startsWith(URL_SB) && q.method() === 'OPTIONS') return q.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' }, body: '' });
    if (u.startsWith(`${URL_SB}/rest/v1/carta`)) return q.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(s.carta ? [{ datos: s.carta }] : []) });
    if (u.startsWith(`${URL_SB}/storage/`)) return q.respond({ status: 200, contentType: 'image/webp', headers: { 'access-control-allow-origin': '*' }, body: FOTO });
    if (/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u) || /^(data|blob):/.test(u)) return q.continue();
    return q.abort();
  });
  return s;
}
const D = await pantalla(false), M = await pantalla(true), T = [D, M];

// ------------------------------------------------------------ fotogramas
let n = 0;
const pasos = [];
const foto = async () => {
  for (const s of T) {
    await s.p.evaluate((ms, x, y, movil, toque, visible) => { window.__avanza(ms); if (visible) window.__cursor(x, y, movil, toque); }, 1000 / FPS, s.x, s.y, s.movil, s.toque, s.visible);
    await s.p.screenshot({ path: path.join(s.dir, `f${String(n).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 });
    if (s.toque > 0) s.toque = Math.max(0, s.toque - 0.09);
  }
  n++;
};
const quieto = async (ms) => { for (let k = 0; k < Math.round(ms / (1000 / FPS)); k++) await foto(); };
const suave = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const paso = (texto, sub = '', vista = 'panel') => { pasos.push({ fotograma: n, texto, sub, vista }); console.log(`${(n / FPS).toFixed(1)} s · ${texto}`); };
const sel = (x, s) => (typeof x === 'function' ? x(s) : x);

// lleva el cursor (o el dedo) hasta el centro de un elemento en las dos pantallas a la vez
async function mueve(q, ms = 500) {
  const dest = [];
  for (const s of T) {
    const c = await s.p.$eval(sel(q, s), (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }).catch(() => null);
    dest.push(c || [s.x, s.y]);
  }
  const f = Math.max(1, Math.round(ms / (1000 / FPS))), ini = T.map((s) => [s.x, s.y]);
  for (const s of T) s.visible = true;
  for (let k = 1; k <= f; k++) { const e = suave(k / f); T.forEach((s, i) => { s.x = ini[i][0] + (dest[i][0] - ini[i][0]) * e; s.y = ini[i][1] + (dest[i][1] - ini[i][1]) * e; }); await foto(); }
}
// desplaza el contenedor con scroll más cercano (la página o el cuerpo de la ficha) hasta dejar el elemento en el centro
async function ver(q, ms = 700, donde = 0.5) {
  const planes = [];
  for (const s of T) {
    planes.push(await s.p.$eval(sel(q, s), (e, donde) => {
      let c = e.parentElement;
      while (c && c !== document.body && !(/(auto|scroll)/.test(getComputedStyle(c).overflowY) && c.scrollHeight > c.clientHeight)) c = c.parentElement;
      const pag = !c || c === document.body; const caja = pag ? document.scrollingElement : c;
      const r = e.getBoundingClientRect(), v = pag ? { top: 0, height: innerHeight } : c.getBoundingClientRect();
      const destino = Math.max(0, Math.min(caja.scrollHeight - caja.clientHeight, caja.scrollTop + (r.top + r.height / 2) - (v.top + v.height * donde)));
      caja.__v = true; window.__caja = caja; return [caja.scrollTop, destino];
    }, donde).catch(() => null));
  }
  const f = Math.max(1, Math.round(ms / (1000 / FPS)));
  for (let k = 1; k <= f; k++) {
    for (const [i, s] of T.entries()) if (planes[i] && planes[i][0] !== planes[i][1]) await s.p.evaluate((y) => { window.__caja.scrollTop = y; }, planes[i][0] + (planes[i][1] - planes[i][0]) * suave(k / f));
    await foto();
  }
}
async function pulsa(q, ms = 450, { mover = 450 } = {}) {
  if (mover) await mueve(q, mover);
  for (const s of T) { s.toque = 1; await s.p.$eval(sel(q, s), (e) => e.click()); }
  await quieto(ms);
}
async function escribe(q, texto, { borra = false } = {}) {
  for (const s of T) await s.p.$eval(sel(q, s), (e, borra) => { e.focus(); if (borra) e.select(); }, borra);
  for (const ch of texto) { for (const s of T) await s.p.keyboard.type(ch); await foto(); }
}
const espera = async (cond, arg) => { for (const s of T) await s.p.waitForFunction(cond, { timeout: 8000 }, arg); };
async function prepara(s) {
  await s.p.evaluate(() => document.fonts.ready);
  await s.p.evaluate(async () => { const imgs = [...document.images]; imgs.forEach((i) => { i.loading = 'eager'; }); await Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; })))); });
}

// ------------------------------------------------------------ preparar: el dueño ya activó los dos pasos y hay carta guardada
for (const s of T) {
  await s.p.goto(`${base}/${PANEL}/`, { waitUntil: 'load' });
  await s.p.evaluate((c) => localStorage.setItem('__sb', JSON.stringify({ factores: { 'dueno@kebab.es': 'verified' }, carta: { datos: c, actualizado: '2026-12-08T09:00:00.000Z', autor: 'dueno@kebab.es' } })), CARTA);
  await s.p.reload({ waitUntil: 'load' }); await s.p.waitForSelector('#v-entrar:not([hidden])'); await prepara(s);
  await s.p.evaluate(() => document.activeElement && document.activeElement.blur());
}

// ------------------------------------------------------------ la historia
paso('Entra con tu correo y tu contraseña', 'Una dirección que solo conoces tú');
await quieto(900);
await pulsa('#e-correo', 200); await escribe('#e-correo', 'dueno@kebab.es');
await pulsa('#e-clave', 200); await escribe('#e-clave', 'clave-buena');
await pulsa('#f-entrar button[type=submit]', 300);
await espera(() => !document.querySelector('#v-codigo').hidden);
paso('Y el código de 6 cifras de tu móvil', 'Verificación en dos pasos: sin tu móvil nadie entra');
await quieto(500);
await escribe('#c-codigo', '123456');
await espera(() => !document.querySelector('#v-editor').hidden);
for (const s of T) await prepara(s);
await quieto(300);

paso('Toda tu carta, por secciones', 'Tacos, menús y raciones con su foto y su precio');
await quieto(1300);
await ver((s) => (s.movil ? '[data-edita="0.3"]' : '[data-edita="0.4"]'), 900); await quieto(500);
await ver('[data-edita="0.0"]', 700, 0.35);

paso('Cambia un precio y ponlo en oferta', 'El precio de antes sale tachado en la web');
await pulsa('[data-edita="0.0"]', 600);
await pulsa('#p-precio', 150); await escribe('#p-precio', '7,90', { borra: true }); await quieto(250);
await pulsa('#p-antes', 150); await escribe('#p-antes', '8,90'); await quieto(250);
await ver('#p-etiquetas', 600, 0.45);
await pulsa('#p-etiquetas label.etq-oferta', 700);
await pulsa('#f-plato button[type=submit]', 700);

paso('Añade platos nuevos con su foto', 'La foto se recorta y se aligera sola');
await ver('[data-nuevo="0"]', 500, 0.3);
await pulsa('[data-nuevo="0"]', 600);
await mueve('label[for="p-foto"]', 450);
for (const s of T) { s.toque = 1; await (await s.p.$('#p-foto')).uploadFile(path.resolve('img/fotos/taco-frances-corte.webp')); }
await quieto(300);
await espera(() => /Foto lista/.test(document.querySelector('#m-foto').textContent));
await quieto(800);
await pulsa('#p-nombre', 150); await escribe('#p-nombre', 'Taco mixto XL'); await quieto(200);
await pulsa('#p-precio', 150); await escribe('#p-precio', '11,50'); await quieto(250);
await ver('#p-etiquetas', 600, 0.45);
await pulsa('#p-etiquetas label.etq-nuevo', 700);
await pulsa('#f-plato button[type=submit]', 900);

paso('¿Se ha acabado algo? Lo ocultas y listo', 'Vuelve a la web cuando lo enciendas otra vez');
await ver('[data-edita="1.7"]', 1000);
await pulsa('[data-edita="1.7"]', 600);
await ver('#p-visible', 600, 0.5);
await pulsa('#p-visible', 700);
await pulsa('#f-plato button[type=submit]', 700);

paso('Guarda y publica', 'Un botón: todos los cambios a la vez');
await pulsa('#b-guardar', 300);
await espera(() => /Guardado/.test(document.querySelector('#estado').textContent));
await quieto(1500);

// la web pública, con lo que acaba de guardar
for (const s of T) {
  s.carta = await s.p.evaluate(() => JSON.parse(localStorage.getItem('__sb')).carta.datos);
  await s.p.goto(`${base}/`, { waitUntil: 'networkidle0' }); await prepara(s);
  await s.p.waitForFunction(() => document.documentElement.dataset.carta === 'viva', { timeout: 8000 });
  s.x = s.movil ? 300 : 1100; s.y = s.movil ? 600 : 500; s.visible = !s.movil;
}
paso('Y tu web cambia al momento', 'Precio de oferta, plato nuevo… sin llamar a nadie', 'web');
await quieto(1200);
await ver('#p-taco-salchicha', 1600, 0.42); await quieto(400);
await mueve('#p-taco-kebab', 500); await quieto(700);
await mueve('#p-taco-mixto-xl', 500); await quieto(1600);
await pulsa('#p-taco-mixto-xl', 1800);
await quieto(800);

fs.writeFileSync(path.join(OUT, 'pasos.json'), JSON.stringify({ fps: FPS, fotogramas: n, pasos }, null, 2));
await b.close();
console.log(`listo: ${n} fotogramas (${(n / FPS).toFixed(1)} s) en ${OUT}`);
