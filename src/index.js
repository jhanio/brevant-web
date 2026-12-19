/**
 * Brevant Consulting — Worker
 * - Sirve la web estática (/public) mediante el binding ASSETS.
 * - API pública:  GET /api/banners  (banners vigentes según fecha/hora)
 *                 GET /api/media/:key (imágenes subidas desde el panel)
 * - API privada:  /api/admin/*  (login con contraseña, carrusel, bitácora)
 *
 * Bindings: DB (D1), MEDIA (KV), ASSETS (static assets)
 * Secreto:  ADMIN_PASSWORD  (se configura en Cloudflare, nunca en el código)
 */

const SESSION_COOKIE = '__Host-bc_admin';
const SESSION_HOURS = 8;
const MAX_LOGIN_TRIES = 5;          // por IP cada 15 minutos
const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MAX_FILES = 12;
const IMAGE_TYPES = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/avif': 'avif' };
const SERVICE_SLUGS = ['emprendedor-digital', 'catalogo-digital', 'tienda-digital-pro', 'negocio-smart', 'business-360',
  'consultoria-1a1', 'automatizacion', 'reservas-citas', 'mantenimiento', 'desarrollo-personalizado'];

const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
};

/* ---------------- utilidades ---------------- */
function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC_HEADERS, ...extra },
  });
}
const err = (msg, status = 400) => json({ error: msg }, status);
const nowIso = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const enc = new TextEncoder();

function b64url(buf) {
  const bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function hmacKey(env) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('brevant-session-v1:' + env.ADMIN_PASSWORD));
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function timingSafeEqualStr(a, b) {
  // Compara hashes de igual longitud para no filtrar información por tiempo.
  const [ha, hb] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(a)), crypto.subtle.digest('SHA-256', enc.encode(b))]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
function clean(v, max) {
  return String(v ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, max);
}
function validIso(v) {
  if (v === null || v === undefined || v === '') return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d.toISOString();
}
function clientIp(req) { return req.headers.get('CF-Connecting-IP') || 'local'; }

