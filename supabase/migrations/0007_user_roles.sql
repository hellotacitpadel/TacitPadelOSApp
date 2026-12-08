-- ============================================================
-- User Roles
-- Application-level authorization hierarchy:
--   customer < staff < supervisor < admin
-- ============================================================

-- Maps auth.users to one or more roles.
-- A user can hold multiple roles; the highest is used for authorization checks.
CREATE TABLE user_roles (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  assigned_by uuid REFERENCES auth.users(id),
  assigned_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX idx_user_roles_role ON user_roles(role);

ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- Helper: get the current user's highest role
-- Returns NULL if not authenticated or has no role assigned.
-- ============================================================
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT MAX(role)  -- user_role enum ordered: customer < staff < supervisor < admin
  FROM public.user_roles
  WHERE user_id = auth.uid();
$$;

-- ============================================================
-- Helper: check if the current user has at least the given role
-- Usage in RLS: CHECK (public.has_role('staff'))
-- ============================================================
CREATE OR REPLACE FUNCTION public.has_role(min_role user_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT MAX(role) >= min_role FROM public.user_roles WHERE user_id = auth.uid()),
    false
  );
$$;

-- ============================================================
-- Helper: check if the current user is the owner of a row
-- Usage: CHECK (public.is_owner(created_by))
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_owner(owner_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT owner_id = auth.uid();
$$;

-- ============================================================
-- Auto-assign 'customer' role to new auth.users on signup
-- ============================================================
CREATE OR REPLACE FUNCTION public.assign_default_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer')
  ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_default_role();

-- ============================================================
-- RLS policies for user_roles
-- - Users can read their own roles
-- - Supervisors+ can read all roles
-- - Only admins can assign/change roles
-- ============================================================
CREATE POLICY "users_read_own_roles"
  ON user_roles FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "supervisors_read_all_roles"
  ON user_roles FOR SELECT
  USING (public.has_role('supervisor'));

CREATE POLICY "admins_manage_roles"
  ON user_roles FOR ALL
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));
