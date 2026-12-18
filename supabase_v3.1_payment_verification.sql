-- =========================================================================
-- i MS v3.1.0 Payment Screenshot OCR & Auto-Delete Migration
-- Run once in Supabase Dashboard -> SQL Editor (100% Safe & Idempotent)
-- =========================================================================

-- 1. Add screenshot & verification columns to upi_payments
ALTER TABLE public.upi_payments
  ADD COLUMN IF NOT EXISTS screenshot_data TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS screenshot_url TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ DEFAULT NULL;

-- 2. Database-level Auto-Delete Trigger:
-- Whenever status becomes 'Approved' or 'Rejected', permanently wipe screenshot!
CREATE OR REPLACE FUNCTION public.clear_upi_screenshot_on_verify()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status IN ('Approved', 'Rejected') THEN
    NEW.screenshot_data := NULL;
    NEW.screenshot_url := NULL;
    NEW.verified_at := COALESCE(NEW.verified_at, NOW());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_delete_upi_screenshot ON public.upi_payments;
CREATE TRIGGER trg_auto_delete_upi_screenshot
  BEFORE UPDATE ON public.upi_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.clear_upi_screenshot_on_verify();

-- 3. Clean up any already-verified rows just in case
UPDATE public.upi_payments
SET screenshot_data = NULL,
    screenshot_url = NULL,
    verified_at = COALESCE(verified_at, NOW())
WHERE status IN ('Approved', 'Rejected')
  AND (screenshot_data IS NOT NULL OR screenshot_url IS NOT NULL);