/* ---------------- sesión ---------------- */
async function makeSession(env) {
  const payload = b64url(enc.encode(JSON.stringify({ exp: Date.now() + SESSION_HOURS * 3600e3, n: uuid() })));
  const sig = b64url(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(payload)));
  return payload + '.' + sig;
}
async function readSession(req, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const cookie = req.headers.get('Cookie') || '';
  const m = cookie.match(new RegExp('(?:^|;\\s*)' + SESSION_COOKIE.replace(/[-_]/g, '\\$&') + '=([^;]+)'));
  if (!m) return false;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig) return false;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(env), fromB64url(sig), enc.encode(payload));
    if (!ok) return false;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    return typeof data.exp === 'number' && data.exp > Date.now();
  } catch { return false; }
}
function sessionCookie(value, maxAge) {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
// Protección CSRF: cabecera propia + mismo origen (además de SameSite=Strict).
function sameOrigin(req) {
  const origin = req.headers.get('Origin');
  const host = new URL(req.url).origin;
  if (origin && origin !== host) return false;
  return req.headers.get('X-Brevant-Admin') === '1';
}

/* ---------------- bitácora ---------------- */
async function audit(env, req, action, detail) {
  try {
    await env.DB.prepare('INSERT INTO audit_log (ts, action, detail, ip) VALUES (?, ?, ?, ?)')
      .bind(nowIso(), action, clean(detail, 500), clientIp(req)).run();
  } catch { /* la bitácora nunca debe romper la operación */ }
}

/* ---------------- banners ---------------- */
function statusOf(b, now = Date.now()) {
  if (b.deleted_at) return 'papelera';
  if (!b.active) return 'desactivado';
  if (!b.permanent) {
    if (b.starts_at && new Date(b.starts_at).getTime() > now) return 'programado';
    if (b.ends_at && new Date(b.ends_at).getTime() <= now) return 'vencido';
  }
  return 'publicado';
}
const ORDER = 'ORDER BY priority DESC, sort_order ASC, created_at ASC';

function bannerOut(b) {
  return {
    id: b.id, title: b.title, service_slug: b.service_slug, image_url: b.image_url, image_mobile_url: b.image_mobile_url,
    alt: b.alt, wa_message: b.wa_message, duration: b.duration_sec, sort_order: b.sort_order, priority: b.priority,
    active: !!b.active, permanent: !!b.permanent, starts_at: b.starts_at, ends_at: b.ends_at,
    created_at: b.created_at, updated_at: b.updated_at, deleted_at: b.deleted_at, status: statusOf(b),
  };
}

function bannerFields(body, partial) {
  const out = {};
  const set = (k, v) => { if (v !== undefined) out[k] = v; };
  if ('title' in body || !partial) set('title', clean(body.title, 80) || 'Banner');
  if ('service_slug' in body) set('service_slug', SERVICE_SLUGS.includes(body.service_slug) ? body.service_slug : null);
  if ('alt' in body) set('alt', clean(body.alt, 200));
  if ('wa_message' in body) set('wa_message', clean(body.wa_message, 500));
  if ('duration' in body) set('duration_sec', Math.max(2, Math.min(60, Math.round((parseFloat(body.duration) || 4.5) * 2) / 2)));
  if ('priority' in body) set('priority', [-1, 0, 1].includes(Number(body.priority)) ? Number(body.priority) : 0);
  if ('active' in body) set('active', body.active ? 1 : 0);
  if ('permanent' in body) set('permanent', body.permanent ? 1 : 0);
  for (const k of ['image_url', 'image_mobile_url']) {
    if (k in body) {
      const v = body[k];
      if (v === null || v === '') out[k] = k === 'image_url' ? undefined : null;
      else if (typeof v === 'string' && /^\/(img\/banners\/[a-z0-9-]+\.(webp|jpg|png|avif)|api\/media\/[a-f0-9-]{36}\.(webp|jpg|png|avif))$/.test(v)) out[k] = v;
      else throw new Error('Imagen no válida');
    }
  }
  for (const k of ['starts_at', 'ends_at']) {
    if (k in body) {
      const v = validIso(body[k]);
      if (v === undefined) throw new Error('Fecha no válida');
      out[k] = v;
    }
  }
  if (out.starts_at && out.ends_at && out.starts_at >= out.ends_at) throw new Error('La fecha de finalización debe ser posterior a la de inicio');
  return out;
}

async function listBanners(env, includeDeleted) {
  const sql = includeDeleted ? `SELECT * FROM banners ${ORDER}` : `SELECT * FROM banners WHERE deleted_at IS NULL ${ORDER}`;
  const { results } = await env.DB.prepare(sql).all();
  return results;
}

async function publicBanners(env) {
  const rows = await listBanners(env, false);
  const now = Date.now();
  return rows.filter((b) => statusOf(b, now) === 'publicado').map((b) => ({
    id: b.id, title: b.title, service_slug: b.service_slug, image_url: b.image_url, image_mobile_url: b.image_mobile_url,
    alt: b.alt, wa_message: b.wa_message, duration: b.duration_sec,
  }));
}

/* ---------------- imágenes ---------------- */
function sniff(bytes) {
  const b = new Uint8Array(bytes.slice(0, 16));
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 && b[8] === 0x61 && b[9] === 0x76 && b[10] === 0x69 && b[11] === 0x66) return 'image/avif';
  return null;
}
async function storeImage(env, file) {
  if (!file || typeof file.arrayBuffer !== 'function') throw new Error('Archivo no válido');
  if (file.size > MAX_FILE_BYTES) throw new Error('Cada imagen debe pesar menos de 3 MB');
  const buf = await file.arrayBuffer();
  const type = sniff(buf);
  if (!type) throw new Error('Formato no permitido (usa WebP, JPG, PNG o AVIF)');
  const key = uuid() + '.' + IMAGE_TYPES[type];
  await env.MEDIA.put('img:' + key, buf, { metadata: { type } });
  return '/api/media/' + key;
}
async function deleteImageIfOwned(env, url) {
  const m = /^\/api\/media\/([a-f0-9-]{36}\.(webp|jpg|png|avif))$/.exec(url || '');
  if (!m) return;
  const used = await env.DB.prepare('SELECT COUNT(*) AS n FROM banners WHERE image_url = ? OR image_mobile_url = ?').bind(url, url).first();
  if (!used || used.n === 0) await env.MEDIA.delete('img:' + m[1]);
}

