-- Brevant Consulting — CRM, proyectos, tareas, comentarios y adjuntos
-- Importes en céntimos (INTEGER) para evitar errores de redondeo.

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  nombres TEXT NOT NULL,
  negocio TEXT,
  doc_tipo TEXT,                -- 'DNI' | 'RUC' | NULL
  doc_num TEXT,
  celular TEXT,
  email TEXT,
  rubro TEXT,
  direccion TEXT,
  primer_contacto TEXT,         -- YYYY-MM-DD
  servicio_interes TEXT,        -- slug del servicio
  estado TEXT NOT NULL DEFAULT 'nuevo',
  proximo_seguimiento TEXT,     -- YYYY-MM-DD
  notas TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_clients_estado ON clients (deleted_at, estado);
CREATE INDEX IF NOT EXISTS idx_clients_seg ON clients (deleted_at, proximo_seguimiento);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  nombre TEXT NOT NULL,
  servicio TEXT,                -- slug del servicio contratado
  estado TEXT NOT NULL DEFAULT 'en_desarrollo',
  cotizado_cents INTEGER NOT NULL DEFAULT 0,
  contratado_cents INTEGER NOT NULL DEFAULT 0,
  adelanto_cents INTEGER NOT NULL DEFAULT 0,
  pagado_cents INTEGER NOT NULL DEFAULT 0,
  fecha_inicio TEXT,
  fecha_entrega TEXT,
  mant_hasta TEXT,              -- fin del periodo de consultoría o mantenimiento
  enlace TEXT,                  -- web o app entregada
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_projects_client ON projects (client_id, deleted_at);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  titulo TEXT NOT NULL,
  hecho INTEGER NOT NULL DEFAULT 0,
  fecha_limite TEXT,            -- YYYY-MM-DD
  prioridad TEXT NOT NULL DEFAULT 'media',  -- alta | media | baja
  responsable TEXT,
  orden INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks (project_id, orden);
CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks (hecho, fecha_limite);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  project_id TEXT,
  tipo TEXT NOT NULL DEFAULT 'comentario',  -- comentario | avance
  texto TEXT NOT NULL,
  usuario TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_client ON comments (client_id, created_at);

CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  project_id TEXT,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_files_client ON files (client_id);
