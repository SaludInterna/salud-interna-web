-- Migration 0004: Atomic PostgreSQL RPCs and public plan lookup
-- Specification: docs/dev/ARCHITECTURE.md Section 4.1 & docs/dev/DATABASE_DESIGN.md Section 5

-- =============================================================================
-- 0. URL-safe 256-bit random share token helper
-- Standard PostgreSQL encode() supports 'base64'/'hex'/'escape', not 'base64url'.
-- Translating '+/' -> '-_' and stripping '=' produces a 43-char URL-safe token.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.generate_share_token()
RETURNS TEXT
LANGUAGE sql
VOLATILE
SET search_path = public, extensions
AS $$
  SELECT rtrim(
    translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'),
    '='
  );
$$;

REVOKE ALL ON FUNCTION public.generate_share_token() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_share_token() TO authenticated, service_role;

-- =============================================================================
-- 1. create_patient_with_history (SECURITY INVOKER — enforces RLS automatically)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.create_patient_with_history(
  p_patient JSONB,
  p_history JSONB DEFAULT '{}'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_patient public.patients%ROWTYPE;
  v_history public.past_medical_history%ROWTYPE;
  v_gender TEXT;
  v_gyn TEXT;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  v_gender := NULLIF(btrim(p_patient ->> 'gender'), '');
  v_gyn := CASE
    WHEN v_gender = 'Masculino' THEN NULL
    ELSE NULLIF(btrim(p_history ->> 'gynecological_history'), '')
  END;

  INSERT INTO public.patients (
    given_name,
    last_name,
    birth_date,
    dpi,
    gender,
    phone_number,
    email,
    emergency_contact1_name,
    emergency_contact1_phone,
    emergency_contact2_name,
    emergency_contact2_phone,
    active,
    created_by,
    updated_by
  )
  VALUES (
    btrim(COALESCE(p_patient ->> 'given_name', '')),
    btrim(COALESCE(p_patient ->> 'last_name', '')),
    (p_patient ->> 'birth_date')::DATE,
    NULLIF(btrim(p_patient ->> 'dpi'), ''),
    v_gender,
    NULLIF(btrim(p_patient ->> 'phone_number'), ''),
    NULLIF(lower(btrim(p_patient ->> 'email')), ''),
    NULLIF(btrim(p_patient ->> 'emergency_contact1_name'), ''),
    NULLIF(btrim(p_patient ->> 'emergency_contact1_phone'), ''),
    NULLIF(btrim(p_patient ->> 'emergency_contact2_name'), ''),
    NULLIF(btrim(p_patient ->> 'emergency_contact2_phone'), ''),
    true,
    v_actor_id,
    v_actor_id
  )
  RETURNING * INTO v_patient;

  INSERT INTO public.past_medical_history (
    patient_id,
    family_history,
    medical_history,
    surgical_history,
    traumatic_history,
    gynecological_history,
    allergies,
    tobacco_use,
    alcohol_use,
    substance_use,
    updated_by
  )
  VALUES (
    v_patient.id,
    NULLIF(btrim(p_history ->> 'family_history'), ''),
    NULLIF(btrim(p_history ->> 'medical_history'), ''),
    NULLIF(btrim(p_history ->> 'surgical_history'), ''),
    NULLIF(btrim(p_history ->> 'traumatic_history'), ''),
    v_gyn,
    NULLIF(btrim(p_history ->> 'allergies'), ''),
    NULLIF(btrim(p_history ->> 'tobacco_use'), ''),
    NULLIF(btrim(p_history ->> 'alcohol_use'), ''),
    NULLIF(btrim(p_history ->> 'substance_use'), ''),
    v_actor_id
  )
  RETURNING * INTO v_history;

  RETURN jsonb_build_object(
    'patient', to_jsonb(v_patient),
    'past_medical_history', to_jsonb(v_history)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_patient_with_history(JSONB, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_patient_with_history(JSONB, JSONB) TO authenticated, service_role;

-- =============================================================================
-- 2. save_consultation_with_plan (SECURITY INVOKER)
-- Creates or updates a draft consultation+plan, optionally finalizing both atomically.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.save_consultation_with_plan(
  p_patient_id UUID,
  p_consultation JSONB,
  p_plan JSONB,
  p_status TEXT DEFAULT 'draft',
  p_consultation_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_existing public.consultations%ROWTYPE;
  v_consultation public.consultations%ROWTYPE;
  v_plan public.plans%ROWTYPE;
  v_now TIMESTAMPTZ := now();
  v_finalized_at TIMESTAMPTZ := CASE WHEN p_status = 'finalized' THEN v_now ELSE NULL END;
  v_share_token TEXT := CASE WHEN p_status = 'finalized' THEN public.generate_share_token() ELSE NULL END;
  v_consultation_date TIMESTAMPTZ := COALESCE((p_consultation ->> 'consultation_date')::TIMESTAMPTZ, v_now);
  v_plan_date TIMESTAMPTZ := COALESCE((p_plan ->> 'plan_date')::TIMESTAMPTZ, v_consultation_date);
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_status NOT IN ('draft', 'finalized') THEN
    RAISE EXCEPTION 'Invalid status "%". Expected draft or finalized.', p_status;
  END IF;

  IF p_consultation_id IS NULL THEN
    INSERT INTO public.consultations (
      patient_id,
      status,
      consultation_date,
      systolic_bp,
      diastolic_bp,
      cardiac_frequency,
      respiratory_frequency,
      oxygen_saturation,
      temperature,
      weight,
      height,
      attitude,
      head_and_neck,
      thorax,
      abdomen,
      genitourinary,
      extremities,
      neurological,
      rectal,
      chief_complaint,
      clinical_impression,
      diagnosis,
      finalized_at,
      created_by,
      updated_by
    )
    VALUES (
      p_patient_id,
      p_status,
      v_consultation_date,
      NULLIF(p_consultation ->> 'systolic_bp', '')::SMALLINT,
      NULLIF(p_consultation ->> 'diastolic_bp', '')::SMALLINT,
      NULLIF(p_consultation ->> 'cardiac_frequency', '')::SMALLINT,
      NULLIF(p_consultation ->> 'respiratory_frequency', '')::SMALLINT,
      NULLIF(p_consultation ->> 'oxygen_saturation', '')::SMALLINT,
      NULLIF(p_consultation ->> 'temperature', '')::NUMERIC(4,1),
      NULLIF(p_consultation ->> 'weight', '')::NUMERIC(5,2),
      NULLIF(p_consultation ->> 'height', '')::NUMERIC(5,1),
      NULLIF(btrim(p_consultation ->> 'attitude'), ''),
      NULLIF(btrim(p_consultation ->> 'head_and_neck'), ''),
      NULLIF(btrim(p_consultation ->> 'thorax'), ''),
      NULLIF(btrim(p_consultation ->> 'abdomen'), ''),
      NULLIF(btrim(p_consultation ->> 'genitourinary'), ''),
      NULLIF(btrim(p_consultation ->> 'extremities'), ''),
      NULLIF(btrim(p_consultation ->> 'neurological'), ''),
      NULLIF(btrim(p_consultation ->> 'rectal'), ''),
      NULLIF(btrim(p_consultation ->> 'chief_complaint'), ''),
      NULLIF(btrim(p_consultation ->> 'clinical_impression'), ''),
      NULLIF(btrim(p_consultation ->> 'diagnosis'), ''),
      v_finalized_at,
      v_actor_id,
      v_actor_id
    )
    RETURNING * INTO v_consultation;

    INSERT INTO public.plans (
      patient_id,
      consultation_id,
      follow_up_consultation_id,
      status,
      therapeutic_prescription,
      exams_medical_imaging,
      share_token,
      share_token_generated_at,
      plan_date,
      finalized_at,
      created_by,
      updated_by
    )
    VALUES (
      p_patient_id,
      v_consultation.id,
      NULL,
      p_status,
      NULLIF(btrim(p_plan ->> 'therapeutic_prescription'), ''),
      NULLIF(btrim(p_plan ->> 'exams_medical_imaging'), ''),
      v_share_token,
      CASE WHEN v_share_token IS NOT NULL THEN v_now ELSE NULL END,
      v_plan_date,
      v_finalized_at,
      v_actor_id,
      v_actor_id
    )
    RETURNING * INTO v_plan;
  ELSE
    SELECT * INTO v_existing
    FROM public.consultations
    WHERE id = p_consultation_id
      AND patient_id = p_patient_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Consultation draft not found for this patient.';
    END IF;

    IF v_existing.status <> 'draft' THEN
      RAISE EXCEPTION 'Use update_finalized_clinical_record to modify a finalized consultation.';
    END IF;

    UPDATE public.consultations
    SET
      status = p_status,
      consultation_date = v_consultation_date,
      systolic_bp = NULLIF(p_consultation ->> 'systolic_bp', '')::SMALLINT,
      diastolic_bp = NULLIF(p_consultation ->> 'diastolic_bp', '')::SMALLINT,
      cardiac_frequency = NULLIF(p_consultation ->> 'cardiac_frequency', '')::SMALLINT,
      respiratory_frequency = NULLIF(p_consultation ->> 'respiratory_frequency', '')::SMALLINT,
      oxygen_saturation = NULLIF(p_consultation ->> 'oxygen_saturation', '')::SMALLINT,
      temperature = NULLIF(p_consultation ->> 'temperature', '')::NUMERIC(4,1),
      weight = NULLIF(p_consultation ->> 'weight', '')::NUMERIC(5,2),
      height = NULLIF(p_consultation ->> 'height', '')::NUMERIC(5,1),
      attitude = NULLIF(btrim(p_consultation ->> 'attitude'), ''),
      head_and_neck = NULLIF(btrim(p_consultation ->> 'head_and_neck'), ''),
      thorax = NULLIF(btrim(p_consultation ->> 'thorax'), ''),
      abdomen = NULLIF(btrim(p_consultation ->> 'abdomen'), ''),
      genitourinary = NULLIF(btrim(p_consultation ->> 'genitourinary'), ''),
      extremities = NULLIF(btrim(p_consultation ->> 'extremities'), ''),
      neurological = NULLIF(btrim(p_consultation ->> 'neurological'), ''),
      rectal = NULLIF(btrim(p_consultation ->> 'rectal'), ''),
      chief_complaint = NULLIF(btrim(p_consultation ->> 'chief_complaint'), ''),
      clinical_impression = NULLIF(btrim(p_consultation ->> 'clinical_impression'), ''),
      diagnosis = NULLIF(btrim(p_consultation ->> 'diagnosis'), ''),
      finalized_at = v_finalized_at,
      updated_by = v_actor_id
    WHERE id = p_consultation_id
    RETURNING * INTO v_consultation;

    UPDATE public.plans
    SET
      status = p_status,
      therapeutic_prescription = NULLIF(btrim(p_plan ->> 'therapeutic_prescription'), ''),
      exams_medical_imaging = NULLIF(btrim(p_plan ->> 'exams_medical_imaging'), ''),
      share_token = v_share_token,
      share_token_generated_at = CASE WHEN v_share_token IS NOT NULL THEN v_now ELSE NULL END,
      plan_date = v_plan_date,
      finalized_at = v_finalized_at,
      updated_by = v_actor_id
    WHERE consultation_id = p_consultation_id
    RETURNING * INTO v_plan;
  END IF;

  RETURN jsonb_build_object(
    'consultation', to_jsonb(v_consultation),
    'plan', to_jsonb(v_plan)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_consultation_with_plan(UUID, JSONB, JSONB, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_consultation_with_plan(UUID, JSONB, JSONB, TEXT, UUID) TO authenticated, service_role;

-- =============================================================================
-- 3. save_follow_up_with_plan (SECURITY INVOKER)
-- Creates or updates a draft follow-up consultation + plan atomically.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.save_follow_up_with_plan(
  p_patient_id UUID,
  p_consultation_id UUID,
  p_follow_up JSONB,
  p_plan JSONB,
  p_status TEXT DEFAULT 'draft',
  p_follow_up_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_existing public.follow_up_consultations%ROWTYPE;
  v_follow_up public.follow_up_consultations%ROWTYPE;
  v_plan public.plans%ROWTYPE;
  v_now TIMESTAMPTZ := now();
  v_finalized_at TIMESTAMPTZ := CASE WHEN p_status = 'finalized' THEN v_now ELSE NULL END;
  v_share_token TEXT := CASE WHEN p_status = 'finalized' THEN public.generate_share_token() ELSE NULL END;
  v_consultation_date TIMESTAMPTZ := COALESCE((p_follow_up ->> 'consultation_date')::TIMESTAMPTZ, v_now);
  v_plan_date TIMESTAMPTZ := COALESCE((p_plan ->> 'plan_date')::TIMESTAMPTZ, v_consultation_date);
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_status NOT IN ('draft', 'finalized') THEN
    RAISE EXCEPTION 'Invalid status "%". Expected draft or finalized.', p_status;
  END IF;

  IF p_follow_up_id IS NULL THEN
    INSERT INTO public.follow_up_consultations (
      patient_id,
      consultation_id,
      status,
      consultation_date,
      systolic_bp,
      diastolic_bp,
      cardiac_frequency,
      respiratory_frequency,
      oxygen_saturation,
      temperature,
      weight,
      height,
      subjective_data,
      objective_data,
      clinical_impression,
      diagnosis,
      finalized_at,
      created_by,
      updated_by
    )
    VALUES (
      p_patient_id,
      p_consultation_id,
      p_status,
      v_consultation_date,
      NULLIF(p_follow_up ->> 'systolic_bp', '')::SMALLINT,
      NULLIF(p_follow_up ->> 'diastolic_bp', '')::SMALLINT,
      NULLIF(p_follow_up ->> 'cardiac_frequency', '')::SMALLINT,
      NULLIF(p_follow_up ->> 'respiratory_frequency', '')::SMALLINT,
      NULLIF(p_follow_up ->> 'oxygen_saturation', '')::SMALLINT,
      NULLIF(p_follow_up ->> 'temperature', '')::NUMERIC(4,1),
      NULLIF(p_follow_up ->> 'weight', '')::NUMERIC(5,2),
      NULLIF(p_follow_up ->> 'height', '')::NUMERIC(5,1),
      NULLIF(btrim(p_follow_up ->> 'subjective_data'), ''),
      NULLIF(btrim(p_follow_up ->> 'objective_data'), ''),
      NULLIF(btrim(p_follow_up ->> 'clinical_impression'), ''),
      NULLIF(btrim(p_follow_up ->> 'diagnosis'), ''),
      v_finalized_at,
      v_actor_id,
      v_actor_id
    )
    RETURNING * INTO v_follow_up;

    INSERT INTO public.plans (
      patient_id,
      consultation_id,
      follow_up_consultation_id,
      status,
      therapeutic_prescription,
      exams_medical_imaging,
      share_token,
      share_token_generated_at,
      plan_date,
      finalized_at,
      created_by,
      updated_by
    )
    VALUES (
      p_patient_id,
      NULL,
      v_follow_up.id,
      p_status,
      NULLIF(btrim(p_plan ->> 'therapeutic_prescription'), ''),
      NULLIF(btrim(p_plan ->> 'exams_medical_imaging'), ''),
      v_share_token,
      CASE WHEN v_share_token IS NOT NULL THEN v_now ELSE NULL END,
      v_plan_date,
      v_finalized_at,
      v_actor_id,
      v_actor_id
    )
    RETURNING * INTO v_plan;
  ELSE
    SELECT * INTO v_existing
    FROM public.follow_up_consultations
    WHERE id = p_follow_up_id
      AND patient_id = p_patient_id
      AND consultation_id = p_consultation_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Follow-up draft not found for this patient and consultation.';
    END IF;

    IF v_existing.status <> 'draft' THEN
      RAISE EXCEPTION 'Use update_finalized_clinical_record to modify a finalized follow-up consultation.';
    END IF;

    UPDATE public.follow_up_consultations
    SET
      status = p_status,
      consultation_date = v_consultation_date,
      systolic_bp = NULLIF(p_follow_up ->> 'systolic_bp', '')::SMALLINT,
      diastolic_bp = NULLIF(p_follow_up ->> 'diastolic_bp', '')::SMALLINT,
      cardiac_frequency = NULLIF(p_follow_up ->> 'cardiac_frequency', '')::SMALLINT,
      respiratory_frequency = NULLIF(p_follow_up ->> 'respiratory_frequency', '')::SMALLINT,
      oxygen_saturation = NULLIF(p_follow_up ->> 'oxygen_saturation', '')::SMALLINT,
      temperature = NULLIF(p_follow_up ->> 'temperature', '')::NUMERIC(4,1),
      weight = NULLIF(p_follow_up ->> 'weight', '')::NUMERIC(5,2),
      height = NULLIF(p_follow_up ->> 'height', '')::NUMERIC(5,1),
      subjective_data = NULLIF(btrim(p_follow_up ->> 'subjective_data'), ''),
      objective_data = NULLIF(btrim(p_follow_up ->> 'objective_data'), ''),
      clinical_impression = NULLIF(btrim(p_follow_up ->> 'clinical_impression'), ''),
      diagnosis = NULLIF(btrim(p_follow_up ->> 'diagnosis'), ''),
      finalized_at = v_finalized_at,
      updated_by = v_actor_id
    WHERE id = p_follow_up_id
    RETURNING * INTO v_follow_up;

    UPDATE public.plans
    SET
      status = p_status,
      therapeutic_prescription = NULLIF(btrim(p_plan ->> 'therapeutic_prescription'), ''),
      exams_medical_imaging = NULLIF(btrim(p_plan ->> 'exams_medical_imaging'), ''),
      share_token = v_share_token,
      share_token_generated_at = CASE WHEN v_share_token IS NOT NULL THEN v_now ELSE NULL END,
      plan_date = v_plan_date,
      finalized_at = v_finalized_at,
      updated_by = v_actor_id
    WHERE follow_up_consultation_id = p_follow_up_id
    RETURNING * INTO v_plan;
  END IF;

  RETURN jsonb_build_object(
    'follow_up_consultation', to_jsonb(v_follow_up),
    'plan', to_jsonb(v_plan)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_follow_up_with_plan(UUID, UUID, JSONB, JSONB, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_follow_up_with_plan(UUID, UUID, JSONB, JSONB, TEXT, UUID) TO authenticated, service_role;

-- =============================================================================
-- 4. update_finalized_clinical_record (SECURITY INVOKER)
-- Atomically attaches optional app.edit_reason and updates a finalized record.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.update_finalized_clinical_record(
  p_entity_type TEXT,
  p_entity_id UUID,
  p_payload JSONB,
  p_edit_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_consultation public.consultations%ROWTYPE;
  v_follow_up public.follow_up_consultations%ROWTYPE;
  v_plan public.plans%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  PERFORM set_config('app.edit_reason', COALESCE(btrim(p_edit_reason), ''), true);

  IF p_entity_type = 'consultation' THEN
    UPDATE public.consultations
    SET
      consultation_date = CASE WHEN p_payload ? 'consultation_date' THEN (p_payload ->> 'consultation_date')::TIMESTAMPTZ ELSE consultation_date END,
      systolic_bp = CASE WHEN p_payload ? 'systolic_bp' THEN NULLIF(p_payload ->> 'systolic_bp', '')::SMALLINT ELSE systolic_bp END,
      diastolic_bp = CASE WHEN p_payload ? 'diastolic_bp' THEN NULLIF(p_payload ->> 'diastolic_bp', '')::SMALLINT ELSE diastolic_bp END,
      cardiac_frequency = CASE WHEN p_payload ? 'cardiac_frequency' THEN NULLIF(p_payload ->> 'cardiac_frequency', '')::SMALLINT ELSE cardiac_frequency END,
      respiratory_frequency = CASE WHEN p_payload ? 'respiratory_frequency' THEN NULLIF(p_payload ->> 'respiratory_frequency', '')::SMALLINT ELSE respiratory_frequency END,
      oxygen_saturation = CASE WHEN p_payload ? 'oxygen_saturation' THEN NULLIF(p_payload ->> 'oxygen_saturation', '')::SMALLINT ELSE oxygen_saturation END,
      temperature = CASE WHEN p_payload ? 'temperature' THEN NULLIF(p_payload ->> 'temperature', '')::NUMERIC(4,1) ELSE temperature END,
      weight = CASE WHEN p_payload ? 'weight' THEN NULLIF(p_payload ->> 'weight', '')::NUMERIC(5,2) ELSE weight END,
      height = CASE WHEN p_payload ? 'height' THEN NULLIF(p_payload ->> 'height', '')::NUMERIC(5,1) ELSE height END,
      attitude = CASE WHEN p_payload ? 'attitude' THEN NULLIF(btrim(p_payload ->> 'attitude'), '') ELSE attitude END,
      head_and_neck = CASE WHEN p_payload ? 'head_and_neck' THEN NULLIF(btrim(p_payload ->> 'head_and_neck'), '') ELSE head_and_neck END,
      thorax = CASE WHEN p_payload ? 'thorax' THEN NULLIF(btrim(p_payload ->> 'thorax'), '') ELSE thorax END,
      abdomen = CASE WHEN p_payload ? 'abdomen' THEN NULLIF(btrim(p_payload ->> 'abdomen'), '') ELSE abdomen END,
      genitourinary = CASE WHEN p_payload ? 'genitourinary' THEN NULLIF(btrim(p_payload ->> 'genitourinary'), '') ELSE genitourinary END,
      extremities = CASE WHEN p_payload ? 'extremities' THEN NULLIF(btrim(p_payload ->> 'extremities'), '') ELSE extremities END,
      neurological = CASE WHEN p_payload ? 'neurological' THEN NULLIF(btrim(p_payload ->> 'neurological'), '') ELSE neurological END,
      rectal = CASE WHEN p_payload ? 'rectal' THEN NULLIF(btrim(p_payload ->> 'rectal'), '') ELSE rectal END,
      chief_complaint = CASE WHEN p_payload ? 'chief_complaint' THEN NULLIF(btrim(p_payload ->> 'chief_complaint'), '') ELSE chief_complaint END,
      clinical_impression = CASE WHEN p_payload ? 'clinical_impression' THEN NULLIF(btrim(p_payload ->> 'clinical_impression'), '') ELSE clinical_impression END,
      diagnosis = CASE WHEN p_payload ? 'diagnosis' THEN NULLIF(btrim(p_payload ->> 'diagnosis'), '') ELSE diagnosis END,
      updated_by = v_actor_id
    WHERE id = p_entity_id
      AND status = 'finalized'
    RETURNING * INTO v_consultation;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Finalized consultation not found.';
    END IF;

    RETURN to_jsonb(v_consultation);

  ELSIF p_entity_type = 'follow_up_consultation' THEN
    UPDATE public.follow_up_consultations
    SET
      consultation_date = CASE WHEN p_payload ? 'consultation_date' THEN (p_payload ->> 'consultation_date')::TIMESTAMPTZ ELSE consultation_date END,
      systolic_bp = CASE WHEN p_payload ? 'systolic_bp' THEN NULLIF(p_payload ->> 'systolic_bp', '')::SMALLINT ELSE systolic_bp END,
      diastolic_bp = CASE WHEN p_payload ? 'diastolic_bp' THEN NULLIF(p_payload ->> 'diastolic_bp', '')::SMALLINT ELSE diastolic_bp END,
      cardiac_frequency = CASE WHEN p_payload ? 'cardiac_frequency' THEN NULLIF(p_payload ->> 'cardiac_frequency', '')::SMALLINT ELSE cardiac_frequency END,
      respiratory_frequency = CASE WHEN p_payload ? 'respiratory_frequency' THEN NULLIF(p_payload ->> 'respiratory_frequency', '')::SMALLINT ELSE respiratory_frequency END,
      oxygen_saturation = CASE WHEN p_payload ? 'oxygen_saturation' THEN NULLIF(p_payload ->> 'oxygen_saturation', '')::SMALLINT ELSE oxygen_saturation END,
      temperature = CASE WHEN p_payload ? 'temperature' THEN NULLIF(p_payload ->> 'temperature', '')::NUMERIC(4,1) ELSE temperature END,
      weight = CASE WHEN p_payload ? 'weight' THEN NULLIF(p_payload ->> 'weight', '')::NUMERIC(5,2) ELSE weight END,
      height = CASE WHEN p_payload ? 'height' THEN NULLIF(p_payload ->> 'height', '')::NUMERIC(5,1) ELSE height END,
      subjective_data = CASE WHEN p_payload ? 'subjective_data' THEN NULLIF(btrim(p_payload ->> 'subjective_data'), '') ELSE subjective_data END,
      objective_data = CASE WHEN p_payload ? 'objective_data' THEN NULLIF(btrim(p_payload ->> 'objective_data'), '') ELSE objective_data END,
      clinical_impression = CASE WHEN p_payload ? 'clinical_impression' THEN NULLIF(btrim(p_payload ->> 'clinical_impression'), '') ELSE clinical_impression END,
      diagnosis = CASE WHEN p_payload ? 'diagnosis' THEN NULLIF(btrim(p_payload ->> 'diagnosis'), '') ELSE diagnosis END,
      updated_by = v_actor_id
    WHERE id = p_entity_id
      AND status = 'finalized'
    RETURNING * INTO v_follow_up;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Finalized follow-up consultation not found.';
    END IF;

    RETURN to_jsonb(v_follow_up);

  ELSIF p_entity_type = 'plan' THEN
    UPDATE public.plans
    SET
      plan_date = CASE WHEN p_payload ? 'plan_date' THEN (p_payload ->> 'plan_date')::TIMESTAMPTZ ELSE plan_date END,
      therapeutic_prescription = CASE WHEN p_payload ? 'therapeutic_prescription' THEN NULLIF(btrim(p_payload ->> 'therapeutic_prescription'), '') ELSE therapeutic_prescription END,
      exams_medical_imaging = CASE WHEN p_payload ? 'exams_medical_imaging' THEN NULLIF(btrim(p_payload ->> 'exams_medical_imaging'), '') ELSE exams_medical_imaging END,
      updated_by = v_actor_id
    WHERE id = p_entity_id
      AND status = 'finalized'
    RETURNING * INTO v_plan;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Finalized plan not found.';
    END IF;

    RETURN to_jsonb(v_plan);

  ELSE
    RAISE EXCEPTION 'Unsupported entity_type "%".', p_entity_type;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.update_finalized_clinical_record(TEXT, UUID, JSONB, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_finalized_clinical_record(TEXT, UUID, JSONB, TEXT) TO authenticated, service_role;

-- =============================================================================
-- 5. regenerate_plan_share_token (SECURITY INVOKER)
-- Rotates share_token on a finalized plan without generating a clinical revision.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.regenerate_plan_share_token(
  p_plan_id UUID
)
RETURNS TABLE (
  plan_id UUID,
  share_token TEXT,
  share_token_generated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_new_token TEXT := public.generate_share_token();
  v_now TIMESTAMPTZ := now();
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  RETURN QUERY
  UPDATE public.plans p
  SET
    share_token = v_new_token,
    share_token_generated_at = v_now,
    updated_by = v_actor_id
  WHERE p.id = p_plan_id
    AND p.status = 'finalized'
  RETURNING p.id, p.share_token, p.share_token_generated_at;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Finalized plan not found.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.regenerate_plan_share_token(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.regenerate_plan_share_token(UUID) TO authenticated, service_role;

-- =============================================================================
-- 6. get_public_plan_by_token (SECURITY DEFINER)
-- Narrow public lookup returning only whitelisted fields for finalized plans.
-- Computes patient age at consultation_date in Guatemala time so birth_date is never exposed.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.get_public_plan_by_token(
  p_token TEXT
)
RETURNS TABLE (
  plan_id UUID,
  clinic_name TEXT,
  clinic_address TEXT,
  clinic_phone TEXT,
  doctor_full_name TEXT,
  doctor_specialty TEXT,
  doctor_colegiado_number TEXT,
  patient_given_name TEXT,
  patient_last_name TEXT,
  patient_record_number TEXT,
  patient_age_years INTEGER,
  patient_age_months INTEGER,
  consultation_date TIMESTAMPTZ,
  therapeutic_prescription TEXT,
  exams_medical_imaging TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id AS plan_id,
    cs.clinic_name,
    cs.address AS clinic_address,
    cs.phone_number AS clinic_phone,
    doc.full_name AS doctor_full_name,
    doc.specialty AS doctor_specialty,
    doc.colegiado_number AS doctor_colegiado_number,
    pat.given_name AS patient_given_name,
    pat.last_name AS patient_last_name,
    pat.record_number AS patient_record_number,
    EXTRACT(
      YEAR FROM age(
        GREATEST(
          (COALESCE(c.consultation_date, f.consultation_date, p.plan_date) AT TIME ZONE 'America/Guatemala')::DATE,
          pat.birth_date
        ),
        pat.birth_date
      )
    )::INTEGER AS patient_age_years,
    EXTRACT(
      MONTH FROM age(
        GREATEST(
          (COALESCE(c.consultation_date, f.consultation_date, p.plan_date) AT TIME ZONE 'America/Guatemala')::DATE,
          pat.birth_date
        ),
        pat.birth_date
      )
    )::INTEGER AS patient_age_months,
    COALESCE(c.consultation_date, f.consultation_date, p.plan_date) AS consultation_date,
    p.therapeutic_prescription,
    p.exams_medical_imaging
  FROM public.plans p
  INNER JOIN public.patients pat ON pat.id = p.patient_id
  INNER JOIN public.staff_profiles doc ON doc.id = p.created_by
  LEFT JOIN public.consultations c ON c.id = p.consultation_id
  LEFT JOIN public.follow_up_consultations f ON f.id = p.follow_up_consultation_id
  LEFT JOIN public.clinic_settings cs ON cs.id = 1
  WHERE p_token IS NOT NULL
    AND char_length(btrim(p_token)) >= 32
    AND p.share_token = p_token
    AND p.status = 'finalized'
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_plan_by_token(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_plan_by_token(TEXT) TO anon, authenticated, service_role;
