// La web pública con cartas del panel rotas o extremas (texto en vez de lista, null, tipos raros, XSS, 80 raciones, nombres de
// 80 letras sin espacios, nombres vacíos): sin errores, sin XSS y sin nada más ancho que la pantalla, a 320 y 1366 px.
// Uso: node pruebas/limites.mjs http://127.0.0.1:8795
import fs from 'node:fs';
import { navegador } from './barrido.mjs';
import { abre } from './sb-falso.mjs';
const URL = process.argv[2] || 'http://127.0.0.1:8795';
const f = JSON.parse(fs.readFileSync('ficha.json', 'utf8'));
const base = () => JSON.parse(JSON.stringify({ secciones: f.secciones, extras: f.extras, etiquetas: f.etiquetas, horario: f.horario }));
const largo = 'Supercalifragilisticoespialidosokebabdelacasaconmuchisimacarneyqueso'.padEnd(80, 'x');
const casos = {
  'secciones texto': { secciones: 'hola' },
  'null': null,
  'tipos raros': (() => { const c = base(); const p = c.secciones[1].platos; p[0].precio = '5'; p[1].nombre = 42; p[2].foto = 'javascript:alert(1)'; p[3].etiquetas = { a: 1 }; p[4].alergenos = 'gluten'; p[5].variantes = [{ nombre: 'con queso', precio: -1 }, null]; p[6].id = '../x'; c.horario = [{ abre: '25:00', cierra: 'x' }]; c.extras = [{ id: 'X', nombre: 'a', precio: 1 }]; return c; })(),
  'nombre 80 sin espacios': (() => { const c = base(); for (const s of c.secciones) { s.platos[0].nombre = largo; s.platos[0].lleva = largo.repeat(1); s.platos[0].precio = 999.99; s.platos[0].precioAntes = 999.995 > 1000 ? 0 : 999.99 + 0; } c.extras[0].nombre = largo.slice(0, 60); return c; })(),
  'muchos platos': (() => { const c = base(); const p = c.secciones[2].platos; while (p.length < 80) p.push({ ...p[0], id: `r-${p.length}`, nombre: `Ración ${p.length}` }); return c; })(),
  'nombres vacíos': (() => { const c = base(); const p = c.secciones[2].platos.find((x) => x.variantes); p.variantes = [{ nombre: '', precio: 1 }, { nombre: '   ', precio: 2 }]; c.extras[0].nombre = '  '; return c; })(),
  'xss': (() => { const c = base(); const p = c.secciones[0].platos[0]; p.nombre = '<img src=x onerror=window.__x=1>'; p.lleva = '"><svg onload=window.__x=1>'; p.desc = '</script><script>window.__x=1</script>'; p.ingredientes = ['<b onclick=x>']; c.etiquetas.oferta.txt = '<i onmouseover=x>'; c.extras[0].nombre = '<script>window.__x=1</script>'; return c; })(),
};
const b = await navegador(); let mal = 0;
for (const [n, carta] of Object.entries(casos)) {
  for (const ancho of [320, 1366]) {
    const p = await abre(b, { ancho, alto: 800, carta, conexion: true }); const err = [];
    p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && err.push(m.text()));
    await p.goto(`${URL}/`, { waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 600));
    const r = await p.evaluate(async () => {
      const ancho = document.documentElement.scrollWidth - innerWidth;
      const anchos = [...document.querySelectorAll('.plato, .fila, .extra')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.id).slice(0, 4);
      const viva = document.documentElement.dataset.carta || 'estática';
      // abrir la ficha del primer plato y preguntar al asistente
      const bt = document.querySelector(location.hash ? '#p-patatas-fritas [data-abre], [data-abre]' : '[data-abre]'); bt && bt.click(); await new Promise((r) => setTimeout(r, 300));
      const dlg = document.querySelector('dialog[open]'); const dAncho = dlg ? dlg.scrollWidth - dlg.clientWidth : 0; dlg && dlg.close();
      return { ancho, anchos, viva, dAncho, x: window.__x || 0, nPlatos: document.querySelectorAll('.plato, .fila').length };
    });
    const ok = r.ancho <= 0 && !r.anchos.length && r.dAncho <= 1 && !r.x && !err.length;
    if (!ok) mal++;
    console.log(`${ok ? '✓' : '✗'} ${n} @${ancho}: carta ${r.viva}, ${r.nPlatos} platos${r.ancho > 0 ? `, página más ancha ${r.ancho}px` : ''}${r.anchos.length ? `, se salen: ${r.anchos}` : ''}${r.dAncho > 1 ? `, ficha más ancha ${r.dAncho}` : ''}${r.x ? ', XSS!' : ''}${err.length ? `, errores: ${err.slice(0, 2)}` : ''}`);
    await p.close();
  }
}
console.log(mal ? `${mal} mal` : 'Límites: todo bien'); await b.close(); process.exit(mal ? 1 : 0);
