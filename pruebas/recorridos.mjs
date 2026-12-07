// Visitantes simulados de la web de Kebab San Roque: cada persona entra con un objetivo y un aparato, hace lo que haría
// alguien de verdad y se comprueba con datos que lo consigue. Nada sale a internet (barrido.mjs corta lo de fuera).
//   python pruebas/servidor.py . 8795   y   CHROME=<chrome.exe> node pruebas/recorridos.mjs http://127.0.0.1:8795 [--solo lucia,teclado] [--json salida.json] [--fotos carpeta]
import fs from 'node:fs';
import path from 'node:path';
import { navegador, pestana, espera } from './barrido.mjs';

const a = process.argv.slice(2), opcion = (n) => { const i = a.indexOf(`--${n}`); return i < 0 ? null : a[i + 1]; };
const base = (a.find((x) => /^https?:/.test(x)) || 'http://127.0.0.1:8795').replace(/\/$/, '');
const solo = opcion('solo')?.split(','), fotos = opcion('fotos'); if (fotos) fs.mkdirSync(fotos, { recursive: true });
const resultados = [];
let actual = null;
const ok = (cond, texto, detalle = '') => { actual.pasos.push({ bien: !!cond, texto, detalle: cond ? '' : String(detalle).slice(0, 300) }); console.log(`  ${cond ? '✓' : '✗'} ${texto}${cond || !detalle ? '' : ` → ${String(detalle).slice(0, 200)}`}`); };
const abre = async (p, extra = '') => { await p.goto(`${base}/${extra}`, { waitUntil: 'load', timeout: 30000 }); await espera(1200); };
const seVe = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && +c.opacity > 0.05; }, sel);
const enPantalla = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height > 0; }, sel);
const toca = async (p, sel) => {
  const e = await p.$(sel); if (!e) return false;
  await e.evaluate((x) => x.scrollIntoView({ block: 'center', behavior: 'instant' })); await espera(300);
  if ((await p.viewport()).hasTouch) await e.tap(); else await e.click();
  return true;
};
const foto = async (p, nombre) => { if (fotos) await p.screenshot({ path: path.join(fotos, `${actual.id}-${nombre}.jpg`), type: 'jpeg', quality: 72 }); };
const sinErrores = (p, cuando) => ok(!p.errores.length, `sin errores ${cuando}`, p.errores.join(' | '));
const sinDesborde = async (p) => ok(await p.evaluate(() => (navigator.maxTouchPoints > 0 ? document.documentElement.scrollWidth <= Math.min(innerWidth, screen.width) + 1 && innerWidth <= screen.width + 1 : document.documentElement.scrollWidth <= innerWidth + 1)), 'nada se desborda a lo ancho');
const chat = async (p, frase) => {
  if (!(await p.evaluate(() => document.querySelector('#asis')?.classList.contains('abierto')))) { await toca(p, await p.evaluate(() => (getComputedStyle(document.querySelector('.flotan')).display === 'none' ? '.barra-movil [data-asis]' : '#asisBtn'))); await espera(700); }
  const n = await p.$$eval('.msj', (x) => x.length);
  await p.type('#asisTexto', frase); await p.keyboard.press('Enter'); await espera(1400);
  return p.$$eval('.msj', (x, n) => x.slice(n).map((m) => m.innerText).join('\n'), n);
};

