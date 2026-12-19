-- Brevant Consulting — esquema inicial
CREATE TABLE IF NOT EXISTS banners (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  service_slug TEXT,
  image_url TEXT NOT NULL,
  image_mobile_url TEXT,
  alt TEXT,
  wa_message TEXT,
  duration_sec INTEGER NOT NULL DEFAULT 6,
  sort_order INTEGER NOT NULL DEFAULT 0,
  priority INTEGER NOT NULL DEFAULT 0,      -- 1 alta, 0 normal, -1 baja
  active INTEGER NOT NULL DEFAULT 0,        -- habilitar publicación
  permanent INTEGER NOT NULL DEFAULT 1,     -- 1 = sin fechas
  starts_at TEXT,                           -- ISO 8601 UTC
  ends_at TEXT,                             -- ISO 8601 UTC
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT                           -- papelera (recuperable)
);
CREATE INDEX IF NOT EXISTS idx_banners_order ON banners (deleted_at, priority, sort_order);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT,
  ip TEXT
);
