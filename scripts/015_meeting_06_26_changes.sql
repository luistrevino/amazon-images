-- Migración 015 — Cambios de la reunión 06-26
-- Bloques: A (fotos+visión), C1 (features de competencia), D1 (briefs dinámicos),
-- F1 (variantes de principal), G1 (productos sin ASIN).
-- Idempotente: usa IF NOT EXISTS / DROP IF EXISTS donde aplica.

-- ============================================================
-- G1 — Productos sin ASIN
-- ============================================================
-- main_asin deja de ser obligatorio (se permite alta por título + descripción)
ALTER TABLE public.projects ALTER COLUMN main_asin DROP NOT NULL;

-- Datos del producto propio cuando aún no está dado de alta en Amazon
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS product_summary TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS product_description TEXT;

-- Cantidad por pack (multipack) — usado para comunicar "N pack" en imágenes
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS pack_quantity INTEGER;

-- Resumen "platicado" de la recomendación de imágenes (D5)
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS brief_summary TEXT;

-- ============================================================
-- projects.status — relajar el CHECK
-- El código ya usa estados fuera del enum original (scraped, analyzed,
-- briefs_ready) y se agrega 'features' para el nuevo paso de confirmación.
-- Se quita el CHECK para evitar updates que fallan en silencio.
-- ============================================================
ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_status_check;

-- ============================================================
-- A — Carga de fotos + visión
-- ============================================================
ALTER TABLE public.product_photos ADD COLUMN IF NOT EXISTS is_primary BOOLEAN DEFAULT FALSE;
ALTER TABLE public.product_photos ADD COLUMN IF NOT EXISTS user_note TEXT;
ALTER TABLE public.product_photos ADD COLUMN IF NOT EXISTS ai_classification TEXT;
ALTER TABLE public.product_photos ADD COLUMN IF NOT EXISTS ai_note TEXT;
-- view_type ya es opcional; lo dejamos para retrocompatibilidad.
COMMENT ON COLUMN public.product_photos.ai_classification IS
  'Clasificación inferida por visión: product, primary_packaging, secondary_packaging, display, in_use, detail, contents, other';

-- ============================================================
-- C1 — Análisis de competencia ampliado
-- ============================================================
ALTER TABLE public.insights ADD COLUMN IF NOT EXISTS competitor_features JSONB DEFAULT '[]';
ALTER TABLE public.insights ADD COLUMN IF NOT EXISTS recommended_features JSONB DEFAULT '[]';
-- Features confirmados por el usuario en el paso D2 (alimenta generate-briefs)
ALTER TABLE public.insights ADD COLUMN IF NOT EXISTS confirmed_features JSONB DEFAULT '[]';

-- ============================================================
-- D1 — Briefs dinámicos / selección
-- ============================================================
-- Permitir más de 7 imágenes y numeración dinámica
ALTER TABLE public.image_slots DROP CONSTRAINT IF EXISTS image_slots_slot_number_check;
ALTER TABLE public.image_slots
  ADD CONSTRAINT image_slots_slot_number_check CHECK (slot_number >= 1 AND slot_number <= 12);

-- Justificación "platicada" y bandera de recomendado por la IA
ALTER TABLE public.image_slots ADD COLUMN IF NOT EXISTS justification TEXT;
ALTER TABLE public.image_slots ADD COLUMN IF NOT EXISTS recommended BOOLEAN DEFAULT TRUE;
-- Selección del usuario: generar / omitir esta imagen
ALTER TABLE public.image_slots ADD COLUMN IF NOT EXISTS include_in_generation BOOLEAN DEFAULT TRUE;

-- ============================================================
-- F1 — Variantes de la imagen principal
-- ============================================================
ALTER TABLE public.image_slots ADD COLUMN IF NOT EXISTS generated_variants TEXT[] DEFAULT '{}';
ALTER TABLE public.image_slots ADD COLUMN IF NOT EXISTS selected_variant INTEGER;
