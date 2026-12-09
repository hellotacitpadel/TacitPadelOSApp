-- ============================================================
-- Staff RLS Policies
-- Internal admin panel: staff and above manage operational data.
-- Uses public.has_role() (SECURITY DEFINER) to read user_roles.
-- ============================================================

-- people: staff+ full access
CREATE POLICY staff_all_people ON public.people
  FOR ALL
  USING (public.has_role('staff'))
  WITH CHECK (public.has_role('staff'));

-- events: staff+ full access
CREATE POLICY staff_all_events ON public.events
  FOR ALL
  USING (public.has_role('staff'))
  WITH CHECK (public.has_role('staff'));

-- Lookup tables: staff+ read (admin manages via service role)
CREATE POLICY staff_read_areas ON public.areas
  FOR SELECT USING (public.has_role('staff'));
CREATE POLICY staff_read_locations ON public.locations
  FOR SELECT USING (public.has_role('staff'));
CREATE POLICY staff_read_global_tags ON public.global_tags
  FOR SELECT USING (public.has_role('staff'));
CREATE POLICY staff_read_clubs ON public.clubs
  FOR SELECT USING (public.has_role('staff'));

-- People junction tables: staff+ full access
CREATE POLICY staff_all_people_areas ON public.people_areas
  FOR ALL
  USING (public.has_role('staff'))
  WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_people_locations ON public.people_locations
  FOR ALL
  USING (public.has_role('staff'))
  WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_people_global_tags ON public.people_global_tags
  FOR ALL
  USING (public.has_role('staff'))
  WITH CHECK (public.has_role('staff'));

-- Event junction tables: staff+ full access
CREATE POLICY staff_all_event_people ON public.event_people
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_event_coaches ON public.event_coaches
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_event_students ON public.event_students
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_event_informed ON public.event_informed
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_event_responsible ON public.event_responsible
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_event_payment_verified_by ON public.event_payment_verified_by
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_event_areas ON public.event_areas
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_event_locations ON public.event_locations
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_event_organisations ON public.event_organisations
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_event_clubs ON public.event_clubs
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
