-- Migration 0002: Triggers and database-enforced clinical integrity rules
-- Specification: docs/dev/DATABASE_DESIGN.md Section 4

-- =============================================================================
-- 1. Automatic updated_at maintenance
-- =============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_staff_profiles_updated_at
  BEFORE UPDATE ON public.staff_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_clinic_settings_updated_at
  BEFORE UPDATE ON public.clinic_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_patients_updated_at
  BEFORE UPDATE ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_past_medical_history_updated_at
  BEFORE UPDATE ON public.past_medical_history
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_consultations_updated_at
  BEFORE UPDATE ON public.consultations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_follow_up_consultations_updated_at
  BEFORE UPDATE ON public.follow_up_consultations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_plans_updated_at
  BEFORE UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =============================================================================
-- 2. Auto-provision pending staff_profiles row when a new auth.users row is created
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email IS NOT NULL THEN
    INSERT INTO public.staff_profiles (id, email, role, status, full_name)
    VALUES (
      NEW.id,
      lower(btrim(NEW.email)),
      NULL,
      'pending',
      NULLIF(btrim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', '')), '')
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- =============================================================================
-- 3. Prevent non-sysadmin users from altering role, status, or email on staff_profiles
-- =============================================================================
CREATE OR REPLACE FUNCTION public.protect_staff_profile_role_and_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_sysadmin BOOLEAN;
BEGIN
  -- Allow privileged service_role / postgres administrative operations
  IF auth.role() IS DISTINCT FROM 'authenticated' THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles sp
    WHERE sp.id = auth.uid()
      AND sp.status = 'active'
      AND sp.role = 'sysadmin'
  ) INTO v_is_sysadmin;

  IF NOT v_is_sysadmin THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Only an active sysadmin may change staff role, status, or email.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_staff_profiles_protect_privilege
  BEFORE UPDATE ON public.staff_profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_staff_profile_role_and_status();

-- =============================================================================
-- 4. Prevent permanent deletion of clinical and configuration records
-- =============================================================================
CREATE OR REPLACE FUNCTION public.prevent_permanent_deletes()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_TABLE_NAME IN ('patients', 'past_medical_history', 'clinic_settings', 'record_revisions') THEN
    RAISE EXCEPTION 'Permanent deletion is prohibited on table %.', TG_TABLE_NAME;
  END IF;

  IF TG_TABLE_NAME IN ('consultations', 'follow_up_consultations', 'plans') THEN
    IF OLD.status = 'finalized' THEN
      RAISE EXCEPTION 'Finalized records cannot be deleted from table %.', TG_TABLE_NAME;
    END IF;
  END IF;

  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_patients_no_delete
  BEFORE DELETE ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.prevent_permanent_deletes();

CREATE TRIGGER trg_past_medical_history_no_delete
  BEFORE DELETE ON public.past_medical_history
  FOR EACH ROW EXECUTE FUNCTION public.prevent_permanent_deletes();

CREATE TRIGGER trg_clinic_settings_no_delete
  BEFORE DELETE ON public.clinic_settings
  FOR EACH ROW EXECUTE FUNCTION public.prevent_permanent_deletes();

CREATE TRIGGER trg_consultations_no_finalized_delete
  BEFORE DELETE ON public.consultations
  FOR EACH ROW EXECUTE FUNCTION public.prevent_permanent_deletes();

CREATE TRIGGER trg_follow_ups_no_finalized_delete
  BEFORE DELETE ON public.follow_up_consultations
  FOR EACH ROW EXECUTE FUNCTION public.prevent_permanent_deletes();

CREATE TRIGGER trg_plans_no_finalized_delete
  BEFORE DELETE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.prevent_permanent_deletes();

-- =============================================================================
-- 5. Prevent reverting finalized consultations, follow-ups, or plans back to draft
-- =============================================================================
CREATE OR REPLACE FUNCTION public.prevent_unfinalize()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'finalized' AND NEW.status <> 'finalized' THEN
    RAISE EXCEPTION 'Finalized records in % cannot revert to draft.', TG_TABLE_NAME;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_consultations_no_unfinalize
  BEFORE UPDATE ON public.consultations
  FOR EACH ROW EXECUTE FUNCTION public.prevent_unfinalize();

CREATE TRIGGER trg_follow_ups_no_unfinalize
  BEFORE UPDATE ON public.follow_up_consultations
  FOR EACH ROW EXECUTE FUNCTION public.prevent_unfinalize();

CREATE TRIGGER trg_plans_no_unfinalize
  BEFORE UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.prevent_unfinalize();

-- =============================================================================
-- 6. Validate parent-child clinical patient_id consistency
-- =============================================================================
CREATE OR REPLACE FUNCTION public.validate_clinical_relationships()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_parent_patient_id UUID;
BEGIN
  IF TG_TABLE_NAME = 'follow_up_consultations' THEN
    SELECT c.patient_id
    INTO v_parent_patient_id
    FROM public.consultations c
    WHERE c.id = NEW.consultation_id;

    IF v_parent_patient_id IS NULL OR v_parent_patient_id <> NEW.patient_id THEN
      RAISE EXCEPTION 'Follow-up consultation patient_id must match parent consultation patient_id.';
    END IF;
  ELSIF TG_TABLE_NAME = 'plans' THEN
    IF NEW.consultation_id IS NOT NULL THEN
      SELECT c.patient_id
      INTO v_parent_patient_id
      FROM public.consultations c
      WHERE c.id = NEW.consultation_id;

      IF v_parent_patient_id IS NULL OR v_parent_patient_id <> NEW.patient_id THEN
        RAISE EXCEPTION 'Plan patient_id must match parent consultation patient_id.';
      END IF;
    ELSIF NEW.follow_up_consultation_id IS NOT NULL THEN
      SELECT f.patient_id
      INTO v_parent_patient_id
      FROM public.follow_up_consultations f
      WHERE f.id = NEW.follow_up_consultation_id;

      IF v_parent_patient_id IS NULL OR v_parent_patient_id <> NEW.patient_id THEN
        RAISE EXCEPTION 'Plan patient_id must match parent follow-up consultation patient_id.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_follow_ups_validate_relationships
  BEFORE INSERT OR UPDATE ON public.follow_up_consultations
  FOR EACH ROW EXECUTE FUNCTION public.validate_clinical_relationships();

CREATE TRIGGER trg_plans_validate_relationships
  BEFORE INSERT OR UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.validate_clinical_relationships();

-- =============================================================================
-- 7. Automatic append-only revision capture on finalized clinical updates
-- =============================================================================
CREATE OR REPLACE FUNCTION public.capture_clinical_revision()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entity_type TEXT;
  v_old_snapshot JSONB;
  v_new_snapshot JSONB;
  v_changed_fields TEXT[] := ARRAY[]::TEXT[];
  v_key TEXT;
  v_next_version INTEGER;
  v_edit_reason TEXT;
BEGIN
  -- Only track edits on already-finalized records (not drafts or initial draft -> finalized)
  IF OLD.status <> 'finalized' OR NEW.status <> 'finalized' THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'consultations' THEN
    v_entity_type := 'consultation';
    v_old_snapshot := jsonb_build_object(
      'consultation_date', OLD.consultation_date,
      'systolic_bp', OLD.systolic_bp,
      'diastolic_bp', OLD.diastolic_bp,
      'cardiac_frequency', OLD.cardiac_frequency,
      'respiratory_frequency', OLD.respiratory_frequency,
      'oxygen_saturation', OLD.oxygen_saturation,
      'temperature', OLD.temperature,
      'weight', OLD.weight,
      'height', OLD.height,
      'attitude', OLD.attitude,
      'head_and_neck', OLD.head_and_neck,
      'thorax', OLD.thorax,
      'abdomen', OLD.abdomen,
      'genitourinary', OLD.genitourinary,
      'extremities', OLD.extremities,
      'neurological', OLD.neurological,
      'rectal', OLD.rectal,
      'chief_complaint', OLD.chief_complaint,
      'clinical_impression', OLD.clinical_impression,
      'diagnosis', OLD.diagnosis
    );
    v_new_snapshot := jsonb_build_object(
      'consultation_date', NEW.consultation_date,
      'systolic_bp', NEW.systolic_bp,
      'diastolic_bp', NEW.diastolic_bp,
      'cardiac_frequency', NEW.cardiac_frequency,
      'respiratory_frequency', NEW.respiratory_frequency,
      'oxygen_saturation', NEW.oxygen_saturation,
      'temperature', NEW.temperature,
      'weight', NEW.weight,
      'height', NEW.height,
      'attitude', NEW.attitude,
      'head_and_neck', NEW.head_and_neck,
      'thorax', NEW.thorax,
      'abdomen', NEW.abdomen,
      'genitourinary', NEW.genitourinary,
      'extremities', NEW.extremities,
      'neurological', NEW.neurological,
      'rectal', NEW.rectal,
      'chief_complaint', NEW.chief_complaint,
      'clinical_impression', NEW.clinical_impression,
      'diagnosis', NEW.diagnosis
    );
  ELSIF TG_TABLE_NAME = 'follow_up_consultations' THEN
    v_entity_type := 'follow_up_consultation';
    v_old_snapshot := jsonb_build_object(
      'consultation_date', OLD.consultation_date,
      'systolic_bp', OLD.systolic_bp,
      'diastolic_bp', OLD.diastolic_bp,
      'cardiac_frequency', OLD.cardiac_frequency,
      'respiratory_frequency', OLD.respiratory_frequency,
      'oxygen_saturation', OLD.oxygen_saturation,
      'temperature', OLD.temperature,
      'weight', OLD.weight,
      'height', OLD.height,
      'subjective_data', OLD.subjective_data,
      'objective_data', OLD.objective_data,
      'clinical_impression', OLD.clinical_impression,
      'diagnosis', OLD.diagnosis
    );
    v_new_snapshot := jsonb_build_object(
      'consultation_date', NEW.consultation_date,
      'systolic_bp', NEW.systolic_bp,
      'diastolic_bp', NEW.diastolic_bp,
      'cardiac_frequency', NEW.cardiac_frequency,
      'respiratory_frequency', NEW.respiratory_frequency,
      'oxygen_saturation', NEW.oxygen_saturation,
      'temperature', NEW.temperature,
      'weight', NEW.weight,
      'height', NEW.height,
      'subjective_data', NEW.subjective_data,
      'objective_data', NEW.objective_data,
      'clinical_impression', NEW.clinical_impression,
      'diagnosis', NEW.diagnosis
    );
  ELSIF TG_TABLE_NAME = 'plans' THEN
    v_entity_type := 'plan';
    -- Intentionally excludes share_token and share_token_generated_at so link rotation never creates a clinical revision.
    v_old_snapshot := jsonb_build_object(
      'plan_date', OLD.plan_date,
      'therapeutic_prescription', OLD.therapeutic_prescription,
      'exams_medical_imaging', OLD.exams_medical_imaging
    );
    v_new_snapshot := jsonb_build_object(
      'plan_date', NEW.plan_date,
      'therapeutic_prescription', NEW.therapeutic_prescription,
      'exams_medical_imaging', NEW.exams_medical_imaging
    );
  ELSE
    RETURN NEW;
  END IF;

  FOR v_key IN SELECT jsonb_object_keys(v_old_snapshot)
  LOOP
    IF (v_old_snapshot -> v_key) IS DISTINCT FROM (v_new_snapshot -> v_key) THEN
      v_changed_fields := array_append(v_changed_fields, v_key);
    END IF;
  END LOOP;

  IF cardinality(v_changed_fields) = 0 THEN
    RETURN NEW;
  END IF;

  -- Serialize version numbering per entity within this transaction
  PERFORM pg_advisory_xact_lock(hashtext(v_entity_type || ':' || OLD.id::text));

  SELECT COALESCE(MAX(rr.version_number), 0) + 1
  INTO v_next_version
  FROM public.record_revisions rr
  WHERE rr.entity_type = v_entity_type
    AND rr.entity_id = OLD.id;

  v_edit_reason := NULLIF(btrim(COALESCE(current_setting('app.edit_reason', true), '')), '');

  INSERT INTO public.record_revisions (
    entity_type,
    entity_id,
    patient_id,
    version_number,
    previous_snapshot,
    changed_fields,
    edit_reason,
    edited_by,
    edited_at
  )
  VALUES (
    v_entity_type,
    OLD.id,
    OLD.patient_id,
    v_next_version,
    v_old_snapshot,
    v_changed_fields,
    v_edit_reason,
    NEW.updated_by,
    now()
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_consultations_capture_revision
  AFTER UPDATE ON public.consultations
  FOR EACH ROW EXECUTE FUNCTION public.capture_clinical_revision();

CREATE TRIGGER trg_follow_ups_capture_revision
  AFTER UPDATE ON public.follow_up_consultations
  FOR EACH ROW EXECUTE FUNCTION public.capture_clinical_revision();

CREATE TRIGGER trg_plans_capture_revision
  AFTER UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.capture_clinical_revision();

-- =============================================================================
-- 8. Guarantee record_revisions is strictly append-only
-- =============================================================================
CREATE OR REPLACE FUNCTION public.protect_record_revisions()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'record_revisions is append-only; % is prohibited.', TG_OP;
END;
$$;

CREATE TRIGGER trg_record_revisions_immutable
  BEFORE UPDATE OR DELETE ON public.record_revisions
  FOR EACH ROW EXECUTE FUNCTION public.protect_record_revisions();

-- =============================================================================
-- 9. Clear gynecological_history if patient gender is corrected to Masculino
-- =============================================================================
CREATE OR REPLACE FUNCTION public.clear_male_gynecological_history()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.gender = 'Masculino' AND OLD.gender IS DISTINCT FROM 'Masculino' THEN
    UPDATE public.past_medical_history
    SET gynecological_history = NULL,
        updated_by = NEW.updated_by
    WHERE patient_id = NEW.id
      AND gynecological_history IS NOT NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_patients_clear_male_gynecological_history
  AFTER UPDATE OF gender ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.clear_male_gynecological_history();
