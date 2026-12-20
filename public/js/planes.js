/* Brevant Consulting — carrusel de banners, planes y detalle de servicios.
   Sin dependencias. Compatible con la CSP estricta (sin inline). */
(function () {
  'use strict';

  var WA_NUMBER = '51933431802';
  var doc = document;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function waUrl(text) { return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(text); }
  function h(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ======================================================
     Catálogo de servicios (precios oficiales)
     ====================================================== */
  var CONDICIONES = [
    '50% de adelanto y 50% contra entrega.',
    'El plazo empieza cuando confirmamos el pago inicial, el alcance y recibimos tus recursos (logo, textos, fotos, precios).',
    'Incluye hasta 2 reuniones por Google Meet o Zoom, de hasta 45 minutos cada una.',
    'Tienes 5 días calendario, desde el día siguiente a la entrega, para pedir ajustes menores dentro del alcance.',
    'Después, mantenimiento bajo demanda desde S/ 99. Funciones nuevas o cambios fuera del alcance se cotizan.',
    'Sin mensualidades obligatorias. Dominio, alojamiento, licencias y servicios externos se cotizan por separado cuando corresponda.'
  ];

  function msgPaquete(n) { return 'Hola, estoy interesado en el paquete ' + n + '. Me gustaría recibir más información sobre sus funcionalidades y precios.'; }
  function msgServicio(n) { return 'Hola, estoy interesado en el servicio ' + n + '. Me gustaría recibir más información sobre lo que incluye y su precio.'; }

  var SERVICES = {
    'emprendedor-digital': {
      tipo: 'Paquete', nombre: 'Emprendedor Digital', precio: 'S/ 349', plazo: '3 días hábiles',
      lema: 'Dale presencia profesional a tu negocio',
      desc: 'Una página web profesional para que tus clientes te encuentren, vean lo que ofreces y te escriban por WhatsApp con un solo toque.',
      incluye: ['Landing page profesional que se ve bien en celular, tablet y computadora', 'Botones directos a tu WhatsApp con mensaje listo', 'Enlaces a tus redes sociales', 'Tu ubicación en Google Maps', 'Secciones de servicios o productos, nosotros y contacto', 'Publicación con HTTPS (conexión segura)'],
      beneficios: ['Te encuentran y te escriben en minutos', 'Imagen profesional frente a tus clientes', 'Las consultas llegan ordenadas a tu WhatsApp'],
      para: 'Emprendedores, profesionales independientes y negocios locales (restaurantes, talleres, consultorios, salones) que aún no tienen web.',
      alcance: { si: ['Una página con hasta 5 secciones', 'Textos e imágenes que nos entregues', 'Hasta 2 reuniones de implementación y capacitación'], no: ['Catálogo con buscador o carrito de compras', 'Dominio propio (.com / .pe) y correos corporativos', 'Redacción publicitaria o sesión de fotos'] },
      wa: msgPaquete('Emprendedor Digital')
    },
    'catalogo-digital': {
      tipo: 'Paquete', nombre: 'Catálogo Digital', precio: 'S/ 449', plazo: '3 días hábiles',
      lema: 'Muestra tus productos y atrae más clientes',
      desc: 'Un catálogo online ordenado por categorías, con buscador, fotos y precios, para que tus clientes elijan y te consulten por WhatsApp.',
      incluye: ['Catálogo por categorías', 'Buscador de productos', 'Fotografías y precios de cada producto', 'Carga inicial de hasta 30 productos', 'Botón de consulta por WhatsApp con el nombre del producto', 'Diseño adaptable a celular, tablet y computadora'],
      beneficios: ['Dejas de enviar fotos y precios uno por uno', 'Tus clientes encuentran rápido lo que buscan', 'Recibes consultas con el producto ya identificado'],
      para: 'Tiendas, boutiques, artesanías, ferreterías, distribuidores y negocios con varios productos para mostrar.',
      alcance: { si: ['Hasta 30 productos en la carga inicial', 'Categorías según tu negocio', 'Hasta 2 reuniones de implementación y capacitación'], no: ['Carrito de compras y cálculo de totales (incluidos en Tienda Digital Pro)', 'Productos adicionales a los 30 iniciales (se cotizan)', 'Pagos con tarjeta en línea'] },
      wa: msgPaquete('Catálogo Digital')
    },
    'tienda-digital-pro': {
      tipo: 'Paquete', nombre: 'Tienda Digital Pro', precio: 'S/ 599', plazo: '3 días hábiles (implementación estándar)',
      lema: 'Convierte visitas en pedidos',
      desc: 'Tu tienda online con carrito de compras: el cliente elige, ve el total y te envía el pedido completo por WhatsApp.',
      incluye: ['Carrito de compras con cantidades', 'Cálculo automático de importes y total', 'Pedido completo enviado a tu WhatsApp', 'Carga inicial de hasta 50 productos', 'Catálogo con categorías y buscador', 'Compra fácil desde el celular'],
      beneficios: ['Pedidos claros, sin errores de cantidades ni precios', 'Vendes las 24 horas sin estar pendiente', 'Atiendes más pedidos en menos tiempo'],
      para: 'Negocios que venden productos por WhatsApp o redes: moda, accesorios, artesanías, bodegas, regalos y emprendimientos.',
      alcance: { si: ['Hasta 50 productos en la carga inicial', 'Pedidos por WhatsApp con detalle y total', 'Hasta 2 reuniones de implementación y capacitación'], no: ['Pasarela de pago con tarjeta (se cotiza)', 'Gestión de delivery o logística', 'Productos adicionales a los 50 iniciales (se cotizan)'] },
      ejemplo: { nombre: 'Yoorbelle Perú', url: 'https://yoorbelle-tienda.brevant.workers.dev/' },
      wa: msgPaquete('Tienda Digital Pro')
    },
    'negocio-smart': {
      tipo: 'Paquete', nombre: 'Negocio Smart', precio: 'S/ 999', plazo: '5 a 7 días hábiles',
      lema: 'Organiza tus clientes y ahorra tiempo',
      desc: 'Un sistema administrativo con base de datos para registrar clientes, citas o pedidos y ver los números básicos de tu negocio.',
      incluye: ['Panel administrativo con acceso por usuario', 'Base de datos de tu negocio', 'Gestión de clientes', 'Gestión de citas o pedidos', 'Historial de atenciones', 'Indicadores básicos (ventas, atenciones y clientes)'],
      beneficios: ['Toda tu información en un solo lugar', 'Menos tiempo buscando en cuadernos y chats', 'Decides con números, no a ojo'],
      para: 'Consultorios, salones de belleza, talleres, academias y negocios con citas o pedidos recurrentes.',
      alcance: { si: ['Módulos de clientes, citas o pedidos e historial', 'Indicadores básicos', 'Hasta 2 reuniones de implementación y capacitación'], no: ['Inventario y permisos avanzados (incluidos en Business 360)', 'Facturación electrónica SUNAT (se cotiza)', 'App publicada en Play Store o App Store'] },
      wa: msgPaquete('Negocio Smart')
    },
    'business-360': {
      tipo: 'Paquete', nombre: 'Business 360', precio: 'Desde S/ 1,499', plazo: 'Se define según tus requerimientos',
      lema: 'Gestiona tu negocio y toma mejores decisiones',
      desc: 'Gestión empresarial integral: inventario, ventas, clientes, usuarios con permisos, reportes e inteligencia de negocios en un solo sistema.',
      incluye: ['Ventas e inventario', 'Gestión de clientes', 'Usuarios con permisos por rol', 'Bitácora de actividades', 'Reportes exportables', 'Panel de inteligencia de negocios con indicadores y proyecciones'],
      beneficios: ['Controlas toda la operación desde un panel', 'Cada persona ve solo lo que le corresponde', 'Detectas a tiempo qué vende, qué falta y qué deja ganancia'],
      para: 'Empresas con personal y varias áreas: distribuidoras, ferreterías, minimarkets, empresas de servicios y negocios en crecimiento.',
      alcance: { si: ['Módulos definidos en la consultoría inicial', 'Migración de tus datos desde papel o Excel', 'Hasta 2 reuniones de implementación y capacitación'], no: ['Módulos no incluidos en la propuesta aprobada', 'Licencias o servicios de terceros', 'Hardware (lectoras, impresoras, equipos)'] },
      wa: msgPaquete('Business 360')
    },
    'consultoria-1a1': {
      tipo: 'Servicio', nombre: 'Consultoría tecnológica 1 a 1', precio: 'S/ 100', plazo: 'Según agenda, hasta 60 minutos',
      lema: 'Descubre cómo mejorar tu negocio con tecnología',
      desc: 'Una sesión personal para entender cómo trabajas hoy y decirte qué conviene digitalizar primero, sin gastar en lo que no necesitas.',
      incluye: ['Sesión de hasta 60 minutos por Google Meet o Zoom', 'Diagnóstico de cómo registras y vendes hoy', 'Soluciones a tu medida, priorizadas', 'Próximos pasos claros con presupuesto estimado'],
      beneficios: ['Inviertes solo en lo que resuelve un problema real', 'Sales con un plan claro', 'Asesoría personalizada, no una receta genérica'],
      para: 'Cualquier negocio que quiere digitalizarse y no sabe por dónde empezar.',
      alcance: { si: ['Una sesión de hasta 60 minutos', 'Recomendaciones para tu negocio'], no: ['Desarrollo o implementación (se cotiza según lo que elijas)'] },
      wa: 'Hola, quiero agendar una Consultoría tecnológica 1 a 1 (S/ 100). ¿Qué horarios tienen disponibles?'
    },
    'automatizacion': {
      tipo: 'Servicio', nombre: 'Automatización de procesos', precio: 'Desde S/ 199', plazo: 'Según complejidad',
      lema: 'Menos tareas manuales, más tiempo para crecer',
      desc: 'Hacemos que las tareas repetitivas se hagan solas: registros, notificaciones, cotizaciones y reportes.',
      incluye: ['Registros automáticos (formularios, hojas de cálculo, sistemas)', 'Notificaciones inteligentes', 'Cotizaciones o reportes generados solos', 'Conexión entre las herramientas que ya usas'],
      beneficios: ['Recuperas horas cada semana', 'Menos errores por digitar dos veces', 'Procesos más eficientes y medibles'],
      para: 'Negocios que repiten a diario las mismas tareas: cotizar, registrar, avisar o reportar.',
      alcance: { si: ['El proceso definido en la propuesta', 'Pruebas con tus datos reales'], no: ['Licencias de pago de herramientas de terceros', 'Procesos adicionales no cotizados'] },
      wa: msgServicio('Automatización de procesos')
    },
    'reservas-citas': {
      tipo: 'Servicio', nombre: 'Sistema de reservas y citas', precio: 'Desde S/ 299', plazo: '3 a 5 días hábiles',
      lema: 'Organiza tu agenda y atiende mejor a tus clientes',
      desc: 'Tus clientes reservan en línea y tú ves toda tu agenda ordenada, sin cruces de horario.',
      incluye: ['Reservas en línea', 'Agenda digital', 'Gestión de atenciones', 'Confirmación de la cita por WhatsApp'],
      beneficios: ['Menos llamadas y mensajes para agendar', 'Cero cruces de horario', 'Clientes mejor atendidos'],
      para: 'Consultorios, salones, spas, barberías, academias, canchas deportivas y servicios con cita previa.',
      alcance: { si: ['Configuración de tus servicios y horarios', 'Hasta 2 reuniones de implementación y capacitación'], no: ['Cobro en línea con tarjeta (se cotiza)', 'Integraciones con sistemas de terceros no indicadas'] },
      wa: msgServicio('Sistema de reservas y citas')
    },
    'mantenimiento': {
      tipo: 'Servicio', nombre: 'Mantenimiento y actualizaciones', precio: 'Desde S/ 99', plazo: 'Hasta 5 días hábiles para cambios menores',
      lema: 'Mantén tu solución digital al día',
      desc: 'Actualizamos tu web o sistema cuando lo necesites, sin mensualidades obligatorias.',
      incluye: ['Actualización de contenidos (textos, fotos, precios)', 'Ajustes visuales menores', 'Mejoras de configuración'],
      beneficios: ['Tu web siempre con información vigente', 'Pagas solo cuando lo necesitas', 'Cambios hechos por quien conoce tu proyecto'],
      para: 'Clientes con una web o sistema en funcionamiento que necesitan cambios puntuales.',
      alcance: { si: ['Cambios menores sobre lo ya desarrollado'], no: ['Funciones nuevas (se cotizan)', 'Errores de nuestro desarrollo original: esos se corrigen sin costo'] },
      wa: msgServicio('Mantenimiento y actualizaciones')
    },
    'desarrollo-personalizado': {
      tipo: 'Servicio', nombre: 'Desarrollo personalizado', precio: 'Previa cotización', plazo: 'Según requerimientos',
      lema: 'Una solución hecha para tu forma de trabajar',
      desc: 'Si tu idea no encaja en un paquete, la diseñamos desde cero: aplicaciones, integraciones o sistemas a tu medida.',
      incluye: ['Levantamiento de requerimientos', 'Propuesta con alcance, plazo y presupuesto', 'Desarrollo por entregables que puedes revisar'],
      beneficios: ['Pagas por lo que tu negocio realmente necesita', 'Sabes desde el inicio qué recibes y cuándo'],
      para: 'Negocios con procesos particulares o proyectos nuevos.',
      alcance: { si: ['Lo definido en la propuesta aprobada'], no: ['Cambios de alcance posteriores sin cotizar'] },
      wa: 'Hola, quiero cotizar un desarrollo personalizado. Mi idea es: '
    }
  };
  window.BREVANT_SERVICES = SERVICES;

  /* ======================================================
     Ventana de detalle
     ====================================================== */
  var dlg = $('#svcDialog');
  var dlgBody = $('#svcDialogBody');
  var lastFocus = null;

  function list(title, items, cls) {
    var wrap = h('div', 'sd__block');
    wrap.appendChild(h('h4', null, title));
    var ul = h('ul', cls || 'sd__list');
    items.forEach(function (t) { ul.appendChild(h('li', null, t)); });
    wrap.appendChild(ul);
    return wrap;
  }

  function renderDetail(slug) {
    var s = SERVICES[slug];
    if (!s) return false;
    dlgBody.textContent = '';
    var head = h('div', 'sd__head');
    head.appendChild(h('p', 'sd__type', s.tipo));
    var t = h('h3', null, s.nombre); t.id = 'svcDialogTitle';
    head.appendChild(t);
    head.appendChild(h('p', 'sd__lema', s.lema));
    var meta = h('div', 'sd__meta');
    var p1 = h('div', 'sd__price'); p1.appendChild(h('small', null, 'Precio'));
    if (s.precioPromo) { var del = h('del', null, s.precio); p1.appendChild(del); p1.appendChild(h('b', null, s.precioPromo)); if (s.promoHasta) p1.appendChild(h('small', 'sd__promo', 'Promoción hasta el ' + s.promoHasta)); }
    else p1.appendChild(h('b', null, s.precio));
    var p2 = h('div', 'sd__time'); p2.appendChild(h('small', null, 'Tiempo estimado')); p2.appendChild(h('b', null, s.plazo));
    meta.appendChild(p1); meta.appendChild(p2);
    head.appendChild(meta);
    dlgBody.appendChild(head);

    dlgBody.appendChild(h('p', 'sd__desc', s.desc));
    if (s.imagenes && s.imagenes.length) {
      var gal = h('div', 'sd__gal');
      s.imagenes.forEach(function (u) { var im = doc.createElement('img'); im.src = u; im.alt = s.nombre; im.loading = 'lazy'; gal.appendChild(im); });
      dlgBody.appendChild(gal);
    }
    var grid = h('div', 'sd__grid');
    grid.appendChild(list('Qué incluye', s.incluye, 'sd__list sd__list--check'));
    grid.appendChild(list('Beneficios para ti', s.beneficios, 'sd__list sd__list--star'));
    dlgBody.appendChild(grid);

    var para = h('div', 'sd__block sd__para');
    para.appendChild(h('h4', null, 'Ideal para'));
    para.appendChild(h('p', null, s.para));
    dlgBody.appendChild(para);

    var al = h('div', 'sd__grid');
    al.appendChild(list('Alcance', s.alcance.si, 'sd__list sd__list--check'));
    al.appendChild(list('No incluye', s.alcance.no, 'sd__list sd__list--x'));
    dlgBody.appendChild(al);

    if (s.ejemplo) {
      var ex = h('p', 'sd__example');
      ex.appendChild(doc.createTextNode('Ejemplo real: '));
      var a = h('a', null, s.ejemplo.nombre);
      a.href = s.ejemplo.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      ex.appendChild(a);
      dlgBody.appendChild(ex);
    }

    var cond = h('details', 'sd__cond');
    cond.appendChild(h('summary', null, 'Condiciones comerciales'));
    var cu = h('ul', 'sd__list');
    CONDICIONES.forEach(function (c) { cu.appendChild(h('li', null, c)); });
    cond.appendChild(cu);
    dlgBody.appendChild(cond);

    var cta = h('div', 'sd__cta');
    var wa = h('a', 'btn btn--wa btn--lg');
    wa.href = waUrl(s.wa); wa.target = '_blank'; wa.rel = 'noopener noreferrer';
    wa.innerHTML = '<svg aria-hidden="true"><use href="#i-wa"/></svg>';
    wa.appendChild(doc.createTextNode(s.tipo === 'Paquete' ? 'Quiero este paquete' : 'Consultar por WhatsApp'));
    cta.appendChild(wa);
    cta.appendChild(h('p', 'sd__note', 'Se abre WhatsApp con el mensaje listo: solo presiona “Enviar”.'));
    dlgBody.appendChild(cta);
    return true;
  }

  function openDetail(slug, push) {
    if (!dlg || !renderDetail(slug)) return;
    lastFocus = doc.activeElement;
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); }
    else dlg.setAttribute('open', '');
    doc.documentElement.classList.add('dlg-open');
    dlg.scrollTop = 0;
    if (push !== false && history.replaceState) history.replaceState(null, '', '#plan-' + slug);
  }
  function closeDetail() {
    if (!dlg) return;
    if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
  }
  if (dlg) {
    dlg.addEventListener('close', function () {
      doc.documentElement.classList.remove('dlg-open');
      if (location.hash.indexOf('#plan-') === 0 && history.replaceState) history.replaceState(null, '', location.pathname + location.search);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) closeDetail(); });
    $$('[data-close]', dlg).forEach(function (b) { b.addEventListener('click', closeDetail); });
  }
  doc.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-detail]');
    if (!btn) return;
    e.preventDefault();
    openDetail(btn.getAttribute('data-detail'));
  });
  function fromHash() {
    var m = /^#plan-([a-z0-9-]+)$/.exec(location.hash);
    if (m && SERVICES[m[1]]) openDetail(m[1], false);
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();

  /* ---------- Enlaces de WhatsApp por servicio ---------- */
  $$('[data-wa-svc]').forEach(function (a) {
    var s = SERVICES[a.getAttribute('data-wa-svc')];
    if (!s) return;
    a.href = waUrl(s.wa); a.target = '_blank'; a.rel = 'noopener noreferrer';
  });

  /* ---------- "¿Qué necesitas?" → resalta el plan ---------- */
  var picks = $$('.need__opts button');
  picks.forEach(function (b) {
    b.addEventListener('click', function () {
      picks.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      var slug = b.getAttribute('data-pick');
      $$('[data-plan]').forEach(function (c) { c.classList.toggle('is-pick', c.getAttribute('data-plan') === slug); });
      var card = $('[data-plan="' + slug + '"]');
      if (card) {
        card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center', inline: 'center' });
        var out = $('#needResult');
        if (out) out.textContent = 'Te recomendamos: ' + SERVICES[slug].nombre + ' (' + SERVICES[slug].precio + ').';
      }
    });
  });


  /* ======================================================
     Catálogo desde el panel (/api/services). El HTML trae una copia por defecto.
     ====================================================== */
  function soles(c) { var d = c % 100 ? 2 : 0; return 'S/ ' + (c / 100).toLocaleString('es-PE', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function dm(d) { if (!d) return ''; var p = d.split('-'); return p[2] + '/' + p[1]; }
  function fromApi(x) {
    var precio = x.precio_cents === null || x.precio_cents === undefined ? 'Previa cotización' : (x.desde ? 'Desde ' : '') + soles(x.precio_cents);
    var promo = x.precio_promo_cents !== null && x.precio_promo_cents !== undefined ? (x.desde ? 'Desde ' : '') + soles(x.precio_promo_cents) : null;
    return {
      tipo: x.tipo === 'paquete' ? 'Paquete' : 'Servicio', nombre: x.nombre, precio: precio, precioPromo: promo, promoHasta: promo && x.promo_fin ? dm(x.promo_fin) : '',
      plazo: x.plazo || 'Según requerimientos', lema: x.lema || '', desc: x.descripcion || '', incluye: x.incluye || [], beneficios: x.beneficios || [],
      para: x.para || '', alcance: { si: x.alcance_si || [], no: x.alcance_no || [] }, imagenes: x.imagenes || [],
      ejemplo: x.ejemplo_url ? { nombre: x.ejemplo_nombre || 'Ver ejemplo', url: x.ejemplo_url } : null,
      wa: x.wa_message || ('Hola, estoy interesado en ' + x.nombre + '. Me gustaría recibir más información.'), _raw: x
    };
  }
  var WA_SVG = '<svg aria-hidden="true"><use href="#i-wa"/></svg>';
  function waBtn(cls, slug, label) {
    var a = h('a', cls); a.href = waUrl(SERVICES[slug].wa); a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.innerHTML = WA_SVG; a.appendChild(doc.createTextNode(label)); return a;
  }
  function detailBtn(cls, slug, label) { var b = h('button', cls, label); b.type = 'button'; b.setAttribute('data-detail', slug); return b; }
  function priceNode(cls, x, S) {
    var p = h('p', cls);
    if (x.precio_cents === null || x.precio_cents === undefined) { p.appendChild(h('b', 'is-q', 'Previa cotización')); return p; }
    if (x.desde) p.appendChild(h('small', null, 'Desde'));
    if (S.precioPromo) { p.appendChild(h('del', null, soles(x.precio_cents))); p.appendChild(h('b', null, soles(x.precio_promo_cents))); }
    else p.appendChild(h('b', null, soles(x.precio_cents)));
    return p;
  }
  function renderCatalog(list) {
    var grid = $('.plans__grid'), extras = $('.extras__list');
    if (!grid || !list.length) return;
    var nuevos = {};
    list.forEach(function (x) { nuevos[x.slug] = fromApi(x); });
    Object.keys(SERVICES).forEach(function (k) { delete SERVICES[k]; });
    Object.keys(nuevos).forEach(function (k) { SERVICES[k] = nuevos[k]; });

    var paq = list.filter(function (x) { return x.tipo === 'paquete'; });
    var comp = list.filter(function (x) { return x.tipo !== 'paquete'; });
    grid.textContent = '';
    grid.style.setProperty('--n', String(Math.min(5, Math.max(1, paq.length))));
    paq.forEach(function (x) {
      var S = SERVICES[x.slug];
      var a = h('article', 'plan is-in' + (x.destacado ? ' plan--hot' : '') + (x.estilo === 'oscuro' ? ' plan--dark' : '') + (S.precioPromo ? ' plan--promo' : ''));
      a.setAttribute('data-plan', x.slug);
      if (x.destacado) a.setAttribute('data-badge', x.insignia || 'Destacado');
      if (x.tag) a.appendChild(h('p', 'plan__tag', x.tag));
      a.appendChild(h('h3', null, x.nombre));
      if (x.lema) a.appendChild(h('p', 'plan__lema', x.lema.replace(/\.?$/, '.')));
      a.appendChild(priceNode('plan__price', x, S));
      if (S.precioPromo && S.promoHasta) a.appendChild(h('p', 'plan__promo', '¡Promoción hasta el ' + S.promoHasta + '!'));
      var t = h('p', 'plan__time'); t.innerHTML = '<svg aria-hidden="true"><use href="#i-clock"/></svg>'; t.appendChild(doc.createTextNode(x.plazo ? 'Entrega: ' + x.plazo : 'Plazo según requerimientos')); a.appendChild(t);
      var ul = h('ul', 'plan__list');
      (x.bullets.length ? x.bullets : x.incluye.slice(0, 4)).forEach(function (b) { var li = h('li'); li.innerHTML = '<svg aria-hidden="true"><use href="#i-check"/></svg>'; li.appendChild(doc.createTextNode(b)); ul.appendChild(li); });
      a.appendChild(ul);
      var c = h('div', 'plan__ctas');
      c.appendChild(waBtn('btn btn--wa btn--block', x.slug, 'Lo quiero'));
      c.appendChild(detailBtn('plan__more', x.slug, 'Ver detalle'));
      a.appendChild(c);
      grid.appendChild(a);
    });
    var note = $('.plans__note'); if (note) note.hidden = true;
    var swipe = $('.plans__swipe'); if (swipe) swipe.textContent = 'Desliza para ver los ' + paq.length + ' planes →';
    if (extras) {
      extras.textContent = '';
      comp.forEach(function (x) {
        var S = SERVICES[x.slug];
        var li = h('li');
        var info = h('div', 'extras__info'); info.appendChild(h('b', null, x.nombre)); info.appendChild(h('span', null, x.plazo || 'Según requerimientos'));
        li.appendChild(info);
        var pr = h('p', 'extras__price' + (x.precio_cents === null || x.precio_cents === undefined ? ' extras__price--q' : ''));
        if (x.precio_cents === null || x.precio_cents === undefined) pr.textContent = 'Previa cotización';
        else {
          if (x.desde) { pr.appendChild(h('small', null, 'Desde')); pr.appendChild(doc.createTextNode(' ')); }
          if (S.precioPromo) { pr.appendChild(h('del', null, soles(x.precio_cents))); pr.appendChild(doc.createTextNode(' ' + soles(x.precio_promo_cents))); }
          else pr.appendChild(doc.createTextNode(soles(x.precio_cents)));
        }
        li.appendChild(pr);
        var ct = h('div', 'extras__ctas');
        ct.appendChild(detailBtn('plan__more', x.slug, 'Detalle'));
        ct.appendChild(waBtn('btn btn--wa btn--sm', x.slug, x.precio_cents === null || x.precio_cents === undefined ? 'Cotizar' : 'Consultar'));
        li.appendChild(ct);
        extras.appendChild(li);
      });
      var ex = $('.extras'); if (ex) ex.hidden = !comp.length;
    }
    $$('.need__opts button').forEach(function (b) { b.hidden = !SERVICES[b.getAttribute('data-pick')]; });
    fromHash();
  }
  if (window.fetch && $('.plans__grid')) {
    fetch('/api/services', { headers: { Accept: 'application/json' }, credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { if (j && Array.isArray(j.services) && j.services.length) renderCatalog(j.services); })
      .catch(function () { /* se mantiene el catálogo incluido en el HTML */ });
  }

  /* ======================================================
     Carrusel de banners (se configura desde /admin)
     ====================================================== */
  var car = $('#promo');
  if (!car) return;
  var track = $('.promo__track', car);
  var dotsBox = $('.promo__dots', car);
  var bar = $('.promo__bar', car);
  var prev = $('.promo__prev', car);
  var next = $('.promo__next', car);
  var toggle = $('.promo__toggle', car);
  var slides = [];
  var idx = 0;
  var timer = null;
  var paused = false;      // solo se pausa con el botón ⏸ (o si la pestaña está oculta)
  var kbFocus = false;     // pausa breve mientras se navega con teclado dentro del carrusel

  function build(data) {
    track.textContent = '';
    data.forEach(function (b, i) {
      var li = h('li', 'promo__slide');
      li.setAttribute('role', 'group');
      li.setAttribute('aria-roledescription', 'banner');
      li.setAttribute('aria-label', (i + 1) + ' de ' + data.length + ': ' + (b.title || 'Promoción'));
      li.dataset.duration = String(b.duration || 4.5);
      li.dataset.wa = b.wa_message || '';
      li.dataset.svc = b.service_slug || '';
      li.dataset.title = b.title || '';
      var a = h('a', 'promo__link');
      a.href = waUrl(b.wa_message || ('Hola, vi su promoción ' + (b.title || '') + ' y quiero más información.'));
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', (b.title || 'Promoción') + ': pedir por WhatsApp');
      var pic = doc.createElement('picture');
      if (b.image_mobile_url) {
        var src = doc.createElement('source');
        src.media = '(max-width: 700px)'; src.srcset = b.image_mobile_url;
        pic.appendChild(src);
      }
      var img = doc.createElement('img');
      img.src = b.image_url; img.alt = b.alt || b.title || 'Promoción de Brevant Consulting';
      img.width = 1600; img.height = 533; img.decoding = 'async';
      if (i > 0) img.setAttribute('fetchpriority', 'low');
      pic.appendChild(img); a.appendChild(pic); li.appendChild(a);
      track.appendChild(li);
    });
    init();
  }

  function init() {
    slides = $$('.promo__slide', track);
    car.hidden = slides.length === 0;
    if (!slides.length) return;
    dotsBox.textContent = '';
    slides.forEach(function (s, i) {
      var d = h('button', 'promo__dot');
      d.type = 'button';
      d.setAttribute('aria-label', 'Ver banner ' + (i + 1) + ': ' + (s.dataset.title || ''));
      d.addEventListener('click', function () { go(i, true); });
      dotsBox.appendChild(d);
    });
    var single = slides.length < 2;
    prev.hidden = next.hidden = dotsBox.hidden = toggle.hidden = single;
    go(0, false);
  }

  function updateBar(s) {
    var slug = s.dataset.svc;
    var svc = SERVICES[slug];
    var title = $('.promo__name', bar);
    var price = $('.promo__price', bar);
    var det = $('.promo__detail', bar);
    var wa = $('.promo__wa', bar);
    title.textContent = svc ? svc.nombre : (s.dataset.title || 'Promoción');
    price.textContent = svc ? svc.precio : '';
    price.hidden = !svc;
    det.hidden = !svc;
    if (svc) det.setAttribute('data-detail', slug);
    wa.href = waUrl(s.dataset.wa || (svc ? svc.wa : 'Hola Brevant Consulting, quiero más información.'));
  }

  function schedule() {
    clearTimeout(timer);
    if (paused || kbFocus || doc.hidden || slides.length < 2) return;
    var secs = Math.max(2, Math.min(60, Number(slides[idx].dataset.duration) || 4.5));
    car.style.setProperty('--dur', secs + 's');
    var dot = dotsBox.children[idx];
    if (dot) { dot.classList.remove('run'); void dot.offsetWidth; dot.classList.add('run'); }
    timer = setTimeout(function () { go(idx + 1, false); }, secs * 1000);
  }

  function go(i, user) {
    if (!slides.length) return;
    idx = (i + slides.length) % slides.length;
    track.style.transform = 'translateX(' + (-100 * idx) + '%)';
    slides.forEach(function (s, j) {
      var on = j === idx;
      s.setAttribute('aria-hidden', String(!on));
      $$('a', s).forEach(function (a) { a.tabIndex = on ? 0 : -1; });
    });
    $$('.promo__dot', dotsBox).forEach(function (d, j) {
      d.classList.toggle('is-on', j === idx);
      d.classList.remove('run');
      if (j === idx) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
    });
    updateBar(slides[idx]);
    if (user && !paused) { /* el usuario eligió: reinicia el tiempo */ }
    schedule();
  }

  function setPaused(p) {
    paused = p;
    toggle.setAttribute('aria-pressed', String(p));
    toggle.setAttribute('aria-label', p ? 'Reanudar carrusel' : 'Pausar carrusel');
    car.classList.toggle('is-paused', p);
    if (p) clearTimeout(timer); else schedule();
  }

  prev.addEventListener('click', function () { go(idx - 1, true); });
  next.addEventListener('click', function () { go(idx + 1, true); });
  toggle.addEventListener('click', function () { setPaused(!paused); });
  // El carrusel sigue avanzando aunque el mouse esté encima (solo muestra las flechas).
  car.addEventListener('mouseenter', function () { car.classList.add('is-hover'); });
  car.addEventListener('mouseleave', function () { car.classList.remove('is-hover'); });
  car.addEventListener('focusin', function (e) {
    if (e.target.matches && e.target.matches(':focus-visible')) { kbFocus = true; clearTimeout(timer); }
  });
  car.addEventListener('focusout', function (e) { if (!car.contains(e.relatedTarget) && kbFocus) { kbFocus = false; schedule(); } });
  car.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1, true); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1, true); }
  });
  doc.addEventListener('visibilitychange', function () { if (doc.hidden) clearTimeout(timer); else schedule(); });

  // Deslizar con el dedo
  var sx = 0, sy = 0, dragging = false;
  track.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; dragging = true; }, { passive: true });
  track.addEventListener('touchend', function (e) {
    if (!dragging) return; dragging = false;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(idx + (dx < 0 ? 1 : -1), true);
  }, { passive: true });

  if (reduceMotion) car.classList.add('no-anim'); // cambia sin deslizar, pero sigue avanzando
  init(); // banners por defecto incluidos en el HTML

  // Banners vigentes desde el panel (programados por fecha)
  if (window.fetch) {
    fetch('/api/banners', { headers: { Accept: 'application/json' }, credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        if (!j || !Array.isArray(j.banners)) return;
        // Solo reconstruye si el panel cambió algo (evita reiniciar el carrusel al cargar)
        var now = slides.map(function (s) { return [$('img', s).getAttribute('src'), s.dataset.duration, s.dataset.wa].join('|'); }).join('#');
        var api = j.banners.map(function (b) { return [b.image_url, String(b.duration), b.wa_message || ''].join('|'); }).join('#');
        if (now !== api) build(j.banners);
      })
      .catch(function () { /* se mantienen los banners por defecto */ });
  }
})();
