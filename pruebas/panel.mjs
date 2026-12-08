// Prueba del panel de gestión y de la carta en vivo, SIN red: Supabase se sustituye por uno simulado en el navegador
// (entrar, verificación en dos pasos, permisos, editar, foto, guardar) y la web pública lee lo que se guardó.
//   python pruebas/servidor.py . 8795   y en otra consola:   CHROME=<chrome.exe> node pruebas/panel.mjs http://127.0.0.1:8795 [carpeta-capturas]
import fs from 'node:fs';
import { navegador, espera } from './barrido.mjs';
import { PANEL, abre } from './sb-falso.mjs';

const base = (process.argv[2] || 'http://127.0.0.1:8795').replace(/\/$/, '');
const capturas = process.argv[3] || null; if (capturas) fs.mkdirSync(capturas, { recursive: true });
const fallos = []; let ok = 0;
const comprueba = (c, txt) => { if (c) ok++; else { fallos.push(txt); console.log('  ✗', txt); } };
const visible = (p, sel) => p.$eval(sel, (e) => !e.hidden && !!(e.offsetWidth || e.offsetHeight)).catch(() => false);
const escribe = async (p, sel, txt) => { await p.$eval(sel, (e) => { e.value = ''; }); await p.type(sel, txt); };
const foto = async (p, nombre) => { if (capturas) await p.screenshot({ path: `${capturas}/${nombre}.png`, fullPage: false }); };

