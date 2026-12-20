# Brevant Consulting — Web

**Del papel y el Excel a una app que ordena tu negocio.**

Web estática de Brevant Consulting: apps de gestión con business analytics, páginas web, automatización de procesos (cotizaciones, facturación) y WhatsApp automatizado. Todos los botones y el formulario llevan al WhatsApp **+51 933 431 802**.

## Estructura

```
brevant-web/
├── wrangler.jsonc        # Config del Worker (solo publica /public)
├── public/               # Lo único que se sirve en internet
│   ├── index.html
│   ├── 404.html
│   ├── _headers          # Cabeceras de seguridad y caché
│   ├── css/styles.css
│   ├── js/main.js        # Formulario → WhatsApp, antes/después, panel de analítica, galerías
│   ├── img/              # Imágenes WebP (versión grande y -sm para móvil)
│   ├── fonts/            # Sora + Inter (self-hosted, sin Google Fonts)
│   ├── robots.txt, sitemap.xml, site.webmanifest
│   └── .well-known/security.txt
└── README.md
```

## Despliegue (GitHub + Cloudflare Workers)

1. Crea el repositorio vacío `jhanio/brevant-web` en GitHub y sube este proyecto:
   ```bash
   git remote add origin https://github.com/jhanio/brevant-web.git
   git push -u origin main
   ```
2. Cloudflare → **Workers & Pages → Create → Import a repository** → elige `brevant-web`.
3. Nombre del proyecto: **`brevant-consulting`** (debe coincidir con `name` en `wrangler.jsonc`).
   Build command: *(vacío)* · Deploy command: `npx wrangler deploy`.
4. Queda en `https://brevant-consulting.brevant.workers.dev`. Cada `git push` a `main` vuelve a desplegar.


## Carrusel y panel administrativo (`/admin`)

- La web muestra un carrusel con los banners **vigentes** (`GET /api/banners`). Cada banner abre WhatsApp con el mensaje del servicio.
- En `https://brevant-consulting.brevant.workers.dev/admin/` → **Configurar carrusel**: subir varias imágenes a la vez, fechas y horas de inicio/fin (hora de Lima), segundos de visualización, permanente o temporal, prioridad y orden, activar/desactivar, mensaje de WhatsApp, vista previa (incluso en una fecha futura), duplicar, papelera con restauración y eliminación masiva. Las promociones vencidas se retiran solas.
- Datos: Cloudflare D1 `brevant-db` (tablas `banners`, `audit_log`, esquema en `/migrations`). Imágenes subidas: KV `brevant-media`.
- **Contraseña del panel:** secreto `ADMIN_PASSWORD` en Cloudflare → Workers & Pages → brevant-consulting → Settings → Variables and Secrets (tipo *Secret*). Nunca va en el código. Cambiarla cierra todas las sesiones abiertas.
- Seguridad del panel: cookie `__Host-` HttpOnly + Secure + SameSite=Strict firmada (HMAC, 8 h), bloqueo de 15 min tras 5 intentos fallidos, cabecera anti-CSRF, validación del tipo real de cada imagen (máx. 3 MB), bitácora de acciones y `noindex`.
- Prueba local: crea `.dev.vars` con `ADMIN_PASSWORD="..."`, ejecuta `npx wrangler d1 migrations apply brevant-db --local` y luego `npx wrangler dev`.

## Plataforma administrativa (`/admin`)

Módulos: Inicio (indicadores y alertas), Clientes (CRM), Cotizaciones (PDF y conversión a venta), Ventas y pagos (comprobantes, deudas, gastos, rentabilidad), Marketing (segmentos, plantillas de WhatsApp, historial, consentimiento, venta cruzada), Proyectos y tareas (checklist con % de avance), Calendario, Analítica (comparación de periodos, exportación CSV/PDF), Servicios (catálogo que alimenta «Planes y precios» de la web), Carrusel, Bitácora y Configuración (datos de la empresa y copia de seguridad).

- Base de datos: D1 `brevant-db`; esquema y cambios en `/migrations` (se aplican solos en cada despliegue).
- Código del servidor: `src/index.js` (sesión, carrusel), `src/crm.js` (clientes, proyectos, tareas, archivos), `src/biz.js` (cotizaciones, ventas, servicios, calendario, marketing, analítica).
- Copias: Time Travel de D1 (30 días) + descarga manual en Configuración.

## Medidas de seguridad

| Medida | Dónde |
|---|---|
| **CSP estricta**: solo scripts, estilos, fuentes e imágenes propias; sin inline JS, sin terceros | `public/_headers` |
| Clickjacking bloqueado (`frame-ancestors 'none'`, `X-Frame-Options: DENY`) | `_headers` |
| HSTS (HTTPS forzado 1 año), `nosniff`, `Referrer-Policy`, `Permissions-Policy` (cámara, micro, ubicación… apagados), COOP/CORP | `_headers` |
| Solo se publica `/public`: `wrangler.jsonc`, README y `.git` **no** quedan expuestos (devuelven 404) | `wrangler.jsonc` |
| URLs de vista previa por versión desactivadas (`preview_urls: false`) | `wrangler.jsonc` |
| Formulario **sin backend ni base de datos**: no se guardan datos personales; el mensaje se arma en el navegador y lo envía el propio usuario por WhatsApp | `js/main.js` |
| Validación (nombre, teléfono peruano/internacional, servicio), limpieza de HTML y caracteres de control, límites de longitud | `js/main.js` |
| Anti-spam: campo trampa (honeypot) + espera de 15 s entre envíos | `index.html`, `js/main.js` |
| Enlaces externos con `rel="noopener noreferrer"` | `index.html` |
| Sin dependencias de terceros (fuentes e íconos locales) → sin riesgo de cadena de suministro | — |
| `security.txt` para reporte responsable | `.well-known/` |

### Recomendado en el panel de Cloudflare (cuando uses dominio propio)
- SSL/TLS **Full (strict)**, **Always Use HTTPS**, TLS mínimo 1.2.
- **Bot Fight Mode** y regla de **Rate limiting** básica.
- Activar 2FA en las cuentas de GitHub y Cloudflare, y proteger la rama `main` (Settings → Branches).

## Editar contenido
- Número de WhatsApp: constante `WA_NUMBER` en `public/js/main.js` y los `href="https://wa.me/51933431802"` de `index.html`.
- Mensajes prellenados: atributo `data-wa="..."` de cada botón.
- Si cambias la URL final (p. ej. dominio propio), actualiza `canonical`/`og:url` en `index.html`, `robots.txt` y `sitemap.xml`.
- Tras cambiar CSS/JS, sube el número `?v=2` en `index.html` para refrescar la caché.
