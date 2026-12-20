/* Brevant Consulting — panel administrativo (carrusel). Sin dependencias, CSP estricta. */
(function () {
  'use strict';

  var doc = document;
  var TZ = 'America/Lima';
  var WA = '51933431802';
  var SERVICES = [
    ['', '— Sin servicio —', ''],
    ['emprendedor-digital', 'Emprendedor Digital', 'Hola, estoy interesado en el paquete Emprendedor Digital. Me gustaría recibir más información sobre sus funcionalidades y precios.'],
    ['catalogo-digital', 'Catálogo Digital', 'Hola, estoy interesado en el paquete Catálogo Digital. Me gustaría recibir más información sobre sus funcionalidades y precios.'],
    ['tienda-digital-pro', 'Tienda Digital Pro', 'Hola, estoy interesado en el paquete Tienda Digital Pro. Me gustaría recibir más información sobre sus funcionalidades y precios.'],
    ['negocio-smart', 'Negocio Smart', 'Hola, estoy interesado en el paquete Negocio Smart. Me gustaría recibir más información sobre sus funcionalidades y precios.'],
    ['business-360', 'Business 360', 'Hola, estoy interesado en el paquete Business 360. Me gustaría recibir más información sobre sus funcionalidades y precios.'],
    ['consultoria-1a1', 'Consultoría tecnológica 1 a 1', 'Hola, quiero agendar una Consultoría tecnológica 1 a 1 (S/ 100). ¿Qué horarios tienen disponibles?'],
    ['automatizacion', 'Automatización de procesos', 'Hola, estoy interesado en el servicio Automatización de procesos. Me gustaría recibir más información sobre lo que incluye y su precio.'],
    ['reservas-citas', 'Sistema de reservas y citas', 'Hola, estoy interesado en el servicio Sistema de reservas y citas. Me gustaría recibir más información sobre lo que incluye y su precio.'],
    ['mantenimiento', 'Mantenimiento y actualizaciones', 'Hola, estoy interesado en el servicio Mantenimiento y actualizaciones. Me gustaría recibir más información sobre lo que incluye y su precio.'],
    ['desarrollo-personalizado', 'Desarrollo personalizado', 'Hola, quiero cotizar un desarrollo personalizado. Mi idea es: ']
  ];
  var STATUS = {
    publicado: { label: 'Publicado', hint: 'Visible en el carrusel' },
    programado: { label: 'Programado', hint: 'Pendiente de su fecha de inicio' },
    vencido: { label: 'Vencido', hint: 'Retirado automáticamente' },
    desactivado: { label: 'Desactivado', hint: 'Ocultado manualmente' },
    papelera: { label: 'Papelera', hint: 'Eliminado, se puede recuperar' }
  };

  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function h(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function waUrl(t) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(t || ''); }
  function svcName(slug) { for (var i = 0; i < SERVICES.length; i++) if (SERVICES[i][0] === slug) return SERVICES[i][1]; return ''; }
  function svcMsg(slug) { for (var i = 0; i < SERVICES.length; i++) if (SERVICES[i][0] === slug) return SERVICES[i][2]; return ''; }

  /* ---------- fechas (hora de Lima) ---------- */
  function fmt(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('es-PE', { timeZone: TZ, day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  // ISO UTC → valor para <input type="datetime-local"> en hora de Lima (UTC−5, sin horario de verano)
  function toLocalInput(iso) {
    if (!iso) return '';
    var d = new Date(new Date(iso).getTime() - 5 * 3600e3);
    return d.toISOString().slice(0, 16);
  }
  function fromLocalInput(v) {
    if (!v) return null;
    var d = new Date(v + ':00.000Z');
    return new Date(d.getTime() + 5 * 3600e3).toISOString();
  }
  function statusAt(b, t) {
    if (b.deleted_at) return 'papelera';
    if (!b.active) return 'desactivado';
    if (!b.permanent) {
      if (b.starts_at && new Date(b.starts_at).getTime() > t) return 'programado';
      if (b.ends_at && new Date(b.ends_at).getTime() <= t) return 'vencido';
    }
    return 'publicado';
  }

  /* ---------- API ---------- */
  function api(path, opts) {
    opts = opts || {};
    var headers = { 'X-Brevant-Admin': '1', Accept: 'application/json' };
    if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(opts.json); }
    return fetch('/api/admin' + path, { method: opts.method || 'GET', headers: headers, body: opts.body, credentials: 'same-origin' })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401 && path !== '/login') { showLogin('Tu sesión expiró. Vuelve a ingresar.'); throw new Error('401'); }
          if (!r.ok) throw new Error(j.error || 'Error ' + r.status);
          return j;
        });
      });
  }

  /* ---------- vistas ---------- */
  var vLogin = $('#viewLogin'), vApp = $('#viewApp');
  function showLogin(msg) { vApp.hidden = true; vLogin.hidden = false; $('#loginMsg').textContent = msg || ''; $('#pw').focus(); }
  function showApp() { vLogin.hidden = true; vApp.hidden = false; loadServices(); go('home'); }
  // El catálogo de servicios se administra desde el panel: actualiza la lista usada en los selects
  function loadServices() {
    return api('/services').then(function (j) {
      SERVICES.length = 1;
      (j.services || []).forEach(function (s) { SERVICES.push([s.slug, s.nombre, s.wa_message || '', s]); });
      doc.dispatchEvent(new CustomEvent('admin:services'));
    }).catch(function () {});
  }

  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('button[type="submit"]', e.target);
    btn.disabled = true;
    $('#loginMsg').textContent = '';
    api('/login', { method: 'POST', json: { password: $('#pw').value } })
      .then(function () { $('#pw').value = ''; showApp(); })
      .catch(function (er) { $('#loginMsg').textContent = er.message; })
      .then(function () { btn.disabled = false; });
  });
  $('#logoutBtn').addEventListener('click', function () { api('/logout', { method: 'POST' }).catch(function () {}).then(function () { showLogin('Sesión cerrada.'); }); });

  function go(view) {
    $$('.view').forEach(function (v) { v.hidden = v.id !== 'view-' + view; });
    $$('.side__item').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-view') === view); });
    if (view === 'home' || view === 'carrusel') load();
    if (view === 'bitacora') loadLog();
    doc.dispatchEvent(new CustomEvent('admin:view', { detail: view }));
    window.scrollTo(0, 0);
  }
  $$('.side__item').forEach(function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-view')); }); });
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-go]');
    if (b) { e.preventDefault(); go(b.getAttribute('data-go')); }
  });

  /* ---------- datos ---------- */
  var banners = [];
  var filter = 'todos';
  var selected = {};

  function load() {
    return api('/banners').then(function (j) { banners = j.banners || []; render(); }).catch(function () {});
  }

  function counts() {
    var c = { todos: 0, publicado: 0, programado: 0, vencido: 0, desactivado: 0, papelera: 0 };
    banners.forEach(function (b) { c[b.status]++; if (b.status !== 'papelera') c.todos++; });
    return c;
  }

  function render() {
    var c = counts();
    // KPIs de inicio
    var k = $('#homeKpis'); k.textContent = '';
    ['publicado', 'programado', 'vencido', 'desactivado'].forEach(function (s) {
      var d = h('div', 'kpi kpi--' + s);
      d.appendChild(h('b', null, String(c[s])));
      d.appendChild(h('span', null, STATUS[s].label));
      d.appendChild(h('small', null, STATUS[s].hint));
      k.appendChild(d);
    });
    // Pestañas
    var tabs = $('#statusTabs'); tabs.textContent = '';
    [['todos', 'Todos'], ['publicado', 'Publicados'], ['programado', 'Programados'], ['vencido', 'Vencidos'], ['desactivado', 'Desactivados'], ['papelera', 'Papelera']].forEach(function (t) {
      var b = h('button', 'tab' + (filter === t[0] ? ' is-on' : ''));
      b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(filter === t[0]));
      b.appendChild(doc.createTextNode(t[1] + ' '));
      b.appendChild(h('span', 'tab__n', String(c[t[0]])));
      b.addEventListener('click', function () { filter = t[0]; selected = {}; render(); });
      tabs.appendChild(b);
    });

    var list = banners.filter(function (b) { return filter === 'todos' ? b.status !== 'papelera' : b.status === filter; });
    var rows = $('#rows'); rows.textContent = '';
    $('#emptyMsg').hidden = list.length > 0;
    list.forEach(function (b, i) { rows.appendChild(row(b, i, list)); });
    $('#selAll').checked = list.length > 0 && list.every(function (b) { return selected[b.id]; });
    renderBulk();
  }

  function row(b, i, list) {
    var r = h('div', 'row'); r.setAttribute('role', 'row');
    var c0 = h('span', 'cell cell--sel');
    var cb = h('input'); cb.type = 'checkbox'; cb.checked = !!selected[b.id]; cb.setAttribute('aria-label', 'Seleccionar ' + b.title);
    cb.addEventListener('change', function () { if (cb.checked) selected[b.id] = true; else delete selected[b.id]; renderBulk(); });
    c0.appendChild(cb);

    var c1 = h('span', 'cell cell--banner');
    var img = h('img'); img.src = b.image_mobile_url || b.image_url; img.alt = ''; img.loading = 'lazy';
    c1.appendChild(img);
    var t = h('span', 'cell__txt');
    t.appendChild(h('b', null, b.title));
    if (b.service_slug) t.appendChild(h('small', null, svcName(b.service_slug)));
    t.appendChild(h('em', null, b.wa_message ? '💬 ' + b.wa_message : 'Sin mensaje de WhatsApp'));
    c1.appendChild(t);

    var c2 = h('span', 'cell cell--status');
    c2.appendChild(h('span', 'badge badge--' + b.status, STATUS[b.status].label));
    c2.appendChild(h('small', null, b.permanent ? 'Permanente' : ('Del ' + (fmt(b.starts_at) || 'inicio') + ' al ' + (fmt(b.ends_at) || 'sin fin'))));

    var c3 = h('span', 'cell cell--dur', b.duration + ' s');

    var c4 = h('span', 'cell cell--order');
    if (b.status !== 'papelera') {
      var up = h('button', 'icon-btn'); up.type = 'button'; up.innerHTML = '<svg aria-hidden="true"><use href="#i-up"/></svg>'; up.setAttribute('aria-label', 'Subir'); up.disabled = i === 0;
      var dn = h('button', 'icon-btn'); dn.type = 'button'; dn.innerHTML = '<svg aria-hidden="true"><use href="#i-down"/></svg>'; dn.setAttribute('aria-label', 'Bajar'); dn.disabled = i === list.length - 1;
      up.addEventListener('click', function () { move(b, -1, list); });
      dn.addEventListener('click', function () { move(b, 1, list); });
      c4.appendChild(up); c4.appendChild(dn);
      if (b.priority === 1) c4.appendChild(h('small', 'prio', 'Alta'));
      if (b.priority === -1) c4.appendChild(h('small', 'prio prio--low', 'Baja'));
    }

    var c5 = h('span', 'cell cell--act');
    function act(label, fn, cls) { var x = h('button', 'mini' + (cls ? ' ' + cls : ''), label); x.type = 'button'; x.addEventListener('click', fn); c5.appendChild(x); }
    if (b.status === 'papelera') {
      act('Restaurar', function () { bulk('restore', [b.id]); });
      act('Eliminar definitivamente', function () { bulk('purge', [b.id]); }, 'mini--danger');
    } else {
      act('Editar', function () { openEdit(b); });
      act('Vista previa', function () { openPreview([b], false); });
      act('Duplicar', function () { api('/banners/' + b.id + '/duplicate', { method: 'POST' }).then(load).catch(alertErr); });
      act(b.active ? 'Desactivar' : 'Activar', function () { bulk(b.active ? 'deactivate' : 'activate', [b.id]); });
      act('Eliminar', function () { bulk('delete', [b.id]); }, 'mini--danger');
    }
    [c0, c1, c2, c3, c4, c5].forEach(function (c) { c.setAttribute('role', 'cell'); r.appendChild(c); });
    return r;
  }

  function move(b, dir, list) {
    var ids = list.map(function (x) { return x.id; });
    var i = ids.indexOf(b.id), j = i + dir;
    if (j < 0 || j >= ids.length) return;
    ids[i] = ids[j]; ids[j] = b.id;
    // conserva la posición de los banners que no están en la vista filtrada
    var rest = banners.filter(function (x) { return ids.indexOf(x.id) === -1 && x.status !== 'papelera'; }).map(function (x) { return x.id; });
    api('/banners/reorder', { method: 'POST', json: { ids: ids.concat(rest) } }).then(load).catch(alertErr);
  }

  $('#selAll').addEventListener('change', function (e) {
    var list = banners.filter(function (b) { return filter === 'todos' ? b.status !== 'papelera' : b.status === filter; });
    selected = {};
    if (e.target.checked) list.forEach(function (b) { selected[b.id] = true; });
    render();
  });

  function renderBulk() {
    var ids = Object.keys(selected);
    var bar = $('#bulkBar'); bar.hidden = ids.length === 0;
    $('#bulkCount').textContent = ids.length + (ids.length === 1 ? ' seleccionado' : ' seleccionados');
    var box = $('#bulkBtns'); box.textContent = '';
    var acts = filter === 'papelera'
      ? [['restore', 'Restaurar'], ['purge', 'Eliminar definitivamente', 'mini--danger']]
      : [['activate', 'Activar'], ['deactivate', 'Desactivar'], ['delete', 'Enviar a la papelera', 'mini--danger']];
    acts.forEach(function (a) {
      var b = h('button', 'mini' + (a[2] ? ' ' + a[2] : ''), a[1]); b.type = 'button';
      b.addEventListener('click', function () { bulk(a[0], ids); });
      box.appendChild(b);
    });
  }

  function bulk(action, ids) {
    var n = ids.length;
    if (action === 'delete' && n > 1 && !window.confirm('¿Enviar ' + n + ' banners a la papelera? Podrás restaurarlos después.')) return;
    if (action === 'delete' && n === 1 && !window.confirm('¿Enviar este banner a la papelera? Podrás restaurarlo después.')) return;
    if (action === 'purge' && !window.confirm('¿Eliminar definitivamente ' + n + (n === 1 ? ' banner' : ' banners') + '? Esta acción no se puede deshacer.')) return;
    api('/banners/bulk', { method: 'POST', json: { action: action, ids: ids } })
      .then(function () { selected = {}; return load(); }).catch(alertErr);
  }
  function alertErr(e) { if (e && e.message !== '401') window.alert(e.message); }

  /* ---------- carga de imágenes (se optimizan en el navegador) ---------- */
  function loadImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var im = new Image();
      im.onload = function () { res({ im: im, url: url }); };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('No se pudo leer ' + file.name)); };
      im.src = url;
    });
  }
  function encode(im, maxW) {
    var w = Math.min(maxW, im.naturalWidth), hgt = Math.round(im.naturalHeight * w / im.naturalWidth);
    var c = doc.createElement('canvas'); c.width = w; c.height = hgt;
    c.getContext('2d').drawImage(im, 0, 0, w, hgt);
    return new Promise(function (res) {
      c.toBlob(function (b) {
        if (b && b.type === 'image/webp') return res(b);
        c.toBlob(function (j) { res(j); }, 'image/jpeg', 0.86);
      }, 'image/webp', 0.84);
    });
  }
  function optimize(file) {
    return loadImage(file).then(function (o) {
      return Promise.all([encode(o.im, 1800), encode(o.im, 900)]).then(function (r) {
        URL.revokeObjectURL(o.url);
        var ext = r[0].type === 'image/webp' ? '.webp' : '.jpg';
        var base = file.name.replace(/\.[a-z0-9]+$/i, '');
        return { desk: new File([r[0]], base + ext, { type: r[0].type }), mob: new File([r[1]], base + '-sm' + ext, { type: r[1].type }) };
      });
    });
  }

  $('#uploadInput').addEventListener('change', function (e) {
    var files = Array.prototype.slice.call(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    if (files.length > 12) { window.alert('Máximo 12 imágenes por carga.'); return; }
    var msg = $('#uploadMsg');
    msg.textContent = 'Optimizando ' + files.length + (files.length === 1 ? ' imagen…' : ' imágenes…');
    Promise.all(files.map(optimize)).then(function (list) {
      var fd = new FormData();
      list.forEach(function (x) { fd.append('files', x.desk); fd.append('mobiles', x.mob); });
      msg.textContent = 'Subiendo…';
      return api('/banners/upload', { method: 'POST', body: fd });
    }).then(function (j) {
      msg.textContent = '✓ ' + j.created.length + (j.created.length === 1 ? ' banner creado' : ' banners creados') + ' como «Desactivado». Configúralos y habilita su publicación.';
      filter = 'desactivado';
      return load();
    }).catch(function (er) { if (er.message !== '401') msg.textContent = '✕ ' + er.message; });
  });

  /* ---------- editar banner ---------- */
  var dlg = $('#editDlg');
  var editing = null;
  var sel = $('#fService');
  SERVICES.forEach(function (s) { var o = h('option', null, s[1]); o.value = s[0]; sel.appendChild(o); });

  function formState() {
    return {
      active: $('#fActive').checked, permanent: $('#fPermanent').checked,
      starts_at: $('#fPermanent').checked ? null : fromLocalInput($('#fStart').value),
      ends_at: $('#fPermanent').checked ? null : fromLocalInput($('#fEnd').value),
      duration: Math.round((parseFloat(String($('#fDuration').value).replace(',', '.')) || 4.5) * 2) / 2, priority: Number($('#fPriority').value),
      title: $('#fTitle').value.trim(), service_slug: sel.value || null,
      wa_message: $('#fWa').value.trim(), alt: $('#fAlt').value.trim()
    };
  }
  function updateWill() {
    var f = formState();
    $('#dateRow').classList.toggle('is-off', f.permanent);
    $('#fStart').disabled = $('#fEnd').disabled = f.permanent;
    var st = statusAt({ active: f.active, permanent: f.permanent, starts_at: f.starts_at, ends_at: f.ends_at }, Date.now());
    var badge = $('#editStatus');
    badge.className = 'badge badge--' + st; badge.textContent = STATUS[st].label;
    var w = '';
    if (!f.active) w = 'Quedará oculto hasta que habilites la publicación.';
    else if (f.permanent) w = 'Se mostrará siempre, cada ' + f.duration + ' segundos en su turno.';
    else if (st === 'programado') w = 'Se publicará automáticamente el ' + fmt(f.starts_at) + (f.ends_at ? ' y se retirará el ' + fmt(f.ends_at) : '') + '.';
    else if (st === 'vencido') w = 'La fecha de finalización ya pasó: no se mostrará.';
    else w = 'Visible ahora' + (f.ends_at ? ', se retirará solo el ' + fmt(f.ends_at) : '') + '.';
    $('#willMsg').textContent = w.replace(/\.\.$/, '.');
    $('#waTest').href = waUrl(f.wa_message);
  }
  ['#fActive', '#fPermanent', '#fStart', '#fEnd', '#fDuration', '#fWa'].forEach(function (s) { $(s).addEventListener('input', updateWill); $(s).addEventListener('change', updateWill); });
  $('#waSuggest').addEventListener('click', function () {
    var m = svcMsg(sel.value);
    $('#fWa').value = m || ('Hola, vi su promoción ' + $('#fTitle').value + ' y me gustaría recibir más información.');
    updateWill();
  });
  sel.addEventListener('change', function () { if (!$('#fWa').value.trim()) $('#waSuggest').click(); });

  function openEdit(b) {
    editing = b;
    $('#editImg').src = b.image_url;
    $('#fActive').checked = b.active; $('#fPermanent').checked = b.permanent;
    $('#fStart').value = toLocalInput(b.starts_at); $('#fEnd').value = toLocalInput(b.ends_at);
    $('#fDuration').value = b.duration; $('#fPriority').value = String(b.priority);
    $('#fTitle').value = b.title; sel.value = b.service_slug || '';
    $('#fWa').value = b.wa_message || ''; $('#fAlt').value = b.alt || '';
    $('#editMsg').textContent = ''; $('#repMsg').textContent = '';
    updateWill();
    dlg.showModal();
  }

  $('#editForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = formState();
    var m = $('#editMsg');
    if (!f.title) { m.textContent = 'Escribe un nombre interno.'; return; }
    if (!f.permanent && !f.starts_at && !f.ends_at) { m.textContent = 'Indica al menos una fecha o marca «Publicación permanente».'; return; }
    if (f.starts_at && f.ends_at && f.starts_at >= f.ends_at) { m.textContent = 'La fecha de finalización debe ser posterior a la de inicio.'; return; }
    if (f.duration < 2 || f.duration > 60) { m.textContent = 'El tiempo debe estar entre 2 y 60 segundos.'; return; }
    $('#saveBtn').disabled = true;
    api('/banners/' + editing.id, { method: 'PATCH', json: f })
      .then(function () { dlg.close(); return load(); })
      .catch(function (er) { m.textContent = er.message; })
      .then(function () { $('#saveBtn').disabled = false; });
  });

  function replaceImg(input, kind) {
    input.addEventListener('change', function () {
      var file = input.files && input.files[0]; input.value = '';
      if (!file || !editing) return;
      $('#repMsg').textContent = 'Subiendo…';
      optimize(file).then(function (o) {
        var fd = new FormData();
        fd.append('kind', kind); fd.append('file', kind === 'mobile' ? o.mob : o.desk);
        return api('/banners/' + editing.id + '/image', { method: 'POST', body: fd });
      }).then(function (j) {
        if (kind === 'desktop') { editing.image_url = j.url; $('#editImg').src = j.url; } else editing.image_mobile_url = j.url;
        $('#repMsg').textContent = '✓ Imagen actualizada';
        load();
      }).catch(function (er) { $('#repMsg').textContent = '✕ ' + er.message; });
    });
  }
  replaceImg($('#repDesk'), 'desktop');
  replaceImg($('#repMob'), 'mobile');

  $('#editPreviewBtn').addEventListener('click', function () {
    var f = formState();
    openPreview([Object.assign({}, editing, f, { duration: f.duration })], false);
  });

  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-close]');
    if (b && b.closest('dialog')) { b.closest('dialog').close(); return; }
    if (e.target.tagName === 'DIALOG' && e.target.open) e.target.close();
  });

  /* ---------- vista previa del carrusel ---------- */
  var pd = $('#prevDlg'), ptimer = null, plist = [], pidx = 0, pAll = false;
  function openPreview(list, all) {
    pAll = all;
    $('#prevWhen').hidden = !all;
    $('#prevTitle').textContent = all ? 'Vista previa del carrusel' : 'Vista previa del banner';
    if (all) { $('#prevAt').value = toLocalInput(new Date().toISOString()); computePreview(); }
    else { plist = list; startPreview(); }
    pd.showModal();
  }
  function computePreview() {
    var t = new Date(fromLocalInput($('#prevAt').value) || Date.now()).getTime();
    plist = banners.filter(function (b) { return statusAt(b, t) === 'publicado'; });
    startPreview();
  }
  $('#prevAt').addEventListener('change', computePreview);
  function startPreview() {
    clearTimeout(ptimer); pidx = 0;
    var empty = plist.length === 0;
    $('#prevEmpty').hidden = !empty; $('#pcar').hidden = empty; $('.pcar__mobile').hidden = empty;
    var dots = $('#pcarDots'); dots.textContent = '';
    plist.forEach(function (b, i) {
      var d = h('button', 'pdot'); d.type = 'button'; d.setAttribute('aria-label', 'Banner ' + (i + 1));
      d.addEventListener('click', function () { show(i); }); dots.appendChild(d);
    });
    if (!empty) show(0);
  }
  function show(i) {
    clearTimeout(ptimer);
    pidx = (i + plist.length) % plist.length;
    var b = plist[pidx];
    $('#pcarImg').src = b.image_url; $('#pcarImg').alt = b.alt || b.title;
    $('#pcarMob').src = b.image_mobile_url || b.image_url;
    $('#pcarName').textContent = b.title;
    $('#pcarInfo').textContent = (b.duration || 6) + ' s · ' + (svcName(b.service_slug) || 'sin servicio');
    $$('.pdot', $('#pcarDots')).forEach(function (d, j) { d.classList.toggle('is-on', j === pidx); });
    if (plist.length > 1) ptimer = setTimeout(function () { show(pidx + 1); }, (b.duration || 4.5) * 1000);
  }
  pd.addEventListener('close', function () { clearTimeout(ptimer); });
  $('#previewAllBtn').addEventListener('click', function () { openPreview(null, true); });

  /* ---------- bitácora ---------- */
  function loadLog() {
    api('/audit').then(function (j) {
      var ol = $('#logList'); ol.textContent = '';
      (j.items || []).forEach(function (it) {
        var li = h('li');
        li.appendChild(h('time', null, fmt(it.ts)));
        li.appendChild(h('b', null, it.action.replace(/_/g, ' ')));
        li.appendChild(h('span', null, it.detail || ''));
        ol.appendChild(li);
      });
      if (!ol.children.length) ol.appendChild(h('li', 'empty', 'Aún no hay actividad registrada.'));
    }).catch(function () {});
  }

  window.BA = { loadServices: function () { return loadServices(); }, api: api, h: h, $: $, $$: $$, go: go, fmt: fmt, waUrl: waUrl, SERVICES: SERVICES, svcName: svcName, alertErr: alertErr };

  /* ---------- inicio ---------- */
  api('/me').then(function (j) {
    if (j.authenticated) showApp();
    else showLogin(j.configured ? '' : 'El panel aún no tiene contraseña. Configura el secreto ADMIN_PASSWORD en Cloudflare.');
  }).catch(function () { showLogin('No se pudo conectar con el servidor.'); });
})();