const b = await navegador();
try {
  // ---------------------------------------------------------------- 1. panel en el móvil
  console.log('Panel (móvil 390):');
  let p = await abre(b);
  await p.goto(`${base}/${PANEL}/`, { waitUntil: 'load' });
  await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'load' }); await espera(200);
  comprueba(await visible(p, '#v-entrar'), 'sin sesión se ve «Entrar»');
  await foto(p, 'panel-1-entrar');
  await escribe(p, '#e-correo', 'dueno@kebab.es'); await escribe(p, '#e-clave', 'mala');
  await p.click('#f-entrar button[type=submit]'); await espera(200);
  comprueba(/incorrectos/.test(await p.$eval('#m-entrar', (e) => e.textContent)), 'contraseña mala: aviso «Correo o contraseña incorrectos»');
  comprueba(await visible(p, '#v-entrar'), 'contraseña mala: no pasa');
  await escribe(p, '#e-clave', 'clave-buena'); await p.click('#f-entrar button[type=submit]'); await espera(300);
  comprueba(await visible(p, '#v-alta'), 'primera vez: pide activar los dos pasos');
  comprueba(await p.$eval('#a-qr', (e) => e.src.startsWith('data:image/svg')), 'primera vez: enseña el QR');
  comprueba(await p.$eval('#e-clave', (e) => e.value === ''), 'la contraseña no se queda escrita');
  await foto(p, 'panel-2-alta');
  await p.type('#a-codigo', '111111'); await espera(300);
  comprueba(/incorrecto/.test(await p.$eval('#m-alta', (e) => e.textContent)), 'código malo: aviso');
  comprueba(!(await visible(p, '#v-editor')), 'código malo: no entra');
  await escribe(p, '#a-codigo', '123456'); await espera(400);
  comprueba(await visible(p, '#v-editor'), 'código bueno (se envía solo al llegar a 6 cifras): entra al editor');
  comprueba(await visible(p, '#semilla'), 'panel vacío: ofrece cargar la carta actual');
  await p.click('#b-semilla'); await espera(150);
  const n0 = await p.$$eval('.plato', (l) => l.length);
  comprueba(n0 === 29, `carga los 29 platos de la web (hay ${n0})`);
  comprueba(await p.$eval('#b-guardar', (e) => !e.disabled), 'tras cargar, «Guardar y publicar» activo');
  await foto(p, 'panel-3-lista');

  // editar el taco de kebab: precio, oferta con precio de antes
  await p.click('[data-edita="0.0"]'); await espera(250);
  comprueba(await p.$eval('#d-plato', (e) => e.open), 'tocar un plato abre su ficha');
  comprueba(await p.$eval('#p-nombre', (e) => e.value === 'Taco de kebab'), 'la ficha trae el nombre');
  await escribe(p, '#p-precio', '9,50'); await escribe(p, '#p-antes', '9');
  await p.click('#p-etiquetas input[value=oferta]');
  const marcadas = await p.$$eval('#p-etiquetas input:checked', (l) => l.map((x) => x.value));
  comprueba(marcadas.length === 1 && marcadas[0] === 'oferta', `etiqueta: solo una marcada (${marcadas})`);
  await p.click('#f-plato button[type=submit]'); await espera(150);
  comprueba(/mayor/.test(await p.$eval('#m-plato', (e) => e.textContent)), 'precio de antes menor que el actual: avisa');
  await escribe(p, '#p-antes', '10,50');
  await foto(p, 'panel-4-ficha');
  await p.click('#f-plato button[type=submit]'); await espera(200);
  comprueba(!(await p.$eval('#d-plato', (e) => e.open)), '«Hecho» cierra la ficha');
  comprueba(/9,50/.test(await p.$eval('[data-edita="0.0"]', (e) => e.textContent)) && /Oferta/.test(await p.$eval('[data-edita="0.0"]', (e) => e.textContent)), 'la lista enseña 9,50 € y «Oferta»');

  // plato nuevo en raciones, con un nombre trampa (W0006) y una foto
  await p.click('[data-nuevo="2"]'); await espera(250);
  await escribe(p, '#p-nombre', 'Nachos <img src=x onerror="window.__xss=1">');
  await escribe(p, '#p-precio', '4,5');
  await p.click('#p-etiquetas input[value=nuevo]');
  const [sube] = await Promise.all([p.waitForFileChooser(), p.click('label[for=p-foto]')]);
  const tmp = `${process.env.TEMP || '/tmp'}/foto-prueba.png`;
  await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#c80'; x.fillRect(0, 0, 900, 600); return c.toDataURL('image/png'); }).then((u) => fs.writeFileSync(tmp, Buffer.from(u.split(',')[1], 'base64')));
  await sube.accept([tmp]); await espera(800);
  comprueba(/Foto lista/.test(await p.$eval('#m-foto', (e) => e.textContent)), 'la foto se prepara y se sube');
  await p.click('#f-plato button[type=submit]'); await espera(200);
  const nuevo = await p.$eval('.seccion:nth-child(3) .plato:last-child', (e) => ({ txt: e.textContent, imgs: e.querySelectorAll('img').length }));
  comprueba(nuevo.txt.includes('<img src=x') && nuevo.imgs === 1, 'el nombre con HTML se ve como texto, no se ejecuta');
  // ocultar las patatas fritas (primer plato de raciones)
  await p.click('[data-edita="2.0"]'); await espera(250);
  const oculto = await p.$eval('#p-nombre', (e) => e.value);
  await p.click('#p-visible'); await p.click('#f-plato button[type=submit]'); await espera(150);
  comprueba(/Oculto/.test(await p.$eval('[data-edita="2.0"]', (e) => e.textContent)), `«${oculto}» marcado como oculto`);
  // subir el nuevo dos puestos
  const ult = await p.$$eval('.seccion:nth-child(3) .plato', (l) => l.length - 1);
  await p.click(`[data-sube="2.${ult}"]`); await espera(100);
  comprueba(/Nachos/.test(await p.$eval(`[data-edita="2.${ult - 1}"]`, (e) => e.textContent)), 'las flechas cambian el orden');
  // extras y horario
  await p.click('[data-tab=extras]'); await espera(100);
  await escribe(p, '#x-p0', '1,20'); await p.keyboard.press('Tab');
  await p.click('[data-tab=horario]'); await espera(100);
  await p.$eval('#h-c6', (e) => { e.value = '23:00'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.click('[data-tab=platos]');
  await p.click('#b-guardar'); await espera(400);
  comprueba(/Guardado/.test(await p.$eval('#estado', (e) => e.textContent)), 'guardar: «Guardado a las…»');
  comprueba(await p.$eval('#b-guardar', (e) => e.disabled), 'tras guardar, el botón se apaga');
  await foto(p, 'panel-5-guardado');
  const guardado = await p.evaluate(() => JSON.parse(localStorage.getItem('__sb')).carta.datos);
  const todos = guardado.secciones.flatMap((s) => s.platos);
  comprueba(todos.every((x) => (x.etiquetas || []).length <= 1), 'en lo guardado ningún plato tiene más de una etiqueta');
  comprueba(todos.find((x) => x.id === 'taco-kebab').precio === 9.5, 'en lo guardado el taco cuesta 9,5');
  comprueba(guardado.extras[0].precio === 1.2 && guardado.horario[6].cierra === '23:00', 'extras y horario guardados');
  comprueba(!(await p.evaluate(() => window.__xss)), 'ningún script inyectado se ha ejecutado en el panel');
  // historial: guardar otra vez y recuperar
  await p.click('[data-edita="0.1"]'); await espera(200); await escribe(p, '#p-precio', '12'); await p.click('#f-plato button[type=submit]'); await p.click('#b-guardar'); await espera(300);
  await p.click('[data-tab=historial]'); await espera(300);
  comprueba((await p.$$('[data-recupera]')).length === 1, 'el historial tiene la versión anterior');
  comprueba(p.errores.length === 0, `sin errores de JavaScript en el panel (${p.errores.join(' | ')})`);
  await p.close();

  // ---------------------------------------------------------------- 2. segunda vez: pide código; y un correo no autorizado
  console.log('Segunda vez y permisos:');
  p = await abre(b, { ancho: 1366, alto: 768 });
  await p.goto(`${base}/${PANEL}/`, { waitUntil: 'load' });
  // pestaña nueva = sin sesión (la de verdad vive en sessionStorage; la simulada, en localStorage)
  await p.evaluate(() => { const e = JSON.parse(localStorage.getItem('__sb')); delete e.sesion; localStorage.setItem('__sb', JSON.stringify(e)); }); await p.reload({ waitUntil: 'load' }); await espera(200);
  await escribe(p, '#e-correo', 'dueno@kebab.es'); await escribe(p, '#e-clave', 'clave-buena'); await p.click('#f-entrar button[type=submit]'); await espera(300);
  comprueba(await visible(p, '#v-codigo'), 'con los dos pasos activos: pide el código (no otro QR)');
  await foto(p, 'panel-6-codigo-pc');
  await p.type('#c-codigo', '123456'); await espera(400);
  comprueba(await visible(p, '#v-editor'), 'código bueno: entra');
  await foto(p, 'panel-7-editor-pc');
  await p.click('.barra-der [data-salir]'); await espera(200);
  comprueba(await visible(p, '#v-entrar'), '«Salir» vuelve a «Entrar»');
  await escribe(p, '#e-correo', 'otro@gmail.com'); await escribe(p, '#e-clave', 'clave-buena'); await p.click('#f-entrar button[type=submit]'); await espera(300);
  await p.type('#a-codigo', '123456'); await espera(400);
  comprueba(await visible(p, '#v-nopermiso'), 'correo no autorizado: «no tiene permiso» aunque pase los dos pasos');
  comprueba(await p.evaluate(() => !JSON.parse(localStorage.getItem('__sb')).sesion), 'correo no autorizado: se cierra su sesión');
  await p.close();

  // ---------------------------------------------------------------- 3. la web pública con la carta guardada
  console.log('Web pública con la carta del panel:');
  for (const [ancho, alto] of [[390, 844], [1366, 768]]) {
    p = await abre(b, { ancho, alto, carta: guardado });
    await p.goto(`${base}/`, { waitUntil: 'load' }); await espera(600);
    comprueba(await p.evaluate(() => document.documentElement.dataset.carta === 'viva'), `${ancho}: usa la carta del panel`);
    const fila = await p.$eval('#p-taco-kebab', (e) => ({ t: e.textContent, oferta: !!e.querySelector('.etq-oferta'), antes: e.querySelector('s.antes')?.textContent }));
    comprueba(/9,50/.test(fila.t) && fila.oferta && /10,50/.test(fila.antes || ''), `${ancho}: taco de kebab a 9,50 con «Oferta» y 10,50 tachado`);
    const ocultoId = todos.find((x) => x.oculto)?.id;
    comprueba(ocultoId && !(await p.$(`#p-${ocultoId}`)), `${ancho}: el plato oculto no sale`);
    const nach = todos.find((x) => /^nachos/.test(x.id));
    comprueba(await p.$eval(`#p-${nach.id}`, (e) => e.textContent.includes('<img src=x') && e.querySelector('img').src.startsWith('https://prueba.supabase.co/storage/')), `${ancho}: el plato nuevo sale, con su foto y el nombre como texto`);
    comprueba(!(await p.evaluate(() => window.__xss)), `${ancho}: nada inyectado se ejecuta en la web`);
    const r = await p.evaluate(() => window.__asistenteSanRoque('teneis alguna oferta?'));
    comprueba(/Taco de kebab\*: 9,50\s€ \(antes 10,50/.test(r.txt || r.texto || JSON.stringify(r)), `${ancho}: el asistente responde a «ofertas» con el taco`);
    const r2 = await p.evaluate(() => window.__asistenteSanRoque('cuanto cuesta el taco de kebab'));
    comprueba(/9,50/.test(JSON.stringify(r2)), `${ancho}: el asistente da el precio nuevo`);
    await p.click(`#p-${nach.id} .abre`); await espera(700);
    comprueba(await p.$eval('#ficha', (e) => e.open), `${ancho}: la ficha del plato nuevo se abre`);
    comprueba(/pregunta en el local/.test(await p.$eval('#ficha', (e) => e.textContent)) && !/No lleva ninguno/.test(await p.$eval('#ficha', (e) => e.textContent)), `${ancho}: plato nuevo sin alérgenos marcados: «pregunta en el local», nunca «no lleva ninguno»`);
    await foto(p, `web-${ancho}-ficha-nuevo`);
    await p.keyboard.press('Escape'); await espera(500);
    await p.$eval('#p-taco-kebab', (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await espera(400);
    await foto(p, `web-${ancho}-tacos`);
    const desborde = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    comprueba(!desborde, `${ancho}: sin desborde horizontal`);
    comprueba(p.errores.length === 0, `${ancho}: sin errores de JavaScript (${p.errores.join(' | ')})`);
    await p.close();
  }
  // ---------------------------------------------------------------- 4. servidor caído: la carta de siempre
  p = await abre(b, { carta: null });
  await p.goto(`${base}/`, { waitUntil: 'load' }); await espera(500);
  comprueba(!(await p.evaluate(() => document.documentElement.dataset.carta)) && /8,90/.test(await p.$eval('#p-taco-kebab', (e) => e.textContent)), 'servidor caído: queda la carta de ficha.json');
  comprueba(await p.evaluate(() => typeof window.__asistenteSanRoque === 'function'), 'servidor caído: el asistente arranca');
  await p.close();
  // datos dañinos desde el servidor: se descartan
  const malo = JSON.parse(JSON.stringify(guardado));
  malo.secciones[0].platos[0].id = 'x" onmouseover="alert(1)'; malo.secciones[0].platos[1].foto = 'javascript:alert(1)'; malo.secciones[0].platos[2].precio = '9; DROP';
  p = await abre(b, { carta: malo });
  await p.goto(`${base}/`, { waitUntil: 'load' }); await espera(500);
  const t = await p.$eval('#tacos-lista, .tacos, body', () => [...document.querySelectorAll('.fila')].map((f) => f.id));
  comprueba(!t.some((x) => x.includes('"')) && !(await p.$('img[src^="javascript"]')), 'datos dañinos del servidor: se quitan los platos raros');
  comprueba(p.errores.length === 0, `datos dañinos: sin errores (${p.errores.join(' | ')})`);
  await p.close();
} finally {
  await b.close();
}
console.log(`\n${ok} bien, ${fallos.length} mal`);
if (fallos.length) { console.log(fallos.map((x) => ` - ${x}`).join('\n')); process.exit(1); }
