/* Brevant Consulting — interacción del sitio.
   Sin dependencias, sin almacenamiento de datos, compatible con CSP estricta (sin inline). */
(function () {
  'use strict';

  var WA_NUMBER = '51933431802';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  root.classList.add('js');

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function onVisible(el, fn, threshold) {
    if (!el) return;
    if (!hasIO) { fn(); return; }
    var o = new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) { o.disconnect(); fn(); }
    }, { threshold: threshold || 0.3 });
    o.observe(el);
  }

  function waUrl(text) {
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(text);
  }

  /* ---------- Enlaces de WhatsApp con mensaje prellenado ---------- */
  $$('[data-wa]').forEach(function (a) {
    a.setAttribute('href', waUrl(a.getAttribute('data-wa')));
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  });

  /* ---------- Header: fondo al hacer scroll ---------- */
  var header = $('.header');
  function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 24); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Menú móvil ---------- */
  var burger = $('#burger');
  var nav = $('#nav');
  function closeMenu() {
    nav.classList.remove('is-open');
    header.classList.remove('menu-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Abrir menú');
  }
  burger.addEventListener('click', function () {
    var open = !nav.classList.contains('is-open');
    nav.classList.toggle('is-open', open);
    header.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  });
  $$('a', nav).forEach(function (a) { a.addEventListener('click', closeMenu); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  /* ---------- Animaciones de entrada ---------- */
  var reveals = $$('.reveal');
  if (hasIO && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Navegación activa ---------- */
  if (hasIO) {
    var navLinks = $$('.nav a[href^="#"]');
    var tabLinks = $$('.svc-tabs a');
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = '#' + en.target.id;
        navLinks.forEach(function (a) { a.classList.toggle('is-current', a.getAttribute('href') === id); });
        tabLinks.forEach(function (a) { a.classList.toggle('is-current', a.getAttribute('href') === id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id], .svc[id]').forEach(function (s) { spy.observe(s); });
  }

  /* ---------- Contadores del panel del hero ---------- */
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  if (!reduceMotion) {
    $$('[data-count]').forEach(function (el) {
      var target = Number(el.getAttribute('data-count'));
      el.textContent = '0';
      var t0 = null;
      var dur = 1400;
      var step = function (ts) {
        if (!t0) t0 = ts;
        var p = Math.min(1, (ts - t0) / dur);
        el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      setTimeout(function () { requestAnimationFrame(step); }, 500);
    });
  }

  /* ---------- Antes / Después ---------- */
  var ba = $('#ba');
  var sw = $('.switch');
  var swOpts = $$('.switch__opt');
  var userTouched = false;
  function setState(state) {
    ba.setAttribute('data-state', state);
    sw.setAttribute('data-state', state);
    swOpts.forEach(function (b) {
      var on = b.getAttribute('data-state') === state;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  swOpts.forEach(function (b) {
    b.addEventListener('click', function () { userTouched = true; setState(b.getAttribute('data-state')); });
  });
  // Al verla por primera vez, cambia sola a "Con Brevant" para mostrar la transformación.
  if (!reduceMotion) {
    onVisible(ba, function () {
      setTimeout(function () { if (!userTouched) setState('despues'); }, 1800);
    }, 0.35);
  }

  /* ---------- Panel de analítica (datos de ejemplo) ---------- */
  var DATA = {
    meses: ['Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov'],
    proyMeses: ['Dic', 'Ene'],
    ingresos: [12.4, 13.1, 14.8, 15.2, 16.9, 18.4],
    egresos: [9.1, 9.4, 10.2, 10.0, 10.8, 11.2],
    proy: [19.6, 20.3]
  };
  var chart = $('#boardChart');
  var legend = $('#boardLegend');
  var W = 520, H = 320, PL = 58, PR = 10, PT = 22, PB = 34;

  function el(name, attrs, parent) {
    var n = doc.createElementNS(SVG_NS, name);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(x, y, s, cls, anchor, parent) {
    var t = el('text', { x: x, y: y, 'class': cls, 'text-anchor': anchor || 'middle' }, parent);
    t.textContent = s;
    return t;
  }
  function axes(max, step, labels) {
    var ih = H - PT - PB;
    for (var v = 0; v <= max + 0.001; v += step) {
      var y = PT + ih - (v / max) * ih;
      el('line', { x1: PL, x2: W - PR, y1: y, y2: y, 'class': 'gl' }, chart);
      txt(PL - 8, y + 4, v === 0 ? '0' : 'S/ ' + v + 'k', 'tick', 'end', chart);
    }
    var iw = W - PL - PR;
    var slot = iw / labels.length;
    labels.forEach(function (m, i) { txt(PL + slot * i + slot / 2, H - 10, m, 'tick', 'middle', chart); });
    return { ih: ih, slot: slot, y: function (val) { return PT + ih - (val / max) * ih; } };
  }
  function legendHTML(items) {
    legend.textContent = '';
    items.forEach(function (it) {
      var s = doc.createElement('span');
      s.className = 'lg ' + it[0];
      s.textContent = it[1];
      legend.appendChild(s);
    });
  }
  function bar(x, y, w, h, cls, delay) {
    var r = el('rect', { x: x, y: y, width: w, height: Math.max(h, 0), rx: 4, 'class': cls + (reduceMotion ? '' : ' anim') }, chart);
    if (!reduceMotion) r.style.animationDelay = delay + 'ms';
    return r;
  }

  var VIEWS = {
    flujo: function () {
      var a = axes(20, 5, DATA.meses);
      var bw = Math.min(28, a.slot * 0.32);
      DATA.meses.forEach(function (m, i) {
        var cx = PL + a.slot * i + a.slot / 2;
        bar(cx - bw - 2, a.y(DATA.ingresos[i]), bw, a.ih - (a.y(DATA.ingresos[i]) - PT), 'b-in', i * 70);
        bar(cx + 2, a.y(DATA.egresos[i]), bw, a.ih - (a.y(DATA.egresos[i]) - PT), 'b-out', i * 70 + 40);
      });
      legendHTML([['lg--in', 'Ingresos'], ['lg--out', 'Egresos']]);
      return 'Gráfico de barras: ingresos y egresos de junio a noviembre. Los ingresos crecen de S/ 12,400 a S/ 18,400.';
    },
    utilidad: function () {
      var a = axes(8, 2, DATA.meses);
      var bw = Math.min(40, a.slot * 0.45);
      DATA.meses.forEach(function (m, i) {
        var u = Math.round((DATA.ingresos[i] - DATA.egresos[i]) * 10) / 10;
        var cx = PL + a.slot * i + a.slot / 2;
        var y = a.y(u);
        bar(cx - bw / 2, y, bw, a.ih - (y - PT), 'b-ut', i * 80);
        var t = txt(cx, y - 8, 'S/ ' + u.toFixed(1) + 'k', 'val' + (reduceMotion ? '' : ' fade'), 'middle', chart);
        if (!reduceMotion) t.style.animationDelay = (i * 80 + 300) + 'ms';
      });
      legendHTML([['lg--ut', 'Utilidad (ingresos − egresos)']]);
      return 'Gráfico de barras: la utilidad mensual sube de S/ 3,300 en junio a S/ 7,200 en noviembre.';
    },
    proyeccion: function () {
      var labels = DATA.meses.concat(DATA.proyMeses);
      var a = axes(30, 5, labels);
      var xs = labels.map(function (m, i) { return PL + a.slot * i + a.slot / 2; });
      var real = DATA.ingresos;
      var proj = [real[real.length - 1]].concat(DATA.proy);
      var base = PT + a.ih;
      el('rect', { x: xs[5] + a.slot / 2 - a.slot, y: PT, width: a.slot * 2.5, height: a.ih, 'class': 'zone' }, chart);
      txt(xs[6] + a.slot / 2, PT + a.ih - 12, 'Proyección', 'tick', 'middle', chart);
      var dReal = real.map(function (v, i) { return (i ? 'L' : 'M') + xs[i] + ' ' + a.y(v); }).join(' ');
      var dProj = proj.map(function (v, i) { return (i ? 'L' : 'M') + xs[5 + i] + ' ' + a.y(v); }).join(' ');
      el('path', { d: dReal + ' L' + xs[5] + ' ' + base + ' L' + xs[0] + ' ' + base + ' Z', 'class': 'area' + (reduceMotion ? '' : ' fade') }, chart);
      el('path', { d: dProj + ' L' + xs[7] + ' ' + base + ' L' + xs[5] + ' ' + base + ' Z', 'class': 'area--proj' + (reduceMotion ? '' : ' fade') }, chart);
      el('path', { d: dReal, 'class': 'ln' + (reduceMotion ? '' : ' fade') }, chart);
      el('path', { d: dProj, 'class': 'ln ln--proj' + (reduceMotion ? '' : ' fade') }, chart);
      real.forEach(function (v, i) { el('circle', { cx: xs[i], cy: a.y(v), r: 4.5, 'class': 'dot' }, chart); });
      DATA.proy.forEach(function (v, i) {
        el('circle', { cx: xs[6 + i], cy: a.y(v), r: 4.5, 'class': 'dot dot--proj' }, chart);
        txt(xs[6 + i], i === 0 ? a.y(v) + 26 : a.y(v) - 14, 'S/ ' + v.toFixed(1) + 'k', 'val', 'middle', chart);
      });
      legendHTML([['lg--in', 'Ingresos reales'], ['lg--proj', 'Proyección']]);
      return 'Gráfico de línea: ingresos de junio a noviembre y proyección de S/ 19,600 en diciembre y S/ 20,300 en enero.';
    }
  };

  function renderView(name) {
    if (!chart) return;
    while (chart.lastChild) chart.removeChild(chart.lastChild);
    var desc = el('desc', { id: 'boardChartDesc' }, chart);
    desc.textContent = VIEWS[name]();
  }

  var board = $('.board');
  var tabs = $$('.board__tabs button');
  function selectTab(i, focus) {
    tabs.forEach(function (t, j) {
      var on = i === j;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', String(on));
      t.setAttribute('tabindex', on ? '0' : '-1');
    });
    if (focus) tabs[i].focus();
    renderView(tabs[i].getAttribute('data-view'));
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectTab(i, false); });
    t.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
      if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      if (n !== null) { e.preventDefault(); selectTab(n, true); }
    });
  });
  if (chart) {
    if (reduceMotion || !hasIO) renderView('flujo');
    else onVisible(board, function () { renderView('flujo'); }, 0.25);
  }

  /* ---------- Galerías de servicios ---------- */
  $$('[data-gallery]').forEach(function (g) {
    var main = $('.gallery__main', g);
    var thumbs = $$('.gallery__thumbs button', g);
    thumbs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.classList.contains('is-active')) return;
        thumbs.forEach(function (t) { t.classList.remove('is-active'); });
        btn.classList.add('is-active');
        main.classList.add('is-fading');
        var swap = function () {
          main.src = btn.getAttribute('data-src');
          main.srcset = btn.getAttribute('data-sm') + ' 760w, ' + btn.getAttribute('data-src') + ' 1400w';
          main.alt = btn.getAttribute('data-alt');
          main.onload = function () { main.classList.remove('is-fading'); };
          setTimeout(function () { main.classList.remove('is-fading'); }, 600);
        };
        if (reduceMotion) swap(); else setTimeout(swap, 180);
      });
    });
  });

  /* ---------- Atajos "Usar el formulario" con servicio preseleccionado ---------- */
  var select = $('#f-servicio');
  $$('[data-service]').forEach(function (a) {
    a.addEventListener('click', function () {
      var v = a.getAttribute('data-service');
      $$('option', select).forEach(function (o) { if (o.textContent === v) select.value = o.value; });
      setTimeout(function () { $('#f-nombre').focus({ preventScroll: true }); }, 700);
    });
  });

  /* ---------- Formulario → WhatsApp ---------- */
  var form = $('#leadForm');
  var fName = $('#f-nombre');
  var fTel = $('#f-tel');
  var fMsg = $('#f-msg');
  var fHp = $('#f-web');
  var status = $('#f-status');
  var submitBtn = $('#f-submit');
  var lastSent = 0;
  var COOLDOWN = 15000;

  // Limpia texto: quita caracteres de control, etiquetas y símbolos de formato, colapsa espacios.
  function clean(str, max) {
    return String(str || '')
      .normalize('NFC')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g, '')
      .replace(/<[^>]*>/g, '')
      .replace(/[<>*_~`]/g, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, max);
  }

  function setErr(input, id, msg) {
    var field = input.closest('.field');
    field.classList.toggle('has-error', !!msg);
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) input.setAttribute('aria-describedby', id); else input.removeAttribute('aria-describedby');
    $('#' + id).textContent = msg || '';
  }

  function validName(v) { return /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{2,60}$/.test(v); }
  function normPhone(v) {
    var digits = String(v || '').replace(/[^\d+]/g, '');
    var plus = digits.charAt(0) === '+';
    digits = digits.replace(/\+/g, '');
    if (!plus && /^9\d{8}$/.test(digits)) return '+51 ' + digits.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
    if (/^519\d{8}$/.test(digits)) return '+51 ' + digits.slice(2).replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
    if (plus && /^\d{8,15}$/.test(digits)) return '+' + digits;
    if (/^\d{7,9}$/.test(digits)) return digits; // fijo local
    return null;
  }

  function validate(input) {
    if (input === fName) {
      var n = clean(fName.value, 60);
      setErr(fName, 'e-nombre', !n ? 'Escribe tu nombre.' : (!validName(n) ? 'Usa solo letras (2 a 60 caracteres).' : ''));
      return !!n && validName(n);
    }
    if (input === fTel) {
      var p = normPhone(fTel.value);
      setErr(fTel, 'e-tel', !fTel.value.trim() ? 'Escribe tu teléfono o WhatsApp.' : (!p ? 'Revisa el número (ej.: 987 654 321).' : ''));
      return !!p;
    }
    if (input === select) {
      setErr(select, 'e-servicio', select.value ? '' : 'Selecciona una opción.');
      return !!select.value;
    }
    return true;
  }

  fMsg.addEventListener('input', function () { $('#c-msg').textContent = fMsg.value.length + ' / 500'; });
  [fName, fTel, select].forEach(function (input) {
    input.addEventListener('input', function () { if (input.getAttribute('aria-invalid') === 'true') validate(input); });
    input.addEventListener('blur', function () { if (input.value) validate(input); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.className = 'form__status';
    status.textContent = '';

    // Anti-bots: campo trampa lleno → se descarta en silencio.
    if (fHp.value) return;

    var ok = [fName, fTel, select].map(validate).every(Boolean);
    if (!ok) {
      var firstBad = $('[aria-invalid="true"]', form);
      if (firstBad) firstBad.focus();
      status.className = 'form__status err';
      status.textContent = 'Revisa los campos marcados.';
      return;
    }

    var now = Date.now();
    if (now - lastSent < COOLDOWN) {
      status.className = 'form__status err';
      status.textContent = 'Ya abrimos WhatsApp con tu mensaje. Espera unos segundos para enviar otro.';
      return;
    }
    lastSent = now;

    var name = clean(fName.value, 60);
    var phone = normPhone(fTel.value);
    var service = clean(select.value, 90);
    var msg = clean(fMsg.value, 500);

    var text = 'Hola Brevant Consulting 👋\n' +
      'Quiero una consultoría para mi negocio.\n\n' +
      '• Nombre: ' + name + '\n' +
      '• Teléfono: ' + phone + '\n' +
      '• Necesito: ' + service +
      (msg ? '\n• Hoy trabajo así: ' + msg : '') +
      '\n\n(Enviado desde la web de Brevant)';

    var url = waUrl(text);
    var w = window.open(url, '_blank');
    if (w) { try { w.opener = null; } catch (err) { /* noop */ } } else { window.location.href = url; }

    submitBtn.disabled = true;
    setTimeout(function () { submitBtn.disabled = false; }, 4000);
    status.className = 'form__status ok';
    status.textContent = '¡Listo! Se abrió WhatsApp con tu mensaje. Solo presiona "Enviar".';
    form.reset();
    $('#c-msg').textContent = '0 / 500';
  });

  /* ---------- Tooltip del botón flotante ---------- */
  var floatBtn = $('.wa-float');
  if (floatBtn && !reduceMotion) {
    setTimeout(function () {
      floatBtn.classList.add('show-tip');
      setTimeout(function () { floatBtn.classList.remove('show-tip'); }, 5000);
    }, 9000);
  }

  /* ---------- Año del footer ---------- */
  var y = $('#year');
  if (y) y.textContent = String(new Date().getFullYear());
})();
