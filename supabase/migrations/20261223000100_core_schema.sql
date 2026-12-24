-- Migration 0001: Extensions, sequences, core tables, medical bounds, and indexes
-- Specification: docs/dev/DATABASE_DESIGN.md

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- Clinic-wide sequential patient record number (Expediente: SI-000001)
CREATE SEQUENCE public.patient_record_number_seq START 1;

-- =============================================================================
-- 1. staff_profiles
-- =============================================================================
CREATE TABLE public.staff_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  email TEXT NOT NULL UNIQUE CHECK (char_length(email) <= 254),
  role TEXT NULL CHECK (role IS NULL OR role IN ('doctor', 'sysadmin')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'deactivated')),
  full_name TEXT NULL CHECK (full_name IS NULL OR char_length(full_name) <= 150),
  specialty TEXT NULL CHECK (specialty IS NULL OR char_length(specialty) <= 150),
  colegiado_number TEXT NULL CHECK (colegiado_number IS NULL OR char_length(colegiado_number) <= 50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT staff_profiles_active_requires_role CHECK (status <> 'active' OR role IS NOT NULL)
);

-- =============================================================================
-- 2. clinic_settings (singleton)
-- =============================================================================
CREATE TABLE public.clinic_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  clinic_name TEXT NOT NULL DEFAULT 'Salud Interna'
    CHECK (char_length(btrim(clinic_name)) BETWEEN 1 AND 150),
  address TEXT NULL CHECK (address IS NULL OR char_length(address) <= 300),
  phone_number TEXT NULL CHECK (phone_number IS NULL OR char_length(phone_number) <= 25),
  updated_by UUID NULL REFERENCES public.staff_profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.clinic_settings (id, clinic_name)
