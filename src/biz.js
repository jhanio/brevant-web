/**
 * Brevant Consulting — Cotizaciones, ventas/pagos, gastos, servicios, calendario, marketing, analítica y configuración.
 * Rutas privadas bajo /api/admin (la sesión y el anti-CSRF se validan antes en index.js).
 */
import { SEC_HEADERS, json, err, nowIso, uuid, clean, audit, validSlug, hoyLima } from './util.js';

const ID = /^[a-f0-9-]{36}$/;
class VErr extends Error {}
const METODOS = ['yape', 'plin', 'transferencia', 'efectivo', 'tarjeta', 'otro'];
const CONCEPTOS = ['adelanto', 'saldo', 'pago', 'mantenimiento'];
const CATEGORIAS_GASTO = ['dominio', 'hosting', 'licencias', 'publicidad', 'herramientas', 'transporte', 'otros'];
const TIPOS_EVENTO = ['reunion', 'consultoria', 'entrega', 'mantenimiento', 'renovacion', 'cobro', 'seguimiento', 'otro'];
const ESTADOS_COT = ['borrador', 'enviada', 'aceptada', 'rechazada'];
const SETTINGS = ['empresa_nombre', 'empresa_ruc', 'empresa_telefono', 'empresa_email', 'empresa_web', 'empresa_ciudad', 'cuentas_pago', 'validez_dias', 'condiciones'];

/* ---------------- validación ---------------- */
function fecha(v, req) {
  if (v === null || v === undefined || v === '') { if (req) throw new VErr('Indica la fecha'); return null; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(new Date(v + 'T00:00:00Z').getTime())) throw new VErr('Fecha no válida');
  return v;
}
function cents(v, allowNull) {
  if (v === null || v === undefined || v === '') return allowNull ? null : 0;
  const n = Number(String(v).replace(/[^\d.,-]/g, '').replace(',', '.'));
  if (!isFinite(n) || n < 0 || n > 10000000) throw new VErr('Importe no válido');
  return Math.round(n * 100);
}
const arr = (v, max, len) => (Array.isArray(v) ? v : String(v || '').split('\n')).map((x) => clean(x, len || 200)).filter(Boolean).slice(0, max || 20);
const pj = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
const body = async (req) => { try { return await req.json(); } catch { return {}; } };
async function guard(fn) { try { return await fn(); } catch (e) { if (e instanceof VErr) return err(e.message); throw e; } }
function addDays(d, n) { return new Date(new Date(d + 'T00:00:00Z').getTime() + n * 86400e3).toISOString().slice(0, 10); }

async function settings(env) {
  const { results } = await env.DB.prepare('SELECT key, value FROM settings').all();
  const o = {}; results.forEach((r) => { o[r.key] = r.value; });
  return o;
}

/* Recalcula lo pagado de un proyecto a partir de sus pagos registrados */
async function recomputeProject(env, projectId) {
  if (!projectId) return;
  const r = await env.DB.prepare(`SELECT COALESCE(SUM(monto_cents),0) pag, COALESCE(SUM(CASE WHEN concepto='adelanto' THEN monto_cents ELSE 0 END),0) ade, COUNT(*) n
    FROM payments WHERE project_id = ? AND deleted_at IS NULL`).bind(projectId).first();
  await env.DB.prepare('UPDATE projects SET pagado_cents = ?, adelanto_cents = ?, updated_at = ? WHERE id = ?').bind(r.pag, r.ade, nowIso(), projectId).run();
}

/* ---------------- servicios ---------------- */
function promoActiva(s, hoy) {
  if (!s.promo_tipo || s.precio_cents === null || s.precio_cents === undefined) return null;
  if (s.promo_inicio && hoy < s.promo_inicio) return null;
  if (s.promo_fin && hoy > s.promo_fin) return null;
  let p = s.precio_cents;
  if (s.promo_tipo === 'porc') p = Math.round(s.precio_cents * (1 - Math.min(100, s.promo_valor || 0) / 100));
  else if (s.promo_tipo === 'monto') p = s.precio_cents - Math.round((s.promo_valor || 0) * 100);
  else if (s.promo_tipo === 'precio') p = Math.round((s.promo_valor || 0) * 100);
  p = Math.max(0, p);
  return p < s.precio_cents ? p : null;
}
function serviceOut(s, hoy) {
  return {
    slug: s.slug, tipo: s.tipo, categoria: s.categoria, nombre: s.nombre, tag: s.tag, lema: s.lema, descripcion: s.descripcion,
    bullets: pj(s.bullets, []), incluye: pj(s.incluye, []), beneficios: pj(s.beneficios, []), para: s.para,
    alcance_si: pj(s.alcance_si, []), alcance_no: pj(s.alcance_no, []), desde: !!s.desde, precio_cents: s.precio_cents,
    promo_tipo: s.promo_tipo, promo_valor: s.promo_valor, promo_inicio: s.promo_inicio, promo_fin: s.promo_fin,
    precio_promo_cents: promoActiva(s, hoy), plazo: s.plazo, wa_message: s.wa_message, imagenes: pj(s.imagenes, []),
    ejemplo_nombre: s.ejemplo_nombre, ejemplo_url: s.ejemplo_url, activo: !!s.activo, destacado: !!s.destacado,
    insignia: s.insignia, estilo: s.estilo, orden: s.orden, deleted_at: s.deleted_at, updated_at: s.updated_at,
  };
}
export async function publicServices(env) {
  const { results } = await env.DB.prepare('SELECT * FROM services WHERE activo = 1 AND deleted_at IS NULL ORDER BY orden, nombre').all();
  const hoy = hoyLima();
  return results.map((s) => { const o = serviceOut(s, hoy); delete o.deleted_at; delete o.updated_at; return o; });
}
function serviceFields(b, partial) {
  const o = {};
  const has = (k) => !partial || k in b;
  if (has('nombre')) { o.nombre = clean(b.nombre, 80); if (!o.nombre) throw new VErr('Escribe el nombre del servicio'); }
  if (has('tipo')) o.tipo = b.tipo === 'complementario' ? 'complementario' : 'paquete';
  for (const [k, n] of [['categoria', 60], ['tag', 40], ['lema', 140], ['descripcion', 600], ['para', 400], ['plazo', 80], ['wa_message', 500], ['insignia', 24], ['ejemplo_nombre', 80]]) {
    if (has(k)) o[k] = clean(b[k], n) || null;
  }
  for (const k of ['bullets', 'incluye', 'beneficios', 'alcance_si', 'alcance_no']) if (has(k)) o[k] = JSON.stringify(arr(b[k], k === 'bullets' ? 4 : 12));
  if (has('desde')) o.desde = b.desde ? 1 : 0;
  if (has('precio')) o.precio_cents = cents(b.precio, true);
  if (has('promo_tipo')) o.promo_tipo = ['porc', 'monto', 'precio'].includes(b.promo_tipo) ? b.promo_tipo : null;
  if (has('promo_valor')) { const v = Number(String(b.promo_valor || '').replace(',', '.')); o.promo_valor = isFinite(v) && v > 0 ? v : null; }
  if (has('promo_inicio')) o.promo_inicio = fecha(b.promo_inicio);
  if (has('promo_fin')) o.promo_fin = fecha(b.promo_fin);
  if (o.promo_inicio && o.promo_fin && o.promo_fin < o.promo_inicio) throw new VErr('La promoción termina antes de empezar');
  if (o.promo_tipo === 'porc' && o.promo_valor > 100) throw new VErr('El descuento no puede ser mayor a 100%');
  if (has('activo')) o.activo = b.activo ? 1 : 0;
  if (has('destacado')) o.destacado = b.destacado ? 1 : 0;
  if (has('estilo')) o.estilo = b.estilo === 'oscuro' ? 'oscuro' : 'normal';
  if (has('ejemplo_url')) {
    const u = clean(b.ejemplo_url, 300);
    if (u && !/^https:\/\/[^\s]+$/i.test(u)) throw new VErr('El enlace de ejemplo debe empezar con https://');
    o.ejemplo_url = u || null;
  }
  return o;
}
function slugify(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'servicio';
}
function sniffImg(buf) {
  const b = new Uint8Array(buf.slice(0, 12));
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) return ['image/webp', 'webp'];
  if (b[0] === 0xff && b[1] === 0xd8) return ['image/jpeg', 'jpg'];
  if (b[0] === 0x89 && b[1] === 0x50) return ['image/png', 'png'];
  return null;
}

