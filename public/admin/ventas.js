/* Brevant Consulting — Cotizaciones y Ventas (pagos, deudas, gastos, rentabilidad). Usa window.BA. */
(function () {
  'use strict';
  var BA = window.BA; if (!BA) return;
  var api = BA.api, h = BA.h, $ = BA.$, $$ = BA.$$, doc = document;

  function money(c) { return 'S/ ' + ((c || 0) / 100).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dmy(d) { if (!d) return ''; var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function hoy() { return new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10); }
  function btn(l, c, f) { var b = h('button', c || 'mini', l); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }
  function err(e) { BA.alertErr(e); }
  function num(v) { var n = Number(String(v || '').replace(',', '.')); return isFinite(n) ? n : 0; }
  function opts(sel, list, empty) {
    sel.textContent = '';
    if (empty !== undefined) { var o0 = h('option', null, empty); o0.value = ''; sel.appendChild(o0); }
    list.forEach(function (e) { var o = h('option', null, e[1]); o.value = e[0]; sel.appendChild(o); });
  }
  function waTo(cel, text) {
    var n = String(cel || '').replace(/\D/g, ''); if (n.length === 9) n = '51' + n;
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text);
  }
  var EST_Q = { borrador: 'Borrador', enviada: 'Enviada', aceptada: 'Aceptada', rechazada: 'Rechazada' };
  var METODO = { yape: 'Yape', plin: 'Plin', transferencia: 'Transferencia', efectivo: 'Efectivo', tarjeta: 'Tarjeta', otro: 'Otro' };
  var CONCEPTO = { adelanto: 'Adelanto', saldo: 'Saldo', pago: 'Pago', mantenimiento: 'Mantenimiento' };
  var CAT = { dominio: 'Dominio', hosting: 'Alojamiento', licencias: 'Licencias', publicidad: 'Publicidad', herramientas: 'Herramientas', transporte: 'Transporte', otros: 'Otros' };

  var clientsCache = null;
  function clients() {
    return api('/clients').then(function (j) { clientsCache = j.clients; return j.clients; });
  }
  function clientOpts(sel, list) { opts(sel, list.map(function (c) { return [c.id, (c.negocio ? c.negocio + ' — ' : '') + c.nombres]; }), '— Elige un cliente —'); }
  function svcObj(slug) { for (var i = 0; i < BA.SERVICES.length; i++) if (BA.SERVICES[i][0] === slug) return BA.SERVICES[i][3]; return null; }

  /* ======================================================
     COTIZACIONES
     ====================================================== */
  var quotes = [], qHoy = '', qFilter = 'todas', qTrash = false;
  function loadQuotes() {
    return api('/quotes' + (qTrash ? '?trash=1' : '')).then(function (j) { quotes = j.quotes; qHoy = j.hoy; renderQuotes(); }).catch(function () {});
  }
  function renderQuotes() {
    var tabs = $('#qTabs'); tabs.textContent = '';
    var cnt = { todas: 0, borrador: 0, enviada: 0, aceptada: 0, rechazada: 0 };
    if (!qTrash) quotes.forEach(function (q) { cnt.todas++; cnt[q.estado]++; });
    [['todas', 'Todas'], ['borrador', 'Borradores'], ['enviada', 'Enviadas'], ['aceptada', 'Aceptadas'], ['rechazada', 'Rechazadas'], ['papelera', 'Papelera']].forEach(function (t) {
      var on = qTrash ? t[0] === 'papelera' : qFilter === t[0];
      var b = btn(t[1] + (t[0] !== 'papelera' ? ' ' : ''), 'tab' + (on ? ' is-on' : ''), function () {
        var wasTrash = qTrash; qTrash = t[0] === 'papelera'; qFilter = qTrash ? 'todas' : t[0];
        if (wasTrash !== qTrash) loadQuotes(); else renderQuotes();
      });
      if (t[0] !== 'papelera') b.appendChild(h('span', 'tab__n', String(cnt[t[0]])));
      tabs.appendChild(b);
    });
    var q = ($('#qSearch').value || '').toLowerCase();
    var list = quotes.filter(function (x) { return (qFilter === 'todas' || x.estado === qFilter) && (!q || (x.numero + ' ' + x.cliente).toLowerCase().indexOf(q) !== -1); });
    var box = $('#qTable'); box.textContent = '';
    $('#qEmpty').hidden = list.length > 0;
    if (!list.length) return;
    var head = h('div', 'qrow qrow--head');
    ['Número', 'Cliente', 'Fecha', 'Vence', 'Total', 'Estado', ''].forEach(function (t) { head.appendChild(h('span', null, t)); });
    box.appendChild(head);
    list.forEach(function (x) {
      var r = h('div', 'qrow');
      r.appendChild(h('b', null, x.numero));
      var cl = h('span', 'qrow__cli'); cl.appendChild(btn(x.cliente, 'link', function () { BA.openClient(x.client_id); })); cl.appendChild(h('small', null, x.resumen || '')); r.appendChild(cl);
      r.appendChild(h('span', null, dmy(x.fecha)));
      var vencida = x.vence < qHoy && (x.estado === 'borrador' || x.estado === 'enviada');
      r.appendChild(h('span', vencida ? 'is-late' : '', (vencida ? '⚠ ' : '') + dmy(x.vence)));
      r.appendChild(h('b', null, money(x.total_cents)));
      r.appendChild(h('span', 'badge badge--q-' + x.estado, EST_Q[x.estado]));
      var a = h('span', 'qrow__act');
      if (qTrash) {
        a.appendChild(btn('Restaurar', 'mini', function () { qBulk('restore', [x.id]); }));
        a.appendChild(btn('Eliminar definitivamente', 'mini mini--danger', function () { qBulk('purge', [x.id]); }));
      } else {
        var pdf = h('a', 'mini', 'PDF'); pdf.href = '/admin/cotizacion.html?id=' + x.id; pdf.target = '_blank'; pdf.rel = 'noopener'; a.appendChild(pdf);
        a.appendChild(btn('Editar', 'mini', function () { openQuote(x.id); }));
        if (x.celular && x.estado !== 'aceptada') a.appendChild(btn('Enviar por WhatsApp', 'mini mini--wa', function () { sendQuote(x); }));
        if (x.estado !== 'aceptada') a.appendChild(btn('Aceptada → venta', 'mini mini--ok', function () { convert(x); }));
        else if (x.project_id) a.appendChild(btn('Ver proyecto', 'mini', function () { BA.openClient(x.client_id, x.project_id); }));
        a.appendChild(btn('Duplicar', 'mini', function () { api('/quotes/' + x.id + '/duplicate', { method: 'POST' }).then(loadQuotes).catch(err); }));
        a.appendChild(btn('Eliminar', 'mini mini--danger', function () { qBulk('delete', [x.id]); }));
      }
      r.appendChild(a);
      box.appendChild(r);
    });
  }
  function qBulk(action, ids) {
    if (action === 'delete' && !confirm('¿Enviar la cotización a la papelera? Podrás restaurarla.')) return;
    if (action === 'purge' && !confirm('¿Eliminar definitivamente? No se puede deshacer.')) return;
    api('/quotes/bulk', { method: 'POST', json: { action: action, ids: ids } }).then(loadQuotes).catch(err);
  }
  function sendQuote(x) {
    var link = location.origin + '/admin/cotizacion.html?id=' + x.id;
    var text = 'Hola, le saluda Jhanio de Brevant Consulting. Le comparto la cotización ' + x.numero + ' por ' + money(x.total_cents) + ' (válida hasta el ' + dmy(x.vence) + '). Le adjunto el PDF. Quedo atento a sus consultas.';
    window.open(waTo(x.celular, text), '_blank', 'noopener');
    window.open(link, '_blank', 'noopener');
    var p = x.estado === 'borrador' ? api('/quotes/' + x.id, { method: 'PATCH', json: { estado: 'enviada' } }) : Promise.resolve();
    p.then(function () { return api('/communications', { method: 'POST', json: { client_id: x.client_id, texto: text } }); }).then(loadQuotes).catch(err);
  }
  function convert(x) {
    if (!confirm('¿El cliente aceptó la cotización ' + x.numero + ' por ' + money(x.total_cents) + '?\n\nSe marcará como aceptada y se creará el proyecto (con su lista de tareas) como «Vendido».')) return;
    api('/quotes/' + x.id + '/convert', { method: 'POST' }).then(function (j) {
      if (confirm('¡Venta registrada! ¿Quieres registrar ahora el adelanto del 50% (' + money(Math.round(x.total_cents / 2)) + ')?')) {
        openPayment({ client_id: x.client_id, project_id: j.project_id, monto: (Math.round(x.total_cents / 2) / 100).toFixed(2), concepto: 'adelanto' });
      }
      loadQuotes();
    }).catch(err);
  }
  $('#qSearch').addEventListener('input', renderQuotes);

  /* ---------- editor de cotización ---------- */
  var qDlg = $('#quoteDlg'), qForm = $('#quoteForm'), qEditing = null;
  function itemRow(it) {
    var r = h('div', 'qitem');
    var s = h('select'); s.setAttribute('aria-label', 'Servicio');
    opts(s, BA.SERVICES.filter(function (x) { return x[0]; }).map(function (x) { return [x[0], x[1]]; }), '— Libre —');
    s.value = it.servicio || '';
    var d = h('input'); d.value = it.descripcion || ''; d.maxLength = 300; d.setAttribute('aria-label', 'Descripción'); d.placeholder = 'Descripción del ítem';
    var c = h('input'); c.value = it.cantidad || 1; c.inputMode = 'decimal'; c.setAttribute('aria-label', 'Cantidad');
    var p = h('input'); p.value = it.precio !== undefined ? it.precio : ''; p.inputMode = 'decimal'; p.setAttribute('aria-label', 'Precio unitario');
    var imp = h('b', 'qitem__imp', 'S/ 0.00');
    var del = btn('✕', 'icon-btn icon-btn--danger', function () { r.remove(); totals(); }); del.setAttribute('aria-label', 'Quitar ítem');
    s.addEventListener('change', function () {
      var o = svcObj(s.value);
      if (o) {
        d.value = o.nombre + (o.plazo ? ' — entrega: ' + o.plazo : '');
        var pc = o.precio_promo_cents !== null && o.precio_promo_cents !== undefined ? o.precio_promo_cents : o.precio_cents;
        p.value = pc !== null && pc !== undefined ? (pc / 100).toFixed(2) : '';
      }
      totals();
    });
    [c, p].forEach(function (x) { x.addEventListener('input', totals); });
    [s, d, c, p, imp, del].forEach(function (x) { r.appendChild(x); });
    r._get = function () { return { servicio: s.value || null, descripcion: d.value.trim(), cantidad: num(c.value) || 1, precio: p.value }; };
    r._imp = imp;
    return r;
  }
  function totals() {
    var sub = 0;
    $$('#qfItems .qitem').forEach(function (r) { var v = r._get(); var i = Math.round(v.cantidad * num(v.precio) * 100); sub += i; r._imp.textContent = money(i); });
    var t = $('#qfDescTipo').value, v = num($('#qfDescVal').value), desc = 0;
    if (t === 'porc') desc = Math.round(sub * Math.min(100, v) / 100);
    if (t === 'monto') desc = Math.min(sub, Math.round(v * 100));
    $('#qfSub').textContent = money(sub); $('#qfDesc').textContent = '− ' + money(desc); $('#qfTotal').textContent = money(sub - desc);
    $('#qfDescVal').disabled = !t;
  }
  $('#qfDescTipo').addEventListener('change', totals); $('#qfDescVal').addEventListener('input', totals);
  $('#qfAdd').addEventListener('click', function () { $('#qfItems').appendChild(itemRow({})); });

  function openQuote(id, clientId) {
    qEditing = null; qForm.reset(); $('#qfItems').textContent = ''; $('#quoteMsg').textContent = '';
    Promise.all([clients(), id ? api('/quotes/' + id) : api('/settings')]).then(function (r) {
      clientOpts($('#qfClient'), r[0]);
      if (id) {
        var q = r[1].quote; qEditing = q;
        $('#quoteDlgTitle').textContent = 'Editar cotización'; $('#quoteNum').textContent = q.numero; $('#quoteNum').hidden = false;
        $('#qfClient').value = q.client_id; $('#qfClient').disabled = true;
        $('#qfFecha').value = q.fecha; $('#qfVal').value = q.validez_dias;
        $('#qfDescTipo').value = q.descuento_tipo || ''; $('#qfDescVal').value = q.descuento_valor || '';
        $('#qfNotas').value = q.notas || ''; $('#qfCond').value = q.condiciones || ''; $('#qfEstado').value = q.estado;
        r[1].items.forEach(function (i) { $('#qfItems').appendChild(itemRow({ servicio: i.servicio, descripcion: i.descripcion, cantidad: i.cantidad, precio: (i.precio_cents / 100).toFixed(2) })); });
      } else {
        var st = r[1].settings;
        $('#quoteDlgTitle').textContent = 'Nueva cotización'; $('#quoteNum').hidden = true;
        $('#qfClient').disabled = false; $('#qfClient').value = clientId || '';
        $('#qfFecha').value = hoy(); $('#qfVal').value = st.validez_dias || 15; $('#qfCond').value = st.condiciones || ''; $('#qfEstado').value = 'borrador';
        var c = (clientsCache || []).filter(function (x) { return x.id === clientId; })[0];
        var it = {};
        if (c && c.servicio_interes) {
          var o = svcObj(c.servicio_interes);
          if (o) { var pc = o.precio_promo_cents !== null && o.precio_promo_cents !== undefined ? o.precio_promo_cents : o.precio_cents; it = { servicio: o.slug, descripcion: o.nombre + (o.plazo ? ' — entrega: ' + o.plazo : ''), cantidad: 1, precio: pc !== null && pc !== undefined ? (pc / 100).toFixed(2) : '' }; }
        }
        $('#qfItems').appendChild(itemRow(it));
      }
      totals();
      qDlg.showModal();
    }).catch(err);
  }
  qForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var items = $$('#qfItems .qitem').map(function (r) { return r._get(); }).filter(function (i) { return i.descripcion; });
    var data = { fecha: $('#qfFecha').value, validez_dias: $('#qfVal').value, descuento_tipo: $('#qfDescTipo').value, descuento_valor: $('#qfDescVal').value,
      notas: $('#qfNotas').value, condiciones: $('#qfCond').value, estado: $('#qfEstado').value, items: items };
    if (!qEditing && !$('#qfClient').value) { $('#quoteMsg').textContent = 'Elige un cliente.'; return; }
    if (!items.length) { $('#quoteMsg').textContent = 'Agrega al menos un ítem con descripción.'; return; }
    var req = qEditing ? api('/quotes/' + qEditing.id, { method: 'PATCH', json: data }) : api('/quotes', { method: 'POST', json: Object.assign({ client_id: $('#qfClient').value }, data) });
    req.then(function () { qDlg.close(); loadQuotes(); BA.reloadClient(); }).catch(function (er) { $('#quoteMsg').textContent = er.message; });
  });
  doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-new-quote]')) openQuote(null); });
  doc.addEventListener('ventas:new-quote', function (e) { openQuote(null, e.detail); });

  /* ======================================================
     VENTAS Y PAGOS
     ====================================================== */
  var sales = null, sTab = 'deudas';
  function loadSales() { return api('/sales').then(function (j) { sales = j; renderSales(); }).catch(function () {}); }
  function renderSales() {
    var m = sales.hoy.slice(0, 7);
    var cobrado = 0, gastos = 0, deuda = 0;
    sales.payments.forEach(function (p) { if (p.fecha.slice(0, 7) === m) cobrado += p.monto_cents; });
    sales.expenses.forEach(function (x) { if (x.fecha.slice(0, 7) === m) gastos += x.monto_cents; });
    sales.deudas.forEach(function (d) { deuda += d.saldo_cents; });
    var k = $('#sKpis'); k.textContent = '';
    [[money(cobrado), 'Cobrado este mes', 'kpi--publicado'], [money(deuda), 'Por cobrar', deuda ? 'kpi--vencido' : 'kpi--publicado'], [money(gastos), 'Gastos este mes', ''], [money(cobrado - gastos), 'Utilidad del mes', 'kpi--programado']].forEach(function (x) {
      var d = h('div', 'kpi ' + x[2]); d.appendChild(h('b', null, x[0])); d.appendChild(h('span', null, x[1])); k.appendChild(d);
    });
    var box = $('#sBody'); box.textContent = '';
    if (sTab === 'deudas') {
      if (!sales.deudas.length) { box.appendChild(h('p', 'empty', 'No hay saldos pendientes. ¡Todo cobrado! 🎉')); return; }
      var t = h('div', 'table');
      var hd = h('div', 'srow srow--head'); ['Cliente / proyecto', 'Contratado', 'Pagado', 'Saldo', 'Entrega', ''].forEach(function (x) { hd.appendChild(h('span', null, x)); }); t.appendChild(hd);
      sales.deudas.forEach(function (d) {
        var r = h('div', 'srow');
        var c = h('span', 'qrow__cli'); c.appendChild(btn(d.cliente, 'link', function () { BA.openClient(d.client_id, d.id); })); c.appendChild(h('small', null, d.nombre)); r.appendChild(c);
        r.appendChild(h('span', null, money(d.contratado_cents))); r.appendChild(h('span', null, money(d.pagado_cents)));
        r.appendChild(h('b', 'is-debt-t', money(d.saldo_cents)));
        var late = d.fecha_entrega && d.fecha_entrega < sales.hoy;
        r.appendChild(h('span', late ? 'is-late' : '', d.fecha_entrega ? dmy(d.fecha_entrega) : '—'));
        var a = h('span', 'qrow__act');
        a.appendChild(btn('Registrar pago', 'mini mini--ok', function () { openPayment({ client_id: d.client_id, project_id: d.id, monto: (d.saldo_cents / 100).toFixed(2), concepto: d.pagado_cents ? 'saldo' : 'adelanto' }); }));
        if (d.celular) {
          var w = h('a', 'mini mini--wa', 'Recordar por WhatsApp');
          var txt = 'Hola, le saluda Jhanio de Brevant Consulting. Le recordamos el saldo pendiente de ' + money(d.saldo_cents) + ' por «' + d.nombre + '». Puede pagar por Yape o Plin al 933 431 802. ¡Muchas gracias!';
          w.href = waTo(d.celular, txt); w.target = '_blank'; w.rel = 'noopener noreferrer';
          w.addEventListener('click', function () { api('/communications', { method: 'POST', json: { client_id: d.client_id, texto: txt } }).catch(function () {}); });
          a.appendChild(w);
        }
        r.appendChild(a); t.appendChild(r);
      });
      box.appendChild(t);
    }
    if (sTab === 'pagos') {
      if (!sales.payments.length) { box.appendChild(h('p', 'empty', 'Aún no registras pagos.')); return; }
      var t2 = h('div', 'table');
      var hd2 = h('div', 'prow prow--head'); ['Fecha', 'Cliente / proyecto', 'Concepto', 'Método', 'Monto', 'Comprobante', ''].forEach(function (x) { hd2.appendChild(h('span', null, x)); }); t2.appendChild(hd2);
      sales.payments.forEach(function (p) {
        var r = h('div', 'prow');
        r.appendChild(h('span', null, dmy(p.fecha)));
        var c = h('span', 'qrow__cli'); c.appendChild(btn(p.cliente, 'link', function () { BA.openClient(p.client_id, p.project_id); })); c.appendChild(h('small', null, p.proyecto || 'Sin proyecto' + (p.nota ? ' · ' + p.nota : ''))); r.appendChild(c);
        r.appendChild(h('span', null, CONCEPTO[p.concepto] || p.concepto)); r.appendChild(h('span', null, METODO[p.metodo] || p.metodo));
        r.appendChild(h('b', null, money(p.monto_cents)));
        var f = h('span');
        if (p.file_id) { var a = h('a', null, 'Ver'); a.href = '/api/admin/files/' + p.file_id; a.setAttribute('download', p.comprobante || 'comprobante'); f.appendChild(a); } else f.textContent = '—';
        r.appendChild(f);
        r.appendChild(btn('Anular', 'link link--danger', function () { if (confirm('¿Anular este pago de ' + money(p.monto_cents) + '? El saldo del proyecto se recalculará.')) api('/payments/' + p.id, { method: 'DELETE' }).then(loadSales).catch(err); }));
        t2.appendChild(r);
      });
      box.appendChild(t2);
    }
    if (sTab === 'gastos') {
      if (!sales.expenses.length) { box.appendChild(h('p', 'empty', 'Aún no registras gastos.')); return; }
      var t3 = h('div', 'table');
      var hd3 = h('div', 'erow erow--head'); ['Fecha', 'Descripción', 'Categoría', 'Proyecto', 'Monto', ''].forEach(function (x) { hd3.appendChild(h('span', null, x)); }); t3.appendChild(hd3);
      sales.expenses.forEach(function (x) {
        var r = h('div', 'erow');
        r.appendChild(h('span', null, dmy(x.fecha))); r.appendChild(h('span', null, x.descripcion || '—')); r.appendChild(h('span', null, CAT[x.categoria] || x.categoria));
        r.appendChild(h('span', null, x.proyecto || 'General')); r.appendChild(h('b', null, money(x.monto_cents)));
        r.appendChild(btn('Anular', 'link link--danger', function () { if (confirm('¿Anular este gasto?')) api('/expenses/' + x.id, { method: 'DELETE' }).then(loadSales).catch(err); }));
        t3.appendChild(r);
      });
      box.appendChild(t3);
    }
    if (sTab === 'rent') {
      if (!sales.rentabilidad.length) { box.appendChild(h('p', 'empty', 'Registra proyectos, pagos y gastos para ver la rentabilidad.')); return; }
      var t4 = h('div', 'table');
      var hd4 = h('div', 'rrow rrow--head'); ['Servicio', 'Proyectos', 'Ingresos cobrados', 'Gastos', 'Utilidad', 'Margen'].forEach(function (x) { hd4.appendChild(h('span', null, x)); }); t4.appendChild(hd4);
      sales.rentabilidad.forEach(function (x) {
        var r = h('div', 'rrow'); var u = x.ingresos - x.gastos;
        r.appendChild(h('b', null, BA.svcName(x.servicio) || 'Otros / personalizados'));
        r.appendChild(h('span', null, String(x.proyectos))); r.appendChild(h('span', null, money(x.ingresos))); r.appendChild(h('span', null, money(x.gastos)));
        r.appendChild(h('b', u < 0 ? 'is-late' : '', money(u)));
        var mg = x.ingresos ? Math.round(u / x.ingresos * 100) : 0;
        var bar = h('span', 'mbar'); var fill = h('i'); fill.style.width = Math.max(0, Math.min(100, mg)) + '%'; bar.appendChild(fill); bar.appendChild(h('em', null, x.ingresos ? mg + '%' : '—'));
        r.appendChild(bar);
        t4.appendChild(r);
      });
      box.appendChild(t4);
    }
  }
  $$('#sTabs .tab').forEach(function (t) {
    t.addEventListener('click', function () { sTab = t.getAttribute('data-st'); $$('#sTabs .tab').forEach(function (x) { x.classList.toggle('is-on', x === t); }); if (sales) renderSales(); });
  });

  /* ---------- registrar pago ---------- */
  var pDlg = $('#payDlg'), pForm = $('#payForm'), pProjects = [];
  function loadPayProjects(cid, selected) {
    var ps = $('#pyProject');
    if (!cid) { opts(ps, [], '— Sin proyecto —'); $('#pySaldo').textContent = ''; return Promise.resolve(); }
    return api('/clients/' + cid).then(function (d) {
      pProjects = d.projects.filter(function (p) { return !p.deleted_at; });
      opts(ps, pProjects.map(function (p) { return [p.id, p.nombre + (p.saldo_cents ? ' (saldo ' + money(p.saldo_cents) + ')' : '')]; }), '— Sin proyecto —');
      ps.value = selected || (pProjects.length === 1 ? pProjects[0].id : '');
      showSaldo();
    });
  }
  function showSaldo() {
    var p = pProjects.filter(function (x) { return x.id === $('#pyProject').value; })[0];
    $('#pySaldo').textContent = p ? 'Contratado ' + money(p.contratado_cents) + ' · pagado ' + money(p.pagado_cents) + ' · saldo ' + money(p.saldo_cents) : '';
  }
  $('#pyProject').addEventListener('change', showSaldo);
  $('#pyClient').addEventListener('change', function () { loadPayProjects($('#pyClient').value); });
  function openPayment(pre) {
    pre = pre || {};
    pForm.reset(); $('#payMsg').textContent = '';
    clients().then(function (list) {
      clientOpts($('#pyClient'), list);
      $('#pyClient').value = pre.client_id || '';
      $('#pyFecha').value = hoy();
      if (pre.monto) $('#pyMonto').value = pre.monto;
      if (pre.concepto) $('#pyConcepto').value = pre.concepto;
      return loadPayProjects(pre.client_id, pre.project_id);
    }).then(function () { pDlg.showModal(); }).catch(err);
  }
  pForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!$('#pyClient').value) { $('#payMsg').textContent = 'Elige un cliente.'; return; }
    if (!(num($('#pyMonto').value) > 0)) { $('#payMsg').textContent = 'Indica el monto pagado.'; return; }
    var fd = new FormData(pForm);
    api('/payments', { method: 'POST', body: fd }).then(function () { pDlg.close(); loadSales(); BA.reloadClient(); }).catch(function (er) { $('#payMsg').textContent = er.message; });
  });
  doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-new-payment]')) openPayment({}); });
  doc.addEventListener('ventas:new-payment', function (e) { openPayment(e.detail); });

  /* ---------- registrar gasto ---------- */
  var eDlg = $('#expDlg'), eForm = $('#expForm');
  function openExpense() {
    eForm.reset(); $('#expMsg').textContent = ''; $('#exFecha').value = hoy();
    api('/projects').then(function (j) {
      opts($('#exProject'), j.projects.map(function (p) { return [p.id, (p.negocio || p.nombres) + ' — ' + p.nombre]; }), 'General (no asociado a un proyecto)');
      eDlg.showModal();
    }).catch(err);
  }
  eForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!(num($('#exMonto').value) > 0)) { $('#expMsg').textContent = 'Indica el monto.'; return; }
    api('/expenses', { method: 'POST', json: { monto: $('#exMonto').value, fecha: $('#exFecha').value, categoria: $('#exCat').value, project_id: $('#exProject').value, descripcion: $('#exDesc').value } })
      .then(function () { eDlg.close(); loadSales(); }).catch(function (er) { $('#expMsg').textContent = er.message; });
  });
  doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-new-expense]')) openExpense(); });

  /* ---------- en la ficha del cliente: cotizaciones y pagos ---------- */
  doc.addEventListener('crm:client', function (e) {
    var d = e.detail, cid = d.client.id;
    var block = h('section', 'block');
    block.appendChild(h('h2', null, 'Cotizaciones y pagos'));
    var grid = h('div', 'cgrid'); block.appendChild(grid);
    var pq = h('section', 'panel'); pq.appendChild(h('h2', null, 'Cotizaciones')); var ulq = h('ul', 'mini-list'); pq.appendChild(ulq);
    var pp = h('section', 'panel'); pp.appendChild(h('h2', null, 'Pagos recibidos')); var ulp = h('ul', 'mini-list'); pp.appendChild(ulp);
    grid.appendChild(pq); grid.appendChild(pp);
    var foot = $('#clientDetail .cfoot');
    $('#clientDetail').insertBefore(block, foot);
    Promise.all([api('/quotes'), api('/sales')]).then(function (r) {
      var qs = r[0].quotes.filter(function (q) { return q.client_id === cid; });
      if (!qs.length) ulq.appendChild(h('li', 'empty', 'Sin cotizaciones.'));
      qs.forEach(function (q) {
        var li = h('li');
        var a = h('a', 'link', q.numero + ' · ' + money(q.total_cents)); a.href = '/admin/cotizacion.html?id=' + q.id; a.target = '_blank'; a.rel = 'noopener';
        li.appendChild(a); li.appendChild(h('small', null, dmy(q.fecha) + ' · ' + EST_Q[q.estado]));
        ulq.appendChild(li);
      });
      var ps = r[1].payments.filter(function (p) { return p.client_id === cid; });
      if (!ps.length) ulp.appendChild(h('li', 'empty', 'Sin pagos registrados.'));
      ps.forEach(function (p) {
        var li = h('li'); li.appendChild(h('b', null, money(p.monto_cents) + ' · ' + (CONCEPTO[p.concepto] || p.concepto)));
        li.appendChild(h('small', null, dmy(p.fecha) + ' · ' + (METODO[p.metodo] || p.metodo) + (p.proyecto ? ' · ' + p.proyecto : '')));
        ulp.appendChild(li);
      });
    }).catch(function () {});
  });

  doc.addEventListener('admin:view', function (e) {
    if (e.detail === 'cotizaciones') loadQuotes();
    if (e.detail === 'ventas') loadSales();
  });
})();
