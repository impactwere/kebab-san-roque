// Vídeo vertical de la web en el móvil (1080×1920), fotograma a fotograma como video-fijo.mjs.
// Cada toque se ve como un círculo que se expande. Recorrido: portada, ofertas, taco, menú → ficha (carne, extra,
// cantidad), raciones, Cómo llegar, asistente.
//   python pruebas/servidor.py . 8795   y   CHROME=<chrome.exe> node pruebas/video-movil.mjs [url] [salida.mp4]
//   luego: FORMATO=vertical VELOCIDAD=1 python ../Vídeos/montaje/montar.py salida.mp4 ../Vídeos/Kebab-San-Roque-web-movil.mp4
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { requiere } from './barrido.mjs';

const puppeteer = requiere('puppeteer-core');
const base = (process.argv[2] || 'http://127.0.0.1:8795').replace(/\/$/, '');
const salida = path.resolve(process.argv[3] || 'video-movil.mp4');
const [W, H, FPS] = [405, 720, 30];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'video-movil-'));

const b = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true, args: ['--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: W, height: H, deviceScaleFactor: 1080 / W, isMobile: true, hasTouch: true });
await p.goto(base + '/', { waitUntil: 'networkidle2' });
await p.evaluate(() => document.fonts.ready);
await p.evaluate(async () => { const imgs = [...document.images]; imgs.forEach((i) => (i.loading = 'eager')); await Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; })))); });
await p.evaluate(() => {
  const reloj = new WeakMap();
  window.__avanza = (ms) => {
    for (const a of document.getAnimations()) {
      let t = reloj.get(a);
      if (t === undefined) t = 0; else t += ms;
      reloj.set(a, t);
      try { a.pause(); a.currentTime = t; } catch {}
    }
  };
  document.documentElement.style.scrollBehavior = 'auto';
  const st = document.createElement('style');
  st.textContent = `.toque-v{position:fixed;z-index:2147483647;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;pointer-events:none;
    background:rgba(255,255,255,.35);box-shadow:0 0 0 2px rgba(255,255,255,.9),0 4px 14px rgba(0,0,0,.35);animation:toque-v .55s ease-out forwards}
    @keyframes toque-v{from{transform:scale(.4);opacity:1}to{transform:scale(1.5);opacity:0}}`;
  document.head.append(st);
  window.__toque = (x, y) => { const d = document.createElement('div'); d.className = 'toque-v'; d.style.left = x + 'px'; d.style.top = y + 'px'; document.body.append(d); setTimeout(() => d.remove(), 1500); };
});

let n = 0;
const foto = async () => {
  await p.evaluate((ms) => window.__avanza(ms), 1000 / FPS);
  await p.screenshot({ path: path.join(dir, `f${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 });
};
const quieto = async (ms) => { for (let k = 0; k < Math.round(ms / (1000 / FPS)); k++) await foto(); };
const suave = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
// desplaza la página (o la ficha abierta) para que el elemento quede a la altura `alto` (0..1 de la pantalla)
const lleva = async (sel, ms = 1100, alto = 0.16) => {
  const datos = await p.evaluate((s, a) => {
    const el = document.querySelector(s); if (!el) return null;
    const caja = el.closest('.ficha-c, .ubi-c') || null;
    const r = el.getBoundingClientRect();
    if (caja) { const rc = caja.getBoundingClientRect(); return { caja: true, y0: caja.scrollTop, y1: Math.max(0, caja.scrollTop + r.top - rc.top - rc.height * a) }; }
    return { caja: false, y0: scrollY, y1: Math.max(0, r.top + scrollY - innerHeight * a) };
  }, sel, alto);
  if (!datos || Math.abs(datos.y1 - datos.y0) < 4) return;
  const f = Math.round(ms / (1000 / FPS));
  for (let k = 1; k <= f; k++) {
    const y = datos.y0 + (datos.y1 - datos.y0) * suave(k / f);
    await p.evaluate((c, y, s) => { const el = document.querySelector(s); const caja = c && el.closest('.ficha-c, .ubi-c'); if (caja) caja.scrollTop = y; else scrollTo(0, y); }, datos.caja, y, sel);
    await foto();
  }
};
const toca = async (sel, ms = 700) => {
  const el = await p.$(sel); if (!el) { console.log('no está', sel); return; }
  const c = await el.boundingBox(); if (!c) return;
  await quieto(150);
  await p.evaluate((x, y) => window.__toque(x, y), c.x + c.width / 2, c.y + c.height / 2);
  await quieto(120);
  await el.evaluate((x) => x.click());
  await quieto(ms);
};

await quieto(2400);                                              // portada
await lleva('#ofertas', 1300, 0.12); await quieto(500);
await lleva('.oferta-b', 900, 0.2); await quieto(700);
await lleva('#taco', 1200, 0.1); await quieto(900);
await lleva('#b-menus', 1300, 0.14); await quieto(500);
// ficha del Menú Box
await toca('#p-menu-box', 1200);
await lleva('[data-carne="Ternera"]', 700, 0.35);
await toca('[data-carne="Ternera"]', 450);
await toca('[data-extra="doble-carne"]', 600);
await toca('[data-cant="1"]', 700);
await lleva('.f-lleva, .f-alerg, .alergenos', 900, 0.3); await quieto(800);
await p.evaluate(() => document.querySelector('#ficha').dispatchEvent(new Event('cancel', { cancelable: true }))); await quieto(700);
await lleva('.plato-asis', 1100, 0.3); await quieto(600);
await lleva('#b-raciones', 1300, 0.14); await quieto(700);
await lleva('#b-extras', 1100, 0.14); await quieto(500);
await lleva('#visita', 1300, 0.12); await quieto(500);
// Cómo llegar desde la barra de abajo
await toca('.barra-movil [data-ubi]', 1500);
await p.evaluate(() => document.querySelector('#ubi').dispatchEvent(new Event('cancel', { cancelable: true }))); await quieto(500);
// asistente
await toca('#asisBtn', 800);
await p.tap('#asisTexto').catch(() => {});
for (const ch of '¿Qué lleva el taco de kebab?') { await p.type('#asisTexto', ch); await foto(); }
await p.keyboard.press('Enter'); await quieto(3000);
await b.close();

execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%05d.jpg'), '-vf', 'scale=1080:1920:flags=lanczos,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart', salida], { stdio: 'inherit' });
console.log('vídeo:', salida, n, 'fotogramas', (n / FPS).toFixed(1), 's');
fs.rmSync(dir, { recursive: true, force: true });
