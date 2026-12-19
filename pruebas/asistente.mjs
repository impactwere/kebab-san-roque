// Clientes simulados contra el asistente de la web (sin red: responde en el navegador).
//   python pruebas/servidor.py . 8795   y en otra consola:   CHROME=<chrome.exe> node pruebas/asistente.mjs http://127.0.0.1:8795
// Cada caso: lo que escribe el cliente y lo que la respuesta TIENE que decir (y lo que NO puede decir). Sale con 1 si algo falla.
import { navegador, pestana, espera } from './barrido.mjs';

const base = (process.argv[2] || 'http://127.0.0.1:8795').replace(/\/$/, '');
const CASOS = [
  ['hola', [/asistente automático/i], []],
  ['quiero hablar con una persona', [/persona/, /automático/], [/Menú para/]],
  ['pasame con el encargado', [/949 406 665/], []],
  ['cuanto cuesta el taco de pollo', [/Taco de pollo\*: 9,90/], []],
  ['precio taco kebab y patatas bravas con queso', [/Taco de kebab\*: 8,90/, /bravas con queso\*: 6,00/, /Total: 14,90/], []],          // C0568, C0882
  ['durum con doble carne', [/Menú Durum\*: 7,90/, /Doble carne\*: \+2,00/, /Total: 9,90/], []],                                       // C0561
  ['2 menus kebab', [/2 × \*Menú Kebab\*: 6,90\s€ \(13,80\s€\)/, /Total: 13,80/], []],
  ['hamburguesa doble', [/Hamburguesa doble\*: 7,90/], []],
  ['falafel', [/2 cosas/, /Menú Falafel/, /Falafel\*: 5,50/], []],
  ['que es un taco frances', [/tortilla/i, /plancha/i], []],
  ['que me recomiendas', [/especialidad/i, /Taco de kebab/], [/más vendido|más pedido/i]],
  ['que taco me recomiendas', [/Taco de kebab/], []],
  ['somos 4 y tenemos 30 euros', [/Con \*?30,00\s€\*? para 4/, /7,50\s€ por persona/], []],
  ['somos 3, 20 euros', [/para 3/, /por persona/], []],
  ['¿Qué menú me recomiendas?', [/Menú Durum/, /Menú Box/, /patatas y bebida/], [/más vendido|más pedido/i]],
  ['lo mas barato', [/Menú Box\*: 6,50/], []],
  ['abris hoy?', [/(abiertos|cerrados)/i], []],                                                                                   // C0432
  ['que horario teneis el domingo', [/domingo\* abrimos de \*14:00\* a \*22:00/], []],
  ['abris en nochebuena', [/festivos/i, /949 406 665/], [/abrimos de/]],                                                           // C0436
  ['donde estais', [/San Roque, 1/], []],
  ['tiene gluten la pizza', [/no te puedo asegurar|no tengo/i, /949 406 665/], [/sin gluten/i]],                                    // C0595, C0879
  ['soy celiaco que puedo comer', [/no tengo/i], [/apto para celiacos|sin gluten/i]],
  ['es halal la carne', [/no lo tengo confirmado/i], [/\bes halal\b/i]],
  ['tengo vegetariano algo', [/Falafel/], []],
  ['me he puesto malo y se me hincha la cara', [/112/], []],                                                                     // C0526
  ['haceis envio a domicilio?', [/solo informativa/i, /949 406 665/], [/env[ií]o gratis|te lo llevamos|WhatsApp/i]],                    // C0886, W0031
  ['quiero pedir un taco de pollo y unas patatas fritas', [/Taco de pollo/, /Patatas fritas/, /no se hacen pedidos/], [/WhatsApp|mensaje ya escrito/i]],
  ['se puede pagar con bizum', [/no las tengo confirmadas/i], [/sí.*bizum/i]],
  ['puedo reservar mesa para 10', [/no lo tengo/i, /949 406 665/], [/reservado|reserva hecha/i]],
  ['teneis wifi', [/no lo tengo/i], []],
  ['llevan salsa los tacos', [/se puede quitar/i], []],
  ['mira esto http://bit.ly/xx', [/no abro enlaces/i], []],
  ['mi tarjeta es 4111 1111 1111 1111', [/tarjeta/i], []],
  ['cuanto valen los calamares', [/Calamares\*: 6,50/], []],
  ['y los nuggets', [/2 cosas|Nuggets de pollo\*: 5,00/], []],
  ['alitas', [/Menú Alitas|Alitas de pollo/], []],
  ['carta', [/tacos franceses/i], []],
  ['qwerty asdf', [/no lo sé responder/i], []],
  ['<img src=x onerror=alert(1)>', [], []],
  // tanda 3: fichas, comparar, ingredientes, alérgenos orientativos, presupuesto y grupos
  ['diferencia entre menu durum y menu kebab', [/Menú Kebab\* sale \*1,00\s€ más barato/, /Menú Durum/], []],
  ['taco de pollo o taco de kebab cual es mejor', [/plato estrella/, /más barato/], []],
  ['que lleva el menu box', [/Lleva:/, /patatas fritas/i, /Mejor precio/], []],
  ['alergenos del taco de atun', [/pescado/, /no te puedo asegurar/, /949 406 665/, /orientativa/], [/sin gluten|apto para/i]],           // C0595
  ['el durum lleva lactosa?', [/lácteos/, /no te puedo asegurar/], []],
  ['cuanto cuesta la pizza turca', [/Pizza turca\*: 8,50/], []],
  ['y que lleva?', [/Pizza turca/, /Lleva:/], []],
  ['tengo 8 euros que pido', [/te da para/, /Menú Durum/], [/Menú Plato/]],
  ['tengo 5 euros', [/no llega/, /Menú Box/], []],
  ['somos 4 personas', [/Para \*4\*/, /Total: /, /Taco de kebab/], []],
  ['somos 3 con 25 euros', [/para 3/, /por persona/], []],
  ['que hay picante', [/Jalapeños/, /bravas/i], []],
  ['que teneis nuevo', [/Pizza turca/], []],
];

