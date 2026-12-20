/* Brevant Consulting — vista imprimible de la cotización (Guardar como PDF). */
(function () {
  'use strict';
  var doc = document;
  function h(t, c, x) { var n = doc.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function money(c) { return 'S/ ' + ((c || 0) / 100).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dmy(d) { if (!d) return ''; var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  var id = new URLSearchParams(location.search).get('id') || '';
  var main = doc.getElementById('doc');
  doc.getElementById('printBtn').addEventListener('click', function () { window.print(); });
  if (!/^[a-f0-9-]{36}$/.test(id)) { main.textContent = 'Cotización no válida.'; return; }
  fetch('/api/admin/quotes/' + id, { credentials: 'same-origin', headers: { Accept: 'application/json' } })
    .then(function (r) { if (r.status === 401) throw new Error('Inicia sesión en el panel para ver esta cotización.'); if (!r.ok) throw new Error('No se encontró la cotización.'); return r.json(); })
    .then(render)
    .catch(function (e) { main.textContent = e.message; });

  function render(d) {
    var q = d.quote, c = d.client, st = d.settings || {};
    doc.title = q.numero + ' · ' + (c.negocio || c.nombres) + ' · Brevant Consulting';
    main.textContent = '';
    var head = h('header', 'head');
    var left = h('div');
    var brand = h('div', 'brand'); var logo = h('span', 'logo'); logo.appendChild(h('i')); logo.appendChild(h('i')); brand.appendChild(logo);
    var bt = h('div'); bt.appendChild(h('b', null, 'BREVANT')); bt.appendChild(h('small', null, 'CONSULTING')); brand.appendChild(bt);
    left.appendChild(brand);
    var emp = h('p', 'emp');
    [st.empresa_nombre, st.empresa_ruc ? 'RUC ' + st.empresa_ruc : '', st.empresa_ciudad, [st.empresa_telefono, st.empresa_email].filter(Boolean).join(' · '), st.empresa_web].filter(Boolean)
      .forEach(function (l, i) { if (i) emp.appendChild(doc.createElement('br')); emp.appendChild(doc.createTextNode(l)); });
    left.appendChild(emp);
    head.appendChild(left);
    var right = h('div', 'qn');
    right.appendChild(h('h1', null, 'COTIZACIÓN'));
    right.appendChild(h('p', 'num', q.numero));
    right.appendChild(h('p', null, 'Fecha: ' + dmy(q.fecha)));
    right.appendChild(h('p', null, 'Válida hasta: ' + dmy(q.vence)));
    if (q.estado === 'aceptada') right.appendChild(h('span', 'estado', 'Aceptada'));
    head.appendChild(right);
    main.appendChild(head);

    var meta = h('section', 'meta');
    var b1 = h('div', 'box'); b1.appendChild(h('h3', null, 'Cliente'));
    [c.negocio, c.nombres, c.doc_tipo && c.doc_num ? c.doc_tipo + ' ' + c.doc_num : '', c.direccion, [c.celular, c.email].filter(Boolean).join(' · ')].filter(Boolean)
      .forEach(function (l) { b1.appendChild(h('p', null, l)); });
    var b2 = h('div', 'box'); b2.appendChild(h('h3', null, 'Atendido por'));
    b2.appendChild(h('p', null, 'Jhanio — ' + (st.empresa_nombre || 'Brevant Consulting')));
    if (st.empresa_telefono) b2.appendChild(h('p', null, 'WhatsApp: ' + st.empresa_telefono));
    meta.appendChild(b1); meta.appendChild(b2);
    main.appendChild(meta);

    var t = h('table'); var th = h('thead'); var tr = h('tr');
    [['N.°', ''], ['Descripción', ''], ['Cant.', 'r'], ['Precio unit.', 'r'], ['Importe', 'r']].forEach(function (x) { tr.appendChild(h('th', x[1], x[0])); });
    th.appendChild(tr); t.appendChild(th);
    var tb = h('tbody');
    d.items.forEach(function (it, i) {
      var r = h('tr');
      r.appendChild(h('td', null, String(i + 1)));
      r.appendChild(h('td', null, it.descripcion));
      r.appendChild(h('td', 'r', String(it.cantidad).replace('.', ',')));
      r.appendChild(h('td', 'r', money(it.precio_cents)));
      r.appendChild(h('td', 'r', money(Math.round(it.cantidad * it.precio_cents))));
      tb.appendChild(r);
    });
    t.appendChild(tb); main.appendChild(t);

    var tot = h('div', 'tot');
    function line(l, v, cls) { var x = h('div', cls || ''); x.appendChild(h('span', null, l)); x.appendChild(h('span', null, v)); tot.appendChild(x); }
    line('Subtotal', money(q.subtotal_cents));
    if (q.descuento_cents) line('Descuento' + (q.descuento_tipo === 'porc' ? ' (' + q.descuento_valor + '%)' : ''), '− ' + money(q.descuento_cents));
    line('TOTAL', money(q.total_cents), 'grand');
    main.appendChild(tot);
    var pago = h('p', 'emp'); pago.textContent = 'Adelanto (50%): ' + money(Math.round(q.total_cents / 2)) + ' · Saldo contra entrega: ' + money(q.total_cents - Math.round(q.total_cents / 2));
    main.appendChild(pago);

    if (q.notas) { var sn = h('section', 'sec'); sn.appendChild(h('h3', null, 'Notas')); sn.appendChild(h('p', null, q.notas)); main.appendChild(sn); }
    if (q.condiciones) {
      var sc = h('section', 'sec'); sc.appendChild(h('h3', null, 'Condiciones comerciales'));
      var ul = h('ul'); q.condiciones.split('\n').filter(function (x) { return x.trim(); }).forEach(function (l) { ul.appendChild(h('li', null, l.replace(/^[-•]\s*/, ''))); });
      sc.appendChild(ul); main.appendChild(sc);
    }
    if (st.cuentas_pago) { var sp = h('section', 'sec'); sp.appendChild(h('h3', null, 'Medios de pago')); sp.appendChild(h('p', null, st.cuentas_pago)); main.appendChild(sp); }
    var f = h('footer', 'foot');
    f.appendChild(h('span', null, (st.empresa_nombre || 'Brevant Consulting') + ' · ' + q.numero));
    f.appendChild(h('span', null, 'Gracias por su confianza.'));
    main.appendChild(f);
  }
})();
