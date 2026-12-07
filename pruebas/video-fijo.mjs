// Vídeo de la web fotograma a fotograma: no depende de lo rápido que vaya el PC.
// Cada fotograma: se pausan todas las animaciones CSS, se adelantan 1/30 s con su reloj propio y se hace una captura.
// El desplazamiento y el ratón también avanzan por fotogramas. Mismo recorrido que video.mjs.
//   python pruebas/servidor.py . 8795   y   CHROME=<chrome.exe> node pruebas/video-fijo.mjs [url] [salida.mp4]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { requiere, espera } from './barrido.mjs';

const puppeteer = requiere('puppeteer-core');
const base = (process.argv[2] || 'http://127.0.0.1:8795').replace(/\/$/, '');
const salida = path.resolve(process.argv[3] || 'video-web.mp4');
const [W, H, FPS] = [1280, 720, 30];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'video-fijo-'));

const b = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true, args: ['--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: W, height: H, deviceScaleFactor: 1.5 });
await p.goto(base + '/', { waitUntil: 'networkidle2' });
await p.evaluate(() => document.fonts.ready);
await p.evaluate(async () => { const imgs = [...document.images]; imgs.forEach((i) => (i.loading = 'eager')); await Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; })))); });
// reloj propio de las animaciones: cada una se pausa y avanza solo cuando se graba un fotograma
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
});

let n = 0;
const foto = async () => {
  await p.evaluate((ms) => window.__avanza(ms), 1000 / FPS);
  await p.screenshot({ path: path.join(dir, `f${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 });
};
const quieto = async (ms) => { for (let k = 0; k < Math.round(ms / (1000 / FPS)); k++) await foto(); };
const suave = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const baja = async (dest, ms = 1200) => {
  const [y0, y1] = await p.evaluate((d) => [scrollY, typeof d === 'string' ? document.querySelector(d).getBoundingClientRect().top + scrollY - 76 : d], dest);
  const f = Math.round(ms / (1000 / FPS));
  for (let k = 1; k <= f; k++) { await p.evaluate((y) => scrollTo(0, y), y0 + (y1 - y0) * suave(k / f)); await foto(); }
};
let raton = [W - 200, H - 200];
const mueve = async (sel, ms = 500) => {
  const el = await p.$(sel); if (!el) return; const c = await el.boundingBox(); if (!c) return;
  const [x0, y0] = raton, x1 = c.x + c.width / 2, y1 = c.y + c.height / 2, f = Math.round(ms / (1000 / FPS));
  for (let k = 1; k <= f; k++) { const e = suave(k / f); await p.mouse.move(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); await foto(); }
  raton = [x1, y1];
};
const bajaFicha = async (y1, ms = 800) => {
  const y0 = await p.$eval('.ficha-c', (c) => c.scrollTop); const f = Math.round(ms / (1000 / FPS));
  for (let k = 1; k <= f; k++) { await p.$eval('.ficha-c', (c, y) => { c.scrollTop = y; }, y0 + (y1 - y0) * suave(k / f)); await foto(); }
};
const pulsa = async (sel, ms = 600) => { await mueve(sel, 450); await p.$eval(sel, (x) => x.click()).catch(() => {}); await quieto(ms); };

await quieto(2200);                                       // portada
await baja('#ofertas'); await mueve('.oferta-a', 500); await mueve('.oferta-b', 500); await mueve('.oferta-c', 500);
await baja('#taco'); await quieto(900);
await baja('#b-menus', 1300); await mueve('#p-menu-kebab', 450); await mueve('#p-menu-box', 450);
// ficha (informativa): precio, carnes y extras; baja a «Qué lleva» y alérgenos
await pulsa('#p-menu-box .plato-foto', 1300);
await mueve('.chips-info.extras', 600); await quieto(500);
await bajaFicha(260, 900); await quieto(900);
await bajaFicha(0, 600);
await pulsa('.f-tiras button:nth-child(4)', 900);   // otro plato desde las miniaturas
await p.evaluate(() => document.querySelector('#ficha').dispatchEvent(new Event('cancel', { cancelable: true }))); await quieto(600);
await baja('#p-pizza-turca', 1200); await mueve('#p-pizza', 400); await mueve('#p-pizza-turca', 450);
await baja('#p-menu-alitas', 900); await mueve('.plato-asis .btn', 600); await quieto(300);
await baja('#b-raciones', 1100); await mueve('#p-patatas-bravas', 400); await mueve('#p-falafel', 400);
await baja('#opiniones', 1100); await quieto(500);
await baja('#visita', 1100); await quieto(300);
// ventana «Cómo llegar»
await pulsa('#ubiBtn', 1300);
await p.evaluate(() => document.querySelector('#ubi').dispatchEvent(new Event('cancel', { cancelable: true }))); await quieto(500);
// asistente
await pulsa('#asisBtn', 700);
for (const ch of '¿Diferencia entre el menú durum y el kebab?') { await p.type('#asisTexto', ch); await foto(); }
await p.keyboard.press('Enter'); await quieto(2600);
await b.close();

execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%05d.jpg'), '-vf', 'scale=1920:-2:flags=lanczos,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart', salida], { stdio: 'inherit' });
console.log('vídeo:', salida, n, 'fotogramas', (n / FPS).toFixed(1), 's');
fs.rmSync(dir, { recursive: true, force: true });