/* ---------------- cotizaciones ---------------- */
function quoteTotals(items, tipo, valor) {
  const subtotal = items.reduce((a, i) => a + Math.round(i.cantidad * i.precio_cents), 0);
  let desc = 0;
  if (tipo === 'porc') desc = Math.round(subtotal * Math.min(100, Math.max(0, valor)) / 100);
  if (tipo === 'monto') desc = Math.min(subtotal, Math.round(Math.max(0, valor) * 100));
  return { subtotal, desc, total: subtotal - desc };
}
async function nextNumero(env) {
  const y = hoyLima().slice(0, 4);
  const r = await env.DB.prepare("SELECT numero FROM quotes WHERE numero LIKE ? ORDER BY numero DESC LIMIT 1").bind('COT-' + y + '-%').first();
  const n = r ? parseInt(r.numero.split('-')[2], 10) + 1 : 1;
  return 'COT-' + y + '-' + String(n).padStart(4, '0');
}
function quoteFields(b) {
  const o = {};
  if ('fecha' in b) o.fecha = fecha(b.fecha, true);
  if ('validez_dias' in b) o.validez_dias = Math.max(1, Math.min(180, parseInt(b.validez_dias, 10) || 15));
  if ('estado' in b) o.estado = ESTADOS_COT.includes(b.estado) ? b.estado : 'borrador';
  if ('descuento_tipo' in b) o.descuento_tipo = ['porc', 'monto'].includes(b.descuento_tipo) ? b.descuento_tipo : null;
  if ('descuento_valor' in b) { const v = Number(String(b.descuento_valor || '0').replace(',', '.')); o.descuento_valor = isFinite(v) && v > 0 ? v : 0; }
  if ('notas' in b) o.notas = clean(b.notas, 1500) || null;
  if ('condiciones' in b) o.condiciones = clean(b.condiciones, 3000) || null;
  if ('project_id' in b) o.project_id = ID.test(b.project_id || '') ? b.project_id : null;
  return o;
}
function itemsFrom(b) {
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 40).map((x, i) => {
    const descripcion = clean(x.descripcion, 300);
    if (!descripcion) return null;
    const cantidad = Math.max(0.01, Math.min(9999, Number(String(x.cantidad || 1).replace(',', '.')) || 1));
    return { descripcion, servicio: validSlug(x.servicio) ? x.servicio : null, cantidad, precio_cents: cents(x.precio), orden: i + 1 };
  }).filter(Boolean);
  if (!items.length) throw new VErr('Agrega al menos un ítem a la cotización');
  return items;
}

/* ---------------- analítica ---------------- */
function periodKey(d, group) {
  if (group === 'year') return d.slice(0, 4);
  if (group === 'month') return d.slice(0, 7);
  if (group === 'week') {
    const dt = new Date(d + 'T00:00:00Z');
    const day = (dt.getUTCDay() + 6) % 7; // lunes = 0
    return new Date(dt.getTime() - day * 86400e3).toISOString().slice(0, 10);
  }
  return d;
}
async function metrics(env, from, to) {
  const [ing, gas, nuevos, recurr, cot, ent, pend, vencidas, sv, durs] = await Promise.all([
    env.DB.prepare('SELECT COALESCE(SUM(monto_cents),0) s, COUNT(*) n FROM payments WHERE deleted_at IS NULL AND fecha BETWEEN ? AND ?').bind(from, to).first(),
    env.DB.prepare('SELECT COALESCE(SUM(monto_cents),0) s FROM expenses WHERE deleted_at IS NULL AND fecha BETWEEN ? AND ?').bind(from, to).first(),
    env.DB.prepare(`SELECT COUNT(*) n FROM clients WHERE deleted_at IS NULL AND date(created_at, '-5 hours') BETWEEN ? AND ?`).bind(from, to).first(),
    env.DB.prepare(`SELECT COUNT(*) n FROM (SELECT client_id FROM projects WHERE deleted_at IS NULL AND estado != 'cancelado' GROUP BY client_id HAVING COUNT(*) > 1
      AND MAX(date(created_at, '-5 hours')) BETWEEN ? AND ?)`).bind(from, to).first(),
    env.DB.prepare(`SELECT estado, COUNT(*) n, COALESCE(SUM(total_cents),0) s FROM quotes WHERE deleted_at IS NULL AND fecha BETWEEN ? AND ? GROUP BY estado`).bind(from, to).all(),
    env.DB.prepare(`SELECT COUNT(*) n FROM projects WHERE deleted_at IS NULL AND entregado_at BETWEEN ? AND ?`).bind(from, to).first(),
    env.DB.prepare(`SELECT COUNT(*) n FROM projects WHERE deleted_at IS NULL AND estado IN ('vendido','en_desarrollo','en_validacion')`).first(),
    env.DB.prepare(`SELECT COUNT(*) n FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.hecho=0 AND t.fecha_limite < ? AND p.deleted_at IS NULL`).bind(hoyLima()).first(),
    env.DB.prepare(`SELECT COALESCE(p.servicio,'otro') servicio, COUNT(DISTINCT p.id) ventas, COALESCE(SUM(p.contratado_cents),0) contratado FROM projects p
      WHERE p.deleted_at IS NULL AND p.estado NOT IN ('cotizado','cancelado') AND date(p.created_at, '-5 hours') BETWEEN ? AND ? GROUP BY p.servicio ORDER BY ventas DESC, contratado DESC`).bind(from, to).all(),
    env.DB.prepare(`SELECT fecha_inicio, entregado_at FROM projects WHERE deleted_at IS NULL AND entregado_at BETWEEN ? AND ? AND fecha_inicio IS NOT NULL`).bind(from, to).all(),
  ]);
  const c = {}; cot.results.forEach((r) => { c[r.estado] = r; });
  const cerradas = (c.aceptada?.n || 0) + (c.rechazada?.n || 0);
  const emitidas = cerradas + (c.enviada?.n || 0);
  const dias = durs.results.map((r) => Math.max(0, (new Date(r.entregado_at) - new Date(r.fecha_inicio)) / 86400e3));
  return {
    ingresos_cents: ing.s, pagos: ing.n, gastos_cents: gas.s, utilidad_cents: ing.s - gas.s,
    clientes_nuevos: nuevos.n, clientes_recurrentes: recurr.n,
    cotizaciones_emitidas: emitidas, cotizaciones_aceptadas: c.aceptada?.n || 0,
    conversion: emitidas ? Math.round(((c.aceptada?.n || 0) / emitidas) * 1000) / 10 : null,
    vendido_cents: c.aceptada?.s || 0,
    proyectos_entregados: ent.n, proyectos_pendientes: pend.n, tareas_vencidas: vencidas.n,
    tiempo_entrega_dias: dias.length ? Math.round((dias.reduce((a, b) => a + b, 0) / dias.length) * 10) / 10 : null,
    servicios: sv.results,
  };
}

