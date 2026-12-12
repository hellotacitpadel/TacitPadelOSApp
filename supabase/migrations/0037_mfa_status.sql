-- ============================================================
-- MFA status for the Users & Roles page
-- PostgREST can't see auth.mfa_factors, so expose an admin-gated
-- SECURITY DEFINER function returning verified-TOTP user ids.
-- ============================================================

CREATE OR REPLACE FUNCTION public.mfa_enrolled_users()
RETURNS TABLE(user_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
    SELECT DISTINCT f.user_id
    FROM auth.mfa_factors f
    WHERE f.factor_type = 'totp' AND f.status = 'verified';
END;
$$;

REVOKE ALL ON FUNCTION public.mfa_enrolled_users() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mfa_enrolled_users() TO authenticated;
