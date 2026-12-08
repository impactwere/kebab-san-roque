// Simulador de dueños usando el panel (sin red, Supabase simulado). Cada escenario es una lista de acciones; el simulador
// las hace en el panel como una persona (escribe, marca, sube fotos, guarda…) y lleva aparte SU PROPIO modelo de cómo debe
// quedar la carta. Tras cada «guardar» compara lo guardado con el modelo y en cada «comprobar» abre la web pública y mira
// que enseña exactamente eso (orden, nombres, precios, tachados, etiquetas, fotos, ocultos, extras, horario, ficha, asistente).
//
//   node pruebas/simulador.mjs http://127.0.0.1:8795 escenario.json [otro.json …]
//   node pruebas/simulador.mjs http://127.0.0.1:8795 --aleatorio 50 [--semilla 7]     (escenarios al azar)
// Sale con 1 si algo falla. Formato de un escenario: ver pruebas/escenarios/LEEME.md
import fs from 'node:fs';
import { navegador, espera } from './barrido.mjs';
import { PANEL, abre, URL_SB } from './sb-falso.mjs';

const args = process.argv.slice(2);
const base = (args.find((x) => /^https?:/.test(x)) || 'http://127.0.0.1:8795').replace(/\/$/, '');
const opt = (n) => { const i = args.indexOf(`--${n}`); return i < 0 ? null : args[i + 1]; };
const euros = (x) => `${Number(x).toFixed(2).replace('.', ',')} €`;
const copia = (x) => JSON.parse(JSON.stringify(x));
const SECCS = ['tacos', 'menus', 'raciones'];
const TMP = `${process.env.TEMP || '/tmp'}/sim-foto.png`;

