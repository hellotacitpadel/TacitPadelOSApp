-- Add 'staff' to employee_role (general staff who aren't coaches/ops)
ALTER TYPE employee_role ADD VALUE IF NOT EXISTS 'staff';
