// Conexión con el panel de gestión (Supabase). La clave «anon/publishable» es pública a propósito: con ella solo se puede
// LEER la carta; guardar exige sesión de un correo autorizado con verificación en dos pasos (ver supabase/instalar.sql).
// Vacío = la web usa solo la carta de ficha.json (python construir.py).
window.SR_CONEXION = {
  url: '',
  clave: '',
};
