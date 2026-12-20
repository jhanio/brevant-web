/**
 * Brevant Consulting — CRM: clientes, proyectos, tareas, comentarios y archivos adjuntos.
 * Todas las rutas son privadas (la sesión y el anti-CSRF se validan antes en index.js).
 */
import { SEC_HEADERS, json, err, nowIso, uuid, clean, audit, validSlug, hoyLima } from './util.js';

const USUARIO = 'Jhanio';
export const ESTADOS_CLIENTE = ['nuevo', 'negociacion', 'cotizado', 'vendido', 'en_desarrollo', 'en_validacion', 'entregado', 'mantenimiento', 'cancelado'];
const ESTADOS_PROYECTO = ['cotizado', 'vendido', 'en_desarrollo', 'en_validacion', 'entregado', 'mantenimiento', 'cancelado'];
const ACTIVOS = ['vendido', 'en_desarrollo', 'en_validacion'];
const PRIORIDADES = ['alta', 'media', 'baja'];
const MAX_FILE = 10 * 1024 * 1024;
const ID = /^[a-f0-9-]{36}$/;
class VErr extends Error {}  // error de validación: se muestra al usuario

/* Plantillas de tareas según el tipo de servicio */
const PLANTILLA_WEB = ['Recopilación de requisitos', 'Recepción de logotipo e imágenes', 'Diseño de la página web', 'Configuración de WhatsApp', 'Validación con el cliente', 'Capacitación mediante Google Meet', 'Entrega final'];
const PLANTILLA_SISTEMA = ['Evaluación de requerimientos', 'Confirmación del alcance y pago inicial', 'Recopilación de información y recursos', 'Diseño y desarrollo', 'Migración de datos', 'Validación con el cliente', 'Entrega formal e implementación', 'Capacitación personalizada', 'Periodo de ajustes (5 días)', 'Cierre del proyecto'];
const PLANTILLA_CONSULTORIA = ['Agendar la sesión', 'Realizar la consultoría', 'Enviar resumen y próximos pasos'];
const PLANTILLA_MANT = ['Recibir la solicitud de cambios', 'Aplicar los cambios', 'Validación con el cliente'];
function plantilla(slug) {
  if (['emprendedor-digital', 'catalogo-digital', 'tienda-digital-pro'].includes(slug)) return PLANTILLA_WEB;
  if (['negocio-smart', 'business-360', 'reservas-citas', 'automatizacion', 'desarrollo-personalizado'].includes(slug)) return PLANTILLA_SISTEMA;
  if (slug === 'consultoria-1a1') return PLANTILLA_CONSULTORIA;
  if (slug === 'mantenimiento') return PLANTILLA_MANT;
  return PLANTILLA_WEB;
}

/* ---------------- validación ---------------- */
function fecha(v) {
  if (v === null || v === undefined || v === '') return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(new Date(v + 'T00:00:00Z').getTime())) throw new VErr('Fecha no válida');
  return v;
}
function cents(v) {
  if (v === null || v === undefined || v === '') return 0;
  const n = Number(String(v).replace(/[^\d.,-]/g, '').replace(',', '.'));
  if (!isFinite(n) || n < 0 || n > 10000000) throw new VErr('Importe no válido');
  return Math.round(n * 100);
}
function opt(list, v, def) { return list.includes(v) ? v : def; }

