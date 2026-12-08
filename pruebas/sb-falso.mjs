// Supabase simulado en el navegador y apertura de pestañas con la red cortada (lo usan panel.mjs y simulador.mjs).
import fs from 'node:fs';
export const PANEL = fs.readdirSync('.').find((f) => /^gestion-[a-z0-9]+$/.test(f));
export const URL_SB = 'https://prueba.supabase.co';
export const CONEXION = `window.SR_CONEXION = { url: '${URL_SB}', clave: 'clave-publica' };`;

// Supabase simulado: guarda el estado en localStorage para que dure entre recargas de la misma prueba
export const FALSO = `(() => {
  const E = () => JSON.parse(localStorage.getItem('__sb') || '{}');
  const G = (e) => localStorage.setItem('__sb', JSON.stringify(e));
  const ADMIN = ['dueno@kebab.es'];
  const r = (data, error = null) => Promise.resolve({ data, error });
  window.supabase = { createClient: () => {
    const auth = {
      signInWithPassword: ({ email, password }) => { const e = E(); if (password !== 'clave-buena') return r({}, { message: 'Invalid login credentials' }); e.sesion = { email, aal: 'aal1' }; G(e); return r({ session: e.sesion }); },
      getSession: () => r({ session: E().sesion || null }),
      getUser: () => r({ user: E().sesion ? { email: E().sesion.email } : null }),
      signOut: () => { const e = E(); delete e.sesion; G(e); return r({}); },
      resetPasswordForEmail: () => r({}),
      updateUser: () => r({}),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      mfa: {
        getAuthenticatorAssuranceLevel: () => r({ currentLevel: E().sesion.aal, nextLevel: (E().factores || {})[E().sesion.email] === 'verified' ? 'aal2' : 'aal1' }),
        listFactors: () => { const f = (E().factores || {})[E().sesion.email]; const x = f ? [{ id: 'f1', status: f }] : []; return r({ totp: x.filter((y) => y.status === 'verified'), all: x }); },
        unenroll: () => { const e = E(); delete (e.factores || {})[e.sesion.email]; G(e); return r({}); },
        enroll: () => { const e = E(); e.factores = e.factores || {}; e.factores[e.sesion.email] = 'unverified'; G(e); return r({ id: 'f1', totp: { qr_code: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="4" height="4"/><rect x="6" y="6" width="4" height="4"/></svg>', secret: 'JBSWY3DPEHPK3PXP' } }); },
        challengeAndVerify: ({ code }) => { const e = E(); if (code !== '123456') return r(null, { message: 'Invalid TOTP code entered' }); e.factores[e.sesion.email] = 'verified'; e.sesion.aal = 'aal2'; G(e); return r({}); },
      },
    };
    const admin = () => { const s = E().sesion; return !!s && s.aal === 'aal2' && ADMIN.includes(s.email); };
    const q = (tabla) => {
      const st = { tabla, op: 'select' };
      const fin = () => {
        const e = E();
        if (st.tabla === 'carta') {
          if (st.op === 'upsert') { if (!admin()) return r(null, { message: 'new row violates row-level security policy' }); if (e.carta) (e.hist = e.hist || []).unshift({ n: (e.hist.length + 1), guardado: e.carta.actualizado, autor: e.carta.autor, datos: e.carta.datos }); e.carta = { datos: st.fila.datos, actualizado: new Date(Date.now() + (e.n = (e.n || 0) + 1)).toISOString(), autor: e.sesion.email }; G(e); return r({ actualizado: e.carta.actualizado }); }
          return r(e.carta ? { datos: e.carta.datos, actualizado: e.carta.actualizado } : null);
        }
        if (st.tabla === 'carta_historial') return r(admin() ? (e.hist || []) : []);
        return r(null);
      };
      const o = { select: () => o, eq: () => o, order: () => o, limit: () => fin(), maybeSingle: fin, single: fin, upsert: (fila) => { st.op = 'upsert'; st.fila = fila; return o; } };
      return o;
    };
    return {
      auth, from: q,
      rpc: (n) => r(n === 'es_admin' ? admin() : null),
      storage: { from: () => ({ upload: (nombre) => { const e = E(); (e.fotos = e.fotos || []).push(nombre); G(e); return admin() ? r({ path: nombre }) : r(null, { message: 'row-level security' }); }, getPublicUrl: (n) => ({ data: { publicUrl: '${URL_SB}/storage/v1/object/public/fotos/' + n } }) }) },
    };
  } };
})();`;

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

export async function abre(b, { ancho = 390, alto = 844, carta = undefined, conexion = true } = {}) {
  const p = await b.newPage();
  await p.setViewport({ width: ancho, height: alto, isMobile: ancho < 700, hasTouch: ancho < 700 });
  p.errores = [];
  p.on('pageerror', (e) => p.errores.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.setRequestInterception(true);
  p.on('request', (q) => {
    const u = q.url();
    if (conexion && u.endsWith('/conexion.js')) return q.respond({ status: 200, contentType: 'text/javascript', body: CONEXION });
    if (u.endsWith(`/${PANEL}/supabase.js`)) return q.respond({ status: 200, contentType: 'text/javascript', body: FALSO });
    if (u.startsWith(URL_SB) && q.method() === 'OPTIONS') return carta === null ? q.abort() : q.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' }, body: '' });
    if (u.startsWith(`${URL_SB}/rest/v1/carta`)) return carta === null ? q.abort() : q.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(carta ? [{ datos: carta }] : []) });
    if (u.startsWith(`${URL_SB}/storage/`)) return q.respond({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: PNG });
    if (/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u) || /^(data|blob):/.test(u)) return q.continue();
    return q.abort();
  });
  return p;
}
