/* Lo primero que carga cada página: <script src="js/marco.js"></script> justo detrás de la CSP, en el <head>.
   GitHub Pages no deja poner cabeceras (X-Frame-Options, HSTS), así que lo hace la página. Casos VE-01, CO-03 y GU-07 de context/02_Seguridad/ataques. */

/* Que nadie meta la web dentro de otra página para engañar a quien pulsa. Dentro de una de las nuestras (mismo dominio) sí se puede. */
(function () { if (window.top === window.self) return; var m = false; try { m = window.top.location.origin === location.origin; } catch (e) {} if (!m) { document.documentElement.style.display = 'none'; try { window.top.location = location.href; } catch (e) {} } })();

/* GitHub Pages solo pasa a https la raíz de impactwere.com, no las carpetas de los proyectos. */
if (location.protocol === 'http:' && /(^|\.)impactwere\.(com|github\.io)$/.test(location.hostname)) location.replace('https://' + location.host + location.pathname + location.search + location.hash);

/* Si el navegador no deja guardar (sitio bloqueado o memoria llena), se guarda solo mientras la página está abierta: la web no se rompe. */
['localStorage', 'sessionStorage'].forEach(function (n) {
  var real = null, m = new Map(), i;
  try { real = window[n]; real.setItem('_p', '1'); real.removeItem('_p'); return; } catch (e) {}
  try { for (i = 0; i < real.length; i++) m.set(real.key(i), real.getItem(real.key(i))); } catch (e) {}
  try { Object.defineProperty(window, n, { configurable: true, value: {
    getItem: function (k) { return m.has(String(k)) ? m.get(String(k)) : null; }, setItem: function (k, v) { m.set(String(k), String(v)); }, removeItem: function (k) { m.delete(String(k)); },
    clear: function () { m.clear(); }, key: function (j) { return Array.from(m.keys())[j] || null; }, get length() { return m.size; } } }); } catch (e) {}
});