VALUES (1, 'Salud Interna')
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- 3. patients (Paciente)
-- =============================================================================
CREATE TABLE public.patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_number TEXT NOT NULL UNIQUE
    DEFAULT ('SI-' || LPAD(nextval('public.patient_record_number_seq')::text, 6, '0')),
  given_name TEXT NOT NULL CHECK (char_length(btrim(given_name)) BETWEEN 1 AND 150),
  last_name TEXT NOT NULL CHECK (char_length(btrim(last_name)) BETWEEN 1 AND 150),
  birth_date DATE NOT NULL CHECK (birth_date >= DATE '1900-01-01' AND birth_date <= CURRENT_DATE),
  dpi TEXT NULL CHECK (dpi IS NULL OR dpi ~ '^[0-9]{13}$'),
  gender TEXT NOT NULL CHECK (gender IN ('Femenino', 'Masculino')),
  phone_number TEXT NULL CHECK (phone_number IS NULL OR char_length(phone_number) <= 25),
  email TEXT NULL
    CHECK (email IS NULL OR (char_length(email) <= 254 AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  emergency_contact1_name TEXT NULL
    CHECK (emergency_contact1_name IS NULL OR char_length(emergency_contact1_name) <= 150),
  emergency_contact1_phone TEXT NULL
    CHECK (emergency_contact1_phone IS NULL OR char_length(emergency_contact1_phone) <= 25),
  emergency_contact2_name TEXT NULL
    CHECK (emergency_contact2_name IS NULL OR char_length(emergency_contact2_name) <= 150),
  emergency_contact2_phone TEXT NULL
    CHECK (emergency_contact2_phone IS NULL OR char_length(emergency_contact2_phone) <= 25),
  active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID NOT NULL REFERENCES public.staff_profiles(id),
  updated_by UUID NOT NULL REFERENCES public.staff_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX patients_dpi_unique_idx
  ON public.patients (dpi)
  WHERE dpi IS NOT NULL;

CREATE INDEX patients_active_name_idx
  ON public.patients (active, last_name, given_name);

CREATE INDEX patients_phone_idx
  ON public.patients (phone_number)
  WHERE phone_number IS NOT NULL;

CREATE INDEX patients_full_name_trgm_idx
  ON public.patients
  USING gin ((lower(given_name || ' ' || last_name)) extensions.gin_trgm_ops);

-- =============================================================================
-- 4. past_medical_history (Antecedentes)
-- =============================================================================
CREATE TABLE public.past_medical_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL UNIQUE REFERENCES public.patients(id),
  family_history TEXT NULL CHECK (family_history IS NULL OR char_length(family_history) <= 5000),
  medical_history TEXT NULL CHECK (medical_history IS NULL OR char_length(medical_history) <= 5000),
  surgical_history TEXT NULL CHECK (surgical_history IS NULL OR char_length(surgical_history) <= 5000),
  traumatic_history TEXT NULL CHECK (traumatic_history IS NULL OR char_length(traumatic_history) <= 5000),
  gynecological_history TEXT NULL
    CHECK (gynecological_history IS NULL OR char_length(gynecological_history) <= 5000),
  allergies TEXT NULL CHECK (allergies IS NULL OR char_length(allergies) <= 5000),
  tobacco_use TEXT NULL CHECK (tobacco_use IS NULL OR char_length(tobacco_use) <= 5000),
  alcohol_use TEXT NULL CHECK (alcohol_use IS NULL OR char_length(alcohol_use) <= 5000),
  substance_use TEXT NULL CHECK (substance_use IS NULL OR char_length(substance_use) <= 5000),
  updated_by UUID NOT NULL REFERENCES public.staff_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- 5. consultations (Consulta — Initial Consultation)
-- =============================================================================
CREATE TABLE public.consultations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized')),
  consultation_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  systolic_bp SMALLINT NULL CHECK (systolic_bp IS NULL OR systolic_bp BETWEEN 30 AND 350),
  diastolic_bp SMALLINT NULL CHECK (diastolic_bp IS NULL OR diastolic_bp BETWEEN 10 AND 250),
  cardiac_frequency SMALLINT NULL
    CHECK (cardiac_frequency IS NULL OR cardiac_frequency BETWEEN 0 AND 350),
  respiratory_frequency SMALLINT NULL
    CHECK (respiratory_frequency IS NULL OR respiratory_frequency BETWEEN 0 AND 150),
  oxygen_saturation SMALLINT NULL
    CHECK (oxygen_saturation IS NULL OR oxygen_saturation BETWEEN 0 AND 100),
  temperature NUMERIC(4,1) NULL
    CHECK (temperature IS NULL OR temperature BETWEEN 10.0 AND 47.0),
  weight NUMERIC(5,2) NULL
    CHECK (weight IS NULL OR weight BETWEEN 0.20 AND 700.00),
  height NUMERIC(5,1) NULL
    CHECK (height IS NULL OR height BETWEEN 20.0 AND 280.0),
  attitude TEXT NULL CHECK (attitude IS NULL OR char_length(attitude) <= 5000),
  head_and_neck TEXT NULL CHECK (head_and_neck IS NULL OR char_length(head_and_neck) <= 5000),
  thorax TEXT NULL CHECK (thorax IS NULL OR char_length(thorax) <= 5000),
  abdomen TEXT NULL CHECK (abdomen IS NULL OR char_length(abdomen) <= 5000),
  genitourinary TEXT NULL CHECK (genitourinary IS NULL OR char_length(genitourinary) <= 5000),
  extremities TEXT NULL CHECK (extremities IS NULL OR char_length(extremities) <= 5000),
  neurological TEXT NULL CHECK (neurological IS NULL OR char_length(neurological) <= 5000),
  rectal TEXT NULL CHECK (rectal IS NULL OR char_length(rectal) <= 5000),
  chief_complaint TEXT NULL CHECK (chief_complaint IS NULL OR char_length(chief_complaint) <= 5000),
  clinical_impression TEXT NULL
    CHECK (clinical_impression IS NULL OR char_length(clinical_impression) <= 5000),
  diagnosis TEXT NULL CHECK (diagnosis IS NULL OR char_length(diagnosis) <= 5000),
  finalized_at TIMESTAMPTZ NULL,
  created_by UUID NOT NULL REFERENCES public.staff_profiles(id),
  updated_by UUID NOT NULL REFERENCES public.staff_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT consultations_bp_pairing_check CHECK (
    (systolic_bp IS NULL AND diastolic_bp IS NULL)
    OR (systolic_bp IS NOT NULL AND diastolic_bp IS NOT NULL AND systolic_bp > diastolic_bp)
  ),
  CONSTRAINT consultations_finalized_at_check CHECK (
    status = 'draft' OR finalized_at IS NOT NULL
  )
);

CREATE INDEX consultations_patient_date_idx
  ON public.consultations (patient_id, consultation_date DESC);

CREATE INDEX consultations_status_updated_idx
  ON public.consultations (status, updated_at DESC);

-- =============================================================================
-- 6. follow_up_consultations (Reconsulta)
-- =============================================================================
CREATE TABLE public.follow_up_consultations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id),
  consultation_id UUID NOT NULL REFERENCES public.consultations(id),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized')),
  consultation_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  systolic_bp SMALLINT NULL CHECK (systolic_bp IS NULL OR systolic_bp BETWEEN 30 AND 350),
  diastolic_bp SMALLINT NULL CHECK (diastolic_bp IS NULL OR diastolic_bp BETWEEN 10 AND 250),
  cardiac_frequency SMALLINT NULL
    CHECK (cardiac_frequency IS NULL OR cardiac_frequency BETWEEN 0 AND 350),
  respiratory_frequency SMALLINT NULL
    CHECK (respiratory_frequency IS NULL OR respiratory_frequency BETWEEN 0 AND 150),
  oxygen_saturation SMALLINT NULL
    CHECK (oxygen_saturation IS NULL OR oxygen_saturation BETWEEN 0 AND 100),
  temperature NUMERIC(4,1) NULL
    CHECK (temperature IS NULL OR temperature BETWEEN 10.0 AND 47.0),
  weight NUMERIC(5,2) NULL
    CHECK (weight IS NULL OR weight BETWEEN 0.20 AND 700.00),
  height NUMERIC(5,1) NULL
    CHECK (height IS NULL OR height BETWEEN 20.0 AND 280.0),
  subjective_data TEXT NULL
    CHECK (subjective_data IS NULL OR char_length(subjective_data) <= 15000),
  objective_data TEXT NULL
    CHECK (objective_data IS NULL OR char_length(objective_data) <= 15000),
  clinical_impression TEXT NULL
    CHECK (clinical_impression IS NULL OR char_length(clinical_impression) <= 5000),
  diagnosis TEXT NULL CHECK (diagnosis IS NULL OR char_length(diagnosis) <= 5000),
  finalized_at TIMESTAMPTZ NULL,
  created_by UUID NOT NULL REFERENCES public.staff_profiles(id),
  updated_by UUID NOT NULL REFERENCES public.staff_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT follow_up_consultations_bp_pairing_check CHECK (
    (systolic_bp IS NULL AND diastolic_bp IS NULL)
    OR (systolic_bp IS NOT NULL AND diastolic_bp IS NOT NULL AND systolic_bp > diastolic_bp)
  ),
  CONSTRAINT follow_up_consultations_finalized_at_check CHECK (
    status = 'draft' OR finalized_at IS NOT NULL
  )
);

