// Capturas de la web entera a varios anchos:  CHROME=... node pruebas/fotos.mjs http://127.0.0.1:8795 carpeta
import fs from 'node:fs';
import path from 'node:path';
import { navegador, pestana, espera, recorre } from './barrido.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8795', dir = process.argv[3] || 'capturas';
fs.mkdirSync(dir, { recursive: true });
const b = await navegador();
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const p = await pestana(b, { ancho: w, alto: h });
  await p.goto(`${base}/index.html`, { waitUntil: 'load' }); await espera(1800);
  await p.screenshot({ path: path.join(dir, `primera-${w}.jpg`), type: 'jpeg', quality: 75 });
  await recorre(p, 150);
  await p.addStyleTag({ content: '.cab{position:absolute!important}.asis-btn,.barra-movil{display:none!important}' }); await espera(300);
  await p.screenshot({ path: path.join(dir, `entera-${w}.jpg`), type: 'jpeg', quality: 70, fullPage: true });
  if (p.errores.length) console.log(w, p.errores);
  await p.close();
}
await b.close();