function clientFields(b, partial) {
  const o = {};
  const has = (k) => !partial || k in b;
  if (has('nombres')) { o.nombres = clean(b.nombres, 120); if (!o.nombres) throw new VErr('Escribe los nombres y apellidos'); }
  if (has('negocio')) o.negocio = clean(b.negocio, 120) || null;
  if (has('doc_num') || has('doc_tipo')) {
    const num = String(b.doc_num || '').replace(/\D/g, '');
    if (!num) { o.doc_tipo = null; o.doc_num = null; }
    else if (num.length === 8) { o.doc_tipo = 'DNI'; o.doc_num = num; }
    else if (num.length === 11 && /^(10|15|17|20)/.test(num)) { o.doc_tipo = 'RUC'; o.doc_num = num; }
    else throw new VErr('DNI (8 dígitos) o RUC (11 dígitos) no válido');
  }
  if (has('celular')) {
    const c = String(b.celular || '').replace(/[^\d+]/g, '');
    if (c && !/^(\+?\d{7,15})$/.test(c)) throw new VErr('Número de celular no válido');
    o.celular = c || null;
  }
  if (has('email')) {
    const e = clean(b.email, 120).toLowerCase();
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new VErr('Correo no válido');
    o.email = e || null;
  }
  if (has('rubro')) o.rubro = clean(b.rubro, 80) || null;
  if (has('direccion')) o.direccion = clean(b.direccion, 200) || null;
  if (has('primer_contacto')) o.primer_contacto = fecha(b.primer_contacto);
  if (has('servicio_interes')) o.servicio_interes = validSlug(b.servicio_interes) ? b.servicio_interes : null;
  if (has('estado')) o.estado = opt(ESTADOS_CLIENTE, b.estado, 'nuevo');
  if (has('proximo_seguimiento')) o.proximo_seguimiento = fecha(b.proximo_seguimiento);
  if (has('notas')) o.notas = clean(b.notas, 2000) || null;
  if ('consentimiento' in b) { o.consentimiento = b.consentimiento ? 1 : 0; o.consentimiento_fecha = b.consentimiento ? hoyLima() : null; }
  return o;
}

function projectFields(b, partial) {
  const o = {};
  const has = (k) => !partial || k in b;
  if (has('servicio')) o.servicio = validSlug(b.servicio) ? b.servicio : null;
  if (has('nombre')) { o.nombre = clean(b.nombre, 120); if (!o.nombre) throw new VErr('Escribe el nombre del proyecto'); }
  if (has('estado')) o.estado = opt(ESTADOS_PROYECTO, b.estado, 'en_desarrollo');
  for (const k of ['cotizado', 'contratado', 'adelanto', 'pagado']) if (has(k)) o[k + '_cents'] = cents(b[k]);
  for (const k of ['fecha_inicio', 'fecha_entrega', 'mant_hasta']) if (has(k)) o[k] = fecha(b[k]);
  if (has('enlace')) {
    const u = clean(b.enlace, 300);
    if (u && !/^https?:\/\/[^\s]+$/i.test(u)) throw new VErr('El enlace debe empezar con https://');
    o.enlace = u || null;
  }
  return o;
}

function taskFields(b, partial) {
  const o = {};
  const has = (k) => !partial || k in b;
  if (has('titulo')) { o.titulo = clean(b.titulo, 160); if (!o.titulo) throw new VErr('Escribe la tarea'); }
  if (has('fecha_limite')) o.fecha_limite = fecha(b.fecha_limite);
  if (has('prioridad')) o.prioridad = opt(PRIORIDADES, b.prioridad, 'media');
  if (has('responsable')) o.responsable = clean(b.responsable, 60) || USUARIO;
  if ('hecho' in b) { o.hecho = b.hecho ? 1 : 0; o.completed_at = b.hecho ? nowIso() : null; }
  return o;
}

function upd(table, id, o, env) {
  const keys = Object.keys(o);
  return env.DB.prepare(`UPDATE ${table} SET ${keys.map((k) => k + ' = ?').join(', ')}, updated_at = ? WHERE id = ?`)
    .bind(...keys.map((k) => o[k]), nowIso(), id);
}


function withProgress(p, tasks) {
  const t = tasks.filter((x) => x.project_id === p.id);
  const done = t.filter((x) => x.hecho).length;
  const hoy = hoyLima();
  return {
    ...p,
    total_tareas: t.length, tareas_hechas: done,
    avance: t.length ? Math.round((done / t.length) * 100) : 0,
    vencidas: t.filter((x) => !x.hecho && x.fecha_limite && x.fecha_limite < hoy).length,
    saldo_cents: Math.max(0, p.contratado_cents - p.pagado_cents),
  };
}

/* ---------------- archivos ---------------- */
function tipoArchivo(buf, name) {
  const b = new Uint8Array(buf.slice(0, 12));
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'application/pdf';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return 'image/webp';
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) {
    return {
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      zip: 'application/zip',
    }[ext] || null;
  }
  if (['txt', 'csv'].includes(ext)) return ext === 'csv' ? 'text/csv' : 'text/plain';
  return null;
}

