/* Brevant Consulting — Marketing y fidelización + Calendario. Usa window.BA. */
(function () {
  'use strict';
  var BA = window.BA; if (!BA) return;
  var api = BA.api, h = BA.h, $ = BA.$, $$ = BA.$$, doc = document;
  function btn(l, c, f) { var b = h('button', c || 'mini', l); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }
  function err(e) { BA.alertErr(e); }
  function dmy(d) { if (!d) return ''; var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function when(iso) { return new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function hoy() { return new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10); }
  function opts(sel, list, empty) {
    sel.textContent = '';
    if (empty !== undefined) { var o0 = h('option', null, empty); o0.value = ''; sel.appendChild(o0); }
    list.forEach(function (e) { var o = h('option', null, e[1]); o.value = e[0]; sel.appendChild(o); });
  }
  function waTo(cel, text) { var n = String(cel || '').replace(/\D/g, ''); if (n.length === 9) n = '51' + n; return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text); }
  function estadoLbl(k) { var e = (BA.ESTADOS || []).filter(function (x) { return x[0] === k; })[0]; return e ? e[1] : k; }
  function fill(tpl, c, servicio) {
    return String(tpl || '')
      .replace(/\{nombre\}/g, (c.nombres || '').split(' ')[0])
      .replace(/\{negocio\}/g, c.negocio || 'su negocio')
      .replace(/\{servicio\}/g, servicio || BA.svcName(c.servicio_interes) || 'nuestros servicios');
  }

  /* ======================================================
     MARKETING
     ====================================================== */
  var M = null, mTab = 'campana', picked = {};
  var f = { rubro: '', estado: '', comprado: '', interes: '', consent: true, tpl: '', servicio: '' };
  function load() { return api('/marketing').then(function (j) { M = j; render(); }).catch(function () {}); }
  function render() {
    var box = $('#mBody'); box.textContent = '';
    if (mTab === 'campana') campana(box);
    if (mTab === 'oport') oportunidades(box);
    if (mTab === 'plantillas') plantillas(box);
    if (mTab === 'historial') historial(box);
  }
  function segment() {
    return M.clients.filter(function (c) {
      var serv = (c.servicios || '').split(',').filter(Boolean);
      if (f.rubro && (c.rubro || '') !== f.rubro) return false;
      if (f.estado && c.estado !== f.estado) return false;
      if (f.comprado === '_ninguno' && serv.length) return false;
      if (f.comprado && f.comprado !== '_ninguno' && serv.indexOf(f.comprado) === -1) return false;
      if (f.interes && c.servicio_interes !== f.interes) return false;
      if (f.consent && !c.consentimiento) return false;
      return !!c.celular;
    });
  }
  function campana(box) {
    var svcs = BA.SERVICES.filter(function (s) { return s[0]; }).map(function (s) { return [s[0], s[1]]; });
    var panel = h('section', 'panel');
    panel.appendChild(h('h2', null, '1. Elige a quién'));
    var fl = h('div', 'filters');
    var rubros = M.clients.map(function (c) { return c.rubro; }).filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
    var sR = h('select'); opts(sR, rubros.map(function (r) { return [r, r]; }), 'Todos los rubros'); sR.value = f.rubro; sR.setAttribute('aria-label', 'Rubro');
    var sE = h('select'); opts(sE, BA.ESTADOS || [], 'Todos los estados'); sE.value = f.estado; sE.setAttribute('aria-label', 'Estado');
    var sC = h('select'); opts(sC, [['_ninguno', 'Aún no compra nada']].concat(svcs), 'Compró cualquier servicio'); sC.value = f.comprado; sC.setAttribute('aria-label', 'Servicio adquirido');
    var sI = h('select'); opts(sI, svcs, 'Cualquier interés'); sI.value = f.interes; sI.setAttribute('aria-label', 'Servicio de interés');
    var lc = h('label', 'check'); var cc = h('input'); cc.type = 'checkbox'; cc.checked = f.consent; lc.appendChild(cc); lc.appendChild(doc.createTextNode(' Solo clientes que aceptan promociones'));
    [sR, sE, sC, sI, lc].forEach(function (x) { fl.appendChild(x); });
    [[sR, 'rubro'], [sE, 'estado'], [sC, 'comprado'], [sI, 'interes']].forEach(function (p) { p[0].addEventListener('change', function () { f[p[1]] = p[0].value; picked = {}; render(); }); });
    cc.addEventListener('change', function () { f.consent = cc.checked; picked = {}; render(); });
    panel.appendChild(fl);

    panel.appendChild(h('h2', 'mt', '2. Elige el mensaje'));
    var fl2 = h('div', 'filters');
    var sT = h('select'); opts(sT, M.templates.map(function (t) { return [t.id, t.nombre + (t.promocional ? ' (promoción)' : '')]; }), '— Elige una plantilla —'); sT.value = f.tpl; sT.setAttribute('aria-label', 'Plantilla');
    var sS = h('select'); opts(sS, svcs, '{servicio} = interés de cada cliente'); sS.value = f.servicio; sS.setAttribute('aria-label', 'Servicio a ofrecer');
    sT.addEventListener('change', function () { f.tpl = sT.value; var t = tpl(); if (t && t.promocional) f.consent = true; render(); });
    sS.addEventListener('change', function () { f.servicio = sS.value; render(); });
    fl2.appendChild(sT); fl2.appendChild(sS);
    panel.appendChild(fl2);
    var t = tpl();
    if (t) panel.appendChild(h('p', 'tplprev', t.texto));
    box.appendChild(panel);

    var seg = segment();
    var p2 = h('section', 'panel');
    var hd = h('div', 'view__head');
    hd.appendChild(h('h2', null, '3. Envía (' + seg.length + (seg.length === 1 ? ' cliente)' : ' clientes)')));
    var acts = h('div', 'view__actions');
    acts.appendChild(btn('Programar recordatorio de seguimiento', 'mini', function () {
      var ids = Object.keys(picked); if (!ids.length) { alert('Marca al menos un cliente de la lista.'); return; }
      var d = prompt('¿Para qué fecha programas el seguimiento? (AAAA-MM-DD)', hoy());
      if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
      Promise.all(ids.map(function (id) {
        var c = M.clients.filter(function (x) { return x.id === id; })[0];
        return api('/events', { method: 'POST', json: { titulo: 'Seguimiento comercial: ' + (c.negocio || c.nombres), tipo: 'seguimiento', fecha: d, client_id: id, nota: t ? t.nombre : '' } });
      })).then(function () { alert('Listo: ' + ids.length + ' recordatorio(s) en el calendario.'); picked = {}; render(); }).catch(err);
    }));
    hd.appendChild(acts); p2.appendChild(hd);
    p2.appendChild(h('p', 'hint', 'WhatsApp no permite envíos masivos automáticos desde un número personal: cada botón abre el chat con el mensaje listo y queda registrado en el historial.'));
    var ul = h('ul', 'mlist');
    if (!seg.length) ul.appendChild(h('li', 'empty', f.consent ? 'Ningún cliente con celular y consentimiento coincide con el filtro. Marca el consentimiento en la ficha de cada cliente.' : 'Ningún cliente coincide con el filtro.'));
    seg.forEach(function (c) {
      var li = h('li');
      var cb = h('input'); cb.type = 'checkbox'; cb.checked = !!picked[c.id]; cb.setAttribute('aria-label', 'Seleccionar ' + c.nombres);
      cb.addEventListener('change', function () { if (cb.checked) picked[c.id] = true; else delete picked[c.id]; });
      li.appendChild(cb);
      var tx = h('span', 'ml__txt');
      tx.appendChild(btn(c.negocio || c.nombres, 'link', function () { BA.openClient(c.id); }));
      var serv = (c.servicios || '').split(',').filter(Boolean).map(BA.svcName).filter(Boolean);
      tx.appendChild(h('small', null, [c.rubro, estadoLbl(c.estado), serv.length ? 'Compró: ' + serv.join(', ') : '', c.ultimo_contacto ? 'Último mensaje: ' + when(c.ultimo_contacto) : 'Sin mensajes'].filter(Boolean).join(' · ')));
      li.appendChild(tx);
      li.appendChild(btn('Preparar mensaje', 'mini mini--wa', function () { compose(c, t ? t.texto : '', t ? t.id : null, f.servicio ? BA.svcName(f.servicio) : ''); }));
      ul.appendChild(li);
    });
    p2.appendChild(ul);
    box.appendChild(p2);
  }
  function tpl() { return M.templates.filter(function (x) { return x.id === f.tpl; })[0]; }

  var mDlg = $('#msgDlg'), mForm = $('#msgForm'), mCtx = null;
  function compose(c, texto, tplId, servicio) {
    mCtx = { c: c, tplId: tplId };
    $('#msgTo').textContent = 'Para: ' + (c.negocio ? c.negocio + ' — ' : '') + c.nombres + ' · ' + c.celular;
    $('#msgText').value = fill(texto || 'Hola {nombre}, le saluda Jhanio de Brevant Consulting. ', c, servicio);
    mDlg.showModal();
  }
  mForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = $('#msgText').value.trim(); if (!t || !mCtx) return;
    window.open(waTo(mCtx.c.celular, t), '_blank', 'noopener');
    api('/communications', { method: 'POST', json: { client_id: mCtx.c.id, template_id: mCtx.tplId, texto: t } }).then(function () { mDlg.close(); load(); }).catch(err);
  });

  function oportunidades(box) {
    var p = h('section', 'panel');
    p.appendChild(h('h2', null, 'Venta cruzada y renovaciones'));
    p.appendChild(h('p', 'hint', 'Sugerencias según lo que cada cliente ya compró y los mantenimientos que vencen en los próximos 30 días.'));
    var ul = h('ul', 'mlist');
    if (!M.sugerencias.length) ul.appendChild(h('li', 'empty', 'Cuando tus clientes tengan proyectos vendidos o entregados aparecerán aquí las oportunidades.'));
    M.sugerencias.forEach(function (s) {
      var li = h('li');
      var tx = h('span', 'ml__txt');
      tx.appendChild(btn(s.cliente + ' → ' + (BA.svcName(s.ofrecer) || s.ofrecer), 'link', function () { BA.openClient(s.client_id); }));
      tx.appendChild(h('small', null, s.motivo + (s.consentimiento ? '' : ' · ⚠ sin consentimiento para promociones')));
      li.appendChild(tx);
      var c = M.clients.filter(function (x) { return x.id === s.client_id; })[0];
      if (c && c.celular) li.appendChild(btn('Preparar mensaje', 'mini mini--wa', function () {
        compose(c, 'Hola {nombre}, le saluda Jhanio de Brevant Consulting. Viendo cómo va {negocio}, creo que {servicio} le puede ayudar. ¿Le cuento en 5 minutos cómo funciona?', null, BA.svcName(s.ofrecer));
      }));
      li.appendChild(btn('Cotizar', 'mini', function () { BA.go('cotizaciones'); doc.dispatchEvent(new CustomEvent('ventas:new-quote', { detail: s.client_id })); }));
      ul.appendChild(li);
    });
    p.appendChild(ul); box.appendChild(p);
  }

  function plantillas(box) {
    var p = h('section', 'panel');
    p.appendChild(h('h2', null, 'Plantillas de mensajes'));
    p.appendChild(h('p', 'hint', 'Variables: {nombre} (primer nombre), {negocio} y {servicio}. Las marcadas como promoción solo se envían a clientes con consentimiento.'));
    var form = h('form', 'tplform');
    var n = h('input'); n.placeholder = 'Nombre de la plantilla'; n.maxLength = 80; n.setAttribute('aria-label', 'Nombre');
    var tx = h('textarea'); tx.rows = 3; tx.maxLength = 1000; tx.placeholder = 'Hola {nombre}, …'; tx.setAttribute('aria-label', 'Texto');
    var lp = h('label', 'check'); var cp = h('input'); cp.type = 'checkbox'; lp.appendChild(cp); lp.appendChild(doc.createTextNode(' Es promocional'));
    var sb = h('button', 'btn btn--primary btn--sm', 'Agregar plantilla'); sb.type = 'submit';
    var editId = null;
    [n, tx, lp, sb].forEach(function (x) { form.appendChild(x); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var body = { nombre: n.value, texto: tx.value, promocional: cp.checked };
      (editId ? api('/templates/' + editId, { method: 'PATCH', json: body }) : api('/templates', { method: 'POST', json: body })).then(load).catch(err);
    });
    p.appendChild(form);
    var ul = h('ul', 'mlist');
    M.templates.forEach(function (t) {
      var li = h('li');
      var s = h('span', 'ml__txt'); s.appendChild(h('b', null, t.nombre + (t.promocional ? ' · promoción' : ''))); s.appendChild(h('small', null, t.texto));
      li.appendChild(s);
      li.appendChild(btn('Editar', 'mini', function () { editId = t.id; n.value = t.nombre; tx.value = t.texto; cp.checked = !!t.promocional; sb.textContent = 'Guardar cambios'; n.focus(); }));
      li.appendChild(btn('Eliminar', 'mini mini--danger', function () { if (confirm('¿Eliminar la plantilla «' + t.nombre + '»?')) api('/templates/' + t.id, { method: 'DELETE' }).then(load).catch(err); }));
      ul.appendChild(li);
    });
    p.appendChild(ul); box.appendChild(p);
  }

  function historial(box) {
    var p = h('section', 'panel');
    p.appendChild(h('h2', null, 'Historial de comunicaciones'));
    var ol = h('ol', 'timeline');
    if (!M.communications.length) ol.appendChild(h('li', 'empty', 'Aún no envías mensajes desde el panel.'));
    M.communications.forEach(function (m) {
      var li = h('li', 'tl');
      var meta = h('div', 'tl__meta'); meta.appendChild(h('span', 'tl__tipo', 'WhatsApp')); meta.appendChild(h('time', null, when(m.created_at)));
      meta.appendChild(btn('· ' + m.cliente, 'link', function () { BA.openClient(m.client_id); }));
      li.appendChild(meta); li.appendChild(h('p', null, m.texto));
      ol.appendChild(li);
    });
    p.appendChild(ol); box.appendChild(p);
  }
  $$('#mTabs .tab').forEach(function (t) {
    t.addEventListener('click', function () { mTab = t.getAttribute('data-mt'); $$('#mTabs .tab').forEach(function (x) { x.classList.toggle('is-on', x === t); }); if (M) render(); });
  });

  /* ======================================================
     CALENDARIO
     ====================================================== */
  var TIPOS = {
    reunion: ['Reunión', '#0b55d4'], consultoria: ['Consultoría', '#6d28d9'], entrega: ['Entrega', '#047857'], mantenimiento: ['Mantenimiento', '#0e7490'],
    renovacion: ['Renovación', '#b45309'], cobro: ['Cobro', '#c2410c'], seguimiento: ['Seguimiento', '#db2777'], tarea: ['Tarea', '#475569'], cotizacion: ['Vence cotización', '#7c3aed'], otro: ['Otro', '#64748b']
  };
  var cur = hoy().slice(0, 7), calItems = [], calHoy = hoy(), selDay = null;
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function addDays(d, n) { return new Date(new Date(d + 'T00:00:00Z').getTime() + n * 86400e3).toISOString().slice(0, 10); }
  function gridStart(ym) { var first = ym + '-01'; var wd = (new Date(first + 'T00:00:00Z').getUTCDay() + 6) % 7; return addDays(first, -wd); }
  function loadCal() {
    var from = gridStart(cur), to = addDays(from, 41);
    return api('/calendar?from=' + from + '&to=' + to).then(function (j) { calItems = j.items; calHoy = j.hoy; renderCal(); }).catch(function () {});
  }
  function renderCal() {
    var y = +cur.slice(0, 4), mo = +cur.slice(5, 7);
    $('#calTitle').textContent = MESES[mo - 1].charAt(0).toUpperCase() + MESES[mo - 1].slice(1) + ' ' + y;
    var lg = $('#calLegend'); lg.textContent = '';
    Object.keys(TIPOS).forEach(function (k) { var s = h('span', null, TIPOS[k][0]); s.style.setProperty('--c', TIPOS[k][1]); lg.appendChild(s); });
    var g = $('#calGrid'); g.textContent = '';
    ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].forEach(function (d) { g.appendChild(h('div', 'cal__dow', d)); });
    var d = gridStart(cur);
    for (var i = 0; i < 42; i++) {
      (function (day) {
        var items = calItems.filter(function (x) { return x.fecha === day; });
        var cell = h('button', 'cal__day' + (day.slice(0, 7) !== cur ? ' is-out' : '') + (day === calHoy ? ' is-today' : '') + (day === selDay ? ' is-sel' : ''));
        cell.type = 'button';
        cell.setAttribute('aria-label', dmy(day) + ': ' + items.length + ' pendientes');
        cell.appendChild(h('b', null, String(+day.slice(8))));
        items.slice(0, 3).forEach(function (x) {
          var e = h('span', 'cal__ev' + (x.hecho ? ' is-done' : ''), (x.hora ? x.hora + ' ' : '') + x.titulo);
          e.style.setProperty('--c', (TIPOS[x.tipo] || TIPOS.otro)[1]);
          cell.appendChild(e);
        });
        if (items.length > 3) cell.appendChild(h('small', null, '+' + (items.length - 3) + ' más'));
        cell.addEventListener('click', function () { selDay = day; renderCal(); });
        g.appendChild(cell);
      })(d);
      d = addDays(d, 1);
    }
    renderDay();
  }
  function renderDay() {
    var box = $('#calDay'); box.textContent = '';
    var day = selDay || calHoy;
    var hd = h('div', 'view__head'); hd.appendChild(h('h2', null, (day === calHoy ? 'Hoy · ' : '') + dmy(day)));
    hd.appendChild(btn('+ Evento este día', 'mini', function () { openEvent(day); })); box.appendChild(hd);
    var items = calItems.filter(function (x) { return x.fecha === day; });
    var ul = h('ul', 'mlist');
    if (!items.length) ul.appendChild(h('li', 'empty', 'Nada programado.'));
    items.forEach(function (x) {
      var li = h('li', x.hecho ? 'is-done' : '');
      var dot = h('span', 'dot'); dot.style.background = (TIPOS[x.tipo] || TIPOS.otro)[1]; li.appendChild(dot);
      var tx = h('span', 'ml__txt');
      tx.appendChild(h('b', null, (x.hora ? x.hora + ' · ' : '') + x.titulo));
      tx.appendChild(h('small', null, [(TIPOS[x.tipo] || TIPOS.otro)[0], x.cliente, x.nota].filter(Boolean).join(' · ')));
      li.appendChild(tx);
      if (x.client_id) li.appendChild(btn('Abrir cliente', 'mini', function () { BA.openClient(x.client_id, x.project_id); }));
      if (x.origen === 'evento') {
        li.appendChild(btn(x.hecho ? 'Reabrir' : 'Hecho', 'mini mini--ok', function () { api('/events/' + x.id, { method: 'PATCH', json: { hecho: !x.hecho } }).then(loadCal).catch(err); }));
        li.appendChild(btn('Eliminar', 'mini mini--danger', function () { if (confirm('¿Eliminar este evento?')) api('/events/' + x.id, { method: 'DELETE' }).then(loadCal).catch(err); }));
      }
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  $('#calPrev').addEventListener('click', function () { var d = new Date(cur + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); cur = d.toISOString().slice(0, 7); selDay = null; loadCal(); });
  $('#calNext').addEventListener('click', function () { var d = new Date(cur + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); cur = d.toISOString().slice(0, 7); selDay = null; loadCal(); });
  $('#calToday').addEventListener('click', function () { cur = hoy().slice(0, 7); selDay = hoy(); loadCal(); });

  var eDlg = $('#evDlg'), eForm = $('#evForm');
  function openEvent(day) {
    eForm.reset(); $('#evMsg').textContent = ''; $('#evFecha').value = day || selDay || hoy();
    api('/clients').then(function (j) {
      opts($('#evClient'), j.clients.map(function (c) { return [c.id, (c.negocio ? c.negocio + ' — ' : '') + c.nombres]; }), '— Sin cliente —');
      eDlg.showModal(); $('#evTitulo').focus();
    }).catch(err);
  }
  eForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!$('#evTitulo').value.trim()) { $('#evMsg').textContent = 'Escribe el título.'; return; }
    api('/events', { method: 'POST', json: { titulo: $('#evTitulo').value, tipo: $('#evTipo').value, fecha: $('#evFecha').value, hora: $('#evHora').value, client_id: $('#evClient').value, nota: $('#evNota').value } })
      .then(function () { eDlg.close(); selDay = $('#evFecha').value; cur = selDay.slice(0, 7); loadCal(); }).catch(function (er) { $('#evMsg').textContent = er.message; });
  });
  doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-new-event]')) openEvent(null); });

  doc.addEventListener('admin:view', function (e) {
    if (e.detail === 'marketing') load();
    if (e.detail === 'calendario') loadCal();
  });
})();
