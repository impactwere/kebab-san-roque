// Mini vídeo que enseña la web: graba la pantalla del navegador (CDP screencast, fotogramas con su hora real) mientras un
// guion recorre la portada, las ofertas, el taco, la carta, el asistente y el mapa; luego ffmpeg lo monta a 30 fps.
//   python pruebas/servidor.py . 8795   y   CHROME=<chrome.exe> node pruebas/video.mjs [url] [salida.mp4] [--movil]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { requiere, espera } from './barrido.mjs';

const puppeteer = requiere('puppeteer-core');
const base = (process.argv[2] || 'http://127.0.0.1:8795').replace(/\/$/, '');
const salida = path.resolve(process.argv[3] || 'video-web.mp4');
const movil = process.argv.includes('--movil');
const [W, H] = movil ? [390, 844] : [1280, 720];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'video-web-'));

const b = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true, args: ['--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage();
await p.setViewport({ width: W, height: H, deviceScaleFactor: Number(process.env.VIDEO_DSF) || (movil ? 2 : 1.5), isMobile: movil, hasTouch: movil });
await p.goto(base + '/', { waitUntil: 'networkidle2' });
await p.evaluate(() => document.fonts.ready);
// todas las fotos cargadas antes de grabar (si no, alguna tarjeta sale vacía)
await p.evaluate(async () => { const imgs = [...document.images]; imgs.forEach((i) => (i.loading = 'eager')); await Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; })))); });
await espera(400);

const cdp = await p.createCDPSession();
const fotos = [];
cdp.on('Page.screencastFrame', async (f) => {
  const n = fotos.length;
  const ruta = path.join(dir, `f${String(n).padStart(5, '0')}.jpg`);
  fs.writeFileSync(ruta, Buffer.from(f.data, 'base64'));
  fotos.push({ ruta, t: f.metadata.timestamp });
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W * (Number(process.env.VIDEO_DSF) || 1.5), maxHeight: H * (Number(process.env.VIDEO_DSF) || 1.5), everyNthFrame: 1 });

// desplazamiento suave hasta un elemento (o px), en ms
const baja = (dest, ms = 1400) => p.evaluate(async (dest, ms) => {
  const y0 = scrollY;
  const el = typeof dest === 'string' ? document.querySelector(dest) : null;
  const y1 = el ? el.getBoundingClientRect().top + scrollY - 76 : dest;
  const t0 = performance.now();
  await new Promise((ok) => {
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      scrollTo(0, y0 + (y1 - y0) * e);
      k < 1 ? requestAnimationFrame(paso) : ok();
    };
    requestAnimationFrame(paso);
  });
}, dest, ms);
const raton = async (sel, ms = 1600) => {
  const el = await p.$(sel);
  if (!el) return;
  const c = await el.boundingBox();
  if (!c) return;
  await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2, { steps: 14 });
  await espera(ms);
};
const escribe = async (txt) => { await p.type('#asisTexto', txt, { delay: 32 }); await espera(250); await p.keyboard.press('Enter'); };

await espera(2400);                                   // portada con la foto
await baja('#ofertas', 1000); await espera(300);
if (!movil) { await raton('.oferta-a', 900); await raton('.oferta-b', 900); await raton('.oferta-c', 900); }
else await espera(1800);
await baja('#taco', 1000); await espera(1400);
await baja('#carta', 1000); await espera(500);
await p.click('.saltos a[href="#b-menus"]').catch(() => {}); await espera(900);
if (!movil) { await raton('#p-menu-kebab', 600); await raton('#p-menu-box', 600); }
// la ficha del plato: elegir carne y extra, el total sube, y pedir por WhatsApp
await p.click('#p-menu-box .plato-foto').catch(() => {}); await espera(1300);
await raton('[data-carne="Ternera"]', 300); await p.click('[data-carne="Ternera"]').catch(() => {}); await espera(600);
await raton('[data-extra="doble-carne"]', 300); await p.click('[data-extra="doble-carne"]').catch(() => {}); await espera(900);
await raton('[data-cant="1"]', 300); await p.click('[data-cant="1"]').catch(() => {}); await espera(800);
await raton('.f-wa', 900);
await p.evaluate(() => { const c = document.querySelector('#fichaC'); c.scrollTo({ top: c.scrollHeight * 0.55, behavior: 'smooth' }); }); await espera(1600);
await p.keyboard.press('Escape'); await espera(700);
await baja('#p-pizza-turca', 1200); await espera(300);
if (!movil) { await raton('#p-pizza', 600); await raton('#p-pizza-turca', 700); }
await baja('#b-raciones', 1100); await espera(300);
if (!movil) { await raton('#p-patatas-bravas', 600); await raton('#p-falafel', 600); }
await baja('#visita', 1300); await espera(600);
// asistente: pregunta un precio y responde con las fotos de los platos
await p.mouse.move(W - 60, H - 60, { steps: 6 });
await p.click('#asisBtn'); await espera(700);
await escribe('¿Diferencia entre el menú durum y el kebab?'); await espera(2800);
await espera(400);

await cdp.send('Page.stopScreencast');
await b.close();

// lista de ffmpeg con la duración real de cada fotograma
const lista = path.join(dir, 'lista.txt');
let txt = '';
fotos.forEach((f, i) => {
  const d = i + 1 < fotos.length ? Math.max(0.001, fotos[i + 1].t - f.t) : 0.5;
  txt += `file '${f.ruta.replace(/\\/g, '/')}'\nduration ${d.toFixed(4)}\n`;
});
txt += `file '${fotos.at(-1).ruta.replace(/\\/g, '/')}'\n`;
fs.writeFileSync(lista, txt);
const escala = movil ? 'scale=780:-2' : 'scale=1920:-2';
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lista, '-vf', `${escala}:flags=lanczos,fps=30,format=yuv420p`,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart', salida], { stdio: 'inherit' });
console.log('vídeo:', salida, fotos.length, 'fotogramas', ((fotos.at(-1).t - fotos[0].t)).toFixed(1), 's');
fs.rmSync(dir, { recursive: true, force: true });
