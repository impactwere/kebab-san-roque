// La versión estática (construir.py, la que queda tras `--bajar`) y la viva (viva.js con la carta del panel) deben pintar
// lo mismo: tacos, carta, horario, precios sueltos de la portada y cajas ocultas. Hace una copia temporal de la web, le mete
// la carta cambiada, la construye y la sirve en un puerto libre; la viva se abre en la URL dada con el Supabase simulado.
// Uso: node pruebas/estatico-vivo.mjs http://127.0.0.1:8795
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import { execSync } from 'node:child_process';
import { navegador } from './barrido.mjs';
import { abre, URL_SB } from './sb-falso.mjs';
const URL = process.argv[2] || 'http://127.0.0.1:8795';
const COPIA = fs.mkdtempSync(path.join(os.tmpdir(), 'kebab-'));
for (const x of ['index.html', 'ficha.json', 'ficha.js', 'construir.py', 'conexion.js', 'viva.js', 'carta.js', 'asistente.js', 'estilos.css', 'img']) fs.cpSync(x, path.join(COPIA, x), { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(COPIA, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const ESTATICA = `http://127.0.0.1:${srv.address().port}/`; // un puerto libre cualquiera
const f0 = JSON.parse(fs.readFileSync('ficha.json', 'utf8'));
const b = await navegador(); let total = 0;
for (const CASO of ['mucho', 'sintacos', 'vacio']) {
const f = f0;
const c = JSON.parse(JSON.stringify({ secciones: f.secciones, extras: f.extras, etiquetas: f.etiquetas, horario: f.horario }));
const S = (id) => c.secciones.find((s) => s.id === id).platos;
if (CASO === 'mucho') {
  S('tacos').find((p) => p.id === 'taco-kebab').precio = 9.5;
  S('tacos').find((p) => p.id === 'taco-pollo').precioAntes = 12; S('tacos').find((p) => p.id === 'taco-pollo').etiquetas = ['oferta'];
  S('tacos').splice(S('tacos').findIndex((p) => p.id === 'taco-atun'), 1);
  S('tacos').push({ id: 'taco-mixto', nombre: 'Taco <b>mixto</b> & "raro"', precio: 10.25, etiquetas: ['nuevo'], conExtras: true, claves: ['taco mixto'] });
  S('menus').find((p) => p.id === 'menu-box').oculto = true;
  S('menus').reverse();
  S('raciones').push({ id: 'nachos', nombre: 'Nachos', precio: 5, foto: `${URL_SB}/storage/v1/object/public/fotos/nachos-abc.webp`, fotoW: 720, fotoH: 720, etiquetas: ['compartir'], lleva: 'Con queso <i>fundido</i>', claves: ['nachos'] });
  S('raciones').push({ id: 'aros-2', nombre: 'Aros sin foto', precio: 3.5, etiquetas: ['picante'], claves: ['aros'] });
  for (const p of S('raciones')) for (const v of p.variantes || []) v.precio += 0.5;
  c.extras.forEach((x) => { x.precio += 0.25; });
  c.horario[0].abre = '12:00'; c.horario[6].cierra = '00:30';
} else if (CASO === 'sintacos') { S('tacos').length = 0; S('menus').splice(0, 2); }
else if (CASO === 'vacio') { c.secciones.forEach((s) => { s.platos.length = 0; }); }
// estático
const fc = JSON.parse(JSON.stringify(f0)); Object.assign(fc, JSON.parse(JSON.stringify(c)));
fs.writeFileSync(`${COPIA}/ficha.json`, JSON.stringify(fc, null, 2));
fs.copyFileSync('index.html', path.join(COPIA, 'index.html')); execSync('python construir.py', { cwd: COPIA });
const saca = async (p) => p.evaluate(() => {
  const h = document.documentElement.outerHTML, r = {};
  for (const m of ['tacos', 'carta', 'horario']) { const a = h.indexOf(`<!-- ${m}:inicio -->`), z = h.indexOf(`<!-- ${m}:fin -->`); r[m] = h.slice(a, z).replace(/\s+/g, ' ').replace(/> </g, '><').replace(/ class="(carga)?"/g, '').trim(); }
  r.sueltos = [...document.querySelectorAll('[data-pr],[data-desde],[data-extra],[data-tacos-txt]')].map((e) => `${e.outerHTML.replace(/ data-falta=""/, '').slice(0, 60)}=${e.textContent}`);
  r.cajas = [...document.querySelectorAll('.oferta,.pegatina,.sello,.entrada strong')].map((e) => e.hidden || getComputedStyle(e).display === 'none');
  r.titulo = document.title;
  return r;
});
const pe = await b.newPage(); await pe.goto(ESTATICA, { waitUntil: 'networkidle0' }); const est = await saca(pe);
const pv = await abre(b, { ancho: 1366, alto: 900, carta: c, conexion: true }); await pv.goto(`${URL}/`, { waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 800)); const viv = await saca(pv);
let mal = 0;
for (const k of Object.keys(est)) {
  const a = JSON.stringify(est[k]), z = JSON.stringify(viv[k]);
  if (a === z) continue;
  mal++; let i = 0; while (a[i] === z[i]) i++;
  console.log(`DISTINTO ${k} en ${i}:\n  estático: …${a.slice(Math.max(0, i - 120), i + 160)}\n  vivo:     …${z.slice(Math.max(0, i - 120), i + 160)}`);
}
console.log(`${mal ? '✗' : '✓'} ${CASO}${mal ? `: ${mal} diferencias` : ': igual'}`); total += mal; await pe.close(); await pv.close();
}
await b.close(); srv.close(); fs.rmSync(COPIA, { recursive: true, force: true });
console.log(total ? `${total} diferencias` : 'Estática y viva iguales');
process.exit(total ? 1 : 0);
