/* Utilidades compartidas del Worker */

export const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
};

/* ---------------- utilidades ---------------- */
export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC_HEADERS, ...extra },
  });
}
export const err = (msg, status = 400) => json({ error: msg }, status);
export const nowIso = () => new Date().toISOString();
export const uuid = () => crypto.randomUUID();
export const enc = new TextEncoder();

export function b64url(buf) {
  const bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function fromB64url(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
export async function hmacKey(env) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('brevant-session-v1:' + env.ADMIN_PASSWORD));
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
export async function timingSafeEqualStr(a, b) {
  // Compara hashes de igual longitud para no filtrar información por tiempo.
  const [ha, hb] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(a)), crypto.subtle.digest('SHA-256', enc.encode(b))]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
export function clean(v, max) {
  return String(v ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, max);
}
export function validIso(v) {
  if (v === null || v === undefined || v === '') return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d.toISOString();
}
export function clientIp(req) { return req.headers.get('CF-Connecting-IP') || 'local'; }

/* ---------------- bitácora ---------------- */
export async function audit(env, req, action, detail) {
  try {
    await env.DB.prepare('INSERT INTO audit_log (ts, action, detail, ip) VALUES (?, ?, ?, ?)')
      .bind(nowIso(), action, clean(detail, 500), clientIp(req)).run();
  } catch { /* la bitácora nunca debe romper la operación */ }
}


export const SERVICE_SLUGS = ['emprendedor-digital', 'catalogo-digital', 'tienda-digital-pro', 'negocio-smart', 'business-360',
  'consultoria-1a1', 'automatizacion', 'reservas-citas', 'mantenimiento', 'desarrollo-personalizado'];

// Cualquier servicio del catálogo (los servicios ahora se crean desde el panel)
export const validSlug = (s) => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{1,59}$/.test(s);

// Fecha de hoy en Lima (YYYY-MM-DD)
export const hoyLima = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
