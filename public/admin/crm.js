/* Brevant Consulting — CRM: clientes, ficha, proyectos y tareas. Usa las utilidades de admin.js (window.BA). */
(function () {
  'use strict';
  var BA = window.BA;
  if (!BA) return;
  var api = BA.api, h = BA.h, $ = BA.$, $$ = BA.$$, doc = document;

  var ESTADOS = [
    ['nuevo', 'Nuevo prospecto'], ['negociacion', 'En negociación'], ['cotizado', 'Cotizado'], ['vendido', 'Vendido'],
    ['en_desarrollo', 'En desarrollo'], ['en_validacion', 'En validación'], ['entregado', 'Entregado'],
    ['mantenimiento', 'En mantenimiento'], ['cancelado', 'Cancelado']
  ];
  var ESTADOS_P = ESTADOS.filter(function (e) { return ['nuevo', 'negociacion'].indexOf(e[0]) === -1; });
  var PRIO = [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']];
  function estadoLbl(k) { for (var i = 0; i < ESTADOS.length; i++) if (ESTADOS[i][0] === k) return ESTADOS[i][1]; return k; }
  function money(c) { return 'S/ ' + ((c || 0) / 100).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function soles(c) { return c ? String((c / 100).toFixed(2)) : ''; }
  function dmy(d) { if (!d) return ''; var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function when(iso) { return new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function opts(sel, list, empty) {
    sel.textContent = '';
    if (empty) { var o0 = h('option', null, empty); o0.value = ''; sel.appendChild(o0); }
    list.forEach(function (e) { var o = h('option', null, e[1]); o.value = e[0]; sel.appendChild(o); });
  }
  function svcList() { return BA.SERVICES.filter(function (s) { return s[0]; }).map(function (s) { return [s[0], s[1]]; }); }
  function waClient(cel, nombre) {
    var n = String(cel || '').replace(/\D/g, '');
    if (n.length === 9) n = '51' + n;
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent('Hola ' + (nombre || '').split(' ')[0] + ', le saluda Jhanio de Brevant Consulting.');
  }
  function btn(label, cls, fn) { var b = h('button', cls || 'mini', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  function badge(estado) { return h('span', 'badge badge--e-' + estado, estadoLbl(estado)); }
  function err(e) { BA.alertErr(e); }

  /* ---------- selects de formularios ---------- */
  opts($('#cfEstado'), ESTADOS);
  function fillSvcSelects() {
    opts($('#cfInteres'), svcList(), '— Ninguno —');
    opts($('#pfServicio'), svcList(), '— Otro —');
  }
  fillSvcSelects();
  doc.addEventListener('admin:services', fillSvcSelects);
  opts($('#pfEstado'), ESTADOS_P);
  opts($('#cEstado'), ESTADOS, 'Todos los estados');

  /* ======================================================
     INICIO
     ====================================================== */
  function loadHome() {
    api('/dashboard').then(function (d) {
      var k = $('#crmKpis'); k.textContent = '';
      [[d.clientes, 'Clientes registrados', '', 'clientes'], [d.proyectos_activos, 'Proyectos activos', 'Vendidos, en desarrollo o validación', 'proyectos'],
       [d.tareas_vencidas.length, 'Tareas vencidas', d.tareas_vencidas.length ? 'Revísalas hoy' : 'Todo al día', 'proyectos'],
       [money(d.saldo_cents), 'Saldo por cobrar', 'Contratado − pagado', 'proyectos']].forEach(function (x, i) {
        var c = h('button', 'kpi kpi--btn' + (i === 2 && x[0] ? ' kpi--vencido' : (i === 3 ? ' kpi--programado' : ' kpi--publicado')));
        c.type = 'button'; c.setAttribute('data-go', x[3]);
        c.appendChild(h('b', null, String(x[0]))); c.appendChild(h('span', null, x[1])); if (x[2]) c.appendChild(h('small', null, x[2]));
        k.appendChild(c);
      });
      fillTasks($('#homeOverdue'), d.tareas_vencidas, 'Sin tareas vencidas 🎉', true);
      fillTasks($('#homeSoon'), d.tareas_proximas, 'Nada programado para esta semana.', false);
      var f = $('#homeFollow'); f.textContent = '';
      if (!d.seguimientos.length) f.appendChild(h('li', 'empty', 'Sin seguimientos pendientes.'));
      d.seguimientos.forEach(function (c) {
        var li = h('li', c.proximo_seguimiento < d.hoy ? 'is-late' : '');
        var a = btn(c.negocio || c.nombres, 'link', function () { openClient(c.id); });
        li.appendChild(a);
        li.appendChild(h('small', null, (c.proximo_seguimiento < d.hoy ? 'Atrasado · ' : '') + dmy(c.proximo_seguimiento) + ' · ' + estadoLbl(c.estado)));
        f.appendChild(li);
      });
    }).catch(function () {});
  }
  function fillTasks(ul, list, empty, late) {
    ul.textContent = '';
    if (!list.length) ul.appendChild(h('li', 'empty', empty));
    list.forEach(function (t) {
      var li = h('li', late ? 'is-late' : '');
      var cb = h('input'); cb.type = 'checkbox'; cb.setAttribute('aria-label', 'Completar ' + t.titulo);
      cb.addEventListener('change', function () { api('/tasks/' + t.id, { method: 'PATCH', json: { hecho: true } }).then(loadHome).catch(err); });
      li.appendChild(cb);
      var txt = h('span', 'ml__txt');
      txt.appendChild(btn(t.titulo, 'link', function () { openClient(t.client_id, t.project_id); }));
      txt.appendChild(h('small', null, t.cliente + ' · ' + t.proyecto + ' · ' + dmy(t.fecha_limite)));
      li.appendChild(txt);
      ul.appendChild(li);
    });
  }

  /* ======================================================
     CLIENTES
     ====================================================== */
  var clients = [], hoy = '', trash = false, sel = {};
  function loadClients() {
    return api('/clients' + (trash ? '?trash=1' : '')).then(function (j) { clients = j.clients; hoy = j.hoy; sel = {}; renderClients(); }).catch(function () {});
  }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function renderClients() {
    var q = norm($('#cSearch').value), est = $('#cEstado').value;
    var list = clients.filter(function (c) {
      if (est && c.estado !== est) return false;
      if (!q) return true;
      return norm([c.nombres, c.negocio, c.celular, c.doc_num, c.email, c.rubro].join(' ')).indexOf(q) !== -1;
    });
    var box = $('#cRows'); box.textContent = '';
    $('#cEmpty').hidden = list.length > 0;
    list.forEach(function (c) {
      var r = h('div', 'crow'); r.setAttribute('role', 'row');
      var c0 = h('span'); var cb = h('input'); cb.type = 'checkbox'; cb.checked = !!sel[c.id]; cb.setAttribute('aria-label', 'Seleccionar ' + c.nombres);
      cb.addEventListener('change', function () { if (cb.checked) sel[c.id] = true; else delete sel[c.id]; renderCBulk(); }); c0.appendChild(cb);
      var c1 = h('span', 'crow__who');
      c1.appendChild(btn(c.negocio || c.nombres, 'link crow__name', function () { openClient(c.id); }));
      c1.appendChild(h('small', null, (c.negocio ? c.nombres + ' · ' : '') + (c.celular || 'sin celular') + (c.rubro ? ' · ' + c.rubro : '')));
      var c2 = h('span'); c2.appendChild(badge(c.estado));
      var servs = (c.servicios || '').split(',').filter(Boolean).map(BA.svcName).filter(Boolean);
      var c3 = h('span', 'crow__svc', servs.length ? servs.join(', ') : (c.servicio_interes ? 'Interés: ' + BA.svcName(c.servicio_interes) : '—'));
      var late = c.proximo_seguimiento && c.proximo_seguimiento < hoy;
      var c4 = h('span', late ? 'is-late' : '', c.proximo_seguimiento ? (late ? '⚠ ' : '') + dmy(c.proximo_seguimiento) : '—');
      var c5 = h('span', c.saldo_cents ? 'crow__debt' : '', c.saldo_cents ? money(c.saldo_cents) : '—');
      var c6 = h('span', 'crow__act');
      if (trash) {
        c6.appendChild(btn('Restaurar', 'mini', function () { cBulk('restore', [c.id]); }));
      } else {
        if (c.celular) { var wa = h('a', 'mini mini--wa', 'WhatsApp'); wa.href = waClient(c.celular, c.nombres); wa.target = '_blank'; wa.rel = 'noopener noreferrer'; c6.appendChild(wa); }
        c6.appendChild(btn('Abrir', 'mini', function () { openClient(c.id); }));
      }
      [c0, c1, c2, c3, c4, c5, c6].forEach(function (x) { x.setAttribute('role', 'cell'); r.appendChild(x); });
      box.appendChild(r);
    });
    $('#cSelAll').checked = list.length > 0 && list.every(function (c) { return sel[c.id]; });
    renderCBulk();
  }
  function renderCBulk() {
    var ids = Object.keys(sel);
    $('#cBulk').hidden = !ids.length;
    $('#cBulkCount').textContent = ids.length + (ids.length === 1 ? ' seleccionado' : ' seleccionados');
    var b = $('#cBulkBtns'); b.textContent = '';
    if (trash) {
      b.appendChild(btn('Restaurar', 'mini', function () { cBulk('restore', ids); }));
      b.appendChild(btn('Eliminar definitivamente', 'mini mini--danger', function () { cBulk('purge', ids); }));
    } else b.appendChild(btn('Enviar a la papelera', 'mini mini--danger', function () { cBulk('delete', ids); }));
  }
  function cBulk(action, ids) {
    var n = ids.length;
    if (action === 'delete' && !confirm('¿Enviar ' + n + (n === 1 ? ' cliente' : ' clientes') + ' a la papelera? Podrás restaurarlos.')) return;
    if (action === 'purge' && !confirm('¿Eliminar definitivamente ' + n + (n === 1 ? ' cliente' : ' clientes') + ' con sus proyectos, tareas, comentarios y archivos? No se puede deshacer.')) return;
    api('/clients/bulk', { method: 'POST', json: { action: action, ids: ids } }).then(loadClients).catch(err);
  }
  $('#cSearch').addEventListener('input', renderClients);
  $('#cEstado').addEventListener('change', renderClients);
  $('#cSelAll').addEventListener('change', function (e) {
    sel = {};
    if (e.target.checked) $$('#cRows .crow').forEach(function (r, i) { /* marca los visibles */ });
    if (e.target.checked) {
      var q = norm($('#cSearch').value), est = $('#cEstado').value;
      clients.forEach(function (c) {
        if (est && c.estado !== est) return;
        if (q && norm([c.nombres, c.negocio, c.celular, c.doc_num, c.email, c.rubro].join(' ')).indexOf(q) === -1) return;
        sel[c.id] = true;
      });
    }
    renderClients();
  });
  $$('#cTabs .tab').forEach(function (t) {
    t.addEventListener('click', function () {
      trash = t.getAttribute('data-trash') === '1';
      $$('#cTabs .tab').forEach(function (x) { x.classList.toggle('is-on', x === t); });
      loadClients();
    });
  });

  /* ---------- formulario de cliente ---------- */
  var cDlg = $('#clientDlg'), cForm = $('#clientForm'), editingClient = null;
  function openClientForm(c) {
    editingClient = c || null;
    $('#clientDlgTitle').textContent = c ? 'Editar datos del cliente' : 'Nuevo cliente';
    cForm.reset();
    var today = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
    var v = c || { estado: 'nuevo', primer_contacto: today };
    ['nombres', 'negocio', 'doc_num', 'celular', 'email', 'rubro', 'direccion', 'estado', 'servicio_interes', 'primer_contacto', 'proximo_seguimiento', 'notas'].forEach(function (k) {
      if (cForm.elements[k]) cForm.elements[k].value = v[k] || '';
    });
    cForm.elements.consentimiento.checked = !!v.consentimiento;
    $('#clientMsg').textContent = '';
    cDlg.showModal();
    $('#cfNombres').focus();
  }
  doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-new-client]')) openClientForm(null); });
  cForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = {};
    Array.prototype.forEach.call(cForm.elements, function (el) { if (el.name && el.type !== 'checkbox') data[el.name] = el.value.trim(); });
    data.consentimiento = cForm.elements.consentimiento.checked;
    if (!data.nombres) { $('#clientMsg').textContent = 'Escribe los nombres y apellidos.'; return; }
    var req = editingClient ? api('/clients/' + editingClient.id, { method: 'PATCH', json: data }) : api('/clients', { method: 'POST', json: data });
    req.then(function (j) {
      cDlg.close();
      openClient(editingClient ? editingClient.id : j.id);
    }).catch(function (er) { $('#clientMsg').textContent = er.message; });
  });

  /* ======================================================
     FICHA DEL CLIENTE
     ====================================================== */
  var current = null, focusProject = null;
  function openClient(id, projectId) {
    focusProject = projectId || null;
    current = { id: id };
    BA.go('cliente');
  }
  function loadClient() {
    if (!current) return;
    api('/clients/' + current.id).then(function (d) { current = d; current.id = d.client.id; renderClient(); }).catch(err);
  }
  function dl(pairs) {
    var d = h('dl', 'facts');
    pairs.forEach(function (p) { if (!p[1]) return; d.appendChild(h('dt', null, p[0])); var dd = h('dd'); if (p[1].nodeType) dd.appendChild(p[1]); else dd.textContent = p[1]; d.appendChild(dd); });
    return d;
  }
  function renderClient() {
    var d = current, c = d.client, box = $('#clientDetail'); box.textContent = '';
    var activos = d.projects.filter(function (p) { return !p.deleted_at; });

    /* Cabecera */
    var head = h('div', 'chead');
    var t = h('div', 'chead__t');
    t.appendChild(h('h1', null, c.negocio || c.nombres));
    if (c.negocio) t.appendChild(h('p', 'lead', c.nombres));
    if (c.deleted_at) t.appendChild(h('p', 'warn', 'Este cliente está en la papelera.'));
    head.appendChild(t);
    var acts = h('div', 'chead__a');
    var est = h('select', 'estado-sel'); est.setAttribute('aria-label', 'Estado comercial'); opts(est, ESTADOS); est.value = c.estado;
    est.className = 'estado-sel badge--e-' + c.estado;
    est.addEventListener('change', function () { api('/clients/' + c.id, { method: 'PATCH', json: { estado: est.value } }).then(loadClient).catch(err); });
    acts.appendChild(est);
    if (c.celular) { var wa = h('a', 'btn btn--wa-sm', 'WhatsApp'); wa.href = waClient(c.celular, c.nombres); wa.target = '_blank'; wa.rel = 'noopener noreferrer'; acts.appendChild(wa); }
    acts.appendChild(btn('Editar datos', 'btn btn--line btn--sm', function () { openClientForm(c); }));
    acts.appendChild(btn('+ Cotización', 'btn btn--line btn--sm', function () { doc.dispatchEvent(new CustomEvent('ventas:new-quote', { detail: c.id })); }));
    acts.appendChild(btn('+ Pago', 'btn btn--line btn--sm', function () { doc.dispatchEvent(new CustomEvent('ventas:new-payment', { detail: { client_id: c.id } })); }));
    acts.appendChild(btn('+ Nuevo proyecto', 'btn btn--primary btn--sm', function () { openProjectForm(null); }));
    head.appendChild(acts);
    box.appendChild(head);

    /* Datos + resumen */
    var grid = h('div', 'cgrid');
    var p1 = h('section', 'panel');
    p1.appendChild(h('h2', null, 'Datos del cliente'));
    var mail = null; if (c.email) { mail = h('a', null, c.email); mail.href = 'mailto:' + c.email; }
    p1.appendChild(dl([
      ['Celular', c.celular], ['Correo', mail], [c.doc_tipo || 'Documento', c.doc_num], ['Rubro', c.rubro], ['Dirección', c.direccion],
      ['Primer contacto', dmy(c.primer_contacto)], ['Servicio de interés', BA.svcName(c.servicio_interes)],
      ['Promociones', c.consentimiento ? 'Acepta recibir promociones' + (c.consentimiento_fecha ? ' (desde ' + dmy(c.consentimiento_fecha) + ')' : '') : 'No ha dado su consentimiento'], ['Notas', c.notas]
    ]));
    grid.appendChild(p1);

    var tot = activos.reduce(function (a, p) { if (p.estado !== 'cancelado') { a.cot += p.cotizado_cents; a.con += p.contratado_cents; a.pag += p.pagado_cents; } return a; }, { cot: 0, con: 0, pag: 0 });
    var p2 = h('section', 'panel');
    p2.appendChild(h('h2', null, 'Resumen'));
    var money4 = h('div', 'money');
    [['Cotizado', tot.cot], ['Contratado', tot.con], ['Pagado', tot.pag], ['Saldo pendiente', Math.max(0, tot.con - tot.pag)]].forEach(function (m, i) {
      var x = h('div', i === 3 && m[1] ? 'is-debt' : ''); x.appendChild(h('small', null, m[0])); x.appendChild(h('b', null, money(m[1]))); money4.appendChild(x);
    });
    p2.appendChild(money4);
    var seg = h('div', 'seg');
    seg.appendChild(h('label', null, 'Próximo seguimiento'));
    var si = h('input'); si.type = 'date'; si.value = c.proximo_seguimiento || '';
    si.addEventListener('change', function () { api('/clients/' + c.id, { method: 'PATCH', json: { proximo_seguimiento: si.value } }).then(loadClient).catch(err); });
    seg.appendChild(si);
    if (c.proximo_seguimiento && c.proximo_seguimiento < d.hoy) seg.appendChild(h('span', 'warn', '⚠ Atrasado'));
    p2.appendChild(seg);
    var hist = activos.map(function (p) { return BA.svcName(p.servicio) || p.nombre; });
    if (hist.length) p2.appendChild(h('p', 'hist', 'Servicios adquiridos: ' + hist.join(', ')));
    grid.appendChild(p2);
    box.appendChild(grid);

    /* Proyectos */
    var ps = h('section', 'block');
    ps.appendChild(h('h2', null, 'Proyectos (' + activos.length + ')'));
    if (!activos.length) {
      var e = h('div', 'panel empty-cta');
      e.appendChild(h('p', null, 'Este cliente aún no tiene proyectos.'));
      e.appendChild(btn('+ Crear el primer proyecto', 'btn btn--primary', function () { openProjectForm(null); }));
      ps.appendChild(e);
    }
    activos.forEach(function (p) { ps.appendChild(projectCard(p, d)); });
    var borr = d.projects.filter(function (p) { return p.deleted_at; });
    if (borr.length) {
      var det = h('details', 'deleted');
      det.appendChild(h('summary', null, 'Proyectos eliminados (' + borr.length + ')'));
      borr.forEach(function (p) {
        var r = h('div', 'deleted__row'); r.appendChild(h('span', null, p.nombre));
        r.appendChild(btn('Restaurar', 'mini', function () { api('/projects/' + p.id, { method: 'PATCH', json: { deleted: false } }).then(loadClient).catch(err); }));
        det.appendChild(r);
      });
      ps.appendChild(det);
    }
    box.appendChild(ps);

    /* Comentarios y archivos */
    var cg = h('div', 'cgrid');
    cg.appendChild(commentsPanel(d));
    cg.appendChild(filesPanel(d));
    box.appendChild(cg);

    /* Acciones finales */
    var foot = h('div', 'cfoot');
    if (c.deleted_at) foot.appendChild(btn('Restaurar cliente', 'mini', function () { api('/clients/bulk', { method: 'POST', json: { action: 'restore', ids: [c.id] } }).then(loadClient).catch(err); }));
    else foot.appendChild(btn('Enviar cliente a la papelera', 'mini mini--danger', function () {
      if (!confirm('¿Enviar a «' + (c.negocio || c.nombres) + '» a la papelera? Podrás restaurarlo.')) return;
      api('/clients/bulk', { method: 'POST', json: { action: 'delete', ids: [c.id] } }).then(function () { BA.go('clientes'); }).catch(err);
    }));
    box.appendChild(foot);

    doc.dispatchEvent(new CustomEvent('crm:client', { detail: d }));

    if (focusProject) {
      var el = doc.getElementById('p-' + focusProject);
      if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('is-focus'); }
      focusProject = null;
    }
  }

  function projectCard(p, d) {
    var card = h('article', 'pcard'); card.id = 'p-' + p.id;
    var head = h('div', 'pcard__head');
    var t = h('div');
    t.appendChild(h('h3', null, p.nombre));
    t.appendChild(h('small', null, (BA.svcName(p.servicio) || 'Servicio personalizado')));
    head.appendChild(t);
    var right = h('div', 'pcard__a');
    var est = h('select', 'estado-sel badge--e-' + p.estado); est.setAttribute('aria-label', 'Estado del proyecto'); opts(est, ESTADOS_P); est.value = p.estado;
    est.addEventListener('change', function () { api('/projects/' + p.id, { method: 'PATCH', json: { estado: est.value } }).then(loadClient).catch(err); });
    right.appendChild(est);
    right.appendChild(btn('Editar', 'mini', function () { openProjectForm(p); }));
    right.appendChild(btn('Eliminar', 'mini mini--danger', function () {
      if (!confirm('¿Eliminar el proyecto «' + p.nombre + '»? Podrás restaurarlo desde esta ficha.')) return;
      api('/projects/' + p.id, { method: 'PATCH', json: { deleted: true } }).then(loadClient).catch(err);
    }));
    head.appendChild(right);
    card.appendChild(head);

    /* avance */
    var prog = h('div', 'prog');
    var bar = h('div', 'prog__bar'); var fill = h('span'); fill.style.width = p.avance + '%'; bar.appendChild(fill);
    prog.appendChild(h('b', 'prog__n', p.avance + '%'));
    prog.appendChild(bar);
    prog.appendChild(h('small', null, p.tareas_hechas + ' de ' + p.total_tareas + ' tareas' + (p.vencidas ? ' · ' : '')));
    if (p.vencidas) prog.appendChild(h('small', 'warn', '⚠ ' + p.vencidas + (p.vencidas === 1 ? ' vencida' : ' vencidas')));
    card.appendChild(prog);

    /* datos */
    var meta = h('div', 'pmeta');
    function mi(l, v, cls) { if (!v) return; var x = h('div', cls || ''); x.appendChild(h('small', null, l)); if (v.nodeType) x.appendChild(v); else x.appendChild(h('b', null, v)); meta.appendChild(x); }
    mi('Inicio', dmy(p.fecha_inicio));
    var late = p.fecha_entrega && p.fecha_entrega < d.hoy && ['entregado', 'mantenimiento', 'cancelado'].indexOf(p.estado) === -1;
    mi('Entrega', (late ? '⚠ ' : '') + dmy(p.fecha_entrega), late ? 'is-late' : '');
    mi('Mantenimiento hasta', dmy(p.mant_hasta));
    mi('Contratado', p.contratado_cents ? money(p.contratado_cents) : '');
    mi('Pagado', p.pagado_cents ? money(p.pagado_cents) : '');
    mi('Saldo', p.saldo_cents ? money(p.saldo_cents) : '', p.saldo_cents ? 'is-debt' : '');
    if (p.enlace) { var a = h('a', null, 'Abrir ↗'); a.href = p.enlace; a.target = '_blank'; a.rel = 'noopener noreferrer'; mi('Entregado en', a); }
    if (meta.children.length) card.appendChild(meta);

    /* checklist */
    var tasks = d.tasks.filter(function (x) { return x.project_id === p.id; });
    var ul = h('ul', 'checklist');
    tasks.forEach(function (tk, i) { ul.appendChild(taskRow(tk, i, tasks.length, d.hoy)); });
    card.appendChild(ul);
    card.appendChild(addTaskForm(p));
    return card;
  }

  function taskRow(tk, i, n, hoyD) {
    var li = h('li', 'task' + (tk.hecho ? ' is-done' : ''));
    var late = !tk.hecho && tk.fecha_limite && tk.fecha_limite < hoyD;
    if (late) li.classList.add('is-late');
    var cb = h('input'); cb.type = 'checkbox'; cb.checked = !!tk.hecho; cb.setAttribute('aria-label', 'Marcar «' + tk.titulo + '» como ' + (tk.hecho ? 'pendiente' : 'completada'));
    cb.addEventListener('change', function () { api('/tasks/' + tk.id, { method: 'PATCH', json: { hecho: cb.checked } }).then(loadClient).catch(err); });
    li.appendChild(cb);
    var title = h('span', 'task__t', tk.titulo); title.title = 'Doble clic para editar';
    title.addEventListener('dblclick', function () {
      var inp = h('input', 'task__edit'); inp.value = tk.titulo; inp.maxLength = 160;
      title.replaceWith(inp); inp.focus(); inp.select();
      var save = function () { var v = inp.value.trim(); if (v && v !== tk.titulo) api('/tasks/' + tk.id, { method: 'PATCH', json: { titulo: v } }).then(loadClient).catch(err); else loadClient(); };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } if (e.key === 'Escape') { inp.value = tk.titulo; inp.blur(); } });
      inp.addEventListener('blur', save, { once: true });
    });
    li.appendChild(title);
    var pr = h('select', 'prio-sel prio-sel--' + tk.prioridad); pr.setAttribute('aria-label', 'Prioridad'); opts(pr, PRIO); pr.value = tk.prioridad;
    pr.addEventListener('change', function () { api('/tasks/' + tk.id, { method: 'PATCH', json: { prioridad: pr.value } }).then(loadClient).catch(err); });
    li.appendChild(pr);
    var dt = h('input', 'task__date'); dt.type = 'date'; dt.value = tk.fecha_limite || ''; dt.setAttribute('aria-label', 'Fecha límite');
    dt.addEventListener('change', function () { api('/tasks/' + tk.id, { method: 'PATCH', json: { fecha_limite: dt.value } }).then(loadClient).catch(err); });
    li.appendChild(dt);
    var rs = h('input', 'task__who'); rs.value = tk.responsable || ''; rs.maxLength = 60; rs.setAttribute('aria-label', 'Responsable'); rs.placeholder = 'Responsable';
    rs.addEventListener('change', function () { api('/tasks/' + tk.id, { method: 'PATCH', json: { responsable: rs.value } }).then(loadClient).catch(err); });
    li.appendChild(rs);
    var ac = h('span', 'task__a');
    var up = btn('↑', 'icon-btn', function () { api('/tasks/' + tk.id, { method: 'PATCH', json: { move: 'up' } }).then(loadClient).catch(err); }); up.disabled = i === 0; up.setAttribute('aria-label', 'Subir');
    var dn = btn('↓', 'icon-btn', function () { api('/tasks/' + tk.id, { method: 'PATCH', json: { move: 'down' } }).then(loadClient).catch(err); }); dn.disabled = i === n - 1; dn.setAttribute('aria-label', 'Bajar');
    var del = btn('✕', 'icon-btn icon-btn--danger', function () { if (confirm('¿Eliminar la tarea «' + tk.titulo + '»?')) api('/tasks/' + tk.id, { method: 'DELETE' }).then(loadClient).catch(err); }); del.setAttribute('aria-label', 'Eliminar tarea');
    ac.appendChild(up); ac.appendChild(dn); ac.appendChild(del);
    li.appendChild(ac);
    return li;
  }

  function addTaskForm(p) {
    var f = h('form', 'addtask');
    var t = h('input'); t.placeholder = 'Nueva tarea…'; t.maxLength = 160; t.required = true; t.setAttribute('aria-label', 'Nueva tarea');
    var dt = h('input'); dt.type = 'date'; dt.setAttribute('aria-label', 'Fecha límite');
    var pr = h('select'); opts(pr, PRIO); pr.value = 'media'; pr.setAttribute('aria-label', 'Prioridad');
    var rs = h('input'); rs.value = 'Jhanio'; rs.maxLength = 60; rs.setAttribute('aria-label', 'Responsable');
    var b = h('button', 'btn btn--primary btn--sm', 'Agregar'); b.type = 'submit';
    [t, dt, pr, rs, b].forEach(function (x) { f.appendChild(x); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!t.value.trim()) return;
      api('/projects/' + p.id + '/tasks', { method: 'POST', json: { titulo: t.value, fecha_limite: dt.value, prioridad: pr.value, responsable: rs.value } })
        .then(function () { focusProject = p.id; loadClient(); }).catch(err);
    });
    return f;
  }

  function projSelect(d, withGeneral) {
    var s = h('select');
    var list = d.projects.filter(function (p) { return !p.deleted_at; }).map(function (p) { return [p.id, p.nombre]; });
    opts(s, list, withGeneral);
    return s;
  }
  function pname(d, id) { for (var i = 0; i < d.projects.length; i++) if (d.projects[i].id === id) return d.projects[i].nombre; return ''; }

  function commentsPanel(d) {
    var p = h('section', 'panel');
    p.appendChild(h('h2', null, 'Comentarios y avances'));
    var f = h('form', 'cform');
    var ta = h('textarea'); ta.rows = 3; ta.maxLength = 3000; ta.placeholder = 'Ej.: Pendiente recibir la confirmación del cliente sobre los precios y horarios de atención.'; ta.setAttribute('aria-label', 'Comentario');
    var row = h('div', 'cform__row');
    var tipo = h('select'); opts(tipo, [['comentario', 'Comentario u observación'], ['avance', 'Registro de avance']]); tipo.setAttribute('aria-label', 'Tipo');
    var ps = projSelect(d, 'General (sin proyecto)'); ps.setAttribute('aria-label', 'Proyecto');
    var b = h('button', 'btn btn--primary btn--sm', 'Guardar'); b.type = 'submit';
    row.appendChild(tipo); row.appendChild(ps); row.appendChild(b);
    f.appendChild(ta); f.appendChild(row);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!ta.value.trim()) return;
      api('/comments', { method: 'POST', json: { client_id: d.client.id, project_id: ps.value || null, tipo: tipo.value, texto: ta.value } }).then(loadClient).catch(err);
    });
    p.appendChild(f);
    var ul = h('ol', 'timeline');
    if (!d.comments.length) ul.appendChild(h('li', 'empty', 'Aún no hay comentarios.'));
    d.comments.forEach(function (c) {
      var li = h('li', 'tl tl--' + c.tipo);
      var m = h('div', 'tl__meta');
      m.appendChild(h('span', 'tl__tipo', c.tipo === 'avance' ? 'Avance' : 'Comentario'));
      m.appendChild(h('time', null, when(c.created_at)));
      m.appendChild(h('span', null, '· ' + c.usuario));
      if (c.project_id) m.appendChild(h('span', 'tl__proj', '· ' + pname(d, c.project_id)));
      m.appendChild(btn('Eliminar', 'link link--danger', function () { if (confirm('¿Eliminar este comentario?')) api('/comments/' + c.id, { method: 'DELETE' }).then(loadClient).catch(err); }));
      li.appendChild(m);
      li.appendChild(h('p', null, c.texto));
      ul.appendChild(li);
    });
    p.appendChild(ul);
    return p;
  }

  function filesPanel(d) {
    var p = h('section', 'panel');
    p.appendChild(h('h2', null, 'Archivos y documentos'));
    var row = h('div', 'cform__row');
    var ps = projSelect(d, 'General (sin proyecto)'); ps.setAttribute('aria-label', 'Proyecto del archivo');
    var lab = h('label', 'btn btn--line btn--sm', 'Adjuntar archivos'); var id = 'fUp' + Date.now(); lab.htmlFor = id;
    var inp = h('input', 'sr'); inp.type = 'file'; inp.id = id; inp.multiple = true;
    inp.accept = '.pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.pptx,.zip,.txt,.csv';
    var msg = h('span', 'note');
    inp.addEventListener('change', function () {
      var files = Array.prototype.slice.call(inp.files || []); inp.value = '';
      if (!files.length) return;
      var fd = new FormData(); fd.append('client_id', d.client.id); if (ps.value) fd.append('project_id', ps.value);
      files.forEach(function (f) { fd.append('files', f); });
      msg.textContent = 'Subiendo…';
      api('/files', { method: 'POST', body: fd }).then(loadClient).catch(function (er) { msg.textContent = '✕ ' + er.message; });
    });
    row.appendChild(ps); row.appendChild(lab); row.appendChild(inp); row.appendChild(msg);
    p.appendChild(row);
    p.appendChild(h('p', 'hint', 'PDF, imágenes, Word, Excel, PowerPoint, ZIP, TXT o CSV · máx. 10 MB. Solo tú puedes descargarlos.'));
    var ul = h('ul', 'files');
    if (!d.files.length) ul.appendChild(h('li', 'empty', 'Sin archivos adjuntos.'));
    d.files.forEach(function (f) {
      var li = h('li');
      var a = h('a', null, f.nombre); a.href = '/api/admin/files/' + f.id; a.setAttribute('download', f.nombre);
      li.appendChild(a);
      li.appendChild(h('small', null, kb(f.bytes) + ' · ' + when(f.created_at) + (f.project_id ? ' · ' + pname(d, f.project_id) : '')));
      li.appendChild(btn('Eliminar', 'link link--danger', function () { if (confirm('¿Eliminar «' + f.nombre + '»? No se puede deshacer.')) api('/files/' + f.id, { method: 'DELETE' }).then(loadClient).catch(err); }));
      ul.appendChild(li);
    });
    p.appendChild(ul);
    return p;
  }

  /* ---------- formulario de proyecto ---------- */
  var pDlg = $('#projectDlg'), pForm = $('#projectForm'), editingProject = null;
  function updSaldo() {
    var n = function (k) { return Number(String(pForm.elements[k].value || '0').replace(',', '.')) || 0; };
    var s = Math.max(0, n('contratado') - n('pagado'));
    $('#pfSaldo').textContent = 'Saldo pendiente: ' + money(Math.round(s * 100));
  }
  ['contratado', 'pagado'].forEach(function (k) { pForm.elements[k].addEventListener('input', updSaldo); });
  $('#pfServicio').addEventListener('change', function () {
    if (!editingProject && !pForm.elements.nombre.dataset.touched) {
      var s = $('#pfServicio');
      pForm.elements.nombre.value = s.value ? s.options[s.selectedIndex].text : '';
    }
  });
  pForm.elements.nombre.addEventListener('input', function () { pForm.elements.nombre.dataset.touched = '1'; });
  function openProjectForm(p) {
    editingProject = p || null;
    pForm.reset(); delete pForm.elements.nombre.dataset.touched;
    $('#projectDlgTitle').textContent = p ? 'Editar proyecto' : 'Nuevo proyecto';
    $('#pfPlantillaRow').hidden = !!p;
    var today = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
    var c = current && current.client;
    var v = p ? {
      servicio: p.servicio || '', nombre: p.nombre, estado: p.estado, enlace: p.enlace || '',
      cotizado: soles(p.cotizado_cents), contratado: soles(p.contratado_cents), adelanto: soles(p.adelanto_cents), pagado: soles(p.pagado_cents),
      fecha_inicio: p.fecha_inicio || '', fecha_entrega: p.fecha_entrega || '', mant_hasta: p.mant_hasta || ''
    } : { servicio: (c && c.servicio_interes) || '', estado: 'en_desarrollo', fecha_inicio: today };
    Object.keys(v).forEach(function (k) { if (pForm.elements[k]) pForm.elements[k].value = v[k]; });
    if (!p) { var s = $('#pfServicio'); pForm.elements.nombre.value = s.value ? s.options[s.selectedIndex].text : ''; }
    $('#projectMsg').textContent = '';
    updSaldo();
    pDlg.showModal();
  }
  pForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = {};
    ['servicio', 'nombre', 'estado', 'enlace', 'cotizado', 'contratado', 'adelanto', 'pagado', 'fecha_inicio', 'fecha_entrega', 'mant_hasta'].forEach(function (k) { data[k] = pForm.elements[k].value.trim(); });
    if (!data.nombre) { $('#projectMsg').textContent = 'Escribe el nombre del proyecto.'; return; }
    if (data.fecha_inicio && data.fecha_entrega && data.fecha_entrega < data.fecha_inicio) { $('#projectMsg').textContent = 'La entrega no puede ser antes del inicio.'; return; }
    var req;
    if (editingProject) req = api('/projects/' + editingProject.id, { method: 'PATCH', json: data });
    else { data.client_id = current.client.id; data.plantilla = $('#pfPlantilla').checked; req = api('/projects', { method: 'POST', json: data }); }
    req.then(function (j) { pDlg.close(); focusProject = editingProject ? editingProject.id : j.id; loadClient(); }).catch(function (er) { $('#projectMsg').textContent = er.message; });
  });

  /* ======================================================
     PROYECTOS Y TAREAS (vista general)
     ====================================================== */
  var pData = null, tFilter = 'vencidas';
  function loadProjects() {
    api('/projects').then(function (j) { pData = j; renderProjects(); renderTasks(); }).catch(function () {});
  }
  function renderProjects() {
    var box = $('#pProyectos'); box.textContent = '';
    var list = pData.projects.filter(function (p) { return p.estado !== 'cancelado'; });
    if (!list.length) { box.appendChild(h('p', 'empty', 'Aún no hay proyectos. Crea uno desde la ficha de un cliente.')); return; }
    var groups = [['Activos', ['vendido', 'en_desarrollo', 'en_validacion', 'cotizado']], ['Entregados y en mantenimiento', ['entregado', 'mantenimiento']]];
    groups.forEach(function (g) {
      var items = list.filter(function (p) { return g[1].indexOf(p.estado) !== -1; });
      if (!items.length) return;
      box.appendChild(h('h2', 'sub', g[0] + ' (' + items.length + ')'));
      var grid = h('div', 'pgrid');
      items.forEach(function (p) {
        var c = h('button', 'pmini'); c.type = 'button';
        c.addEventListener('click', function () { openClient(p.client_id, p.id); });
        var top = h('div', 'pmini__top'); top.appendChild(badge(p.estado));
        if (p.vencidas) top.appendChild(h('span', 'warn', '⚠ ' + p.vencidas + (p.vencidas === 1 ? ' vencida' : ' vencidas')));
        c.appendChild(top);
        c.appendChild(h('b', null, p.nombre));
        c.appendChild(h('small', null, p.negocio || p.nombres));
        var bar = h('div', 'prog__bar'); var fill = h('span'); fill.style.width = p.avance + '%'; bar.appendChild(fill);
        c.appendChild(bar);
        var late = p.fecha_entrega && p.fecha_entrega < pData.hoy && ['entregado', 'mantenimiento'].indexOf(p.estado) === -1;
        c.appendChild(h('small', late ? 'is-late' : '', p.avance + '% · ' + p.tareas_hechas + '/' + p.total_tareas + ' tareas' + (p.fecha_entrega ? ' · entrega ' + dmy(p.fecha_entrega) : '') + (p.saldo_cents ? ' · saldo ' + money(p.saldo_cents) : '')));
        grid.appendChild(c);
      });
      box.appendChild(grid);
    });
  }
  function renderTasks() {
    var ul = $('#pTaskList'); ul.textContent = '';
    var hoyD = pData.hoy, en7 = new Date(new Date(hoyD + 'T00:00:00Z').getTime() + 7 * 86400e3).toISOString().slice(0, 10);
    var list = pData.tasks.filter(function (t) {
      if (t.hecho) return false;
      if (tFilter === 'vencidas') return t.fecha_limite && t.fecha_limite < hoyD;
      if (tFilter === 'semana') return t.fecha_limite && t.fecha_limite >= hoyD && t.fecha_limite <= en7;
      return true;
    });
    if (!list.length) ul.appendChild(h('li', 'empty', tFilter === 'vencidas' ? 'No tienes tareas vencidas 🎉' : 'No hay tareas aquí.'));
    list.forEach(function (t) {
      var late = t.fecha_limite && t.fecha_limite < hoyD;
      var li = h('li', 'tl-task' + (late ? ' is-late' : ''));
      var cb = h('input'); cb.type = 'checkbox'; cb.setAttribute('aria-label', 'Completar ' + t.titulo);
      cb.addEventListener('change', function () { api('/tasks/' + t.id, { method: 'PATCH', json: { hecho: true } }).then(loadProjects).catch(err); });
      li.appendChild(cb);
      var txt = h('span', 'ml__txt');
      txt.appendChild(btn(t.titulo, 'link', function () { openClient(t.client_id, t.project_id); }));
      txt.appendChild(h('small', null, t.cliente + ' · ' + t.proyecto + (t.responsable ? ' · ' + t.responsable : '')));
      li.appendChild(txt);
      li.appendChild(h('span', 'chip chip--' + t.prioridad, 'Prioridad ' + t.prioridad));
      li.appendChild(h('span', 'tl-task__date', t.fecha_limite ? (late ? '⚠ ' : '') + dmy(t.fecha_limite) : 'Sin fecha'));
      ul.appendChild(li);
    });
  }
  $$('#pTabs .tab').forEach(function (t) {
    t.addEventListener('click', function () {
      $$('#pTabs .tab').forEach(function (x) { x.classList.toggle('is-on', x === t); });
      var tareas = t.getAttribute('data-ptab') === 'tareas';
      $('#pProyectos').hidden = tareas; $('#pTareas').hidden = !tareas;
    });
  });
  $$('#tFilter .tab').forEach(function (t) {
    t.addEventListener('click', function () {
      tFilter = t.getAttribute('data-tf');
      $$('#tFilter .tab').forEach(function (x) { x.classList.toggle('is-on', x === t); });
      if (pData) renderTasks();
    });
  });

  BA.openClient = openClient;
  BA.reloadClient = function () { if (current && current.client) loadClient(); };
  BA.ESTADOS = ESTADOS;

  /* ---------- navegación ---------- */
  doc.addEventListener('admin:view', function (e) {
    var v = e.detail;
    $$('.side__item').forEach(function (b) { if (v === 'cliente') b.classList.toggle('is-on', b.getAttribute('data-view') === 'clientes'); });
    if (v === 'home') loadHome();
    if (v === 'clientes') loadClients();
    if (v === 'cliente') loadClient();
    if (v === 'proyectos') loadProjects();
  });
})();
