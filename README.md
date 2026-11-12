# Brevant Consulting S.A.C. — Web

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

Prueba local: `npx wrangler dev` → http://localhost:8787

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
