/* Brevant Consulting — Analítica (reportes, comparación, exportación) y Configuración. Usa window.BA. */
(function () {
  'use strict';
  var BA = window.BA; if (!BA) return;
  var api = BA.api, h = BA.h, $ = BA.$, doc = document;
  var NS = 'http://www.w3.org/2000/svg';
  function money(c) { return 'S/ ' + ((c || 0) / 100).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function short(c) { var v = (c || 0) / 100; return v >= 1000 ? 'S/ ' + (v / 1000).toLocaleString('es-PE', { maximumFractionDigits: 1 }) + ' k' : 'S/ ' + Math.round(v); }
  function dmy(d) { if (!d) return ''; var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function hoy() { return new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10); }
  function addDays(d, n) { return new Date(new Date(d + 'T00:00:00Z').getTime() + n * 86400e3).toISOString().slice(0, 10); }
  function el(n, a, p) { var x = doc.createElementNS(NS, n); Object.keys(a || {}).forEach(function (k) { x.setAttribute(k, a[k]); }); if (p) p.appendChild(x); return x; }
  function err(e) { BA.alertErr(e); }

  var A = null;
  function range() {
    var t = hoy(), r = $('#aRange').value;
    $('#aFrom').hidden = $('#aTo').hidden = r !== 'custom';
    if (r === 'mes') return [t.slice(0, 8) + '01', t];
    if (r === 'mes_ant') { var d = new Date(t.slice(0, 8) + '01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); var f = d.toISOString().slice(0, 10); return [f, addDays(t.slice(0, 8) + '01', -1)]; }
    if (r === 'trim') { var d3 = new Date(t.slice(0, 8) + '01T00:00:00Z'); d3.setUTCMonth(d3.getUTCMonth() - 2); return [d3.toISOString().slice(0, 10), t]; }
    if (r === 'anio') return [t.slice(0, 4) + '-01-01', t];
    if (r === '12m') { var d12 = new Date(t.slice(0, 8) + '01T00:00:00Z'); d12.setUTCMonth(d12.getUTCMonth() - 11); return [d12.toISOString().slice(0, 10), t]; }
    return [$('#aFrom').value || t.slice(0, 8) + '01', $('#aTo').value || t];
  }
  function load() {
    var r = range();
    if (!$('#aFrom').value) { $('#aFrom').value = r[0]; $('#aTo').value = r[1]; }
    return api('/analytics?from=' + r[0] + '&to=' + r[1] + '&group=' + $('#aGroup').value).then(function (j) { A = j; render(); }).catch(err);
  }
  ['#aRange', '#aGroup', '#aFrom', '#aTo'].forEach(function (s) { $(s).addEventListener('change', function () {
    if (s === '#aRange') { var v = $('#aRange').value; $('#aGroup').value = v === 'mes' || v === 'mes_ant' ? 'week' : 'month'; }
    load();
  }); });

  function delta(cur, prev, money_) {
    if (prev === null || prev === undefined || cur === null || cur === undefined) return '';
    if (!prev) return cur ? '▲ nuevo' : '= igual';
    var p = Math.round((cur - prev) / Math.abs(prev) * 100);
    return (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '= ') + Math.abs(p) + '% vs. periodo anterior';
  }
  function render() {
    var a = A.actual, b = A.anterior;
    $('#aPeriod').textContent = 'Del ' + dmy(A.from) + ' al ' + dmy(A.to) + ' · comparado con el ' + dmy(A.prev_from) + ' al ' + dmy(A.prev_to);
    var k = $('#aKpis'); k.textContent = '';
    [
      [money(a.ingresos_cents), 'Ingresos cobrados', delta(a.ingresos_cents, b.ingresos_cents), a.ingresos_cents >= b.ingresos_cents],
      [money(a.gastos_cents), 'Gastos', delta(a.gastos_cents, b.gastos_cents), a.gastos_cents <= b.gastos_cents],
      [money(a.utilidad_cents), 'Utilidad', delta(a.utilidad_cents, b.utilidad_cents), a.utilidad_cents >= b.utilidad_cents],
      [a.conversion === null ? '—' : a.conversion + '%', 'Conversión de cotizaciones', a.cotizaciones_aceptadas + ' de ' + a.cotizaciones_emitidas + ' aceptadas', true],
      [String(a.clientes_nuevos), 'Clientes nuevos', a.clientes_recurrentes + ' recurrentes · ' + delta(a.clientes_nuevos, b.clientes_nuevos), a.clientes_nuevos >= b.clientes_nuevos],
      [a.tiempo_entrega_dias === null ? '—' : a.tiempo_entrega_dias + ' días', 'Tiempo promedio de entrega', a.proyectos_entregados + ' proyecto(s) entregado(s)', true],
    ].forEach(function (x) {
      var d = h('div', 'kpi ' + (x[3] ? 'kpi--publicado' : 'kpi--vencido'));
      d.appendChild(h('b', null, x[0])); d.appendChild(h('span', null, x[1])); d.appendChild(h('small', null, x[2]));
      k.appendChild(d);
    });
    chart(); servicios(); ops(); renov();
  }
  function lbl(p) {
    var g = A.group;
    if (g === 'year') return p;
    if (g === 'month') { var m = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][+p.slice(5, 7) - 1]; return m + ' ' + p.slice(2, 4); }
    return p.slice(8, 10) + '/' + p.slice(5, 7);
  }
  function chart() {
    var box = $('#aChart'); box.textContent = '';
    var s = A.serie; var W = 560, H = 260, PL = 56, PB = 30, PT = 14, PR = 8;
    var max = Math.max.apply(null, s.map(function (x) { return Math.max(x.ingresos, x.gastos); }).concat([10000]));
    var step = Math.pow(10, Math.floor(Math.log10(max))); var top = Math.ceil(max / step) * step;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Gráfico de ingresos y gastos por periodo' }, box);
    var ih = H - PT - PB, iw = W - PL - PR;
    for (var i = 0; i <= 4; i++) {
      var y = PT + ih - ih * i / 4;
      el('line', { x1: PL, x2: W - PR, y1: y, y2: y, class: 'gl' }, svg);
      var t = el('text', { x: PL - 6, y: y + 4, class: 'tk', 'text-anchor': 'end' }, svg); t.textContent = short(top * i / 4);
    }
    var slot = iw / Math.max(1, s.length), bw = Math.max(3, Math.min(22, slot * 0.34));
    var every = Math.ceil(s.length / 12);
    s.forEach(function (x, i) {
      var cx = PL + slot * i + slot / 2;
      var hi = ih * x.ingresos / top, hg = ih * x.gastos / top;
      var r1 = el('rect', { x: cx - bw - 1, y: PT + ih - hi, width: bw, height: Math.max(0, hi), rx: 3, class: 'b-in' }, svg);
      el('title', {}, r1).textContent = lbl(x.periodo) + ' · ingresos ' + money(x.ingresos);
      var r2 = el('rect', { x: cx + 1, y: PT + ih - hg, width: bw, height: Math.max(0, hg), rx: 3, class: 'b-out' }, svg);
      el('title', {}, r2).textContent = lbl(x.periodo) + ' · gastos ' + money(x.gastos);
      if (i % every === 0) { var tx = el('text', { x: cx, y: H - 10, class: 'tk', 'text-anchor': 'middle' }, svg); tx.textContent = lbl(x.periodo); }
    });
    var lg = h('div', 'lg'); lg.appendChild(h('span', 'lg__in', 'Ingresos')); lg.appendChild(h('span', 'lg__out', 'Gastos')); box.appendChild(lg);
  }
  function servicios() {
    var box = $('#aServ'); box.textContent = '';
    var s = A.actual.servicios;
    if (!s.length) { box.appendChild(h('p', 'empty', 'Sin ventas en este periodo.')); return; }
    var max = Math.max.apply(null, s.map(function (x) { return x.ventas; }));
    s.forEach(function (x) {
      var r = h('div', 'hbar');
      r.appendChild(h('span', 'hbar__l', BA.svcName(x.servicio) || 'Otros'));
      var b = h('span', 'hbar__b'); var f = h('i'); f.style.width = Math.max(4, x.ventas / max * 100) + '%'; b.appendChild(f); r.appendChild(b);
      r.appendChild(h('span', 'hbar__v', x.ventas + (x.ventas === 1 ? ' venta · ' : ' ventas · ') + short(x.contratado)));
      box.appendChild(r);
    });
  }
  function ops() {
    var a = A.actual, box = $('#aOps'); box.textContent = '';
    var d = h('dl', 'facts');
    [['Proyectos entregados en el periodo', a.proyectos_entregados], ['Proyectos pendientes (en curso)', a.proyectos_pendientes], ['Tareas vencidas hoy', a.tareas_vencidas],
     ['Pagos registrados', a.pagos], ['Cotizaciones emitidas', a.cotizaciones_emitidas], ['Monto aceptado en cotizaciones', money(a.vendido_cents)]].forEach(function (x) {
      d.appendChild(h('dt', null, x[0])); d.appendChild(h('dd', x[0].indexOf('vencidas') !== -1 && x[1] ? 'is-late' : '', String(x[1])));
    });
    box.appendChild(d);
  }
  function renov() {
    var ul = $('#aRenov'); ul.textContent = '';
    if (!A.renovaciones.length) ul.appendChild(h('li', 'empty', 'Sin renovaciones próximas.'));
    A.renovaciones.forEach(function (r) { var li = h('li'); li.appendChild(h('b', null, r.tipo + ': ' + r.nombre)); li.appendChild(h('small', null, dmy(r.fecha) + (r.cliente ? ' · ' + r.cliente : ''))); ul.appendChild(li); });
  }
  function csvCell(v) { var s = v === null || v === undefined ? '' : String(v); return '"' + s.replace(/"/g, '""') + '"'; }
  $('#aCsv').addEventListener('click', function () {
    if (!A) return;
    var a = A.actual, b = A.anterior, rows = [];
    rows.push(['Reporte Brevant Consulting', 'Del ' + dmy(A.from) + ' al ' + dmy(A.to)]);
    rows.push([]); rows.push(['Indicador', 'Periodo actual', 'Periodo anterior']);
    [['Ingresos (S/)', a.ingresos_cents / 100, b.ingresos_cents / 100], ['Gastos (S/)', a.gastos_cents / 100, b.gastos_cents / 100], ['Utilidad (S/)', a.utilidad_cents / 100, b.utilidad_cents / 100],
     ['Clientes nuevos', a.clientes_nuevos, b.clientes_nuevos], ['Clientes recurrentes', a.clientes_recurrentes, b.clientes_recurrentes],
     ['Cotizaciones emitidas', a.cotizaciones_emitidas, b.cotizaciones_emitidas], ['Cotizaciones aceptadas', a.cotizaciones_aceptadas, b.cotizaciones_aceptadas],
     ['Tasa de conversión (%)', a.conversion, b.conversion], ['Proyectos entregados', a.proyectos_entregados, b.proyectos_entregados],
     ['Tiempo promedio de entrega (días)', a.tiempo_entrega_dias, b.tiempo_entrega_dias]].forEach(function (r) { rows.push([r[0], String(r[1] === null ? '' : r[1]).replace('.', ','), String(r[2] === null ? '' : r[2]).replace('.', ',')]); });
    rows.push([]); rows.push(['Periodo', 'Ingresos (S/)', 'Gastos (S/)', 'Utilidad (S/)']);
    A.serie.forEach(function (x) { rows.push([lbl(x.periodo), (x.ingresos / 100).toFixed(2).replace('.', ','), (x.gastos / 100).toFixed(2).replace('.', ','), ((x.ingresos - x.gastos) / 100).toFixed(2).replace('.', ',')]); });
    rows.push([]); rows.push(['Servicio', 'Ventas', 'Contratado (S/)']);
    a.servicios.forEach(function (x) { rows.push([BA.svcName(x.servicio) || 'Otros', x.ventas, (x.contratado / 100).toFixed(2).replace('.', ',')]); });
    var csv = '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(';'); }).join('\r\n');
    var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    var link = h('a'); link.href = url; link.download = 'reporte-brevant-' + A.from + '-a-' + A.to + '.csv'; doc.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });
  $('#aPdf').addEventListener('click', function () { doc.documentElement.classList.add('print-analytics'); window.print(); setTimeout(function () { doc.documentElement.classList.remove('print-analytics'); }, 500); });

  /* ======================================================
     CONFIGURACIÓN
     ====================================================== */
  var cfg = $('#cfgForm');
  function loadCfg() {
    api('/settings').then(function (j) {
      Array.prototype.forEach.call(cfg.elements, function (e) { if (e.name) e.value = j.settings[e.name] || ''; });
    }).catch(err);
  }
  cfg.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = {}; Array.prototype.forEach.call(cfg.elements, function (x) { if (x.name) d[x.name] = x.value.trim(); });
    if (d.empresa_ruc && !/^(10|15|17|20)\d{9}$/.test(d.empresa_ruc)) { $('#cfgMsg').textContent = 'El RUC debe tener 11 dígitos.'; return; }
    api('/settings', { method: 'PUT', json: d }).then(function () { $('#cfgMsg').textContent = '✓ Guardado. Se usará en tus próximas cotizaciones.'; }).catch(function (er) { $('#cfgMsg').textContent = er.message; });
  });

  doc.addEventListener('admin:view', function (e) {
    if (e.detail === 'analitica') load();
    if (e.detail === 'config') loadCfg();
  });
})();