/* ---------------- consultas ---------------- */
async function fichaCliente(env, id) {
  const c = await env.DB.prepare('SELECT * FROM clients WHERE id = ?').bind(id).first();
  if (!c) return null;
  const [p, t, cm, f] = await Promise.all([
    env.DB.prepare('SELECT * FROM projects WHERE client_id = ? ORDER BY created_at DESC').bind(id).all(),
    env.DB.prepare('SELECT t.* FROM tasks t JOIN projects p ON p.id = t.project_id WHERE p.client_id = ? ORDER BY t.orden, t.created_at').bind(id).all(),
    env.DB.prepare('SELECT * FROM comments WHERE client_id = ? ORDER BY created_at DESC LIMIT 300').bind(id).all(),
    env.DB.prepare('SELECT * FROM files WHERE client_id = ? ORDER BY created_at DESC').bind(id).all(),
  ]);
  const projects = p.results.map((x) => withProgress(x, t.results));
  return { client: c, projects, tasks: t.results, comments: cm.results, files: f.results };
}

function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s; // evita fórmulas al abrir en Excel
  return '"' + safe.replace(/"/g, '""') + '"';
}

/* ---------------- rutas ---------------- */
export async function crmRoutes(req, env, path, method) {
  let m;
  const body = async () => { try { return await req.json(); } catch { return {}; } };
  const guard = async (fn) => { try { return await fn(); } catch (e) { if (e instanceof VErr) return err(e.message); throw e; } };

  /* ---- Resumen para Inicio ---- */
  if (path === '/dashboard' && method === 'GET') {
    const hoy = hoyLima();
    const en7 = new Date(Date.now() - 5 * 3600e3 + 7 * 86400e3).toISOString().slice(0, 10);
    const [clientes, porEstado, proyectos, vencidas, proximas, seg, saldo] = await Promise.all([
      env.DB.prepare('SELECT COUNT(*) n FROM clients WHERE deleted_at IS NULL').first(),
      env.DB.prepare('SELECT estado, COUNT(*) n FROM clients WHERE deleted_at IS NULL GROUP BY estado').all(),
      env.DB.prepare(`SELECT COUNT(*) n FROM projects WHERE deleted_at IS NULL AND estado IN ('vendido','en_desarrollo','en_validacion')`).first(),
      env.DB.prepare(`SELECT t.id, t.titulo, t.fecha_limite, t.prioridad, p.nombre proyecto, p.id project_id, c.id client_id, COALESCE(c.negocio, c.nombres) cliente
        FROM tasks t JOIN projects p ON p.id = t.project_id JOIN clients c ON c.id = p.client_id
        WHERE t.hecho = 0 AND t.fecha_limite IS NOT NULL AND t.fecha_limite < ? AND p.deleted_at IS NULL AND c.deleted_at IS NULL
        ORDER BY t.fecha_limite LIMIT 50`).bind(hoy).all(),
      env.DB.prepare(`SELECT t.id, t.titulo, t.fecha_limite, t.prioridad, p.nombre proyecto, p.id project_id, c.id client_id, COALESCE(c.negocio, c.nombres) cliente
        FROM tasks t JOIN projects p ON p.id = t.project_id JOIN clients c ON c.id = p.client_id
        WHERE t.hecho = 0 AND t.fecha_limite IS NOT NULL AND t.fecha_limite >= ? AND t.fecha_limite <= ? AND p.deleted_at IS NULL AND c.deleted_at IS NULL
        ORDER BY t.fecha_limite LIMIT 50`).bind(hoy, en7).all(),
      env.DB.prepare(`SELECT id, nombres, negocio, celular, estado, proximo_seguimiento FROM clients
        WHERE deleted_at IS NULL AND proximo_seguimiento IS NOT NULL AND proximo_seguimiento <= ? AND estado NOT IN ('cancelado')
        ORDER BY proximo_seguimiento LIMIT 50`).bind(en7).all(),
      env.DB.prepare(`SELECT COALESCE(SUM(MAX(contratado_cents - pagado_cents, 0)), 0) s FROM projects WHERE deleted_at IS NULL AND estado != 'cancelado'`).first(),
    ]);
    return json({
      hoy, clientes: clientes.n, por_estado: porEstado.results, proyectos_activos: proyectos.n,
      tareas_vencidas: vencidas.results, tareas_proximas: proximas.results, seguimientos: seg.results, saldo_cents: saldo.s,
    });
  }

  /* ---- Clientes ---- */
  if (path === '/clients' && method === 'GET') {
    const url = new URL(req.url);
    const trash = url.searchParams.get('trash') === '1';
    const { results } = await env.DB.prepare(`SELECT c.*,
        (SELECT COUNT(*) FROM projects p WHERE p.client_id = c.id AND p.deleted_at IS NULL) proyectos,
        (SELECT COALESCE(SUM(MAX(p.contratado_cents - p.pagado_cents, 0)), 0) FROM projects p WHERE p.client_id = c.id AND p.deleted_at IS NULL AND p.estado != 'cancelado') saldo_cents,
        (SELECT GROUP_CONCAT(p.servicio) FROM projects p WHERE p.client_id = c.id AND p.deleted_at IS NULL) servicios
      FROM clients c WHERE ${trash ? 'c.deleted_at IS NOT NULL' : 'c.deleted_at IS NULL'}
      ORDER BY CASE WHEN c.proximo_seguimiento IS NULL THEN 1 ELSE 0 END, c.proximo_seguimiento, c.updated_at DESC LIMIT 2000`).all();
    return json({ clients: results, hoy: hoyLima() });
  }

  if (path === '/clients.csv' && method === 'GET') {
    const { results } = await env.DB.prepare(`SELECT c.*,
      (SELECT COALESCE(SUM(p.cotizado_cents),0) FROM projects p WHERE p.client_id=c.id AND p.deleted_at IS NULL) cot,
      (SELECT COALESCE(SUM(p.contratado_cents),0) FROM projects p WHERE p.client_id=c.id AND p.deleted_at IS NULL) con,
      (SELECT COALESCE(SUM(p.pagado_cents),0) FROM projects p WHERE p.client_id=c.id AND p.deleted_at IS NULL) pag
      FROM clients c WHERE c.deleted_at IS NULL ORDER BY c.nombres`).all();
    const head = ['Nombres', 'Negocio', 'Documento', 'Número', 'Celular', 'Correo', 'Rubro', 'Dirección', 'Primer contacto', 'Servicio de interés', 'Estado', 'Próximo seguimiento', 'Cotizado S/', 'Contratado S/', 'Pagado S/', 'Saldo S/', 'Notas'];
    const rows = results.map((c) => [c.nombres, c.negocio, c.doc_tipo, c.doc_num, c.celular, c.email, c.rubro, c.direccion, c.primer_contacto, c.servicio_interes, c.estado, c.proximo_seguimiento,
      (c.cot / 100).toFixed(2), (c.con / 100).toFixed(2), (c.pag / 100).toFixed(2), (Math.max(0, c.con - c.pag) / 100).toFixed(2), c.notas]);
    const csv = '\uFEFF' + [head, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
    await audit(env, req, 'clientes_exportados', results.length + ' cliente(s) exportados a CSV');
    return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="clientes-brevant-${hoyLima()}.csv"`, 'Cache-Control': 'no-store', ...SEC_HEADERS } });
  }

  if (path === '/clients' && method === 'POST') return guard(async () => {
    const f = clientFields(await body(), false);
    const id = uuid(); const ts = nowIso();
    if (!f.primer_contacto) f.primer_contacto = hoyLima();
    const keys = Object.keys(f);
    await env.DB.prepare(`INSERT INTO clients (id, ${keys.join(', ')}, created_at, updated_at) VALUES (?, ${keys.map(() => '?').join(', ')}, ?, ?)`)
      .bind(id, ...keys.map((k) => f[k]), ts, ts).run();
    await audit(env, req, 'cliente_creado', `«${f.negocio || f.nombres}» registrado`);
    return json({ id });
  });

  if ((m = /^\/clients\/([a-f0-9-]{36})$/.exec(path))) {
    const id = m[1];
    if (method === 'GET') {
      const data = await fichaCliente(env, id);
      return data ? json({ ...data, hoy: hoyLima() }) : err('Cliente no encontrado', 404);
    }
    if (method === 'PATCH') return guard(async () => {
      const c = await env.DB.prepare('SELECT * FROM clients WHERE id = ?').bind(id).first();
      if (!c) return err('Cliente no encontrado', 404);
      const f = clientFields(await body(), true);
      if (!Object.keys(f).length) return json({ ok: true });
      await upd('clients', id, f, env).run();
      await audit(env, req, 'cliente_editado', `«${c.negocio || c.nombres}»` + (f.estado && f.estado !== c.estado ? ` → estado ${f.estado}` : ''));
      return json({ ok: true });
    });
  }

  if (path === '/clients/bulk' && method === 'POST') {
    const b = await body();
    const ids = (Array.isArray(b.ids) ? b.ids : []).filter((x) => ID.test(x)).slice(0, 500);
    if (!ids.length) return err('Selecciona al menos un cliente');
    const ph = ids.map(() => '?').join(','); const ts = nowIso();
    if (b.action === 'delete') await env.DB.prepare(`UPDATE clients SET deleted_at = ?, updated_at = ? WHERE id IN (${ph})`).bind(ts, ts, ...ids).run();
    else if (b.action === 'restore') await env.DB.prepare(`UPDATE clients SET deleted_at = NULL, updated_at = ? WHERE id IN (${ph})`).bind(ts, ...ids).run();
    else if (b.action === 'purge') {
      const fl = await env.DB.prepare(`SELECT id FROM files WHERE client_id IN (${ph})`).bind(...ids).all();
      await env.DB.batch([
        env.DB.prepare(`DELETE FROM tasks WHERE project_id IN (SELECT id FROM projects WHERE client_id IN (${ph}))`).bind(...ids),
        env.DB.prepare(`DELETE FROM projects WHERE client_id IN (${ph})`).bind(...ids),
        env.DB.prepare(`DELETE FROM comments WHERE client_id IN (${ph})`).bind(...ids),
        env.DB.prepare(`DELETE FROM files WHERE client_id IN (${ph})`).bind(...ids),
        env.DB.prepare(`DELETE FROM quote_items WHERE quote_id IN (SELECT id FROM quotes WHERE client_id IN (${ph}))`).bind(...ids),
        env.DB.prepare(`DELETE FROM quotes WHERE client_id IN (${ph})`).bind(...ids),
        env.DB.prepare(`DELETE FROM payments WHERE client_id IN (${ph})`).bind(...ids),
        env.DB.prepare(`DELETE FROM events WHERE client_id IN (${ph})`).bind(...ids),
        env.DB.prepare(`DELETE FROM communications WHERE client_id IN (${ph})`).bind(...ids),
        env.DB.prepare(`DELETE FROM clients WHERE deleted_at IS NOT NULL AND id IN (${ph})`).bind(...ids),
      ]);
      for (const f of fl.results) await env.MEDIA.delete('file:' + f.id);
    } else return err('Acción no válida');
    const names = { delete: 'enviado(s) a la papelera', restore: 'restaurado(s)', purge: 'eliminado(s) definitivamente' };
    await audit(env, req, 'cliente_' + b.action, ids.length + ' cliente(s) ' + names[b.action]);
    return json({ ok: true });
  }

  /* ---- Proyectos ---- */
  if (path === '/projects' && method === 'GET') {
    const [p, t] = await Promise.all([
      env.DB.prepare(`SELECT p.*, c.nombres, c.negocio FROM projects p JOIN clients c ON c.id = p.client_id
        WHERE p.deleted_at IS NULL AND c.deleted_at IS NULL ORDER BY CASE WHEN p.fecha_entrega IS NULL THEN 1 ELSE 0 END, p.fecha_entrega, p.updated_at DESC LIMIT 1000`).all(),
      env.DB.prepare(`SELECT t.*, p.nombre proyecto, p.client_id, COALESCE(c.negocio, c.nombres) cliente FROM tasks t
        JOIN projects p ON p.id = t.project_id JOIN clients c ON c.id = p.client_id
        WHERE p.deleted_at IS NULL AND c.deleted_at IS NULL ORDER BY t.hecho, CASE WHEN t.fecha_limite IS NULL THEN 1 ELSE 0 END, t.fecha_limite, t.orden`).all(),
    ]);
    return json({ projects: p.results.map((x) => withProgress(x, t.results)), tasks: t.results, hoy: hoyLima() });
  }

  if (path === '/projects' && method === 'POST') return guard(async () => {
    const b = await body();
    if (!ID.test(b.client_id || '')) return err('Cliente no válido');
    const c = await env.DB.prepare('SELECT id, nombres, negocio FROM clients WHERE id = ? AND deleted_at IS NULL').bind(b.client_id).first();
    if (!c) return err('Cliente no encontrado', 404);
    const f = projectFields(b, false);
    const id = uuid(); const ts = nowIso();
    const keys = Object.keys(f);
    const stmts = [env.DB.prepare(`INSERT INTO projects (id, client_id, ${keys.join(', ')}, created_at, updated_at) VALUES (?, ?, ${keys.map(() => '?').join(', ')}, ?, ?)`)
      .bind(id, c.id, ...keys.map((k) => f[k]), ts, ts)];
    if (b.plantilla !== false) {
      plantilla(f.servicio).forEach((titulo, i) => {
        stmts.push(env.DB.prepare('INSERT INTO tasks (id, project_id, titulo, prioridad, responsable, orden, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(uuid(), id, titulo, 'media', USUARIO, i + 1, ts, ts));
      });
    }
    if (ESTADOS_CLIENTE.includes(f.estado)) stmts.push(env.DB.prepare('UPDATE clients SET estado = ?, updated_at = ? WHERE id = ?').bind(f.estado, ts, c.id));
    await env.DB.batch(stmts);
    await audit(env, req, 'proyecto_creado', `«${f.nombre}» para ${c.negocio || c.nombres}`);
    return json({ id });
  });

  if ((m = /^\/projects\/([a-f0-9-]{36})$/.exec(path))) {
    const p = await env.DB.prepare('SELECT * FROM projects WHERE id = ?').bind(m[1]).first();
    if (!p) return err('Proyecto no encontrado', 404);
    if (method === 'PATCH') return guard(async () => {
      const b = await body();
      const stmts = [];
      if ('deleted' in b) {
        stmts.push(env.DB.prepare('UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ?').bind(b.deleted ? nowIso() : null, nowIso(), p.id));
      }
      const f = projectFields(b, true);
      if (f.estado === 'entregado' && !p.entregado_at) f.entregado_at = hoyLima();
      if (Object.keys(f).length) stmts.push(upd('projects', p.id, f, env));
      if (f.estado && f.estado !== p.estado) stmts.push(env.DB.prepare('UPDATE clients SET estado = ?, updated_at = ? WHERE id = ?').bind(f.estado, nowIso(), p.client_id));
      if (stmts.length) await env.DB.batch(stmts);
      await audit(env, req, 'deleted' in b ? (b.deleted ? 'proyecto_eliminado' : 'proyecto_restaurado') : 'proyecto_editado', `«${p.nombre}»` + (f.estado && f.estado !== p.estado ? ` → ${f.estado}` : ''));
      return json({ ok: true });
    });
  }

  /* ---- Tareas ---- */
  if ((m = /^\/projects\/([a-f0-9-]{36})\/tasks$/.exec(path)) && method === 'POST') return guard(async () => {
    const p = await env.DB.prepare('SELECT id, nombre FROM projects WHERE id = ?').bind(m[1]).first();
    if (!p) return err('Proyecto no encontrado', 404);
    const f = taskFields(await body(), false);
    const mx = await env.DB.prepare('SELECT COALESCE(MAX(orden), 0) m FROM tasks WHERE project_id = ?').bind(p.id).first();
    const id = uuid(); const ts = nowIso();
    await env.DB.prepare('INSERT INTO tasks (id, project_id, titulo, fecha_limite, prioridad, responsable, orden, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, p.id, f.titulo, f.fecha_limite, f.prioridad, f.responsable, mx.m + 1, ts, ts).run();
    await audit(env, req, 'tarea_creada', `«${f.titulo}» en ${p.nombre}`);
    return json({ id });
  });

  if ((m = /^\/tasks\/([a-f0-9-]{36})$/.exec(path))) {
    const t = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(m[1]).first();
    if (!t) return err('Tarea no encontrada', 404);
    if (method === 'PATCH') return guard(async () => {
      const b = await body();
      const f = taskFields(b, true);
      if (b.move === 'up' || b.move === 'down') {
        const other = await env.DB.prepare(`SELECT id, orden FROM tasks WHERE project_id = ? AND orden ${b.move === 'up' ? '<' : '>'} ? ORDER BY orden ${b.move === 'up' ? 'DESC' : 'ASC'} LIMIT 1`).bind(t.project_id, t.orden).first();
        if (other) await env.DB.batch([
          env.DB.prepare('UPDATE tasks SET orden = ? WHERE id = ?').bind(other.orden, t.id),
          env.DB.prepare('UPDATE tasks SET orden = ? WHERE id = ?').bind(t.orden, other.id),
        ]);
      }
      if (Object.keys(f).length) await upd('tasks', t.id, f, env).run();
      if ('hecho' in f) await audit(env, req, f.hecho ? 'tarea_completada' : 'tarea_reabierta', `«${t.titulo}»`);
      return json({ ok: true });
    });
    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM tasks WHERE id = ?').bind(t.id).run();
      await audit(env, req, 'tarea_eliminada', `«${t.titulo}»`);
      return json({ ok: true });
    }
  }

  /* ---- Comentarios ---- */
  if (path === '/comments' && method === 'POST') return guard(async () => {
    const b = await body();
    if (!ID.test(b.client_id || '')) return err('Cliente no válido');
    const texto = clean(b.texto, 3000);
    if (!texto) return err('Escribe el comentario');
    const pid = ID.test(b.project_id || '') ? b.project_id : null;
    const id = uuid();
    await env.DB.prepare('INSERT INTO comments (id, client_id, project_id, tipo, texto, usuario, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(id, b.client_id, pid, b.tipo === 'avance' ? 'avance' : 'comentario', texto, USUARIO, nowIso()).run();
    await audit(env, req, b.tipo === 'avance' ? 'avance_registrado' : 'comentario_agregado', texto.slice(0, 120));
    return json({ id });
  });
  if ((m = /^\/comments\/([a-f0-9-]{36})$/.exec(path)) && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(m[1]).run();
    await audit(env, req, 'comentario_eliminado', 'Comentario eliminado');
    return json({ ok: true });
  }

  /* ---- Archivos adjuntos (privados) ---- */
  if (path === '/files' && method === 'POST') return guard(async () => {
    const form = await req.formData();
    const cid = String(form.get('client_id') || '');
    if (!ID.test(cid)) return err('Cliente no válido');
    const pidRaw = String(form.get('project_id') || '');
    const pid = ID.test(pidRaw) ? pidRaw : null;
    const files = form.getAll('files').filter((f) => f && typeof f === 'object').slice(0, 10);
    if (!files.length) return err('Selecciona al menos un archivo');
    const ids = [];
    for (const file of files) {
      if (file.size > MAX_FILE) return err(`«${file.name}» supera los 10 MB`);
      const buf = await file.arrayBuffer();
      const nombre = clean(file.name, 140).replace(/[\\/:*?"<>|]/g, '_') || 'archivo';
      const tipo = tipoArchivo(buf, nombre);
      if (!tipo) return err(`«${nombre}»: formato no permitido (PDF, imágenes, Word, Excel, PowerPoint, ZIP, TXT o CSV)`);
      const id = uuid();
      await env.MEDIA.put('file:' + id, buf, { metadata: { tipo, nombre } });
      await env.DB.prepare('INSERT INTO files (id, client_id, project_id, nombre, tipo, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(id, cid, pid, nombre, tipo, file.size, nowIso()).run();
      ids.push(id);
    }
    await audit(env, req, 'archivo_subido', ids.length + ' archivo(s) adjuntado(s)');
    return json({ ids });
  });
  if ((m = /^\/files\/([a-f0-9-]{36})$/.exec(path))) {
    const f = await env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(m[1]).first();
    if (!f) return err('Archivo no encontrado', 404);
    if (method === 'GET') {
      const v = await env.MEDIA.get('file:' + f.id, { type: 'arrayBuffer' });
      if (!v) return err('Archivo no encontrado', 404);
      return new Response(v, {
        headers: {
          'Content-Type': f.tipo, 'Cache-Control': 'private, no-store',
          'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.nombre)}`,
          'Content-Security-Policy': "default-src 'none'; sandbox", ...SEC_HEADERS,
        },
      });
    }
    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM files WHERE id = ?').bind(f.id).run();
      await env.MEDIA.delete('file:' + f.id);
      await audit(env, req, 'archivo_eliminado', `«${f.nombre}»`);
      return json({ ok: true });
    }
  }

  return null;
}