CREATE INDEX follow_ups_consultation_date_idx
  ON public.follow_up_consultations (consultation_id, consultation_date DESC);

CREATE INDEX follow_ups_patient_date_idx
  ON public.follow_up_consultations (patient_id, consultation_date DESC);

CREATE INDEX follow_ups_status_updated_idx
  ON public.follow_up_consultations (status, updated_at DESC);

-- =============================================================================
-- 7. plans (Plan)
-- =============================================================================
CREATE TABLE public.plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id),
  consultation_id UUID NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  follow_up_consultation_id UUID NULL REFERENCES public.follow_up_consultations(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized')),
  therapeutic_prescription TEXT NULL
    CHECK (therapeutic_prescription IS NULL OR char_length(therapeutic_prescription) <= 15000),
  exams_medical_imaging TEXT NULL
    CHECK (exams_medical_imaging IS NULL OR char_length(exams_medical_imaging) <= 15000),
  share_token TEXT NULL UNIQUE
    CHECK (share_token IS NULL OR char_length(share_token) >= 32),
  share_token_generated_at TIMESTAMPTZ NULL,
  plan_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  finalized_at TIMESTAMPTZ NULL,
  created_by UUID NOT NULL REFERENCES public.staff_profiles(id),
  updated_by UUID NOT NULL REFERENCES public.staff_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT plans_exclusive_parent_check CHECK (
    (consultation_id IS NOT NULL) <> (follow_up_consultation_id IS NOT NULL)
  ),
  CONSTRAINT plans_finalized_invariants_check CHECK (
    status = 'draft' OR (share_token IS NOT NULL AND finalized_at IS NOT NULL)
  )
);

CREATE UNIQUE INDEX plans_consultation_unique_idx
  ON public.plans (consultation_id)
  WHERE consultation_id IS NOT NULL;

CREATE UNIQUE INDEX plans_follow_up_unique_idx
  ON public.plans (follow_up_consultation_id)
  WHERE follow_up_consultation_id IS NOT NULL;

CREATE UNIQUE INDEX plans_share_token_idx
  ON public.plans (share_token)
  WHERE share_token IS NOT NULL;

-- =============================================================================
-- 8. record_revisions (Historial de cambios)
-- =============================================================================
CREATE TABLE public.record_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL
    CHECK (entity_type IN ('consultation', 'follow_up_consultation', 'plan')),
  entity_id UUID NOT NULL,
  patient_id UUID NOT NULL REFERENCES public.patients(id),
  version_number INTEGER NOT NULL CHECK (version_number >= 1),
  previous_snapshot JSONB NOT NULL,
  changed_fields TEXT[] NOT NULL CHECK (cardinality(changed_fields) > 0),
  edit_reason TEXT NULL CHECK (edit_reason IS NULL OR char_length(edit_reason) <= 500),
  edited_by UUID NOT NULL REFERENCES public.staff_profiles(id),
  edited_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX record_revisions_entity_version_idx
  ON public.record_revisions (entity_type, entity_id, version_number);

CREATE INDEX record_revisions_entity_recent_idx
  ON public.record_revisions (entity_type, entity_id, edited_at DESC);