// ------------------------------------------------------------ el modelo (lo que el panel DEBE hacer, escrito aparte)
const precioDe = (v) => { const s = String(v ?? '').trim().replace('€', '').replace(',', '.').trim(); if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return null; return Math.round(Number(s) * 100) / 100; };
const listaDe = (v, sep) => String(v ?? '').split(sep).map((x) => x.trim().slice(0, 120).trim()).filter(Boolean).slice(0, 30);
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'plato';
const igual = (a, b) => {
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => igual(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') { const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort(), kb = Object.keys(b).filter((k) => b[k] !== undefined).sort(); return igual(ka, kb) && ka.every((k) => igual(a[k], b[k])); }
  return a === b;
};
function diferencia(a, b, ruta = '') {
  if (igual(a, b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = diferencia(a[k], b[k], `${ruta}.${k}`); if (d) return d; }
  }
  return `${ruta || '(raíz)'}: guardado=${JSON.stringify(a)?.slice(0, 160)} · esperado=${JSON.stringify(b)?.slice(0, 160)}`;
}
// lo que el formulario enseña al abrir un plato
const formDe = (p) => ({
  nombre: p.nombre ?? '', precio: p.id ? String(p.precio).replace('.', ',') : '', antes: p.precioAntes ? String(p.precioAntes).replace('.', ',') : '',
  etiqueta: (p.etiquetas || [])[0] || '', visible: !p.oculto, lleva: p.lleva || '', desc: p.desc || '', ingredientes: (p.ingredientes || []).join('\n'),
  carnes: (p.carnes || []).join(', '), extras: !!p.conExtras, claves: (p.claves || []).join(', '),
  al: new Set(p.alergenos || []), ninguno: Array.isArray(p.alergenos) && !p.alergenos.length,
  vars: (p.variantes || []).map((v) => String(v.precio).replace('.', ',')),
});

// ------------------------------------------------------------ escenarios al azar
function azar(semilla) {
  let s = semilla >>> 0 || 1;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const de = (l) => l[Math.floor(r() * l.length)];
  return { r, de };
}
const NOMBRES = ['Taco XXL', 'Menú Infantil', 'Nachos con queso', 'Durum vegetal', 'Ñoquis árabes', 'Kebab "especial"', 'Patatas <b>locas</b>', 'Pizza 4 quesos', '  Taco   mixto  ', 'Falafel 🌯 box', 'A', 'Hamburguesa con doble de queso cheddar, bacon crujiente, cebolla caramelizada y salsa de la casa extra grande', "Rollo d'Àlex", 'Combo <script>window.__xss=1</script>', 'Alitas BBQ (8)', 'Taco de kebab'];
const PRECIOS = ['8,90', '9.5', '12', '0', '0,5', '999,99', '1000', '7,999', 'abc', '', ' 6,50 € ', '-3', '3,', ',5', '10,00', '4.20'];
const ETQ = ['', 'oferta', 'estrella', 'nuevo', 'precio', 'picante', 'sincarne', 'compartir', 'hambre'];
const ALERG = ['gluten', 'crustaceos', 'huevo', 'pescado', 'cacahuetes', 'soja', 'lacteos', 'frutos', 'apio', 'mostaza', 'sesamo', 'sulfitos', 'altramuces', 'moluscos'];
function escenarioAzar(n, semilla) {
  const { r, de } = azar(semilla);
  const pasos = [];
  const campos = () => {
    const c = {};
    if (r() < .5) c.nombre = de(NOMBRES);
    if (r() < .7) c.precio = de(PRECIOS);
    if (r() < .35) c.antes = de(['', '10,50', '99', '1', '12,00', 'x']);
    if (r() < .6) c.etiqueta = de(ETQ);
    if (r() < .25) c.visible = r() < .5;
    if (r() < .3) c.lleva = de(['', 'Con patatas y bebida', '<i>raro</i>', 'x'.repeat(150)]);
    if (r() < .3) c.desc = de(['', 'Una descripción normal.', 'Línea con "comillas" & <etiquetas>']);
    if (r() < .25) c.ingredientes = de(['', 'Pan\nCarne\n\n  Salsa  ', 'a,b,c', 'Uno']);
    if (r() < .2) c.carnes = de(['', 'Pollo, Ternera', 'Mixto,,', 'Cordero']);
    if (r() < .3) c.alergenos = Array.from({ length: Math.floor(r() * 4) }, () => de(ALERG));
    if (r() < .15) c.ninguno = r() < .7;
    if (r() < .2) c.extras = r() < .5;
    if (r() < .2) c.claves = de(['', 'durum, durum vegetal', 'KEBAB, Kebab']);
    if (r() < .2) c.foto = true;
    if (r() < .25) c.variantes = { 'con queso': de(PRECIOS), doble: de(PRECIOS) };
    return c;
  };
  const plato = () => ({ azar: Math.floor(r() * 1e6) });
  for (let i = 0; i < n; i++) {
    const x = r();
    if (x < .35) pasos.push({ hacer: 'editar', plato: plato(), campos: campos() });
    else if (x < .5) pasos.push({ hacer: 'nuevo', seccion: de(SECCS), campos: { nombre: de(NOMBRES), precio: de(PRECIOS), ...campos() } });
    else if (x < .56) pasos.push({ hacer: 'borrar', plato: plato() });
    else if (x < .64) pasos.push({ hacer: de(['subir', 'bajar']), plato: plato() });
    else if (x < .69) pasos.push({ hacer: 'extra', indice: Math.floor(r() * 4), nombre: r() < .5 ? de(['Queso extra', '', '  ', 'Salsa <b>']) : undefined, precio: r() < .7 ? de(PRECIOS) : undefined });
    else if (x < .73) pasos.push({ hacer: 'horario', dia: Math.floor(r() * 7), abre: de(['12:00', '13:30', '25:00', '']), cierra: de(['23:30', '00:30', '02:00']) });
    else if (x < .76) pasos.push({ hacer: 'cancelar', plato: plato(), campos: campos() });
    else if (x < .79) pasos.push({ hacer: 'descartar' });
    else if (x < .81) pasos.push({ hacer: 'recuperar', indice: Math.floor(r() * 2) });
    else if (x < .93) pasos.push({ hacer: 'guardar' });
    else pasos.push({ hacer: 'comprobar' });
  }
  pasos.push({ hacer: 'guardar' }, { hacer: 'comprobar' });
  return { nombre: `azar-${semilla}`, ancho: de([390, 1366, 360]), pasos };
}

// ------------------------------------------------------------ correr un escenario
async function corre(b, esc) {
  const fallos = [], avisos = []; let pasosOk = 0;
  const mal = (t) => { fallos.push(t); };
  const ancho = esc.ancho || 390, alto = ancho < 700 ? 844 : 800;
  const p = await abre(b, { ancho, alto });
  await p.goto(`${base}/${PANEL}/`, { waitUntil: 'load' });
  await p.evaluate(() => localStorage.setItem('__sb', JSON.stringify({ factores: { 'dueno@kebab.es': 'verified' } })));
  await p.reload({ waitUntil: 'load' });
  await p.waitForSelector('#v-entrar:not([hidden])', { timeout: 5000 }); // como una persona: espera a ver el formulario
  const BASE = await p.evaluate(() => window.FICHA);
  if (!fs.existsSync(TMP) || fs.statSync(TMP).size < 500) { const u = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 640; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 900, 640); g.addColorStop(0, '#c8501e'); g.addColorStop(1, '#f2c14e'); x.fillStyle = g; x.fillRect(0, 0, 900, 640); return c.toDataURL('image/png'); }); fs.writeFileSync(TMP, Buffer.from(u.split(',')[1], 'base64')); }
  // entrar con contraseña y código
  await p.$eval('#e-correo', (e) => { e.value = 'dueno@kebab.es'; }); await p.$eval('#e-clave', (e) => { e.value = 'clave-buena'; });
  await p.click('#f-entrar button[type=submit]'); await p.waitForSelector('#v-codigo:not([hidden])', { timeout: 5000 });
  await p.type('#c-codigo', '123456');
  await p.waitForSelector('#v-editor:not([hidden])', { timeout: 5000 }).catch(async () => { const d = await p.evaluate(() => ({ m: document.querySelector('#m-codigo').textContent, v: document.querySelector('#c-codigo').value, vistas: [...document.querySelectorAll('[id^=v-]')].filter((x) => !x.hidden).map((x) => x.id), sb: localStorage.getItem('__sb').slice(0, 200) })); throw new Error(`no entra tras el código: ${JSON.stringify(d)}`); });
  await p.click('#b-semilla'); await p.click('#b-guardar'); await p.waitForFunction(() => /Guardado/.test(document.querySelector('#estado').textContent), { timeout: 5000 });

  let modelo = { secciones: copia(BASE.secciones).map((s) => ({ ...s, platos: s.platos.map((x) => ({ ...x, etiquetas: (x.etiquetas || []).slice(0, 1) })) })), extras: copia(BASE.extras), etiquetas: copia(BASE.etiquetas), horario: copia(BASE.horario) };
  let guardado = copia(modelo); const historial = [];
  const todos = () => modelo.secciones.flatMap((s, si) => s.platos.map((x, pi) => ({ x, si, pi })));
  const busca = (ref) => {
    const l = todos(); if (!l.length) return null;
    if (ref && typeof ref === 'object' && 'azar' in ref) return l[ref.azar % l.length];
    if (typeof ref === 'string' && ref.startsWith('nombre:')) return l.find((y) => y.x.nombre === ref.slice(7)) || null;
    return l.find((y) => y.x.id === ref) || null;
  };
  const panelTab = async (t) => {
    await pulsa(`[data-tab=${t}]`); await espera(40);
    const ok = await p.$eval(`#t-${t}`, (e) => !e.hidden);
    if (!ok) { const d = await p.evaluate((t) => { const b = document.querySelector(`[data-tab=${t}]`); const r = b.getBoundingClientRect(); return { sy: scrollY, r: [r.x, r.y], top: document.elementFromPoint(r.x + 5, r.y + 5)?.outerHTML.slice(0, 100), act: document.activeElement?.outerHTML.slice(0, 80) }; }, t); throw new Error(`la pestaña ${t} no cambia ${JSON.stringify(d)}`); }
  };
  // como una persona: lleva el elemento al centro de la pantalla (que no lo tape la barra de guardar) y lo pulsa
  const pulsa = async (sel) => { await p.$eval(sel, (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await espera(30); await p.click(sel); };
  const pon = (sel, v) => p.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  const marca = async (sel, quiero) => {
    const ahora = await p.$eval(sel, (e) => e.checked); if (ahora === quiero) return;
    await pulsa(sel); await espera(20);
    const luego = await p.$eval(sel, (e) => e.checked);
    if (luego !== quiero) { const d = await p.$eval(sel, (e) => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { r: [r.x, r.y, r.width, r.height], encima: t?.outerHTML.slice(0, 90), scroll: document.querySelector('.d-cuerpo').scrollTop }; }); throw new Error(`la casilla ${sel} no cambió al pulsarla ${JSON.stringify(d)}`); }
  };

  async function rellena(c, f) {
    for (const [k, sel] of [['nombre', '#p-nombre'], ['precio', '#p-precio'], ['antes', '#p-antes'], ['lleva', '#p-lleva'], ['desc', '#p-desc'], ['ingredientes', '#p-ingr'], ['carnes', '#p-carnes'], ['claves', '#p-claves']]) if (c[k] !== undefined) { await pon(sel, String(c[k])); f[k] = await p.$eval(sel, (e) => e.value); /* lo que el navegador deja (un campo de una línea quita los saltos) */ }
    if (c.etiqueta !== undefined) { const k = modelo.etiquetas[c.etiqueta] || c.etiqueta === '' ? c.etiqueta : null; if (k !== null) { await pulsa(`#p-etiquetas input[value="${k}"]`); f.etiqueta = k; } else avisos.push(`etiqueta desconocida «${c.etiqueta}» (paso ignorado)`); }
    if (c.visible !== undefined) { await marca('#p-visible', !!c.visible); f.visible = !!c.visible; }
    if (c.extras !== undefined) { await marca('#p-extras', !!c.extras); f.extras = !!c.extras; }
    if (c.alergenos !== undefined) {
      const quiero = new Set((c.alergenos || []).filter((a) => BASE.alergenos[a]));
      for (const a of Object.keys(BASE.alergenos)) {
        const ahora = f.al.has(a);
        if (ahora !== quiero.has(a)) { await pulsa(`#p-alergenos input[value="${a}"]`); if (ahora) f.al.delete(a); else { f.al.add(a); f.ninguno = false; } }
      }
    }
    if (c.ninguno !== undefined && f.ninguno !== !!c.ninguno) { await pulsa('#p-sin-alerg'); f.ninguno = !f.ninguno; if (f.ninguno) f.al.clear(); }
    if (c.variantes) for (const [nom, v] of Object.entries(c.variantes)) { const k = (f.orig.variantes || []).findIndex((x) => x.nombre === nom); if (k < 0) { avisos.push(`variante «${nom}» no existe en ese plato`); continue; } await pon(`#p-var${k}`, String(v)); f.vars[k] = await p.$eval(`#p-var${k}`, (e) => e.value); }
    let foto = null;
    if (c.foto) {
      const [ch] = await Promise.all([p.waitForFileChooser(), p.click('label[for=p-foto]')]);
      await ch.accept([TMP]);
      await p.waitForFunction(() => /Foto lista|No se pudo|no es/.test(document.querySelector('#m-foto').textContent), { timeout: 8000 });
      const m = await p.$eval('#m-foto', (e) => e.textContent);
      if (!/Foto lista/.test(m)) { mal(`la foto no se subió: «${m}»`); return null; }
      const nombres = await p.evaluate(() => JSON.parse(localStorage.getItem('__sb')).fotos || []);
      foto = `${URL_SB}/storage/v1/object/public/fotos/${nombres[nombres.length - 1]}`;
    }
    return foto;
  }
  // aplica al modelo lo que el panel debe hacer al pulsar «Hecho»; devuelve el error esperado o null
  function aplica(f, orig, si, pi, foto) {
    const nombre = f.nombre.trim().replace(/\s+/g, ' ').slice(0, 80).trim();
    const pr = precioDe(f.precio); const antesTxt = f.antes.trim(); const antes = antesTxt ? precioDe(antesTxt) : null;
    if (!nombre) return 'nombre';
    if (pr === null || pr === 0) return 'precio';
    if (antesTxt && (antes === null || antes <= pr)) return 'antes';
    const vars = f.vars.map(precioDe); if (vars.some((v) => !v)) return 'variante';
    const q = copia(orig);
    if (!q.id) { const ids = todos().map((y) => y.x.id).concat(modelo.extras.map((y) => y.id)); let id = slug(nombre), n = 2; while (ids.includes(id)) id = `${slug(nombre)}-${n++}`; q.id = id; }
    q.nombre = nombre; q.precio = pr;
    if (antes) q.precioAntes = antes; else delete q.precioAntes;
    q.etiquetas = f.etiqueta ? [f.etiqueta] : [];
    if (f.visible) delete q.oculto; else q.oculto = true;
    const t = (k, v) => { if (v) q[k] = v; else delete q[k]; };
    t('lleva', f.lleva.trim().slice(0, 120).trim()); t('desc', f.desc.trim().slice(0, 600).trim());
    const ing = listaDe(f.ingredientes, /\n/); if (ing.length) q.ingredientes = ing; else delete q.ingredientes;
    const car = listaDe(f.carnes, ','); if (car.length) q.carnes = car; else delete q.carnes;
    const al = Object.keys(BASE.alergenos).filter((a) => f.al.has(a));
    if (al.length || f.ninguno) q.alergenos = al; else delete q.alergenos;
    q.conExtras = f.extras;
    if (q.variantes) q.variantes = q.variantes.map((v, i) => ({ ...v, precio: vars[i] }));
    const cl = listaDe(f.claves.toLowerCase(), ','); q.claves = cl.length ? cl : [nombre.toLowerCase()];
    if (!q.claves.includes(nombre.toLowerCase())) q.claves = [nombre.toLowerCase(), ...q.claves].slice(0, 30);
    if (foto) { q.foto = foto; q.fotoW = 720; q.fotoH = 720; }
    const l = modelo.secciones[si].platos; if (pi < 0) l.push(q); else l[pi] = q;
    return null;
  }

  async function comprobarWeb() {
    const w = await abre(b, { ancho, alto, carta: guardado });
    await w.goto(`${base}/`, { waitUntil: 'load' }); await w.waitForFunction(() => typeof window.__asistenteSanRoque === 'function', { timeout: 8000 });
    const vis = (s) => guardado.secciones.find((x) => x.id === s).platos.filter((x) => !x.oculto);
    const dom = await w.evaluate(() => {
      const fila = (e) => ({ id: e.id, nombre: e.matches('.fila') ? e.querySelector('.fila-n').childNodes[0]?.textContent : e.querySelector('.abre')?.textContent, pr: e.querySelector('.pr')?.textContent, antes: e.querySelector('s.antes')?.textContent ?? null, etq: [...e.querySelectorAll('.etq')].map((x) => [...x.classList].find((c) => c.startsWith('etq-'))?.slice(4)), img: e.querySelector('img')?.getAttribute('src') ?? null, queso: e.querySelector('.pr small')?.textContent ?? null, lleva: e.querySelector('.plato-txt > p')?.textContent ?? null });
      return {
        viva: document.documentElement.dataset.carta === 'viva',
        tacos: [...document.querySelectorAll('.fila')].map(fila),
        menus: [...document.querySelectorAll('#b-menus .plato')].map(fila),
        raciones: [...document.querySelectorAll('#b-raciones .plato')].map(fila),
        extras: [...document.querySelectorAll('#b-extras .extra')].map((e) => e.textContent),
        horario: [...document.querySelectorAll('tr[data-dia]')].map((e) => e.lastElementChild.textContent),
        desborde: document.documentElement.scrollWidth > innerWidth + 1, xss: !!window.__xss,
      };
    });
    if (!dom.viva) mal('web: no usa la carta del panel');
    for (const s of SECCS) {
      const esp = vis(s), real = dom[s];
      if (!igual(real.map((x) => x.id), esp.map((x) => `p-${x.id}`))) { mal(`web ${s}: orden/platos ${JSON.stringify(real.map((x) => x.id))} ≠ ${JSON.stringify(esp.map((x) => `p-${x.id}`))}`); continue; }
      esp.forEach((x, i) => {
        const r = real[i], n = `web ${s} «${x.nombre}»`;
        if (r.nombre !== x.nombre) mal(`${n}: nombre enseñado «${r.nombre}»`);
        if (!r.pr?.includes(euros(x.precio))) mal(`${n}: precio «${r.pr}» sin ${euros(x.precio)}`);
        if ((r.antes || null) !== (x.precioAntes ? `Antes ${euros(x.precioAntes)}` : null)) mal(`${n}: precio de antes «${r.antes}» (esperado ${x.precioAntes ?? 'ninguno'})`);
        if (!igual(r.etq, x.etiquetas || [])) mal(`${n}: etiquetas ${JSON.stringify(r.etq)} ≠ ${JSON.stringify(x.etiquetas)}`);
        const src = x.foto ? (/^https:/.test(x.foto) ? x.foto : `img/${x.foto}.webp`) : null;
        if (r.img !== src) mal(`${n}: foto «${r.img}» ≠ «${src}»`);
        const vq = (x.variantes || []).find((v) => v.nombre === 'con queso');
        if (s !== 'tacos' && (r.queso || null) !== (vq ? `con queso ${euros(vq.precio)}` : null)) mal(`${n}: «con queso» enseña «${r.queso}» (esperado ${vq ? euros(vq.precio) : 'nada'})`);
        if (s !== 'tacos' && (r.lleva || null) !== (x.lleva || null)) mal(`${n}: línea corta «${r.lleva}» ≠ «${x.lleva}»`);
      });
    }
    const exEsp = guardado.extras.map((x) => `${x.nombre}+${euros(x.precio)}`);
    if (!igual(dom.extras, exEsp)) mal(`web extras ${JSON.stringify(dom.extras)} ≠ ${JSON.stringify(exEsp)}`);
    const hEsp = guardado.horario.map((h) => `${h.abre} – ${h.cierra}`);
    if (!igual(dom.horario, hEsp)) mal(`web horario ${JSON.stringify(dom.horario)} ≠ ${JSON.stringify(hEsp)}`);
    // precios de la portada, ofertas, pegatina y ventajas
    const suel = await w.evaluate(() => { const cajas = [...document.querySelectorAll('.oferta, .pegatina, .sello, .entrada strong')]; const g = (e) => cajas.indexOf(e.closest('.oferta, .pegatina, .sello, .entrada strong')); return { pr: [...document.querySelectorAll('[data-pr]')].map((e) => [e.dataset.pr, e.dataset.fmt || '', e.textContent, !!e.closest('[hidden]'), g(e)]), desde: [...document.querySelectorAll('[data-desde]')].map((e) => [e.dataset.desde, e.dataset.fmt || '', e.textContent, !!e.closest('[hidden]'), g(e)]), extra: [...document.querySelectorAll('[data-extra]')].map((e) => [e.dataset.extra, e.textContent]) }; });
    // una caja debe esconderse si y solo si le falta alguno de sus precios
    const falta = new Set([...suel.pr.filter(([id]) => !SECCS.flatMap((s) => vis(s)).some((y) => y.id === id)).map((x) => x[4]), ...suel.desde.filter(([s]) => !vis(s).length).map((x) => x[4])].filter((x) => x >= 0));
    const fm = (x, f) => (f === 'n' ? euros(x).replace(' €', '') : f === 'e' ? euros(x).replace(' ', '') : euros(x));
    for (const [id, f, txt, oculto, gr] of suel.pr) { const x = SECCS.flatMap((s) => vis(s)).find((y) => y.id === id); if (oculto !== falta.has(gr) || (x && txt !== fm(x.precio, f))) mal(`web portada: precio de ${id} «${txt}»${oculto ? ' (oculto)' : ''}, esperado ${x ? fm(x.precio, f) : 'tarjeta oculta'}`); }
    for (const [s, f, txt, oculto, gr] of suel.desde) { const l = vis(s); if (oculto !== falta.has(gr) || (l.length && txt !== fm(Math.min(...l.map((x) => x.precio)), f))) mal(`web portada: «${s} desde» enseña «${txt}»`); }
    for (const [id, txt] of suel.extra) { const x = guardado.extras.find((y) => y.id === id); if (x && txt !== `+${euros(x.precio)}`) mal(`web portada: extra ${id} «${txt}»`); }
    if (dom.desborde) mal('web: desborde horizontal');
    if (dom.xss) mal('web: se ejecutó código inyectado');
    // ficha de cada plato visible (como mucho 8, los últimos tocados primero)
    const visibles = SECCS.flatMap((s) => vis(s)).reverse().slice(0, 8);
    for (const x of visibles) {
      const f = await w.evaluate((id) => { window.__abreFicha(id); const d = document.querySelector('#ficha'); return { open: d.open, t: document.querySelector('#fichaT')?.textContent, precio: document.querySelector('.f-precio b')?.textContent, txt: d.textContent, ingr: [...d.querySelectorAll('.f-lleva li')].map((e) => e.textContent), al: d.querySelectorAll('.f-alerg li').length, rotas: [...d.querySelectorAll('img')].filter((i) => /undefined/.test(i.getAttribute('src'))).length }; }, x.id);
      const n = `ficha «${x.nombre}»`;
      if (!f.open || f.t !== x.nombre) mal(`${n}: no abre o título «${f.t}»`);
      if (!f.precio?.includes(euros(x.precio))) mal(`${n}: precio «${f.precio}»`);
      if (!igual(f.ingr, x.ingredientes || [])) mal(`${n}: ingredientes ${JSON.stringify(f.ingr)}`);
      if (!Array.isArray(x.alergenos) && !/pregunta en el local/.test(f.txt)) mal(`${n}: sin alérgenos apuntados y no dice «pregunta en el local»`);
      if (Array.isArray(x.alergenos) && !x.alergenos.length && !/No lleva ninguno/.test(f.txt)) mal(`${n}: «ninguno» comprobado y no lo dice`);
      if (Array.isArray(x.alergenos) && f.al !== x.alergenos.length) mal(`${n}: ${f.al} alérgenos en vez de ${x.alergenos.length}`);
      if (x.desc && !f.txt.includes(x.desc)) mal(`${n}: no enseña la descripción`);
      if (f.rotas) mal(`${n}: imagen con «undefined»`);
      await w.evaluate(() => document.querySelector('#ficha').close());
      // el asistente (aviso, no fallo: depende de cómo se llame el plato)
      const r = await w.evaluate((n) => JSON.stringify(window.__asistenteSanRoque(`cuanto cuesta ${n}`)), x.nombre);
      if (!r.includes(euros(x.precio).replace(' ', ' ')) && !r.includes(euros(x.precio))) avisos.push(`asistente: «cuánto cuesta ${x.nombre}» no da ${euros(x.precio)}`);
    }
    for (const x of guardado.secciones.flatMap((s) => s.platos).filter((y) => y.oculto)) {
      const r = await w.evaluate((n) => JSON.stringify(window.__asistenteSanRoque(`cuanto cuesta ${n}`)), x.nombre);
      if (/"ficha":"/.test(r) && r.includes(`"ficha":"${x.id}"`)) mal(`asistente: ofrece la ficha del plato oculto «${x.nombre}»`);
    }
    // «¿tenéis ofertas?»: salen todos los platos visibles con la etiqueta Oferta o con precio tachado, y ninguno oculto
    {
      const vis = guardado.secciones.flatMap((s) => s.platos).filter((y) => !y.oculto);
      const esperadas = vis.filter((y) => (y.etiquetas || []).includes('oferta') || y.precioAntes > y.precio);
      const r = await w.evaluate(() => { const x = window.__asistenteSanRoque('teneis ofertas'); return x.txt || x.texto || JSON.stringify(x); });
      if (esperadas.length) {
        for (const y of esperadas.slice(0, 12)) if (!r.includes(`*${y.nombre}*`)) mal(`asistente: «¿tenéis ofertas?» no nombra «${y.nombre}», que está en oferta`);
        for (const y of guardado.secciones.flatMap((s) => s.platos).filter((z) => z.oculto)) if (r.includes(`*${y.nombre}*`) && !vis.some((z) => z.nombre === y.nombre)) mal(`asistente: «¿tenéis ofertas?» nombra el plato oculto «${y.nombre}»`);
      }
    }
    // el asistente no puede romperse con ninguna carta (preguntas generales que nombran platos concretos)
    for (const q of ['hola', 'que tacos teneis', 'que es un taco frances', 'que menus hay', 'que me recomiendas', 'lo mas barato', 'somos 4', 'somos 3 con 25 euros', 'tengo 8 euros', 'algo sin carne', 'soy vegetariano', 'que salsas hay', 'extras', 'teneis ofertas', 'que hay nuevo', 'algo picante', 'alergenos', 'soy celiaco', 'horario', 'abris hoy', 'donde estais', 'quiero pedir', 'durum con doble carne', 'patatas bravas con queso', 'hamburguesa doble', 'compara el menu kebab y el menu durum', 'que lleva el taco de kebab', 'y que lleva', 'para compartir', 'tengo mucha hambre']) {
      const r = await w.evaluate((q) => { try { const x = window.__asistenteSanRoque(q); return x && (x.txt || x.texto || JSON.stringify(x)).length ? null : 'respuesta vacía'; } catch (e) { return e.message; } }, q);
      if (r) mal(`asistente: «${q}» → ${r}`);
    }
    if (w.errores.length) mal(`web: errores JS ${w.errores.join(' | ')}`);
    await w.close();
  }

  for (const [i, paso] of esc.pasos.entries()) {
    const antes = fallos.length;
    try {
      const h = paso.hacer;
      if (h === 'editar' || h === 'cancelar' || h === 'nuevo') {
        let si, pi, orig;
        if (h === 'nuevo') { si = SECCS.indexOf(paso.seccion); if (si < 0) { avisos.push(`paso ${i}: sección «${paso.seccion}» no existe`); continue; } pi = -1; orig = { id: '', nombre: '', precio: 0, etiquetas: [], conExtras: si !== 2, claves: [] }; }
        else { const y = busca(paso.plato); if (!y) { avisos.push(`paso ${i}: plato ${JSON.stringify(paso.plato)} no encontrado`); continue; } ({ si, pi } = y); orig = y.x; }
        await panelTab('platos');
        await pulsa(h === 'nuevo' ? `[data-nuevo="${si}"]` : `[data-edita="${si}.${pi}"]`);
        await p.waitForFunction(() => document.querySelector('#d-plato').open, { timeout: 3000 });
        const f = formDe(orig); f.orig = orig;
        const real = await p.evaluate(() => ({ nombre: document.querySelector('#p-nombre').value, precio: document.querySelector('#p-precio').value, etiqueta: document.querySelector('input[name=etiqueta]:checked')?.value ?? null }));
        if (real.nombre !== f.nombre || real.precio !== f.precio || real.etiqueta !== f.etiqueta) mal(`paso ${i}: el formulario no trae los datos del plato (${JSON.stringify(real)})`);
        const foto = await rellena(paso.campos || {}, f);
        if (h === 'cancelar') { await pulsa('#d-plato [data-cierra]'); }
        else {
          const errEsperado = (() => { const m = copia(modelo); const r = aplica(f, orig, si, pi, foto); if (r) modelo = m; return r; })();
          await pulsa('#f-plato button[type=submit]'); await espera(60);
          const sigue = await p.$eval('#d-plato', (e) => e.open);
          const aviso = await p.$eval('#m-plato', (e) => e.textContent);
          if (errEsperado && !sigue) mal(`paso ${i}: debía rechazar (${errEsperado}) y lo aceptó`);
          if (!errEsperado && sigue) mal(`paso ${i}: debía aceptar y dice «${aviso}»`);
          if (sigue) await pulsa('#d-plato [data-cierra]');
          if (!errEsperado) {
            const y = h === 'nuevo' ? { si, pi: modelo.secciones[si].platos.length - 1 } : { si, pi };
            const x = modelo.secciones[y.si].platos[y.pi];
            const fila = await p.$eval(`[data-edita="${y.si}.${y.pi}"]`, (e) => e.textContent).catch(() => '');
            if (!fila.includes(x.nombre) || !fila.includes(euros(x.precio))) mal(`paso ${i}: la lista del panel no enseña «${x.nombre}» a ${euros(x.precio)}`);
          }
        }
        await espera(30);
      } else if (h === 'borrar') {
        const y = busca(paso.plato); if (!y) { avisos.push(`paso ${i}: nada que borrar`); continue; }
        await panelTab('platos'); await pulsa(`[data-edita="${y.si}.${y.pi}"]`); await p.waitForFunction(() => document.querySelector('#d-plato').open);
        await pulsa('#b-borrar'); await pulsa('#b-borrar'); await espera(40);
        modelo.secciones[y.si].platos.splice(y.pi, 1);
      } else if (h === 'subir' || h === 'bajar') {
        const y = busca(paso.plato); if (!y) continue;
        const l = modelo.secciones[y.si].platos, j = h === 'subir' ? y.pi - 1 : y.pi + 1;
        await panelTab('platos');
        const desact = await p.$eval(`[data-${h === 'subir' ? 'sube' : 'baja'}="${y.si}.${y.pi}"]`, (e) => e.disabled);
        if (j < 0 || j >= l.length) { if (!desact) mal(`paso ${i}: la flecha debía estar apagada`); continue; }
        await pulsa(`[data-${h === 'subir' ? 'sube' : 'baja'}="${y.si}.${y.pi}"]`);
        [l[y.pi], l[j]] = [l[j], l[y.pi]];
      } else if (h === 'extra') {
        const x = modelo.extras[paso.indice]; if (!x) continue;
        await panelTab('extras');
        if (paso.nombre !== undefined) { await pon(`#x-n${paso.indice}`, paso.nombre); await p.$eval(`#x-n${paso.indice}`, (e) => e.dispatchEvent(new Event('change', { bubbles: true }))); const v = String(paso.nombre).trim().slice(0, 60).trim(); if (v) x.nombre = v; }
        if (paso.precio !== undefined) { await pon(`#x-p${paso.indice}`, paso.precio); await p.$eval(`#x-p${paso.indice}`, (e) => e.dispatchEvent(new Event('change', { bubbles: true }))); const v = precioDe(paso.precio); if (v !== null) x.precio = v; }
        const vis = await p.evaluate((i) => [document.querySelector(`#x-n${i}`).value, document.querySelector(`#x-p${i}`).value], paso.indice);
        if (vis[0] !== x.nombre || precioDe(vis[1]) !== x.precio) mal(`paso ${i}: el panel enseña el extra como ${JSON.stringify(vis)} y debía ser ${x.nombre} ${x.precio}`);
      } else if (h === 'horario') {
        const d = modelo.horario[paso.dia]; if (!d) continue;
        await panelTab('horario');
        for (const k of ['abre', 'cierra']) if (paso[k] !== undefined) {
          await p.$eval(`#h-${k === 'abre' ? 'a' : 'c'}${paso.dia}`, (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, paso[k]);
          if (/^([01]\d|2[0-3]):[0-5]\d$/.test(paso[k])) d[k] = paso[k];
          const v = await p.$eval(`#h-${k === 'abre' ? 'a' : 'c'}${paso.dia}`, (e) => e.value);
          if (v !== d[k]) mal(`paso ${i}: la hora del ${d.dia} enseña «${v}» y la que vale es ${d[k]}`);
        }
      } else if (h === 'guardar') {
        const sucio = !(await p.$eval('#b-guardar', (e) => e.disabled));
        if (!sucio) continue;
        await pulsa('#b-guardar'); await p.waitForFunction(() => /Guardado|No se pudo|caducado/.test(document.querySelector('#estado').textContent), { timeout: 5000 });
        const st = await p.evaluate(() => JSON.parse(localStorage.getItem('__sb')));
        historial.unshift(copia(guardado));
        guardado = copia(modelo);
        const d = diferencia({ secciones: st.carta.datos.secciones, extras: st.carta.datos.extras, horario: st.carta.datos.horario }, { secciones: guardado.secciones, extras: guardado.extras, horario: guardado.horario });
        if (d) { mal(`paso ${i} guardar: lo guardado no es lo esperado → ${d}`); guardado = copia(st.carta.datos); modelo = copia(guardado); }
        const varias = st.carta.datos.secciones.flatMap((s) => s.platos).filter((x) => (x.etiquetas || []).length > 1);
        if (varias.length) mal(`paso ${i}: platos con más de una etiqueta: ${varias.map((x) => x.nombre)}`);
      } else if (h === 'descartar') {
        if (await p.$eval('#b-descartar', (e) => e.hidden)) continue;
        await pulsa('#b-descartar'); await espera(250);
        modelo = copia(guardado);
        if (!(await p.$eval('#b-guardar', (e) => e.disabled))) mal(`paso ${i}: tras descartar sigue habiendo cambios`);
      } else if (h === 'recuperar') {
        await panelTab('historial'); await espera(150);
        const bs = await p.$$('[data-recupera]');
        const k = paso.indice || 0;
        if (k >= bs.length) { if (bs.length !== Math.min(historial.length, 20)) mal(`paso ${i}: el historial tiene ${bs.length} versiones y debían ser ${historial.length}`); await panelTab('platos'); continue; }
        await bs[k].evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await bs[k].click(); await espera(150);
        modelo = copia(historial[k]); modelo.etiquetas = { ...BASE.etiquetas, ...(modelo.etiquetas || {}) };
      } else if (h === 'comprobar') {
        await comprobarWeb();
      } else avisos.push(`paso ${i}: acción «${h}» desconocida`);
    } catch (e) { const diag = await p.evaluate(() => ({ dlg: document.querySelector('#d-plato').open, vista: [...document.querySelectorAll('[id^=v-]')].filter((x) => !x.hidden).map((x) => x.id), tab: [...document.querySelectorAll('.tab')].filter((x) => !x.hidden).map((x) => x.id), estado: document.querySelector('#estado').textContent })).catch(() => ({})); mal(`paso ${i} (${paso.hacer}): ${e.message.split('\n')[0]} ${JSON.stringify(diag)}`); try { await p.evaluate(() => { const d = document.querySelector('#d-plato'); if (d.open) d.close(); }); } catch { /* */ } }
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1).catch(() => false)) mal(`paso ${i}: el panel se sale de la pantalla a lo ancho`);
    if (fallos.length === antes) pasosOk++;
    else fallos[fallos.length - 1] += `   ← paso ${i}: ${JSON.stringify(paso).slice(0, 200)}`;
  }
  if (p.errores.length) mal(`panel: errores JS ${p.errores.join(' | ')}`);
  if (await p.evaluate(() => !!window.__xss)) mal('panel: se ejecutó código inyectado');
  await p.close();
  return { fallos, avisos, pasosOk };
}