const PERSONAS = {
  lucia: ['Lucía entra desde el móvil a ver la carta y mira qué lleva el Menú Box y cuánto cuesta', async (b) => {
    const p = await pestana(b, { ancho: 390, alto: 844 });
    await abre(p);
    ok(await enPantalla(p, '.portada h1'), 'el titular se ve entero en la primera pantalla');
    ok(await enPantalla(p, '.portada .acciones .btn'), 'el botón «Ver la carta y los precios» está en la primera pantalla');
    ok(await p.evaluate(() => ![...document.querySelectorAll('a, form')].some((e) => /wa\.me|whatsapp/i.test(e.getAttribute('href') || e.getAttribute('action') || ''))), 'la web es informativa: nada lleva a WhatsApp');
    await foto(p, '1-portada');
    await toca(p, '.portada .acciones .btn'); await espera(900);
    ok(await p.evaluate(() => { const r = document.querySelector('#carta').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), 'el botón la lleva a la carta');
    await toca(p, '#p-menu-box'); await espera(900);
    ok(await p.$eval('#ficha', (d) => d.open), 'al tocar el Menú Box se abre su ficha');
    const fic = await p.$eval('#ficha', (d) => d.innerText);
    ok(/6,50/.test(fic) && /Pollo/.test(fic) && /Ternera/.test(fic) && /Doble carne/.test(fic), 'la ficha dice el precio, las carnes y los extras con su precio', fic.slice(0, 160));
    ok(await p.$$eval('#ficha .f-datos li', (l) => l.length >= 2) && /Patatas con pollo|caja/i.test(await p.$eval('#ficha', (d) => d.innerText)), 'la ficha enseña sus datos rápidos (ingredientes, alérgenos…)');
    ok(await p.$eval('#ficha .f-gancho', (e) => e.textContent.trim().length > 5), 'cada plato tiene su frase propia bajo el nombre');
    ok(await p.$eval('#ficha', (d) => !d.querySelector('.f-pedir, .f-cant, .f-wa, [data-cant], [data-extra], [data-carne]') && !/Pedir|Total/.test(d.innerText)), 'no hay nada para pedir (ni cantidad, ni total, ni botón de pedir)');
    await foto(p, '2-ficha');
    await toca(p, '#ficha .cerrar'); await espera(600);
    ok(!(await p.$eval('#ficha', (d) => d.open)), 'la X cierra la ficha');
    await sinDesborde(p); sinErrores(p, 'en todo el recorrido'); await p.close();
  }],
  antonio: ['Antonio (móvil pequeño) solo quiere saber si abren hoy y cómo llegar', async (b) => {
    const p = await pestana(b, { ancho: 360, alto: 700 });
    await abre(p);
    ok(await seVe(p, '.barra-movil [data-ubi]'), 'la barra de abajo tiene «Cómo llegar» siempre a mano');
    await toca(p, '.barra-movil [data-ubi]'); await espera(800);
    ok(await p.$eval('#ubi', (d) => d.open), 'abre la ventana de Cómo llegar sin salir de la web');
    const estado = await p.$eval('#ubiEstado', (e) => e.textContent.trim());
    ok(/^(Abierto hasta las \d|Cerrado · abre)/.test(estado), 'dice si está abierto ahora y hasta cuándo', estado);
    ok(/Hoy \(/.test(await p.$eval('#ubiHoy', (e) => e.textContent)), 'dice el horario de hoy');
    await toca(p, '.ubi-semana summary'); await espera(400);
    ok(await p.$$eval('#ubiSemana li', (x) => x.length) === 7, 'el desplegable enseña los siete días');
    ok(await p.$eval('#ubi', (d) => [...d.querySelectorAll('a')].some((x) => /google\.com\/maps/.test(x.href)) && [...d.querySelectorAll('a')].some((x) => /^tel:/.test(x.href))), 'tiene Google Maps y Llamar');
    await foto(p, '1-como-llegar');
    await p.keyboard.press('Escape'); await espera(500);
    ok(!(await p.$eval('#ubi', (d) => d.open)), 'se cierra');
    await sinDesborde(p); sinErrores(p, 'en todo el recorrido'); await p.close();
  }],
  grupo: ['Un grupo de cuatro con 30 € pregunta al asistente desde el portátil', async (b) => {
    const p = await pestana(b, { ancho: 1366, alto: 768 });
    await abre(p);
    const r = await chat(p, 'somos 4 y tenemos 30 euros');
    ok(/30,00\s€ para 4/.test(r) && /7,50\s€ por persona/.test(r), 'tiene en cuenta los 30 € entre cuatro (7,50 € por persona)', r.slice(0, 200));
    const r3 = await chat(p, 'quiero pedir un taco de kebab para llevar');
    ok(/solo informativa/i.test(r3) && !/WhatsApp/.test(r3), 'si quiere pedir, el asistente explica que la web es informativa y da el teléfono', r3.slice(0, 200));
    const r2 = await chat(p, 'diferencia entre menu durum y menu kebab');
    ok(/Menú Durum/.test(r2) && /Menú Kebab/.test(r2), 'compara el Durum y el Kebab', r2.slice(0, 160));
    await foto(p, '1-chat');
    sinErrores(p, 'en todo el recorrido'); await p.close();
  }],
  celiaca: ['Marta es celíaca: mira los alérgenos del taco y pregunta si hay algo sin gluten', async (b) => {
    const p = await pestana(b, { ancho: 390, alto: 844 });
    await abre(p, '#plato-taco-kebab'); await espera(600);
    ok(await p.$eval('#ficha', (d) => d.open), 'el enlace #plato-taco-kebab abre la ficha del taco');
    const fic = await p.$eval('#ficha', (d) => d.innerText);
    ok(/Gluten/.test(fic) && /pregunta siempre en el local/i.test(fic), 'enseña el gluten y avisa de preguntar en el local', fic.slice(0, 120));
    await p.keyboard.press('Escape'); await espera(500);
    const r = await chat(p, 'tenéis algo sin gluten?');
    ok(!/\bes sin gluten\b|apto para celíacos/i.test(r) && /local|pregunta/i.test(r), 'el asistente no asegura nada sin gluten y manda preguntar', r.slice(0, 200));
    sinErrores(p, 'en todo el recorrido'); await p.close();
  }],
  teclado: ['Alguien que navega con teclado abre una ficha y vuelve', async (b) => {
    const p = await pestana(b, { ancho: 1366, alto: 768 });
    await abre(p);
    await p.keyboard.press('Tab'); await espera(400);
    const primero = await p.evaluate(() => ({ t: document.activeElement.textContent.trim(), visible: document.activeElement.getBoundingClientRect().top >= 0 }));
    ok(/saltar/i.test(primero.t) && primero.visible, 'lo primero que coge el foco es «Saltar al contenido», y se ve', JSON.stringify(primero));
    await p.focus('#p-menu-kebab .abre'); await p.keyboard.press('Enter'); await espera(800);
    ok(await p.$eval('#ficha', (d) => d.open), 'Intro sobre una tarjeta abre la ficha');
    ok(await p.evaluate(() => !!document.activeElement.closest('#ficha')), 'el foco entra en la ficha');
    await p.keyboard.press('ArrowRight'); await espera(700);
    ok(/Menú Durum/.test(await p.$eval('#ficha h2, #ficha h3', (e) => e.textContent).catch(() => '')), 'la flecha → pasa al plato siguiente');
    await p.keyboard.press('Escape'); await espera(600);
    ok(!(await p.$eval('#ficha', (d) => d.open)), 'Escape cierra');
    ok(await p.evaluate(() => !!document.activeElement.closest('.plato')), 'el foco vuelve a la carta', await p.evaluate(() => document.activeElement.className));
    sinErrores(p, 'en todo el recorrido'); await p.close();
  }],
  quieto: ['Alguien con «reducir movimiento» en el móvil', async (b) => {
    const p = await pestana(b, { ancho: 390, alto: 844, movimientoReducido: true });
    await abre(p);
    await p.evaluate(() => scrollTo(0, document.querySelector('#b-raciones').offsetTop)); await espera(500);
    ok(await p.evaluate(() => [...document.querySelectorAll('.plato')].every((e) => +getComputedStyle(e).opacity > 0.9)), 'todas las tarjetas se ven sin esperar animaciones');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('.cinta-pista')).animationName === 'none' || getComputedStyle(document.querySelector('.cinta-pista')).animationPlayState === 'paused'), 'la cinta de platos no se mueve');
    await toca(p, '#p-falafel'); await espera(500);
    ok(await p.$eval('#ficha', (d) => d.open), 'la ficha se abre igual');
    sinErrores(p, 'en todo el recorrido'); await p.close();
  }],
  apaisado: ['Alguien con el móvil tumbado (844×390)', async (b) => {
    const p = await pestana(b, { ancho: 844, alto: 390, tactil: true });
    await abre(p);
    ok(await p.evaluate(() => { const r = document.querySelector('.portada h1').getBoundingClientRect(); return r.top < innerHeight && r.top > 0; }), 'el titular asoma en la primera pantalla');
    await toca(p, '#p-menu-box'); await espera(900);
    ok(await enPantalla(p, '#ficha .f-precio'), 'en la ficha, el precio se ve sin bajar');
    await foto(p, '1-ficha');
    await sinDesborde(p); sinErrores(p, 'en todo el recorrido'); await p.close();
  }],
  sinjs: ['Un navegador sin JavaScript', async (b) => {
    const p = await pestana(b, { ancho: 390, alto: 844, sinJs: true });
    await abre(p);
    const t = await p.evaluate(() => document.body.innerText);
    ok(/Menú Box/.test(t) && /6,50/.test(t) && /Taco de kebab/.test(t), 'la carta con precios se lee igual');
    ok(/12:30/.test(t) && /Calle San Roque, 1/.test(t), 'el horario y la dirección también');
    ok(await p.evaluate(() => [...document.querySelectorAll('a[href^="tel:"]')].some((e) => e.getBoundingClientRect().height > 0)), 'hay un teléfono que pulsar');
    await p.close();
  }],
  enlaces: ['Alguien que llega con enlaces viejos o mal escritos', async (b) => {
    const p = await pestana(b, { ancho: 390, alto: 844 });
    await abre(p, '#plato-no-existe');
    ok(!(await p.$eval('#ficha', (d) => d.open)), 'un plato que no existe no abre nada raro');
    await abre(p, '#carta');
    ok(await p.evaluate(() => Math.abs(document.querySelector('#carta').getBoundingClientRect().top) < 300), '#carta lleva a la carta');
    sinErrores(p, 'en todo el recorrido'); await p.close();
  }],
};

const b = await navegador();
for (const [id, [titulo, fn]] of Object.entries(PERSONAS)) {
  if (solo && !solo.includes(id)) continue;
  console.log(`\n${titulo}`);
  actual = { id, titulo, pasos: [] }; resultados.push(actual);
  try { await fn(b); } catch (e) { ok(false, 'el recorrido termina sin fallar', e.message); }
}
await b.close();
const mal = resultados.flatMap((r) => r.pasos.filter((x) => !x.bien).map((x) => `${r.id}: ${x.texto}`));
console.log(`\n${resultados.length} personas · ${resultados.reduce((s, r) => s + r.pasos.length, 0)} comprobaciones · ${mal.length} fallos`);
if (opcion('json')) fs.writeFileSync(opcion('json'), JSON.stringify({ fecha: new Date().toISOString(), base, resultados }, null, 1));
process.exit(mal.length ? 1 : 0);
