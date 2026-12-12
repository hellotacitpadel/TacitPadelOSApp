-- ============================================================
-- MFA status + last completed sign-in for the Users & Roles page
-- Supersedes mfa_enrolled_users(): also returns the latest
-- verified challenge timestamp so "last sign-in" can reflect
-- completed (AAL2) logins, not just password entry.
-- ============================================================

DROP FUNCTION IF EXISTS public.mfa_enrolled_users();

CREATE OR REPLACE FUNCTION public.mfa_user_status()
RETURNS TABLE(user_id uuid, has_factor boolean, last_verified_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
    SELECT
      f.user_id,
      true AS has_factor,
      MAX(c.verified_at) AS last_verified_at
    FROM auth.mfa_factors f
    LEFT JOIN auth.mfa_challenges c
      ON c.factor_id = f.id AND c.verified_at IS NOT NULL
    WHERE f.factor_type = 'totp' AND f.status = 'verified'
    GROUP BY f.user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.mfa_user_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mfa_user_status() TO authenticated;
