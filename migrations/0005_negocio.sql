-- Brevant Consulting — cotizaciones, ventas, gastos, calendario, servicios, marketing y configuración

ALTER TABLE projects ADD COLUMN entregado_at TEXT;          -- fecha real de entrega (para tiempo promedio)
ALTER TABLE clients ADD COLUMN consentimiento INTEGER NOT NULL DEFAULT 0;   -- acepta comunicaciones promocionales
ALTER TABLE clients ADD COLUMN consentimiento_fecha TEXT;

CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY,
  numero TEXT NOT NULL UNIQUE,              -- COT-2026-0001
  client_id TEXT NOT NULL,
  project_id TEXT,
  fecha TEXT NOT NULL,
  validez_dias INTEGER NOT NULL DEFAULT 15,
  estado TEXT NOT NULL DEFAULT 'borrador',  -- borrador | enviada | aceptada | rechazada
  descuento_tipo TEXT,                      -- porc | monto
  descuento_valor REAL NOT NULL DEFAULT 0,
  subtotal_cents INTEGER NOT NULL DEFAULT 0,
  descuento_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL DEFAULT 0,
  notas TEXT,
  condiciones TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_quotes_client ON quotes (client_id, deleted_at);

CREATE TABLE IF NOT EXISTS quote_items (
  id TEXT PRIMARY KEY,
  quote_id TEXT NOT NULL,
  servicio TEXT,
  descripcion TEXT NOT NULL,
  cantidad REAL NOT NULL DEFAULT 1,
  precio_cents INTEGER NOT NULL DEFAULT 0,
  orden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_qi_quote ON quote_items (quote_id, orden);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  project_id TEXT,
  fecha TEXT NOT NULL,
  monto_cents INTEGER NOT NULL,
  metodo TEXT NOT NULL,                     -- yape | plin | transferencia | efectivo | tarjeta | otro
  concepto TEXT NOT NULL DEFAULT 'pago',    -- adelanto | saldo | pago | mantenimiento
  nota TEXT,
  file_id TEXT,                             -- comprobante adjunto
  created_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_pay_fecha ON payments (deleted_at, fecha);
CREATE INDEX IF NOT EXISTS idx_pay_project ON payments (project_id);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  fecha TEXT NOT NULL,
  monto_cents INTEGER NOT NULL,
  categoria TEXT NOT NULL,                  -- dominio | hosting | licencias | publicidad | herramientas | transporte | otros
  descripcion TEXT,
  created_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_exp_fecha ON expenses (deleted_at, fecha);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'reunion',     -- reunion | consultoria | entrega | mantenimiento | renovacion | cobro | seguimiento | otro
  fecha TEXT NOT NULL,
  hora TEXT,
  client_id TEXT,
  project_id TEXT,
  nota TEXT,
  hecho INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_fecha ON events (fecha);

CREATE TABLE IF NOT EXISTS services (
  slug TEXT PRIMARY KEY,
  tipo TEXT NOT NULL DEFAULT 'paquete',     -- paquete | complementario
  categoria TEXT,
  nombre TEXT NOT NULL,
  tag TEXT,
  lema TEXT,
  descripcion TEXT,
  bullets TEXT,                             -- JSON (4 puntos de la tarjeta)
  incluye TEXT,                             -- JSON
  beneficios TEXT,                          -- JSON
  para TEXT,
  alcance_si TEXT,                          -- JSON
  alcance_no TEXT,                          -- JSON
  desde INTEGER NOT NULL DEFAULT 0,
  precio_cents INTEGER,                     -- NULL = previa cotización
  promo_tipo TEXT,                          -- porc | monto | precio
  promo_valor REAL,
  promo_inicio TEXT,
  promo_fin TEXT,
  plazo TEXT,
  wa_message TEXT,
  imagenes TEXT,                            -- JSON de URLs
  ejemplo_nombre TEXT,
  ejemplo_url TEXT,
  activo INTEGER NOT NULL DEFAULT 1,
  destacado INTEGER NOT NULL DEFAULT 0,
  insignia TEXT,                            -- texto de la etiqueta destacada (ej. «Vende 24/7»)
  estilo TEXT NOT NULL DEFAULT 'normal',    -- normal | oscuro
  orden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS wa_templates (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  texto TEXT NOT NULL,
  promocional INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS communications (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  canal TEXT NOT NULL DEFAULT 'whatsapp',
  template_id TEXT,
  texto TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comms_client ON communications (client_id, created_at);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
