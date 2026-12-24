-- Migration 0003: Row-Level Security (RLS) helpers and access matrix
-- Specification: docs/dev/DATABASE_DESIGN.md Section 5

-- =============================================================================
-- 1. Role check helper functions (SECURITY DEFINER to avoid recursive RLS lookups)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.is_active_doctor()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles sp
    WHERE sp.id = auth.uid()
      AND sp.status = 'active'
      AND sp.role = 'doctor'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_sysadmin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles sp
    WHERE sp.id = auth.uid()
      AND sp.status = 'active'
      AND sp.role = 'sysadmin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_doctor() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_doctor() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_active_sysadmin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_sysadmin() TO authenticated, service_role;

-- =============================================================================
-- 2. Enable RLS on every table in public
-- =============================================================================
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.past_medical_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_up_consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.record_revisions ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 3. staff_profiles policies
-- =============================================================================
-- Any authenticated user can read their own profile to determine active/pending/deactivated state.
CREATE POLICY staff_profiles_select_self
  ON public.staff_profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

-- Active doctors can read doctor profiles for displaying author/editor names on clinical records.
CREATE POLICY staff_profiles_doctor_select_doctors
  ON public.staff_profiles
  FOR SELECT
  TO authenticated
  USING (public.is_active_doctor() AND role = 'doctor');

-- Active doctors can update only their own profile metadata (role/status/email changes are blocked by trigger).
CREATE POLICY staff_profiles_doctor_update_self
  ON public.staff_profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_active_doctor() AND id = auth.uid())
  WITH CHECK (public.is_active_doctor() AND id = auth.uid());

-- Active sysadmin has full read/insert/update access over staff_profiles (never hard-delete).
CREATE POLICY staff_profiles_sysadmin_select_all
  ON public.staff_profiles
  FOR SELECT
  TO authenticated
  USING (public.is_active_sysadmin());

CREATE POLICY staff_profiles_sysadmin_insert
  ON public.staff_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_sysadmin());

CREATE POLICY staff_profiles_sysadmin_update_all
  ON public.staff_profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_active_sysadmin())
  WITH CHECK (public.is_active_sysadmin());

-- =============================================================================
-- 4. clinic_settings policies (active doctor only; zero access for sysadmin/anon)
-- =============================================================================
CREATE POLICY clinic_settings_doctor_select
  ON public.clinic_settings
  FOR SELECT
  TO authenticated
  USING (public.is_active_doctor());

CREATE POLICY clinic_settings_doctor_update
  ON public.clinic_settings
  FOR UPDATE
  TO authenticated
  USING (public.is_active_doctor())
  WITH CHECK (public.is_active_doctor());

-- =============================================================================
-- 5. patients policies (active doctor only; no DELETE; zero access for sysadmin/anon)
-- =============================================================================
CREATE POLICY patients_doctor_select
  ON public.patients
  FOR SELECT
  TO authenticated
  USING (public.is_active_doctor());

CREATE POLICY patients_doctor_insert
  ON public.patients
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_doctor());

CREATE POLICY patients_doctor_update
  ON public.patients
  FOR UPDATE
  TO authenticated
  USING (public.is_active_doctor())
  WITH CHECK (public.is_active_doctor());

-- =============================================================================
-- 6. past_medical_history policies (active doctor only; no DELETE)
-- =============================================================================
CREATE POLICY past_medical_history_doctor_select
  ON public.past_medical_history
  FOR SELECT
  TO authenticated
  USING (public.is_active_doctor());

CREATE POLICY past_medical_history_doctor_insert
  ON public.past_medical_history
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_doctor());

CREATE POLICY past_medical_history_doctor_update
  ON public.past_medical_history
  FOR UPDATE
  TO authenticated
  USING (public.is_active_doctor())
  WITH CHECK (public.is_active_doctor());

-- =============================================================================
-- 7. consultations policies (active doctor only; DELETE restricted to drafts)
-- =============================================================================
CREATE POLICY consultations_doctor_select
  ON public.consultations
  FOR SELECT
  TO authenticated
  USING (public.is_active_doctor());

CREATE POLICY consultations_doctor_insert
  ON public.consultations
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_doctor());

CREATE POLICY consultations_doctor_update
  ON public.consultations
  FOR UPDATE
  TO authenticated
  USING (public.is_active_doctor())
  WITH CHECK (public.is_active_doctor());

CREATE POLICY consultations_doctor_delete_drafts
  ON public.consultations
  FOR DELETE
  TO authenticated
  USING (public.is_active_doctor() AND status = 'draft');

-- =============================================================================
-- 8. follow_up_consultations policies (active doctor only; DELETE restricted to drafts)
-- =============================================================================
CREATE POLICY follow_ups_doctor_select
  ON public.follow_up_consultations
  FOR SELECT
  TO authenticated
  USING (public.is_active_doctor());

CREATE POLICY follow_ups_doctor_insert
  ON public.follow_up_consultations
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_doctor());

CREATE POLICY follow_ups_doctor_update
  ON public.follow_up_consultations
  FOR UPDATE
  TO authenticated
  USING (public.is_active_doctor())
  WITH CHECK (public.is_active_doctor());

CREATE POLICY follow_ups_doctor_delete_drafts
  ON public.follow_up_consultations
  FOR DELETE
  TO authenticated
  USING (public.is_active_doctor() AND status = 'draft');

-- =============================================================================
-- 9. plans policies (active doctor only; DELETE restricted to drafts; zero direct anon access)
-- =============================================================================
CREATE POLICY plans_doctor_select
  ON public.plans
  FOR SELECT
  TO authenticated
  USING (public.is_active_doctor());

CREATE POLICY plans_doctor_insert
  ON public.plans
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_doctor());

CREATE POLICY plans_doctor_update
  ON public.plans
  FOR UPDATE
  TO authenticated
  USING (public.is_active_doctor())
  WITH CHECK (public.is_active_doctor());

CREATE POLICY plans_doctor_delete_drafts
  ON public.plans
  FOR DELETE
  TO authenticated
  USING (public.is_active_doctor() AND status = 'draft');

-- =============================================================================
-- 10. record_revisions policies (active doctor SELECT only; inserts handled by SECURITY DEFINER trigger)
-- =============================================================================
CREATE POLICY record_revisions_doctor_select
  ON public.record_revisions
  FOR SELECT
  TO authenticated
  USING (public.is_active_doctor());