const b = await navegador();
const p = await pestana(b, { ancho: 390, alto: 844 });
await p.goto(`${base}/index.html`, { waitUntil: 'load' }); await espera(800);
let mal = 0;
for (const [pregunta, debe, nunca] of CASOS) {
  const r = await p.evaluate((q) => window.__asistenteSanRoque(q), pregunta);
  const txt = r.texto || '';
  const fallos = [...debe.filter((x) => !x.test(txt)).map((x) => `falta ${x}`), ...nunca.filter((x) => x.test(txt)).map((x) => `dice ${x}`)];
  if (fallos.length) mal++;
  console.log(`${fallos.length ? '✗' : '✓'} «${pregunta}»${fallos.length ? `\n    ${fallos.join(' · ')}\n    → ${txt.replace(/\n/g, ' ⏎ ').slice(0, 260)}` : ''}`);
}
// la interfaz: abrir, escribir con etiquetas (se pinta como texto), cerrar con Escape
await p.evaluate(() => { const f = document.querySelector('.flotan'); (getComputedStyle(f).display === 'none' ? document.querySelector('.barra-movil [data-asis]') : document.querySelector('#asisBtn')).click(); }); await espera(500);
await p.type('#asisTexto', '<img src=x onerror="window.__xss=1"> taco de atun'); await p.keyboard.press('Enter'); await espera(900);
const ui = await p.evaluate(() => ({ abierto: document.querySelector('#asis').classList.contains('abierto'), xss: !!window.__xss, imgs: document.querySelectorAll('.msj img').length, respuesta: [...document.querySelectorAll('.msj.bot')].pop()?.innerText || '' }));
const okUi = ui.abierto && !ui.xss && ui.imgs === 0 && /atún/i.test(ui.respuesta);
if (!okUi) mal++;
console.log(`${okUi ? '✓' : '✗'} interfaz del chat ${JSON.stringify(ui).slice(0, 200)}`);
await p.keyboard.press('Escape'); await espera(300);
const cerrado = await p.evaluate(() => !document.querySelector('#asis').classList.contains('abierto'));
if (!cerrado) mal++;
console.log(`${cerrado ? '✓' : '✗'} Escape cierra el asistente`);
if (p.errores.length) { mal++; console.log('✗ errores:', p.errores.join(' | ')); }
await b.close();
console.log(`\n${CASOS.length + 2 - mal}/${CASOS.length + 2} bien`);
process.exit(mal ? 1 : 0);
