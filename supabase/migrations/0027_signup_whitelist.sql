-- ============================================================
-- Signup Whitelist
-- Admin-managed allowlist: emails pre-approved for a staff role.
-- On signup, assign_default_role() grants the whitelisted role
-- instead of 'customer', so approved users land in the panel
-- directly and everyone else stays at the denied screen.
-- ============================================================

CREATE TABLE allowed_emails (
  email text PRIMARY KEY CHECK (email = lower(btrim(email))),
  role user_role NOT NULL DEFAULT 'staff',
  note text,
  invited_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE allowed_emails ENABLE ROW LEVEL SECURITY;

-- Admin-only — the signup trigger reads it as SECURITY DEFINER
CREATE POLICY admin_all_allowed_emails ON public.allowed_emails
  FOR ALL USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));

-- Whitelist-aware default-role assignment
CREATE OR REPLACE FUNCTION public.assign_default_role()
RETURNS TRIGGER AS $$
DECLARE
  whitelisted user_role;
BEGIN
  SELECT role INTO whitelisted
  FROM public.allowed_emails
  WHERE email = lower(NEW.email)
  LIMIT 1;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, COALESCE(whitelisted, 'customer'));

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Seed: everyone who already holds a staff+ role keeps access on re-signup
INSERT INTO public.allowed_emails (email, role)
SELECT lower(u.email),
  (CASE
     WHEN bool_or(r.role = 'admin') THEN 'admin'
     WHEN bool_or(r.role = 'supervisor') THEN 'supervisor'
     ELSE 'staff'
   END)::user_role
FROM auth.users u
JOIN public.user_roles r ON r.user_id = u.id
WHERE r.role IN ('staff', 'supervisor', 'admin') AND u.email IS NOT NULL
GROUP BY u.email
ON CONFLICT (email) DO NOTHING;

COMMENT ON TABLE allowed_emails IS 'Admin-managed signup whitelist. Emails pre-approved for a staff role — granted automatically by assign_default_role() on signup.';