/* ---------------- calendario ---------------- */
async function calendar(env, from, to) {
  const [ev, ent, mant, tk, seg, cot, cobros] = await Promise.all([
    env.DB.prepare(`SELECT e.*, COALESCE(c.negocio, c.nombres) cliente FROM events e LEFT JOIN clients c ON c.id = e.client_id WHERE e.fecha BETWEEN ? AND ? ORDER BY e.fecha, e.hora`).bind(from, to).all(),
    env.DB.prepare(`SELECT p.id, p.nombre, p.fecha_entrega fecha, p.client_id, p.estado, COALESCE(c.negocio,c.nombres) cliente FROM projects p JOIN clients c ON c.id=p.client_id
      WHERE p.deleted_at IS NULL AND c.deleted_at IS NULL AND p.fecha_entrega BETWEEN ? AND ?`).bind(from, to).all(),
    env.DB.prepare(`SELECT p.id, p.nombre, p.mant_hasta fecha, p.client_id, COALESCE(c.negocio,c.nombres) cliente FROM projects p JOIN clients c ON c.id=p.client_id
      WHERE p.deleted_at IS NULL AND c.deleted_at IS NULL AND p.mant_hasta BETWEEN ? AND ?`).bind(from, to).all(),
    env.DB.prepare(`SELECT t.id, t.titulo nombre, t.fecha_limite fecha, t.hecho, p.client_id, p.id project_id, COALESCE(c.negocio,c.nombres) cliente FROM tasks t JOIN projects p ON p.id=t.project_id JOIN clients c ON c.id=p.client_id
      WHERE p.deleted_at IS NULL AND c.deleted_at IS NULL AND t.fecha_limite BETWEEN ? AND ?`).bind(from, to).all(),
    env.DB.prepare(`SELECT id client_id, COALESCE(negocio,nombres) cliente, proximo_seguimiento fecha FROM clients WHERE deleted_at IS NULL AND proximo_seguimiento BETWEEN ? AND ?`).bind(from, to).all(),
    env.DB.prepare(`SELECT q.id, q.numero, q.client_id, date(q.fecha, '+' || q.validez_dias || ' days') fecha, COALESCE(c.negocio,c.nombres) cliente FROM quotes q JOIN clients c ON c.id=q.client_id
      WHERE q.deleted_at IS NULL AND q.estado IN ('borrador','enviada') AND date(q.fecha, '+' || q.validez_dias || ' days') BETWEEN ? AND ?`).bind(from, to).all(),
    env.DB.prepare(`SELECT p.id, p.nombre, p.client_id, p.fecha_entrega fecha, (p.contratado_cents - p.pagado_cents) saldo, COALESCE(c.negocio,c.nombres) cliente FROM projects p JOIN clients c ON c.id=p.client_id
      WHERE p.deleted_at IS NULL AND c.deleted_at IS NULL AND p.estado != 'cancelado' AND p.contratado_cents > p.pagado_cents AND p.fecha_entrega BETWEEN ? AND ?`).bind(from, to).all(),
  ]);
  const items = [];
  ev.results.forEach((e) => items.push({ id: e.id, origen: 'evento', tipo: e.tipo, fecha: e.fecha, hora: e.hora, titulo: e.titulo, cliente: e.cliente, client_id: e.client_id, nota: e.nota, hecho: !!e.hecho }));
  ent.results.forEach((p) => items.push({ origen: 'proyecto', tipo: 'entrega', fecha: p.fecha, titulo: 'Entrega: ' + p.nombre, cliente: p.cliente, client_id: p.client_id, project_id: p.id, hecho: ['entregado', 'mantenimiento'].includes(p.estado) }));
  mant.results.forEach((p) => items.push({ origen: 'proyecto', tipo: 'mantenimiento', fecha: p.fecha, titulo: 'Vence mantenimiento: ' + p.nombre, cliente: p.cliente, client_id: p.client_id, project_id: p.id }));
  tk.results.forEach((t) => items.push({ origen: 'tarea', tipo: 'tarea', fecha: t.fecha, titulo: t.nombre, cliente: t.cliente, client_id: t.client_id, project_id: t.project_id, hecho: !!t.hecho }));
  seg.results.forEach((s) => items.push({ origen: 'cliente', tipo: 'seguimiento', fecha: s.fecha, titulo: 'Seguimiento comercial', cliente: s.cliente, client_id: s.client_id }));
  cot.results.forEach((q) => items.push({ origen: 'cotizacion', tipo: 'cotizacion', fecha: q.fecha, titulo: 'Vence ' + q.numero, cliente: q.cliente, client_id: q.client_id, quote_id: q.id }));
  cobros.results.forEach((p) => items.push({ origen: 'cobro', tipo: 'cobro', fecha: p.fecha, titulo: 'Cobrar saldo: ' + p.nombre, cliente: p.cliente, client_id: p.client_id, project_id: p.id, saldo_cents: p.saldo }));
  items.sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
  return items;
}

