-- Merge 'operations' into 'staff' on employee_role.
-- Postgres can't RENAME VALUE to an existing value, so: retag rows,
-- then rebuild the enum without 'operations'.

UPDATE public.employee_profiles
SET employee_role = 'staff'
WHERE employee_role = 'operations';

ALTER TYPE employee_role RENAME TO employee_role_old;
CREATE TYPE employee_role AS ENUM ('coach', 'staff');

ALTER TABLE public.employee_profiles
  ALTER COLUMN employee_role TYPE employee_role
  USING employee_role::text::employee_role;

DROP TYPE employee_role_old;