/* ---------------- rutas privadas ---------------- */
async function adminRoutes(req, env, url) {
  const path = url.pathname.replace(/^\/api\/admin/, '') || '/';
  const method = req.method;

  if (path === '/login' && method === 'POST') {
    if (!env.ADMIN_PASSWORD) return err('El panel aún no tiene contraseña. Configura el secreto ADMIN_PASSWORD en Cloudflare.', 503);
    if (!sameOrigin(req)) return err('Solicitud no permitida', 403);
    const ip = clientIp(req);
    const rlKey = 'rl:' + ip;
    const tries = parseInt((await env.MEDIA.get(rlKey)) || '0', 10);
    if (tries >= MAX_LOGIN_TRIES) return err('Demasiados intentos. Espera 15 minutos.', 429);
    let body = {};
    try { body = await req.json(); } catch { /* vacío */ }
    const ok = await timingSafeEqualStr(String(body.password || ''), env.ADMIN_PASSWORD);
    if (!ok) {
      await env.MEDIA.put(rlKey, String(tries + 1), { expirationTtl: 900 });
      await audit(env, req, 'login_fallido', 'Intento de acceso con contraseña incorrecta');
      return err('Contraseña incorrecta', 401);
    }
    await env.MEDIA.delete(rlKey);
    await audit(env, req, 'login', 'Inicio de sesión');
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(await makeSession(env), SESSION_HOURS * 3600) });
  }

  if (path === '/logout' && method === 'POST') {
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
  }

  const authed = await readSession(req, env);
  if (path === '/me') return json({ authenticated: authed, configured: !!env.ADMIN_PASSWORD });
  if (!authed) return err('Sesión expirada. Vuelve a ingresar.', 401);
  if (method !== 'GET' && !sameOrigin(req)) return err('Solicitud no permitida', 403);

  // Listado
  if (path === '/banners' && method === 'GET') {
    const rows = await listBanners(env, true);
    return json({ banners: rows.map(bannerOut), now: nowIso() });
  }

  // Subir imágenes: crea un banner desactivado por imagen (para configurarlo antes de publicar)
  if (path === '/banners/upload' && method === 'POST') {
    const form = await req.formData();
    const files = form.getAll('files').filter((f) => f && typeof f === 'object');
    const mobiles = form.getAll('mobiles');
    if (!files.length) return err('Selecciona al menos una imagen');
    if (files.length > MAX_FILES) return err('Máximo ' + MAX_FILES + ' imágenes por carga');
    const max = await env.DB.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM banners').first();
    let order = (max?.m || 0) + 1;
    const created = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const image_url = await storeImage(env, f);
      const mob = mobiles[i] && typeof mobiles[i] === 'object' && mobiles[i].size ? await storeImage(env, mobiles[i]) : null;
      const title = clean(String(f.name || 'Banner').replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' '), 80) || 'Banner';
      const id = uuid();
      const ts = nowIso();
      await env.DB.prepare(`INSERT INTO banners (id, title, service_slug, image_url, image_mobile_url, alt, wa_message, duration_sec, sort_order, priority, active, permanent, starts_at, ends_at, created_at, updated_at)
        VALUES (?, ?, NULL, ?, ?, ?, ?, 4.5, ?, 0, 0, 1, NULL, NULL, ?, ?)`)
        .bind(id, title, image_url, mob, title, 'Hola, vi su promoción ' + title + ' y me gustaría recibir más información.', order++, ts, ts).run();
      created.push(id);
    }
    await audit(env, req, 'banner_subido', created.length + ' imagen(es) subida(s)');
    return json({ created });
  }

  // Reemplazar imagen de un banner
  let m = /^\/banners\/([a-f0-9-]{36})\/image$/.exec(path);
  if (m && method === 'POST') {
    const b = await env.DB.prepare('SELECT * FROM banners WHERE id = ?').bind(m[1]).first();
    if (!b) return err('Banner no encontrado', 404);
    const form = await req.formData();
    const kind = form.get('kind') === 'mobile' ? 'image_mobile_url' : 'image_url';
    const newUrl = await storeImage(env, form.get('file'));
    await env.DB.prepare(`UPDATE banners SET ${kind} = ?, updated_at = ? WHERE id = ?`).bind(newUrl, nowIso(), b.id).run();
    await deleteImageIfOwned(env, b[kind]);
    await audit(env, req, 'banner_imagen', `Imagen ${kind === 'image_url' ? 'principal' : 'móvil'} de «${b.title}» reemplazada`);
    return json({ url: newUrl });
  }

  // Duplicar
  m = /^\/banners\/([a-f0-9-]{36})\/duplicate$/.exec(path);
  if (m && method === 'POST') {
    const b = await env.DB.prepare('SELECT * FROM banners WHERE id = ?').bind(m[1]).first();
    if (!b) return err('Banner no encontrado', 404);
    const id = uuid(); const ts = nowIso();
    await env.DB.prepare(`INSERT INTO banners (id, title, service_slug, image_url, image_mobile_url, alt, wa_message, duration_sec, sort_order, priority, active, permanent, starts_at, ends_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`)
      .bind(id, clean(b.title + ' (copia)', 80), b.service_slug, b.image_url, b.image_mobile_url, b.alt, b.wa_message, b.duration_sec, b.sort_order + 1, b.priority, b.permanent, b.starts_at, b.ends_at, ts, ts).run();
    await audit(env, req, 'banner_duplicado', `«${b.title}» duplicado (la copia queda desactivada)`);
    return json({ id });
  }

  // Editar
  m = /^\/banners\/([a-f0-9-]{36})$/.exec(path);
  if (m && method === 'PATCH') {
    const b = await env.DB.prepare('SELECT * FROM banners WHERE id = ?').bind(m[1]).first();
    if (!b) return err('Banner no encontrado', 404);
    let body;
    try { body = await req.json(); } catch { return err('Datos no válidos'); }
    let f;
    try { f = bannerFields(body, true); } catch (e) { return err(e.message); }
    const merged = { ...b, ...f };
    if (!merged.permanent && merged.starts_at && merged.ends_at && merged.starts_at >= merged.ends_at) return err('La fecha de finalización debe ser posterior a la de inicio');
    const keys = Object.keys(f).filter((k) => f[k] !== undefined);
    if (!keys.length) return json({ banner: bannerOut(b) });
    const sql = `UPDATE banners SET ${keys.map((k) => k + ' = ?').join(', ')}, updated_at = ? WHERE id = ?`;
    await env.DB.prepare(sql).bind(...keys.map((k) => f[k]), nowIso(), b.id).run();
    const after = await env.DB.prepare('SELECT * FROM banners WHERE id = ?').bind(b.id).first();
    await audit(env, req, 'banner_editado', `«${after.title}» → ${statusOf(after)}`);
    return json({ banner: bannerOut(after) });
  }

  // Reordenar
  if (path === '/banners/reorder' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids.filter((x) => /^[a-f0-9-]{36}$/.test(x)).slice(0, 500) : [];
    if (!ids.length) return err('Orden no válido');
    await env.DB.batch(ids.map((id, i) => env.DB.prepare('UPDATE banners SET sort_order = ?, updated_at = ? WHERE id = ?').bind(i + 1, nowIso(), id)));
    await audit(env, req, 'banner_orden', 'Orden del carrusel actualizado');
    return json({ ok: true });
  }

  // Acciones masivas
  if (path === '/banners/bulk' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids.filter((x) => /^[a-f0-9-]{36}$/.test(x)).slice(0, 200) : [];
    const action = body.action;
    if (!ids.length) return err('Selecciona al menos un banner');
    const ph = ids.map(() => '?').join(',');
    const ts = nowIso();
    if (action === 'activate') await env.DB.prepare(`UPDATE banners SET active = 1, updated_at = ? WHERE id IN (${ph})`).bind(ts, ...ids).run();
    else if (action === 'deactivate') await env.DB.prepare(`UPDATE banners SET active = 0, updated_at = ? WHERE id IN (${ph})`).bind(ts, ...ids).run();
    else if (action === 'delete') await env.DB.prepare(`UPDATE banners SET deleted_at = ?, active = 0, updated_at = ? WHERE id IN (${ph})`).bind(ts, ts, ...ids).run();
    else if (action === 'restore') await env.DB.prepare(`UPDATE banners SET deleted_at = NULL, updated_at = ? WHERE id IN (${ph})`).bind(ts, ...ids).run();
    else if (action === 'purge') {
      const { results } = await env.DB.prepare(`SELECT image_url, image_mobile_url FROM banners WHERE deleted_at IS NOT NULL AND id IN (${ph})`).bind(...ids).all();
      await env.DB.prepare(`DELETE FROM banners WHERE deleted_at IS NOT NULL AND id IN (${ph})`).bind(...ids).run();
      for (const r of results) { await deleteImageIfOwned(env, r.image_url); await deleteImageIfOwned(env, r.image_mobile_url); }
    } else return err('Acción no válida');
    const names = { activate: 'activado(s)', deactivate: 'desactivado(s)', delete: 'enviado(s) a la papelera', restore: 'restaurado(s)', purge: 'eliminado(s) definitivamente' };
    await audit(env, req, 'banner_' + action, ids.length + ' banner(s) ' + names[action]);
    return json({ ok: true });
  }

  // Bitácora
  if (path === '/audit' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT ts, action, detail, ip FROM audit_log ORDER BY id DESC LIMIT 100').all();
    return json({ items: results });
  }

  return err('No encontrado', 404);
}

/* ---------------- entrada ---------------- */
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname;

    try {
      if (p === '/api/banners' && req.method === 'GET') {
        const banners = await publicBanners(env);
        return json({ banners }, 200, { 'Cache-Control': 'public, max-age=60' });
      }

      const mm = /^\/api\/media\/([a-f0-9-]{36}\.(webp|jpg|png|avif))$/.exec(p);
      if (mm && req.method === 'GET') {
        const { value, metadata } = await env.MEDIA.getWithMetadata('img:' + mm[1], { type: 'arrayBuffer' });
        if (!value) return new Response('No encontrado', { status: 404, headers: SEC_HEADERS });
        return new Response(value, {
          headers: { 'Content-Type': metadata?.type || 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable', ...SEC_HEADERS },
        });
      }

      if (p.startsWith('/api/admin/')) return await adminRoutes(req, env, url);
      if (p.startsWith('/api/')) return err('No encontrado', 404);
    } catch (e) {
      console.error(e && e.stack || e);
      return err('Ocurrió un error. Inténtalo otra vez.', 500);
    }

    return env.ASSETS.fetch(req);
  },
};
