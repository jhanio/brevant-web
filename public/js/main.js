/* Brevant Consulting — interacción del sitio.
   Sin dependencias, sin almacenamiento de datos, compatible con CSP estricta (sin inline). */
(function () {
  'use strict';

  var WA_NUMBER = '51933431802';
  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  root.classList.add('js');

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }

  function waUrl(text) {
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(text);
  }

  function setWa(a, text) {
    a.setAttribute('href', waUrl(text));
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  }

  /* ---------- Enlaces de WhatsApp con mensaje prellenado ---------- */
  $$('[data-wa]').forEach(function (a) { setWa(a, a.getAttribute('data-wa')); });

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
  if ('IntersectionObserver' in window && !reduceMotion) {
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
  if ('IntersectionObserver' in window) {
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

  /* ---------- Chat animado del hero ---------- */
  var chat = $('#chatBody');
  if (chat) {
    var msgs = $$('.msg', chat);
    if (reduceMotion) {
      msgs.forEach(function (m) { m.classList.add('is-on'); });
    } else {
      var timers = [];
      var later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
      var typing = doc.createElement('li');
      typing.className = 'typing';
      typing.setAttribute('aria-hidden', 'true');
      typing.appendChild(doc.createElement('i'));
      typing.appendChild(doc.createElement('i'));
      typing.appendChild(doc.createElement('i'));

      var play = function () {
        msgs.forEach(function (m) { m.classList.remove('is-on'); m.hidden = true; });
        var t = 500;
        msgs.forEach(function (m) {
          var out = m.classList.contains('msg--out');
          later(function () {
            typing.className = out ? 'typing typing--out' : 'typing';
            chat.appendChild(typing);
          }, t);
          t += out ? 1300 : 900;
          later(function () {
            if (typing.parentNode) typing.parentNode.removeChild(typing);
            m.hidden = false;
            requestAnimationFrame(function () { m.classList.add('is-on'); });
          }, t);
          t += 700;
        });
        later(play, t + 6500);
      };

      var started = false;
      var start = function () { if (!started) { started = true; play(); } };
      if ('IntersectionObserver' in window) {
        var cio = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { start(); cio.disconnect(); } });
        cio.observe(chat);
      } else { start(); }
    }
  }

  /* ---------- Escalera digital ---------- */
  var LADDER = [
    { k: 'Nivel 1 · El primer orden', t: 'Excel bien hecho',
      d: 'Plantillas con fórmulas, validaciones y reportes automáticos. Dejas de sumar a mano y por fin confías en tus números.',
      f: 'hoy usas cuaderno, hojas sueltas o un Excel que solo una persona entiende.' },
    { k: 'Nivel 2 · Todo conectado', t: 'Herramientas conectadas',
      d: 'Google Workspace o Microsoft 365 trabajando juntos: formularios que llenan tus hojas, correos y recordatorios automáticos, agenda compartida.',
      f: 'tu equipo copia datos de un lado a otro y pierde tiempo en tareas repetidas.' },
    { k: 'Nivel 3 · Que te encuentren', t: 'Presencia digital con QR y NFC',
      d: 'Web, catálogo, carta digital o tarjeta de presentación digital. Tus clientes llegan con un escaneo o un toque y el enlace nunca cambia.',
      f: 'tus clientes preguntan siempre lo mismo o no tienes dónde mostrar tus productos.' },
    { k: 'Nivel 4 · Control total', t: 'App a tu medida',
      d: 'Clientes, citas, inventario con QR, documentos y paneles en un solo lugar, con permisos para cada persona de tu equipo.',
      f: 'tu operación creció y las hojas de cálculo ya no alcanzan.' },
    { k: 'Nivel 5 · Atención que no duerme', t: 'Agente IA en WhatsApp',
      d: 'Un asistente que responde con información aprobada de tu negocio, orienta, registra reservas y deriva a una persona cuando hace falta.',
      f: 'recibes muchos mensajes y se te escapan clientes por responder tarde.' }
  ];
  var steps = $$('.step');
  var panel = $('#ladderPanel');
  function selectStep(i, focus) {
    var s = LADDER[i];
    steps.forEach(function (b, j) {
      var on = i === j;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    if (focus) steps[i].focus();
    $('#ladderKicker').textContent = s.k;
    $('#ladderTitle').textContent = s.t;
    $('#ladderText').textContent = s.d;
    $('#ladderFor').textContent = s.f;
    setWa($('#ladderCta'), 'Hola Brevant 👋 Quiero empezar por: ' + s.t + '.');
    panel.classList.remove('is-swapping');
    void panel.offsetWidth;
    panel.classList.add('is-swapping');
  }
  steps.forEach(function (b, i) {
    b.addEventListener('click', function () { selectStep(i, false); });
    b.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % steps.length;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + steps.length) % steps.length;
      if (e.key === 'Home') n = 0;
      if (e.key === 'End') n = steps.length - 1;
      if (n !== null) { e.preventDefault(); selectStep(n, true); }
    });
  });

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
        reduceMotion ? swap() : setTimeout(swap, 180);
      });
    });
  });

  /* ---------- Atajos "Usar el formulario" con servicio preseleccionado ---------- */
  var select = $('#f-servicio');
  $$('[data-service]').forEach(function (a) {
    a.addEventListener('click', function () {
      var v = a.getAttribute('data-service');
      $$('option', select).forEach(function (o) { if (o.value === v || o.textContent === v) select.value = o.value || o.textContent; });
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

  fMsg.addEventListener('input', function () { $('#c-msg').textContent = fMsg.value.length + ' / 500'; });
  [fName, fTel, select].forEach(function (el) {
    el.addEventListener('input', function () { if (el.getAttribute('aria-invalid') === 'true') validate(el); });
    el.addEventListener('blur', function () { if (el.value) validate(el); });
  });

  function validate(el) {
    if (el === fName) {
      var n = clean(fName.value, 60);
      setErr(fName, 'e-nombre', !n ? 'Escribe tu nombre.' : (!validName(n) ? 'Usa solo letras (2 a 60 caracteres).' : ''));
      return n && validName(n);
    }
    if (el === fTel) {
      var p = normPhone(fTel.value);
      setErr(fTel, 'e-tel', !fTel.value.trim() ? 'Escribe tu teléfono o WhatsApp.' : (!p ? 'Revisa el número (ej.: 987 654 321).' : ''));
      return !!p;
    }
    if (el === select) {
      setErr(select, 'e-servicio', select.value ? '' : 'Selecciona un servicio.');
      return !!select.value;
    }
    return true;
  }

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
    var service = clean(select.value, 80);
    var msg = clean(fMsg.value, 500);

    var text = 'Hola Brevant Consulting 👋\n' +
      'Quiero solicitar una evaluación inicial.\n\n' +
      '• Nombre: ' + name + '\n' +
      '• Teléfono: ' + phone + '\n' +
      '• Servicio: ' + service +
      (msg ? '\n• Consulta: ' + msg : '') +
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