// ------------------------------------------------------------ principal
let escenarios = args.filter((x) => x.endsWith('.json')).flatMap((f) => { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return (Array.isArray(j) ? j : [j]).map((e) => ({ ...e, archivo: f })); });
if (opt('aleatorio')) { const n = Number(opt('aleatorio')), s0 = Number(opt('semilla') || Date.now() % 100000); for (let k = 0; k < n; k++) escenarios.push(escenarioAzar(10 + ((s0 + k) % 25), s0 + k)); }
if (!escenarios.length) { console.log('Sin escenarios. Uso: node pruebas/simulador.mjs <base> escenario.json | --aleatorio N'); process.exit(2); }
const b = await navegador();
let malos = 0, pasos = 0;
try {
  for (const e of escenarios) {
    const t0 = Date.now();
    const r = await corre(b, e).catch((err) => ({ fallos: [`no se pudo correr: ${err.message.split('\n')[0]}`], avisos: [], pasosOk: 0 }));
    pasos += r.pasosOk;
    console.log(`${r.fallos.length ? '✗' : '✓'} ${e.nombre} (${e.pasos.length} pasos, ${((Date.now() - t0) / 1000).toFixed(1)} s)${r.avisos.length ? ` · ${r.avisos.length} avisos` : ''}`);
    for (const f of r.fallos) console.log(`    FALLO ${f}`);
    if (args.includes('--avisos')) for (const a of r.avisos) console.log(`    aviso ${a}`);
    if (r.fallos.length) malos++;
  }
} finally { await b.close(); }
console.log(`\n${escenarios.length} escenarios · ${pasos} pasos bien · ${malos} escenarios con fallos`);
process.exit(malos ? 1 : 0);
