-- ============================================================
-- People ↔ Auth Link
-- Decouples people records from auth.users so operators can add
-- people before they sign up. When a user signs up, the trigger
-- links to an existing people row by email, or creates one.
-- ============================================================

-- 1. Add auth_user_id column (nullable — operators can add people without signup)
ALTER TABLE people
  ADD COLUMN auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2. Unique constraint on auth_user_id (one person per auth account)
ALTER TABLE people
  ADD CONSTRAINT people_auth_user_id_unique UNIQUE (auth_user_id);

-- 3. Unique constraint on email (where not null) — prevents duplicate people by email
CREATE UNIQUE INDEX people_email_unique
  ON people (email)
  WHERE email IS NOT NULL;

-- 4. Index for RLS lookups
CREATE INDEX idx_people_auth_user_id ON people(auth_user_id);

-- 5. Signup trigger — links or creates a people row on auth.users INSERT
CREATE OR REPLACE FUNCTION public.link_or_create_person_on_signup()
RETURNS TRIGGER AS $$
DECLARE
  existing_person uuid;
BEGIN
  -- Try to find an existing people row with the same email
  SELECT id INTO existing_person
  FROM public.people
  WHERE email = NEW.email
  LIMIT 1;

  IF existing_person IS NOT NULL THEN
    -- Link the existing record to this auth account
    UPDATE public.people
    SET auth_user_id = NEW.id
    WHERE id = existing_person;
  ELSE
    -- No existing record — create a new one from signup metadata
    INSERT INTO public.people (
      auth_user_id,
      first_name,
      last_name,
      email,
      status
    )
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
      NEW.raw_user_meta_data->>'last_name',
      NEW.email,
      'inbox'
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Attach trigger to auth.users (fires after every new signup)
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.link_or_create_person_on_signup();

COMMENT ON COLUMN people.auth_user_id IS
  'Links to auth.users(id) when the person has an account. NULL for operator-added people who have not signed up.';