/* ---------------- rutas ---------------- */
export async function bizRoutes(req, env, path, method) {
  let m;

  /* ===== Configuración ===== */
  if (path === '/settings' && method === 'GET') return json({ settings: await settings(env) });
  if (path === '/settings' && method === 'PUT') {
    const b = await body(req);
    const stmts = SETTINGS.filter((k) => k in b).map((k) => env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind(k, clean(b[k], k === 'condiciones' || k === 'cuentas_pago' ? 3000 : 200)));
    if (stmts.length) await env.DB.batch(stmts);
    await audit(env, req, 'configuracion', 'Datos de la empresa actualizados');
    return json({ ok: true });
  }
  if (path === '/backup' && method === 'GET') {
    const tables = ['clients', 'projects', 'tasks', 'comments', 'files', 'quotes', 'quote_items', 'payments', 'expenses', 'events', 'services', 'banners', 'wa_templates', 'communications', 'settings', 'audit_log'];
    const out = { generado: nowIso(), nota: 'Copia de seguridad de Brevant Consulting. Los archivos adjuntos e imágenes subidas se guardan aparte.' };
    for (const t of tables) out[t] = (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results;
    await audit(env, req, 'copia_seguridad', 'Copia de seguridad descargada');
    return new Response(JSON.stringify(out, null, 1), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="brevant-respaldo-${hoyLima()}.json"`, 'Cache-Control': 'no-store', ...SEC_HEADERS } });
  }

  /* ===== Servicios ===== */
  if (path === '/services' && method === 'GET') {
    const trash = new URL(req.url).searchParams.get('trash') === '1';
    const { results } = await env.DB.prepare(`SELECT * FROM services WHERE ${trash ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL'} ORDER BY orden, nombre`).all();
    const hoy = hoyLima();
    return json({ services: results.map((s) => serviceOut(s, hoy)) });
  }
  if (path === '/services' && method === 'POST') return guard(async () => {
    const b = await body(req);
    const f = serviceFields(b, false);
    let slug = slugify(b.slug || f.nombre), n = 1;
    while (await env.DB.prepare('SELECT 1 FROM services WHERE slug = ?').bind(slug).first()) slug = slugify(f.nombre) + '-' + (++n);
    const mx = await env.DB.prepare('SELECT COALESCE(MAX(orden),0) m FROM services').first();
    const ts = nowIso();
    const row = { ...f, slug, imagenes: '[]', orden: mx.m + 1, created_at: ts, updated_at: ts };
    if (!row.wa_message) row.wa_message = 'Hola, estoy interesado en el servicio ' + f.nombre + '. Me gustaría recibir más información.';
    const keys = Object.keys(row);
    await env.DB.prepare(`INSERT INTO services (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).bind(...keys.map((k) => row[k])).run();
    await audit(env, req, 'servicio_creado', `«${f.nombre}»`);
    return json({ slug });
  });
  if (path === '/services/reorder' && method === 'POST') {
    const b = await body(req);
    const slugs = (Array.isArray(b.slugs) ? b.slugs : []).filter(validSlug).slice(0, 200);
    await env.DB.batch(slugs.map((s, i) => env.DB.prepare('UPDATE services SET orden = ?, updated_at = ? WHERE slug = ?').bind(i + 1, nowIso(), s)));
    await audit(env, req, 'servicio_orden', 'Orden del catálogo actualizado');
    return json({ ok: true });
  }
  if (path === '/services/bulk' && method === 'POST') {
    const b = await body(req);
    const slugs = (Array.isArray(b.slugs) ? b.slugs : []).filter(validSlug).slice(0, 200);
    if (!slugs.length) return err('Selecciona al menos un servicio');
    const ph = slugs.map(() => '?').join(','); const ts = nowIso();
    const sets = { activate: 'activo = 1', deactivate: 'activo = 0', feature: 'destacado = 1', unfeature: 'destacado = 0', delete: 'deleted_at = ?, activo = 0', restore: 'deleted_at = NULL' };
    if (b.action === 'purge') await env.DB.prepare(`DELETE FROM services WHERE deleted_at IS NOT NULL AND slug IN (${ph})`).bind(...slugs).run();
    else if (sets[b.action]) {
      const extra = b.action === 'delete' ? [ts] : [];
      await env.DB.prepare(`UPDATE services SET ${sets[b.action]}, updated_at = ? WHERE slug IN (${ph})`).bind(...extra, ts, ...slugs).run();
    } else return err('Acción no válida');
    await audit(env, req, 'servicio_' + b.action, slugs.length + ' servicio(s)');
    return json({ ok: true });
  }
  if ((m = /^\/services\/([a-z0-9-]{2,60})\/images$/.exec(path)) && method === 'POST') return guard(async () => {
    const s = await env.DB.prepare('SELECT slug, nombre, imagenes FROM services WHERE slug = ?').bind(m[1]).first();
    if (!s) return err('Servicio no encontrado', 404);
    const form = await req.formData();
    const files = form.getAll('files').filter((f) => f && typeof f === 'object').slice(0, 12);
    const imgs = pj(s.imagenes, []);
    for (const f of files) {
      if (f.size > 3 * 1024 * 1024) throw new VErr(`«${f.name}» supera los 3 MB`);
      const buf = await f.arrayBuffer();
      const t = sniffImg(buf);
      if (!t) throw new VErr(`«${f.name}»: usa WebP, JPG o PNG`);
      const key = uuid() + '.' + t[1];
      await env.MEDIA.put('img:' + key, buf, { metadata: { type: t[0] } });
      imgs.push('/api/media/' + key);
    }
    await env.DB.prepare('UPDATE services SET imagenes = ?, updated_at = ? WHERE slug = ?').bind(JSON.stringify(imgs.slice(0, 20)), nowIso(), s.slug).run();
    await audit(env, req, 'servicio_imagenes', `${files.length} imagen(es) en «${s.nombre}»`);
    return json({ imagenes: imgs });
  });
  if ((m = /^\/services\/([a-z0-9-]{2,60})$/.exec(path))) {
    const s = await env.DB.prepare('SELECT * FROM services WHERE slug = ?').bind(m[1]).first();
    if (!s) return err('Servicio no encontrado', 404);
    if (method === 'GET') return json({ service: serviceOut(s, hoyLima()) });
    if (method === 'PATCH') return guard(async () => {
      const b = await body(req);
      const f = serviceFields(b, true);
      if ('imagenes' in b) {
        const keep = (Array.isArray(b.imagenes) ? b.imagenes : []).filter((u) => typeof u === 'string' && /^\/(api\/media\/[a-f0-9-]{36}\.(webp|jpg|png)|img\/[a-z0-9/_-]+\.(webp|jpg|png))$/.test(u)).slice(0, 20);
        const removed = pj(s.imagenes, []).filter((u) => !keep.includes(u));
        for (const u of removed) { const k = /^\/api\/media\/(.+)$/.exec(u); if (k) await env.MEDIA.delete('img:' + k[1]); }
        f.imagenes = JSON.stringify(keep);
      }
      const keys = Object.keys(f);
      if (keys.length) await env.DB.prepare(`UPDATE services SET ${keys.map((k) => k + ' = ?').join(', ')}, updated_at = ? WHERE slug = ?`).bind(...keys.map((k) => f[k]), nowIso(), s.slug).run();
      await audit(env, req, 'servicio_editado', `«${f.nombre || s.nombre}»`);
      return json({ ok: true });
    });
  }

  /* ===== Cotizaciones ===== */
  if (path === '/quotes' && method === 'GET') {
    const trash = new URL(req.url).searchParams.get('trash') === '1';
    const { results } = await env.DB.prepare(`SELECT q.*, COALESCE(c.negocio, c.nombres) cliente, c.celular, date(q.fecha, '+' || q.validez_dias || ' days') vence,
      (SELECT GROUP_CONCAT(descripcion, ' · ') FROM quote_items i WHERE i.quote_id = q.id) resumen
      FROM quotes q JOIN clients c ON c.id = q.client_id WHERE ${trash ? 'q.deleted_at IS NOT NULL' : 'q.deleted_at IS NULL'} ORDER BY q.fecha DESC, q.numero DESC LIMIT 1000`).all();
    return json({ quotes: results, hoy: hoyLima() });
  }
  if (path === '/quotes' && method === 'POST') return guard(async () => {
    const b = await body(req);
    if (!ID.test(b.client_id || '')) throw new VErr('Elige un cliente');
    const c = await env.DB.prepare('SELECT id FROM clients WHERE id = ? AND deleted_at IS NULL').bind(b.client_id).first();
    if (!c) throw new VErr('Cliente no encontrado');
    const st = await settings(env);
    const f = quoteFields({ fecha: hoyLima(), validez_dias: st.validez_dias || 15, condiciones: st.condiciones || '', ...b });
    const items = itemsFrom(b);
    const t = quoteTotals(items, f.descuento_tipo, f.descuento_valor || 0);
    const id = uuid(); const ts = nowIso(); const numero = await nextNumero(env);
    const row = { ...f, id, numero, client_id: c.id, subtotal_cents: t.subtotal, descuento_cents: t.desc, total_cents: t.total, created_at: ts, updated_at: ts };
    const keys = Object.keys(row);
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO quotes (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).bind(...keys.map((k) => row[k])),
      ...items.map((i) => env.DB.prepare('INSERT INTO quote_items (id, quote_id, servicio, descripcion, cantidad, precio_cents, orden) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(uuid(), id, i.servicio, i.descripcion, i.cantidad, i.precio_cents, i.orden)),
      env.DB.prepare("UPDATE clients SET estado = 'cotizado', updated_at = ? WHERE id = ? AND estado IN ('nuevo','negociacion')").bind(ts, c.id),
    ]);
    await audit(env, req, 'cotizacion_creada', `${numero} por ${(t.total / 100).toFixed(2)}`);
    return json({ id, numero });
  });
  if (path === '/quotes/bulk' && method === 'POST') {
    const b = await body(req);
    const ids = (Array.isArray(b.ids) ? b.ids : []).filter((x) => ID.test(x)).slice(0, 200);
    if (!ids.length) return err('Selecciona al menos una cotización');
    const ph = ids.map(() => '?').join(','); const ts = nowIso();
    if (b.action === 'delete') await env.DB.prepare(`UPDATE quotes SET deleted_at = ?, updated_at = ? WHERE id IN (${ph})`).bind(ts, ts, ...ids).run();
    else if (b.action === 'restore') await env.DB.prepare(`UPDATE quotes SET deleted_at = NULL, updated_at = ? WHERE id IN (${ph})`).bind(ts, ...ids).run();
    else if (b.action === 'purge') await env.DB.batch([
      env.DB.prepare(`DELETE FROM quote_items WHERE quote_id IN (SELECT id FROM quotes WHERE deleted_at IS NOT NULL AND id IN (${ph}))`).bind(...ids),
      env.DB.prepare(`DELETE FROM quotes WHERE deleted_at IS NOT NULL AND id IN (${ph})`).bind(...ids),
    ]);
    else return err('Acción no válida');
    await audit(env, req, 'cotizacion_' + b.action, ids.length + ' cotización(es)');
    return json({ ok: true });
  }
  if ((m = /^\/quotes\/([a-f0-9-]{36})(\/convert|\/duplicate)?$/.exec(path))) {
    const q = await env.DB.prepare('SELECT * FROM quotes WHERE id = ?').bind(m[1]).first();
    if (!q) return err('Cotización no encontrada', 404);
    const sub = m[2];
    if (!sub && method === 'GET') {
      const [items, c, st] = await Promise.all([
        env.DB.prepare('SELECT * FROM quote_items WHERE quote_id = ? ORDER BY orden').bind(q.id).all(),
        env.DB.prepare('SELECT * FROM clients WHERE id = ?').bind(q.client_id).first(),
        settings(env),
      ]);
      return json({ quote: { ...q, vence: addDays(q.fecha, q.validez_dias) }, items: items.results, client: c, settings: st });
    }
    if (!sub && method === 'PATCH') return guard(async () => {
      const b = await body(req);
      const f = quoteFields(b);
      const stmts = [];
      let items = null;
      if ('items' in b) {
        items = itemsFrom(b);
        stmts.push(env.DB.prepare('DELETE FROM quote_items WHERE quote_id = ?').bind(q.id));
        items.forEach((i) => stmts.push(env.DB.prepare('INSERT INTO quote_items (id, quote_id, servicio, descripcion, cantidad, precio_cents, orden) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(uuid(), q.id, i.servicio, i.descripcion, i.cantidad, i.precio_cents, i.orden)));
      } else {
        items = (await env.DB.prepare('SELECT * FROM quote_items WHERE quote_id = ?').bind(q.id).all()).results;
      }
      const t = quoteTotals(items, 'descuento_tipo' in f ? f.descuento_tipo : q.descuento_tipo, 'descuento_valor' in f ? f.descuento_valor : q.descuento_valor);
      Object.assign(f, { subtotal_cents: t.subtotal, descuento_cents: t.desc, total_cents: t.total });
      const keys = Object.keys(f);
      stmts.push(env.DB.prepare(`UPDATE quotes SET ${keys.map((k) => k + ' = ?').join(', ')}, updated_at = ? WHERE id = ?`).bind(...keys.map((k) => f[k]), nowIso(), q.id));
      await env.DB.batch(stmts);
      await audit(env, req, 'cotizacion_editada', `${q.numero}` + (f.estado && f.estado !== q.estado ? ` → ${f.estado}` : ''));
      return json({ ok: true });
    });
    if (sub === '/duplicate' && method === 'POST') {
      const items = (await env.DB.prepare('SELECT * FROM quote_items WHERE quote_id = ?').bind(q.id).all()).results;
      const id = uuid(); const ts = nowIso(); const numero = await nextNumero(env);
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO quotes (id, numero, client_id, fecha, validez_dias, estado, descuento_tipo, descuento_valor, subtotal_cents, descuento_cents, total_cents, notas, condiciones, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, 'borrador', ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(id, numero, q.client_id, hoyLima(), q.validez_dias, q.descuento_tipo, q.descuento_valor, q.subtotal_cents, q.descuento_cents, q.total_cents, q.notas, q.condiciones, ts, ts),
        ...items.map((i) => env.DB.prepare('INSERT INTO quote_items (id, quote_id, servicio, descripcion, cantidad, precio_cents, orden) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(uuid(), id, i.servicio, i.descripcion, i.cantidad, i.precio_cents, i.orden)),
      ]);
      await audit(env, req, 'cotizacion_duplicada', `${q.numero} → ${numero}`);
      return json({ id, numero });
    }
    if (sub === '/convert' && method === 'POST') {
      // Cotización aceptada → venta: crea el proyecto con el importe y la lista de tareas
      if (q.project_id) {
        await env.DB.batch([
          env.DB.prepare("UPDATE quotes SET estado = 'aceptada', updated_at = ? WHERE id = ?").bind(nowIso(), q.id),
          env.DB.prepare("UPDATE projects SET contratado_cents = ?, cotizado_cents = MAX(cotizado_cents, ?), estado = CASE WHEN estado IN ('cotizado') THEN 'vendido' ELSE estado END, updated_at = ? WHERE id = ?").bind(q.total_cents, q.total_cents, nowIso(), q.project_id),
        ]);
        return json({ project_id: q.project_id });
      }
      const items = (await env.DB.prepare('SELECT * FROM quote_items WHERE quote_id = ? ORDER BY orden').bind(q.id).all()).results;
      const main = items.find((i) => i.servicio) || items[0];
      const svc = main.servicio ? await env.DB.prepare('SELECT nombre FROM services WHERE slug = ?').bind(main.servicio).first() : null;
      const pid = uuid(); const ts = nowIso();
      const nombre = (svc && svc.nombre) || main.descripcion.slice(0, 120);
      const PLANT = {
        web: ['Recopilación de requisitos', 'Recepción de logotipo e imágenes', 'Diseño de la página web', 'Configuración de WhatsApp', 'Validación con el cliente', 'Capacitación mediante Google Meet', 'Entrega final'],
        sis: ['Evaluación de requerimientos', 'Confirmación del alcance y pago inicial', 'Recopilación de información y recursos', 'Diseño y desarrollo', 'Migración de datos', 'Validación con el cliente', 'Entrega formal e implementación', 'Capacitación personalizada', 'Periodo de ajustes (5 días)', 'Cierre del proyecto'],
      };
      const tareas = ['emprendedor-digital', 'catalogo-digital', 'tienda-digital-pro'].includes(main.servicio) || !main.servicio ? PLANT.web : (main.servicio === 'consultoria-1a1' ? ['Agendar la sesión', 'Realizar la consultoría', 'Enviar resumen y próximos pasos'] : PLANT.sis);
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO projects (id, client_id, nombre, servicio, estado, cotizado_cents, contratado_cents, fecha_inicio, created_at, updated_at) VALUES (?, ?, ?, ?, 'vendido', ?, ?, ?, ?, ?)`)
          .bind(pid, q.client_id, nombre, main.servicio, q.total_cents, q.total_cents, hoyLima(), ts, ts),
        ...tareas.map((t, i) => env.DB.prepare('INSERT INTO tasks (id, project_id, titulo, prioridad, responsable, orden, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(uuid(), pid, t, 'media', 'Jhanio', i + 1, ts, ts)),
        env.DB.prepare("UPDATE quotes SET estado = 'aceptada', project_id = ?, updated_at = ? WHERE id = ?").bind(pid, ts, q.id),
        env.DB.prepare("UPDATE clients SET estado = 'vendido', updated_at = ? WHERE id = ?").bind(ts, q.client_id),
      ]);
      await audit(env, req, 'venta_confirmada', `${q.numero} aceptada → proyecto «${nombre}»`);
      return json({ project_id: pid });
    }
  }

  /* ===== Ventas: pagos y gastos ===== */
  if (path === '/sales' && method === 'GET') {
    const [pays, exps, deudas, rent] = await Promise.all([
      env.DB.prepare(`SELECT pa.*, COALESCE(c.negocio, c.nombres) cliente, p.nombre proyecto, f.nombre comprobante FROM payments pa JOIN clients c ON c.id = pa.client_id
        LEFT JOIN projects p ON p.id = pa.project_id LEFT JOIN files f ON f.id = pa.file_id WHERE pa.deleted_at IS NULL ORDER BY pa.fecha DESC, pa.created_at DESC LIMIT 500`).all(),
      env.DB.prepare(`SELECT e.*, p.nombre proyecto FROM expenses e LEFT JOIN projects p ON p.id = e.project_id WHERE e.deleted_at IS NULL ORDER BY e.fecha DESC LIMIT 500`).all(),
      env.DB.prepare(`SELECT p.id, p.nombre, p.client_id, p.contratado_cents, p.pagado_cents, (p.contratado_cents - p.pagado_cents) saldo_cents, p.fecha_entrega, p.estado,
        COALESCE(c.negocio, c.nombres) cliente, c.celular FROM projects p JOIN clients c ON c.id = p.client_id
        WHERE p.deleted_at IS NULL AND c.deleted_at IS NULL AND p.estado != 'cancelado' AND p.contratado_cents > p.pagado_cents ORDER BY p.fecha_entrega`).all(),
      env.DB.prepare(`SELECT COALESCE(p.servicio, 'otro') servicio, COUNT(DISTINCT p.id) proyectos,
        COALESCE(SUM(p.pagado_cents),0) ingresos,
        COALESCE((SELECT SUM(e.monto_cents) FROM expenses e JOIN projects p2 ON p2.id = e.project_id WHERE e.deleted_at IS NULL AND COALESCE(p2.servicio,'otro') = COALESCE(p.servicio,'otro')),0) gastos
        FROM projects p WHERE p.deleted_at IS NULL AND p.estado != 'cancelado' GROUP BY COALESCE(p.servicio,'otro') ORDER BY ingresos DESC`).all(),
    ]);
    return json({ payments: pays.results, expenses: exps.results, deudas: deudas.results, rentabilidad: rent.results, hoy: hoyLima() });
  }
  if (path === '/payments' && method === 'POST') return guard(async () => {
    const form = await req.formData();
    const g = (k) => form.get(k);
    const cid = String(g('client_id') || '');
    if (!ID.test(cid)) throw new VErr('Elige un cliente');
    const pidRaw = String(g('project_id') || ''); const pid = ID.test(pidRaw) ? pidRaw : null;
    if (pid) { const p = await env.DB.prepare('SELECT client_id FROM projects WHERE id = ?').bind(pid).first(); if (!p || p.client_id !== cid) throw new VErr('El proyecto no corresponde al cliente'); }
    const monto = cents(g('monto'));
    if (!monto) throw new VErr('Indica el monto pagado');
    const metodo = METODOS.includes(g('metodo')) ? g('metodo') : 'otro';
    const concepto = CONCEPTOS.includes(g('concepto')) ? g('concepto') : 'pago';
    const f = fecha(String(g('fecha') || ''), true);
    let fileId = null;
    const file = g('comprobante');
    if (file && typeof file === 'object' && file.size) {
      if (file.size > 10 * 1024 * 1024) throw new VErr('El comprobante supera los 10 MB');
      const buf = await file.arrayBuffer();
      const b = new Uint8Array(buf.slice(0, 4));
      const tipo = b[0] === 0x25 && b[1] === 0x50 ? 'application/pdf' : (sniffImg(buf) || [])[0];
      if (!tipo) throw new VErr('El comprobante debe ser PDF o imagen');
      fileId = uuid();
      const nombre = clean(file.name, 140).replace(/[\\/:*?"<>|]/g, '_') || 'comprobante';
      await env.MEDIA.put('file:' + fileId, buf, { metadata: { tipo, nombre } });
      await env.DB.prepare('INSERT INTO files (id, client_id, project_id, nombre, tipo, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(fileId, cid, pid, 'Comprobante ' + nombre, tipo, file.size, nowIso()).run();
    }
    const id = uuid();
    await env.DB.prepare('INSERT INTO payments (id, client_id, project_id, fecha, monto_cents, metodo, concepto, nota, file_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, cid, pid, f, monto, metodo, concepto, clean(g('nota'), 300) || null, fileId, nowIso()).run();
    await recomputeProject(env, pid);
    await audit(env, req, 'pago_registrado', `${(monto / 100).toFixed(2)} por ${metodo}`);
    return json({ id });
  });
  if ((m = /^\/payments\/([a-f0-9-]{36})$/.exec(path)) && method === 'DELETE') {
    const p = await env.DB.prepare('SELECT * FROM payments WHERE id = ?').bind(m[1]).first();
    if (!p) return err('Pago no encontrado', 404);
    await env.DB.prepare('UPDATE payments SET deleted_at = ? WHERE id = ?').bind(nowIso(), p.id).run();
    await recomputeProject(env, p.project_id);
    await audit(env, req, 'pago_anulado', `${(p.monto_cents / 100).toFixed(2)} del ${p.fecha}`);
    return json({ ok: true });
  }
  if (path === '/expenses' && method === 'POST') return guard(async () => {
    const b = await body(req);
    const monto = cents(b.monto);
    if (!monto) throw new VErr('Indica el monto del gasto');
    const pid = ID.test(b.project_id || '') ? b.project_id : null;
    const id = uuid();
    await env.DB.prepare('INSERT INTO expenses (id, project_id, fecha, monto_cents, categoria, descripcion, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(id, pid, fecha(b.fecha, true), monto, CATEGORIAS_GASTO.includes(b.categoria) ? b.categoria : 'otros', clean(b.descripcion, 300) || null, nowIso()).run();
    await audit(env, req, 'gasto_registrado', `${(monto / 100).toFixed(2)} (${b.categoria || 'otros'})`);
    return json({ id });
  });
  if ((m = /^\/expenses\/([a-f0-9-]{36})$/.exec(path)) && method === 'DELETE') {
    await env.DB.prepare('UPDATE expenses SET deleted_at = ? WHERE id = ?').bind(nowIso(), m[1]).run();
    await audit(env, req, 'gasto_anulado', 'Gasto anulado');
    return json({ ok: true });
  }

  /* ===== Calendario ===== */
  if (path === '/calendar' && method === 'GET') {
    const u = new URL(req.url);
    const from = fecha(u.searchParams.get('from')) || hoyLima().slice(0, 8) + '01';
    const to = fecha(u.searchParams.get('to')) || addDays(from, 41);
    return json({ items: await calendar(env, from, to), hoy: hoyLima() });
  }
  if (path === '/events' && method === 'POST') return guard(async () => {
    const b = await body(req);
    const titulo = clean(b.titulo, 140); if (!titulo) throw new VErr('Escribe el título');
    const hora = /^\d{2}:\d{2}$/.test(b.hora || '') ? b.hora : null;
    const id = uuid(); const ts = nowIso();
    await env.DB.prepare('INSERT INTO events (id, titulo, tipo, fecha, hora, client_id, project_id, nota, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, titulo, TIPOS_EVENTO.includes(b.tipo) ? b.tipo : 'otro', fecha(b.fecha, true), hora, ID.test(b.client_id || '') ? b.client_id : null, ID.test(b.project_id || '') ? b.project_id : null, clean(b.nota, 500) || null, ts, ts).run();
    await audit(env, req, 'evento_creado', `«${titulo}» el ${b.fecha}`);
    return json({ id });
  });
  if ((m = /^\/events\/([a-f0-9-]{36})$/.exec(path))) {
    if (method === 'PATCH') return guard(async () => {
      const b = await body(req); const o = {};
      if ('hecho' in b) o.hecho = b.hecho ? 1 : 0;
      if ('titulo' in b) { o.titulo = clean(b.titulo, 140); if (!o.titulo) throw new VErr('Escribe el título'); }
      if ('fecha' in b) o.fecha = fecha(b.fecha, true);
      if ('hora' in b) o.hora = /^\d{2}:\d{2}$/.test(b.hora || '') ? b.hora : null;
      if ('tipo' in b) o.tipo = TIPOS_EVENTO.includes(b.tipo) ? b.tipo : 'otro';
      if ('nota' in b) o.nota = clean(b.nota, 500) || null;
      const keys = Object.keys(o);
      if (keys.length) await env.DB.prepare(`UPDATE events SET ${keys.map((k) => k + ' = ?').join(', ')}, updated_at = ? WHERE id = ?`).bind(...keys.map((k) => o[k]), nowIso(), m[1]).run();
      return json({ ok: true });
    });
    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM events WHERE id = ?').bind(m[1]).run();
      await audit(env, req, 'evento_eliminado', 'Evento eliminado');
      return json({ ok: true });
    }
  }

  /* ===== Marketing ===== */
  if (path === '/marketing' && method === 'GET') {
    const hoy = hoyLima(), en30 = addDays(hoy, 30);
    const [cl, tpl, comms, mant] = await Promise.all([
      env.DB.prepare(`SELECT c.id, c.nombres, c.negocio, c.celular, c.rubro, c.estado, c.servicio_interes, c.consentimiento, c.consentimiento_fecha,
        (SELECT GROUP_CONCAT(p.servicio) FROM projects p WHERE p.client_id = c.id AND p.deleted_at IS NULL AND p.estado NOT IN ('cotizado','cancelado')) servicios,
        (SELECT MAX(created_at) FROM communications m WHERE m.client_id = c.id) ultimo_contacto
        FROM clients c WHERE c.deleted_at IS NULL ORDER BY COALESCE(c.negocio, c.nombres)`).all(),
      env.DB.prepare('SELECT * FROM wa_templates ORDER BY created_at').all(),
      env.DB.prepare(`SELECT m.*, COALESCE(c.negocio, c.nombres) cliente FROM communications m JOIN clients c ON c.id = m.client_id ORDER BY m.created_at DESC LIMIT 100`).all(),
      env.DB.prepare(`SELECT p.id, p.client_id, p.nombre, p.mant_hasta FROM projects p WHERE p.deleted_at IS NULL AND p.mant_hasta BETWEEN ? AND ?`).bind(hoy, en30).all(),
    ]);
    // Venta cruzada: reglas simples a partir de lo que ya compró cada cliente
    const reglas = [
      [['emprendedor-digital'], 'catalogo-digital', 'Ya tiene web: puede mostrar sus productos con un catálogo'],
      [['catalogo-digital'], 'tienda-digital-pro', 'Tiene catálogo: con carrito recibiría pedidos completos'],
      [['tienda-digital-pro'], 'negocio-smart', 'Vende online: puede ordenar clientes y pedidos con un sistema'],
      [['negocio-smart'], 'business-360', 'Su negocio crece: inventario, permisos y reportes'],
      [['emprendedor-digital', 'catalogo-digital', 'tienda-digital-pro'], 'mantenimiento', 'Tiene web: ofrézcale mantenimiento para mantenerla al día'],
      [['negocio-smart', 'business-360', 'reservas-citas'], 'automatizacion', 'Tiene sistema: automatice tareas repetitivas'],
    ];
    const sugerencias = [];
    cl.results.forEach((c) => {
      const tiene = (c.servicios || '').split(',').filter(Boolean);
      if (!tiene.length) return;
      reglas.forEach(([si, ofrecer, motivo]) => {
        if (si.some((s) => tiene.includes(s)) && !tiene.includes(ofrecer)) sugerencias.push({ client_id: c.id, cliente: c.negocio || c.nombres, celular: c.celular, consentimiento: !!c.consentimiento, ofrecer, motivo });
      });
    });
    mant.results.forEach((p) => {
      const c = cl.results.find((x) => x.id === p.client_id);
      if (c) sugerencias.unshift({ client_id: c.id, cliente: c.negocio || c.nombres, celular: c.celular, consentimiento: !!c.consentimiento, ofrecer: 'mantenimiento', motivo: `Su mantenimiento de «${p.nombre}» vence el ${p.mant_hasta}: ofrezca renovarlo` });
    });
    return json({ clients: cl.results, templates: tpl.results, communications: comms.results, sugerencias: sugerencias.slice(0, 100) });
  }
  if (path === '/templates' && method === 'POST') return guard(async () => {
    const b = await body(req);
    const nombre = clean(b.nombre, 80), texto = clean(b.texto, 1000);
    if (!nombre || !texto) throw new VErr('Escribe el nombre y el texto de la plantilla');
    const id = uuid();
    await env.DB.prepare('INSERT INTO wa_templates (id, nombre, texto, promocional, created_at) VALUES (?, ?, ?, ?, ?)').bind(id, nombre, texto, b.promocional ? 1 : 0, nowIso()).run();
    await audit(env, req, 'plantilla_creada', `«${nombre}»`);
    return json({ id });
  });
  if ((m = /^\/templates\/([a-f0-9-]{36})$/.exec(path))) {
    if (method === 'PATCH') return guard(async () => {
      const b = await body(req);
      const nombre = clean(b.nombre, 80), texto = clean(b.texto, 1000);
      if (!nombre || !texto) throw new VErr('Escribe el nombre y el texto de la plantilla');
      await env.DB.prepare('UPDATE wa_templates SET nombre = ?, texto = ?, promocional = ? WHERE id = ?').bind(nombre, texto, b.promocional ? 1 : 0, m[1]).run();
      return json({ ok: true });
    });
    if (method === 'DELETE') { await env.DB.prepare('DELETE FROM wa_templates WHERE id = ?').bind(m[1]).run(); return json({ ok: true }); }
  }
  if (path === '/communications' && method === 'POST') return guard(async () => {
    const b = await body(req);
    if (!ID.test(b.client_id || '')) throw new VErr('Cliente no válido');
    const texto = clean(b.texto, 1500); if (!texto) throw new VErr('Mensaje vacío');
    await env.DB.prepare('INSERT INTO communications (id, client_id, canal, template_id, texto, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(uuid(), b.client_id, 'whatsapp', ID.test(b.template_id || '') ? b.template_id : null, texto, nowIso()).run();
    return json({ ok: true });
  });

  /* ===== Analítica ===== */
  if (path === '/analytics' && method === 'GET') {
    const u = new URL(req.url);
    const hoy = hoyLima();
    const to = fecha(u.searchParams.get('to')) || hoy;
    const from = fecha(u.searchParams.get('from')) || hoy.slice(0, 8) + '01';
    if (from > to) return err('El rango de fechas no es válido');
    const group = ['day', 'week', 'month', 'year'].includes(u.searchParams.get('group')) ? u.searchParams.get('group') : 'month';
    const len = Math.round((new Date(to) - new Date(from)) / 86400e3) + 1;
    const pTo = addDays(from, -1), pFrom = addDays(from, -len);
    const [actual, anterior, pays, exps, renov] = await Promise.all([
      metrics(env, from, to), metrics(env, pFrom, pTo),
      env.DB.prepare('SELECT fecha, monto_cents FROM payments WHERE deleted_at IS NULL AND fecha BETWEEN ? AND ?').bind(from, to).all(),
      env.DB.prepare('SELECT fecha, monto_cents FROM expenses WHERE deleted_at IS NULL AND fecha BETWEEN ? AND ?').bind(from, to).all(),
      env.DB.prepare(`SELECT p.nombre, p.mant_hasta fecha, COALESCE(c.negocio,c.nombres) cliente, 'Mantenimiento' tipo FROM projects p JOIN clients c ON c.id=p.client_id
        WHERE p.deleted_at IS NULL AND p.mant_hasta BETWEEN ? AND ?
        UNION ALL SELECT e.titulo, e.fecha, COALESCE(c.negocio,c.nombres,''), 'Renovación' FROM events e LEFT JOIN clients c ON c.id=e.client_id WHERE e.tipo='renovacion' AND e.hecho=0 AND e.fecha BETWEEN ? AND ?
        ORDER BY 2`).bind(hoy, addDays(hoy, 60), hoy, addDays(hoy, 60)).all(),
    ]);
    const serie = {};
    pays.results.forEach((r) => { const k = periodKey(r.fecha, group); (serie[k] = serie[k] || { ingresos: 0, gastos: 0 }).ingresos += r.monto_cents; });
    exps.results.forEach((r) => { const k = periodKey(r.fecha, group); (serie[k] = serie[k] || { ingresos: 0, gastos: 0 }).gastos += r.monto_cents; });
    // completa los periodos vacíos para que el gráfico sea continuo
    const keys = []; let d = from, guardN = 0;
    while (d <= to && guardN++ < 400) { const k = periodKey(d, group); if (!keys.includes(k)) keys.push(k); d = addDays(d, group === 'year' ? 28 : group === 'month' ? 7 : 1); }
    const k2 = periodKey(to, group); if (!keys.includes(k2)) keys.push(k2);
    return json({ from, to, prev_from: pFrom, prev_to: pTo, group, actual, anterior, serie: keys.map((k) => ({ periodo: k, ...(serie[k] || { ingresos: 0, gastos: 0 }) })), renovaciones: renov.results });
  }

  return null;
}
