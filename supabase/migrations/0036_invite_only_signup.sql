-- ============================================================
-- Invite-only signup
-- allowed_emails gains a one-time invite token: admins generate a
-- link (/admin-panel/signup?invite=TOKEN), only the token HASH is
-- stored, and the assign_default_role() trigger validates +
-- consumes it atomically in the same transaction as user creation.
-- No valid token + no legacy whitelist row → signup fails outright.
-- ============================================================

ALTER TABLE public.allowed_emails
  ADD COLUMN IF NOT EXISTS token_hash text UNIQUE,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS consumed_at timestamptz,
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Public invite check for the signup page — reveals only email + role
-- of a valid token; anon callers can never enumerate the table.
CREATE OR REPLACE FUNCTION public.invite_lookup(p_token text)
RETURNS TABLE(email text, role public.user_role)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  RETURN QUERY
  SELECT a.email, a.role
  FROM public.allowed_emails a
  WHERE a.token_hash = encode(digest(p_token, 'sha256'), 'hex')
    AND a.consumed_at IS NULL
    AND a.revoked_at IS NULL
    AND (a.expires_at IS NULL OR a.expires_at > now());
END;
$$;

REVOKE ALL ON FUNCTION public.invite_lookup(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.invite_lookup(text) TO anon, authenticated;

-- Invite-aware default-role assignment.
-- service_role callers (Supabase dashboard, admin API) keep the old
-- whitelist behavior; public signups require a valid invite token or
-- a legacy whitelist row (one with no token generated yet).
CREATE OR REPLACE FUNCTION public.assign_default_role()
RETURNS TRIGGER AS $$
DECLARE
  w_role public.user_role;
  w_token text;
  claims jsonb;
BEGIN
  claims := coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;

  IF coalesce(claims->>'role', '') = 'service_role' THEN
    SELECT role INTO w_role FROM public.allowed_emails
      WHERE email = lower(NEW.email) LIMIT 1;
    INSERT INTO public.user_roles (user_id, role)
      VALUES (NEW.id, coalesce(w_role, 'customer'))
      ON CONFLICT (user_id, role) DO NOTHING;
    RETURN NEW;
  END IF;

  w_token := NEW.raw_user_meta_data ->> 'invite_token';

  IF w_token IS NOT NULL AND w_token <> '' THEN
    -- Consume atomically — one row wins even under parallel signups
    UPDATE public.allowed_emails
      SET consumed_at = now()
      WHERE token_hash = encode(digest(w_token, 'sha256'), 'hex')
        AND email = lower(NEW.email)
        AND consumed_at IS NULL
        AND revoked_at IS NULL
        AND (expires_at IS NULL OR expires_at > now())
      RETURNING role INTO w_role;
    IF w_role IS NULL THEN
      RAISE EXCEPTION 'Invite link is invalid, expired, or already used';
    END IF;
  ELSE
    SELECT role INTO w_role FROM public.allowed_emails
      WHERE email = lower(NEW.email) AND token_hash IS NULL LIMIT 1;
    IF w_role IS NULL THEN
      RAISE EXCEPTION 'An invite link is required to create an account';
    END IF;
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, w_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- The original on_auth_user_created trigger (0007) was replaced by
-- link_or_create_person_on_signup in 0008 — assign_default_role has
-- been unbound since, so the whitelist never actually gated signups.
-- Attach a second trigger so both run: people-linking + role/invite gate.
DROP TRIGGER IF EXISTS on_auth_user_created_invite ON auth.users;
CREATE TRIGGER on_auth_user_created_invite
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_default_role();

COMMENT ON COLUMN public.allowed_emails.token_hash IS
  'SHA-256 hash of the invite token. The raw token lives only in the generated link — never stored.';
