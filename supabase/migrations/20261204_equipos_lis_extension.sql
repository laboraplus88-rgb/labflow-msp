-- ============================================================
-- LabFlow MSP — Migración Módulo de Equipos (multi-tenant)
-- Proyecto: labflow-msp
-- Tablas reales: equipos, hl7_mensajes, mapeo_pruebas,
--                equipo_alertas, reglas_autovalidacion
-- Todas las tablas deben tener laboratory_id
-- Ejecutar en Supabase → SQL Editor
-- ============================================================

-- ------------------------------------------------------------
-- 1. Extender tabla EQUIPOS (columnas avanzadas)
-- ------------------------------------------------------------
ALTER TABLE public.equipos
  ADD COLUMN IF NOT EXISTS rol text DEFAULT 'CLIENTE',
  ADD COLUMN IF NOT EXISTS timeout_segundos int DEFAULT 15,
  ADD COLUMN IF NOT EXISTS reintentos int DEFAULT 3,
  ADD COLUMN IF NOT EXISTS guardar_mensaje_crudo boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS ultimo_error text,
  ADD COLUMN IF NOT EXISTS metodo_deteccion text,          -- MANUAL | ESCANEO | PASIVO
  ADD COLUMN IF NOT EXISTS instrument_id text,
  ADD COLUMN IF NOT EXISTS ubicacion text;

COMMENT ON COLUMN public.equipos.rol IS 'CLIENTE o SERVIDOR';
COMMENT ON COLUMN public.equipos.metodo_deteccion IS 'MANUAL, ESCANEO o PASIVO';

-- ------------------------------------------------------------
-- 2. Extender tabla HL7_MENSAJES
-- ------------------------------------------------------------
ALTER TABLE public.hl7_mensajes
  ADD COLUMN IF NOT EXISTS exitoso boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS error_detalle text,
  ADD COLUMN IF NOT EXISTS sample_id text,
  ADD COLUMN IF NOT EXISTS control_id text,
  ADD COLUMN IF NOT EXISTS parsed_json jsonb,
  ADD COLUMN IF NOT EXISTS processing_ms int;

-- ------------------------------------------------------------
-- 3. Asegurar laboratory_id en tablas clave (si no existe)
-- ------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'equipos' AND column_name = 'laboratory_id'
  ) THEN
    ALTER TABLE public.equipos ADD COLUMN laboratory_id uuid;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'hl7_mensajes' AND column_name = 'laboratory_id'
  ) THEN
    ALTER TABLE public.hl7_mensajes ADD COLUMN laboratory_id uuid;
  END IF;
END $$;

-- ------------------------------------------------------------
-- 4. Tabla mapeo_pruebas (si no existe)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mapeo_pruebas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  laboratory_id uuid NOT NULL,
  equipo_id uuid REFERENCES public.equipos(id) ON DELETE CASCADE,
  codigo_equipo text NOT NULL,
  nombre_equipo text,
  codigo_sistema text NOT NULL,
  unidad_equipo text,
  unidad_sistema text,
  factor_conversion numeric(12,6) DEFAULT 1,
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (laboratory_id, equipo_id, codigo_equipo)
);

CREATE INDEX IF NOT EXISTS idx_mapeo_pruebas_lab_equipo 
  ON public.mapeo_pruebas (laboratory_id, equipo_id);

CREATE INDEX IF NOT EXISTS idx_mapeo_pruebas_codigo 
  ON public.mapeo_pruebas (codigo_equipo);

-- ------------------------------------------------------------
-- 5. Tabla equipo_alertas (si no existe)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.equipo_alertas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  laboratory_id uuid NOT NULL,
  equipo_id uuid REFERENCES public.equipos(id) ON DELETE SET NULL,
  severidad text NOT NULL CHECK (severidad IN ('CRITICA', 'ALTA', 'MEDIA', 'BAJA')),
  titulo text NOT NULL,
  mensaje text,
  tipo text,
  estado text NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'RESUELTA', 'IGNORADA')),
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid
);

CREATE INDEX IF NOT EXISTS idx_equipo_alertas_lab_estado 
  ON public.equipo_alertas (laboratory_id, estado, severidad);

CREATE INDEX IF NOT EXISTS idx_equipo_alertas_created 
  ON public.equipo_alertas (created_at DESC);

-- ------------------------------------------------------------
-- 6. Tabla reglas_autovalidacion (si no existe)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reglas_autovalidacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  laboratory_id uuid NOT NULL,
  nombre text NOT NULL,
  examen_codigo text,
  equipo_id uuid REFERENCES public.equipos(id) ON DELETE CASCADE,
  tipo_regla text NOT NULL,          -- RANGE, CRITICAL, DELTA, FLAG, CUSTOM
  condicion jsonb NOT NULL,
  accion text NOT NULL,              -- MANUAL_REVIEW, AUTO_VALIDATE, CRITICAL_ALERT, REJECT
  prioridad int NOT NULL DEFAULT 100,
  activa boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reglas_autovalidacion_lab 
  ON public.reglas_autovalidacion (laboratory_id, activa, prioridad);

-- ------------------------------------------------------------
-- 7. Índices de rendimiento
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_equipos_lab_estado 
  ON public.equipos (laboratory_id, estado_actual);

CREATE INDEX IF NOT EXISTS idx_equipos_ultima_comunicacion 
  ON public.equipos (ultima_comunicacion DESC);

CREATE INDEX IF NOT EXISTS idx_hl7_mensajes_lab_created 
  ON public.hl7_mensajes (laboratory_id, created_at DESC);

-- ------------------------------------------------------------
-- 8. Vista resumen para dashboard
-- ------------------------------------------------------------
CREATE OR REPLACE VIEW public.vw_dashboard_resumen AS
SELECT
  e.laboratory_id,
  COUNT(*) FILTER (WHERE e.estado_actual = 'ONLINE' AND e.activo = true) AS equipos_online,
  COUNT(*) FILTER (WHERE e.estado_actual IN ('OFFLINE', 'ERROR') AND e.activo = true) AS equipos_offline,
  (SELECT COUNT(*) FROM public.hl7_mensajes h 
   WHERE h.laboratory_id = e.laboratory_id 
     AND h.created_at >= CURRENT_DATE) AS resultados_hoy,
  (SELECT COUNT(*) FROM public.equipo_alertas a 
   WHERE a.laboratory_id = e.laboratory_id 
     AND a.estado = 'ACTIVA' AND a.severidad = 'CRITICA') AS alertas_criticas
FROM public.equipos e
GROUP BY e.laboratory_id;

-- ============================================================
-- FIN DE LA MIGRACIÓN
-- ============================================================
