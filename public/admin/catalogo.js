/* Brevant Consulting — Administración del catálogo de servicios (se publica en «Planes y precios»). */
(function () {
  'use strict';
  var BA = window.BA; if (!BA) return;
  var api = BA.api, h = BA.h, $ = BA.$, $$ = BA.$$, doc = document;
  function money(c) { c = c || 0; var d = c % 100 ? 2 : 0; return 'S/ ' + (c / 100).toLocaleString('es-PE', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function dmy(d) { if (!d) return ''; var p = d.split('-'); return p[2] + '/' + p[1]; }
  function btn(l, c, f) { var b = h('button', c || 'mini', l); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }
  function err(e) { BA.alertErr(e); }
  function hoy() { return new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10); }

  var list = [], trash = false, sel = {};
  function load() {
    return api('/services' + (trash ? '?trash=1' : '')).then(function (j) { list = j.services; sel = {}; render(); }).catch(function () {});
  }
  function priceTxt(s) {
    if (s.precio_cents === null || s.precio_cents === undefined) return 'Previa cotización';
    return (s.desde ? 'Desde ' : '') + money(s.precio_cents);
  }
  function promoTxt(s) {
    if (!s.promo_tipo) return '';
    var v = s.promo_tipo === 'porc' ? '−' + s.promo_valor + '%' : s.promo_tipo === 'monto' ? '−S/ ' + s.promo_valor : 'S/ ' + s.promo_valor;
    var t = hoy();
    var estado = s.precio_promo_cents !== null && s.precio_promo_cents !== undefined ? 'activa' : (s.promo_inicio && t < s.promo_inicio ? 'programada' : 'vencida');
    return 'Promo ' + v + ' · ' + estado + (s.promo_inicio || s.promo_fin ? ' (' + (s.promo_inicio ? dmy(s.promo_inicio) : '…') + ' → ' + (s.promo_fin ? dmy(s.promo_fin) : '…') + ')' : '');
  }
  function render() {
    var box = $('#svList'); box.textContent = '';
    if (!list.length) { box.appendChild(h('p', 'empty', trash ? 'La papelera está vacía.' : 'Aún no hay servicios.')); renderBulk(); return; }
    var groups = trash ? [['Papelera', list]] : [['Paquetes', list.filter(function (s) { return s.tipo === 'paquete'; })], ['Servicios complementarios', list.filter(function (s) { return s.tipo !== 'paquete'; })]];
    groups.forEach(function (g) {
      if (!g[1].length) return;
      box.appendChild(h('h2', 'sub', g[0] + ' (' + g[1].length + ')'));
      var t = h('div', 'table');
      g[1].forEach(function (s, i) {
        var r = h('div', 'svrow' + (s.activo ? '' : ' is-off'));
        var cb = h('input'); cb.type = 'checkbox'; cb.checked = !!sel[s.slug]; cb.setAttribute('aria-label', 'Seleccionar ' + s.nombre);
        cb.addEventListener('change', function () { if (cb.checked) sel[s.slug] = true; else delete sel[s.slug]; renderBulk(); });
        r.appendChild(cb);
        var n = h('span', 'svrow__n');
        n.appendChild(btn(s.nombre, 'link crow__name', function () { openEditor(s); }));
        n.appendChild(h('small', null, [s.categoria, s.plazo].filter(Boolean).join(' · ')));
        r.appendChild(n);
        var p = h('span', 'svrow__p'); p.appendChild(h('b', null, priceTxt(s)));
        var pt = promoTxt(s); if (pt) p.appendChild(h('small', s.precio_promo_cents !== null && s.precio_promo_cents !== undefined ? 'ok' : '', pt));
        r.appendChild(p);
        var st = h('span', 'svrow__s');
        st.appendChild(h('span', 'badge ' + (s.activo ? 'badge--publicado' : 'badge--desactivado'), s.activo ? 'Publicado' : 'Oculto'));
        if (s.destacado) st.appendChild(h('span', 'badge badge--programado', '★ ' + (s.insignia || 'Destacado')));
        r.appendChild(st);
        var a = h('span', 'qrow__act');
        if (trash) {
          a.appendChild(btn('Restaurar', 'mini', function () { bulk('restore', [s.slug]); }));
          a.appendChild(btn('Eliminar definitivamente', 'mini mini--danger', function () { bulk('purge', [s.slug]); }));
        } else {
          var up = btn('↑', 'icon-btn', function () { move(g[1], i, -1); }); up.disabled = i === 0; up.setAttribute('aria-label', 'Subir');
          var dn = btn('↓', 'icon-btn', function () { move(g[1], i, 1); }); dn.disabled = i === g[1].length - 1; dn.setAttribute('aria-label', 'Bajar');
          a.appendChild(up); a.appendChild(dn);
          a.appendChild(btn('Editar', 'mini', function () { openEditor(s); }));
          a.appendChild(btn(s.activo ? 'Ocultar' : 'Publicar', 'mini', function () { bulk(s.activo ? 'deactivate' : 'activate', [s.slug]); }));
          a.appendChild(btn('Eliminar', 'mini mini--danger', function () { bulk('delete', [s.slug]); }));
        }
        r.appendChild(a);
        t.appendChild(r);
      });
      box.appendChild(t);
    });
    renderBulk();
  }
  function move(group, i, dir) {
    var g = group.map(function (s) { return s.slug; });
    var j = i + dir; var tmp = g[i]; g[i] = g[j]; g[j] = tmp;
    var others = list.filter(function (s) { return g.indexOf(s.slug) === -1; }).map(function (s) { return s.slug; });
    var order = group[0].tipo === 'paquete' ? g.concat(others) : others.concat(g);
    api('/services/reorder', { method: 'POST', json: { slugs: order } }).then(load).then(BA.loadServices).catch(err);
  }
  function renderBulk() {
    var ids = Object.keys(sel);
    $('#svBulk').hidden = !ids.length;
    $('#svBulkCount').textContent = ids.length + (ids.length === 1 ? ' seleccionado' : ' seleccionados');
    var b = $('#svBulkBtns'); b.textContent = '';
    (trash ? [['restore', 'Restaurar'], ['purge', 'Eliminar definitivamente', 'mini--danger']]
      : [['activate', 'Publicar'], ['deactivate', 'Ocultar'], ['feature', 'Destacar'], ['unfeature', 'Quitar destacado'], ['delete', 'Enviar a la papelera', 'mini--danger']])
      .forEach(function (x) { b.appendChild(btn(x[1], 'mini ' + (x[2] || ''), function () { bulk(x[0], ids); })); });
  }
  function bulk(action, slugs) {
    var n = slugs.length;
    if (action === 'delete' && !confirm('¿Enviar ' + n + (n === 1 ? ' servicio' : ' servicios') + ' a la papelera? Dejarán de verse en la web. Podrás restaurarlos.')) return;
    if (action === 'purge' && !confirm('¿Eliminar definitivamente ' + n + (n === 1 ? ' servicio' : ' servicios') + '? No se puede deshacer.')) return;
    api('/services/bulk', { method: 'POST', json: { action: action, slugs: slugs } }).then(load).then(BA.loadServices).catch(err);
  }
  $$('#svTabs .tab').forEach(function (t) {
    t.addEventListener('click', function () { trash = t.getAttribute('data-trash') === '1'; $$('#svTabs .tab').forEach(function (x) { x.classList.toggle('is-on', x === t); }); load(); });
  });

  /* ---------- editor ---------- */
  var dlg = $('#svDlg'), form = $('#svForm'), editing = null, imgs = [];
  var ARR = ['bullets', 'incluye', 'beneficios', 'alcance_si', 'alcance_no'];
  function openEditor(s) {
    editing = s || null; form.reset(); $('#svMsg').textContent = '';
    $('#svDlgTitle').textContent = s ? 'Editar servicio' : 'Nuevo servicio';
    var v = s || { tipo: 'paquete', activo: true, estilo: 'normal', desde: false };
    ['nombre', 'tipo', 'categoria', 'tag', 'plazo', 'lema', 'descripcion', 'para', 'wa_message', 'ejemplo_nombre', 'ejemplo_url', 'insignia', 'estilo', 'promo_tipo', 'promo_inicio', 'promo_fin'].forEach(function (k) {
      if (form.elements[k]) form.elements[k].value = v[k] || (k === 'estilo' ? 'normal' : k === 'tipo' ? 'paquete' : '');
    });
    ARR.forEach(function (k) { form.elements[k].value = (v[k] || []).join('\n'); });
    form.elements.precio.value = v.precio_cents !== null && v.precio_cents !== undefined ? (v.precio_cents / 100).toFixed(2).replace(/\.00$/, '') : '';
    form.elements.promo_valor.value = v.promo_valor || '';
    form.elements.desde.checked = !!v.desde; form.elements.activo.checked = !!v.activo; form.elements.destacado.checked = !!v.destacado;
    imgs = (v.imagenes || []).slice();
    renderImgs(); preview(); promoRow();
    dlg.showModal();
  }
  function promoRow() { $('#svPromoRow').classList.toggle('is-off', !form.elements.promo_tipo.value); }
  form.elements.promo_tipo.addEventListener('change', promoRow);
  function data() {
    var o = {};
    ['nombre', 'tipo', 'categoria', 'tag', 'plazo', 'lema', 'descripcion', 'para', 'wa_message', 'ejemplo_nombre', 'ejemplo_url', 'insignia', 'estilo', 'promo_tipo', 'promo_valor', 'promo_inicio', 'promo_fin', 'precio'].forEach(function (k) { o[k] = form.elements[k].value.trim(); });
    ARR.forEach(function (k) { o[k] = form.elements[k].value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); });
    o.desde = form.elements.desde.checked; o.activo = form.elements.activo.checked; o.destacado = form.elements.destacado.checked;
    return o;
  }
  function renderImgs() {
    var box = $('#svImgs'); box.textContent = '';
    imgs.forEach(function (u, i) {
      var f = h('figure', 'svimg'); var im = h('img'); im.src = u; im.alt = ''; f.appendChild(im);
      var x = btn('✕', 'icon-btn icon-btn--danger', function () { imgs.splice(i, 1); renderImgs(); }); x.setAttribute('aria-label', 'Quitar imagen'); f.appendChild(x);
      box.appendChild(f);
    });
    if (!imgs.length) box.appendChild(h('small', 'hint', editing ? 'Sin imágenes.' : 'Guarda el servicio primero y luego súbele imágenes.'));
    $('#svImgUp').disabled = !editing;
  }
  $('#svImgUp').addEventListener('change', function (e) {
    var files = Array.prototype.slice.call(e.target.files || []); e.target.value = '';
    if (!files.length || !editing) return;
    var fd = new FormData(); files.forEach(function (f) { fd.append('files', f); });
    $('#svMsg').textContent = 'Subiendo imágenes…';
    api('/services/' + editing.slug + '/images', { method: 'POST', body: fd }).then(function (j) { imgs = j.imagenes; renderImgs(); $('#svMsg').textContent = ''; }).catch(function (er) { $('#svMsg').textContent = er.message; });
  });

  function preview() {
    var d = data(), box = $('#svPreview'); box.textContent = '';
    var pc = d.precio === '' ? null : Math.round(Number(d.precio.replace(',', '.')) * 100);
    var promo = null, t = hoy();
    if (d.promo_tipo && pc !== null && (!d.promo_inicio || t >= d.promo_inicio) && (!d.promo_fin || t <= d.promo_fin)) {
      var v = Number(String(d.promo_valor).replace(',', '.')) || 0;
      promo = d.promo_tipo === 'porc' ? Math.round(pc * (1 - v / 100)) : d.promo_tipo === 'monto' ? pc - Math.round(v * 100) : Math.round(v * 100);
      if (!(promo < pc)) promo = null;
    }
    var c = h('article', 'pv' + (d.estilo === 'oscuro' ? ' pv--dark' : '') + (d.destacado ? ' pv--hot' : ''));
    if (d.destacado) c.appendChild(h('span', 'pv__badge', d.insignia || 'Destacado'));
    if (d.tag) c.appendChild(h('p', 'pv__tag', d.tag));
    c.appendChild(h('h4', null, d.nombre || 'Nombre del servicio'));
    if (d.lema) c.appendChild(h('p', 'pv__lema', d.lema));
    var pr = h('p', 'pv__price');
    if (pc === null) pr.appendChild(h('b', 'pv__q', 'Previa cotización'));
    else {
      if (d.desde) pr.appendChild(h('small', null, 'Desde '));
      if (promo !== null) { pr.appendChild(h('del', null, money(pc))); pr.appendChild(h('b', null, money(promo))); }
      else pr.appendChild(h('b', null, money(pc)));
    }
    c.appendChild(pr);
    if (d.plazo) c.appendChild(h('p', 'pv__time', '⏱ ' + d.plazo));
    if (d.bullets.length) { var ul = h('ul'); d.bullets.forEach(function (b) { ul.appendChild(h('li', null, '✓ ' + b)); }); c.appendChild(ul); }
    c.appendChild(h('span', 'pv__btn', 'Lo quiero'));
    c.appendChild(h('span', 'pv__more', 'Ver detalle'));
    box.appendChild(c);
    if (!d.activo) box.appendChild(h('p', 'warn', 'Oculto: no se mostrará en la web.'));
  }
  form.addEventListener('input', preview);
  form.addEventListener('change', preview);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = data(); d.imagenes = imgs;
    if (!d.nombre) { $('#svMsg').textContent = 'Escribe el nombre del servicio.'; return; }
    if (d.promo_tipo && !(Number(String(d.promo_valor).replace(',', '.')) > 0)) { $('#svMsg').textContent = 'Indica el valor de la promoción.'; return; }
    var req = editing ? api('/services/' + editing.slug, { method: 'PATCH', json: d }) : api('/services', { method: 'POST', json: d });
    req.then(function (j) {
      if (!editing) { delete d.imagenes; editing = { slug: j.slug }; $('#svMsg').textContent = '✓ Servicio creado. Ya puedes subirle imágenes.'; renderImgs(); load(); BA.loadServices(); return; }
      dlg.close(); load(); BA.loadServices();
    }).catch(function (er) { $('#svMsg').textContent = er.message; });
  });
  doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-new-service]')) openEditor(null); });
  doc.addEventListener('admin:view', function (e) { if (e.detail === 'servicios') load(); });
})();
