-- =========================================================================
-- i MS v5.7.0 — School-Wise Templates (ID Cards & Marksheets) SQL Migration
-- 100% NON-DESTRUCTIVE & IDEMPOTENT (ZERO DROP / TRUNCATE / DELETE)
-- Run ONCE on your Master Supabase DB (optional — works with local fallback)
-- =========================================================================

ALTER TABLE public.developer_controls
  ADD COLUMN IF NOT EXISTS template_settings JSONB DEFAULT '{
    "id_card_template": "royal_navy",
    "marksheet_template": "imperial_gold",
    "academic_session": "2026-27",
    "school_motto": "Knowledge · Discipline · Excellence",
    "principal_label": "Principal / Headmaster",
    "show_id_back": true,
    "show_seal": true
  }'::jsonb;

ALTER TABLE public.school_licenses
  ADD COLUMN IF NOT EXISTS template_settings JSONB DEFAULT '{
    "id_card_template": "royal_navy",
    "marksheet_template": "imperial_gold",
    "academic_session": "2026-27",
    "school_motto": "Knowledge · Discipline · Excellence",
    "principal_label": "Principal / Headmaster",
    "show_id_back": true,
    "show_seal": true
  }'::jsonb;
