-- ============================================================
-- Tasks Table
-- Migrated from Notion TP: Tasks
-- Internal work tracker — tasks, sub-tasks, change requests
-- ============================================================

CREATE TYPE task_status AS ENUM (
  'inbox', 'not_started', 'parked', 'awaiting', 'paused',
  'in_progress', 'review', 'done', 'cancelled', 'failed'
);
CREATE TYPE task_kind AS ENUM ('task', 'sub_task', 'change_request', 'ops_shift');
CREATE TYPE task_priority AS ENUM ('high', 'medium', 'low');
CREATE TYPE task_db_group AS ENUM ('storage', 'activities', 'knowledge', 'tagging', 'build', 'ai', 'sv');

CREATE TABLE tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  title text NOT NULL,
  status task_status DEFAULT 'inbox',
  task_type task_kind,
  priority task_priority,
  db_group task_db_group,

  -- Dates
  scheduled timestamptz,
  deadline timestamptz,
  completed timestamptz,

  -- Notion formula snapshots
  deadline_status text,                            -- "🔴 No deadline set"
  staleness text,
  min_access text,                                 -- "Team"

  -- Hierarchy
  parent_task_id uuid REFERENCES tasks(id),

  -- Notion attribution (Notion users — display names, not people rows)
  created_by_name text,
  edited_by_name text,

  -- Notion link + icons
  notion_page_id text,
  icon_name text,
  icon_color text,

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

CREATE UNIQUE INDEX idx_tasks_notion_page_id ON tasks(notion_page_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_deadline ON tasks(deadline);
CREATE INDEX idx_tasks_parent ON tasks(parent_task_id);

CREATE TRIGGER tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Entity junctions (Notion page relations)
CREATE TABLE task_people (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, person_id)
);
CREATE TABLE task_events (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, event_id)
);
CREATE TABLE task_areas (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES areas(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, area_id)
);
CREATE TABLE task_organisations (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, organisation_id)
);
CREATE TABLE task_sales (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, sale_id)
);

-- Assignee junctions (Notion user props → people via notion_user_id)
CREATE TABLE task_responsible (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, person_id)
);
CREATE TABLE task_informed (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, person_id)
);
CREATE TABLE task_fao (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, person_id)
);
CREATE TABLE task_verifiers (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, person_id)
);
CREATE TABLE task_authors (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, person_id)
);

CREATE INDEX idx_task_people_person_id ON task_people(person_id);
CREATE INDEX idx_task_events_event_id ON task_events(event_id);
CREATE INDEX idx_task_areas_area_id ON task_areas(area_id);
CREATE INDEX idx_task_organisations_org_id ON task_organisations(organisation_id);
CREATE INDEX idx_task_sales_sale_id ON task_sales(sale_id);
CREATE INDEX idx_task_responsible_person_id ON task_responsible(person_id);
CREATE INDEX idx_task_informed_person_id ON task_informed(person_id);
CREATE INDEX idx_task_verifiers_person_id ON task_verifiers(person_id);
CREATE INDEX idx_task_authors_person_id ON task_authors(person_id);

-- RLS: internal work tracker — all staff can read and manage tasks
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_responsible ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_informed ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_fao ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_verifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_authors ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_all_tasks ON public.tasks
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));

CREATE POLICY staff_all_task_people ON public.task_people
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_task_events ON public.task_events
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_task_areas ON public.task_areas
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_task_organisations ON public.task_organisations
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_task_sales ON public.task_sales
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_task_responsible ON public.task_responsible
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_task_informed ON public.task_informed
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_task_fao ON public.task_fao
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_task_verifiers ON public.task_verifiers
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_task_authors ON public.task_authors
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));

COMMENT ON TABLE tasks IS 'Migrated from Notion TP: Tasks. Internal work tracker — tasks, sub-tasks, change requests with parent chains and assignee junctions.';
