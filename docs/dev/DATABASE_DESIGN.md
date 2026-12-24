# Database Design - Salud Interna Web App

PostgreSQL (Supabase) schema, data types, extreme medical bounds, integrity rules, revision tracking, and Row-Level Security (RLS) specification.

Related documents:
- Doctor requirements: `docs/doctor/DATA_MODEL.md`
- Implementation checklist: `docs/dev/FEATURES.md`
- UI guidelines: `docs/dev/UI_DESIGN.md`
- Application architecture & API boundaries: `docs/dev/ARCHITECTURE.md`

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    auth_users ||--o| staff_profiles : "1:1 identity"
    clinic_settings {
        uuid id PK
        text clinic_name
        text address
        text phone_number
    }
    staff_profiles ||--o{ patients : "created_by / updated_by"
    staff_profiles ||--o{ consultations : "created_by / updated_by"
    staff_profiles ||--o{ follow_up_consultations : "created_by / updated_by"
    staff_profiles ||--o{ plans : "created_by / updated_by"
    staff_profiles ||--o{ record_revisions : "edited_by"
    patients ||--|| past_medical_history : "1:1"
    patients ||--o{ consultations : "1:N episodes"
    patients ||--o{ follow_up_consultations : "1:N"
    patients ||--o{ plans : "1:N"
    patients ||--o{ record_revisions : "1:N audit scope"
    consultations ||--o{ follow_up_consultations : "1:N follow-ups"
    consultations ||--o| plans : "1:1 exclusive arc"
    follow_up_consultations ||--o| plans : "1:1 exclusive arc"
```

---

## 2. Core Conventions

- **Primary keys:** `UUID DEFAULT gen_random_uuid()`.
- **Timestamps:** Always `TIMESTAMPTZ` (timezone-aware, stored in UTC, formatted in `America/Guatemala` in the UI). Standard audit columns: `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` and `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` (auto-maintained by a `BEFORE UPDATE` trigger).
- **Enums:** Modeled as `TEXT` columns with explicit `CHECK (col IN (...))` constraints instead of rigid PostgreSQL `CREATE TYPE ... ENUM` types so future additions (such as the deferred `nurse` role) require zero enum-type migration headaches.
- **No floating-point vitals:** All decimal clinical measurements (`temperature`, `weight`, `height`) use exact `NUMERIC(p, s)` instead of `REAL`/`DOUBLE PRECISION` to prevent IEEE-754 rounding artifacts (e.g., `36.5999999`).
- **Soft-required clinical & contact fields:** Columns marked required by the doctor but allowed to be left blank in the UI are `NULL`able in PostgreSQL. Blank strings (`''` or whitespace-only) are normalized to `NULL` before persistence so `NULL` consistently means "not entered."
- **Extreme medical bounds:** Numeric `CHECK` constraints cover extreme real-world clinical cases (from premature neonates and profound shock/hypothermia to extreme obesity, gigantism, and hypertensive crisis) so valid readings are never rejected while obvious data-entry typos (negative numbers, `9999`, future birth dates) are blocked at the database layer.
- **Text length safety caps:** All text columns use `TEXT` with generous `CHECK (col IS NULL OR char_length(col) <= N)` limits:
  - Short identity/contact strings: `<= 150` chars (`email <= 254`, `phone <= 25`).
  - Medium clinical narrative fields (history, physical exam sections, chief complaint, clinical impression, diagnosis): `<= 5,000` chars.
  - Large clinical narrative fields (subjective data, objective data, prescription, exams/imaging): `<= 15,000` chars.
  - Optional edit reason (`edit_reason`): `<= 500` chars.

---

## 3. Table Specifications

### 3.1 `staff_profiles`
Extends Supabase `auth.users` with clinic roles, approval status, and doctor metadata printed on treatment plans.

| Column | PostgreSQL Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY REFERENCES auth.users(id)` | Matches Supabase Auth user ID |
| `email` | `TEXT` | `NOT NULL UNIQUE CHECK (char_length(email) <= 254)` | Synced lowercase email for admin display and invite matching |
| `role` | `TEXT` | `NULL CHECK (role IN ('doctor', 'sysadmin'))` | `NULL` while awaiting Sysadmin assignment; extensible for `'nurse'` in post-V1 |
| `status` | `TEXT` | `NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'deactivated'))` | Only `'active'` users with a non-null `role` gain access |
| `full_name` | `TEXT` | `NULL CHECK (char_length(full_name) <= 150)` | Doctor display name (e.g. `Dr. Adolfo Acevedo`) |
| `specialty` | `TEXT` | `NULL CHECK (char_length(specialty) <= 150)` | Displayed on prescription header (e.g. `Medicina Interna`) |
| `colegiado_number` | `TEXT` | `NULL CHECK (char_length(colegiado_number) <= 50)` | Guatemala medical license number displayed on prescriptions |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |

**Invariants:**
- `CHECK (status <> 'active' OR role IS NOT NULL)` — an active staff account must have an assigned role.
- Never hard-deleted (`deactivated` preserves `created_by` / `updated_by` / `edited_by` audit references).

---

### 3.2 `clinic_settings`
Single-row configuration table storing shared clinic header metadata displayed on public and printed treatment plans.

| Column | PostgreSQL Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `SMALLINT` | `PRIMARY KEY DEFAULT 1 CHECK (id = 1)` | Enforces single-row singleton table |
| `clinic_name` | `TEXT` | `NOT NULL DEFAULT 'Salud Interna' CHECK (char_length(clinic_name) <= 150)` | Header title on plans/prescriptions |
| `address` | `TEXT` | `NULL CHECK (char_length(address) <= 300)` | Clinic physical address |
| `phone_number` | `TEXT` | `NULL CHECK (char_length(phone_number) <= 25)` | Clinic contact phone |
| `updated_by` | `UUID` | `NULL REFERENCES staff_profiles(id)` | Last doctor who updated settings |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |

---

### 3.3 `patients` (`Paciente`)
One permanent entry per patient. Cannot be deleted; archived via `active = false`.

Sequence: `CREATE SEQUENCE patient_record_number_seq START 1;`

| Column | PostgreSQL Type | Constraints | Spanish Label / Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Internal immutable UUID |
| `record_number` | `TEXT` | `NOT NULL UNIQUE DEFAULT ('SI-' \|\| LPAD(nextval('patient_record_number_seq')::text, 6, '0'))` | `Expediente` — unique clinic identifier assigned to every patient (especially important when `dpi IS NULL`) |
| `given_name` | `TEXT` | `NOT NULL CHECK (char_length(btrim(given_name)) BETWEEN 1 AND 150)` | `Nombres` (hard-required) |
| `last_name` | `TEXT` | `NOT NULL CHECK (char_length(btrim(last_name)) BETWEEN 1 AND 150)` | `Apellidos` (hard-required) |
| `birth_date` | `DATE` | `NOT NULL CHECK (birth_date >= DATE '1900-01-01' AND birth_date <= CURRENT_DATE)` | `Fecha de nacimiento` (hard-required) |
| `dpi` | `TEXT` | `NULL CHECK (dpi ~ '^[0-9]{13}$')` | `DPI` — nullable when `Sin DPI` is checked; strictly 13 numeric digits when present |
| `gender` | `TEXT` | `NOT NULL CHECK (gender IN ('Femenino', 'Masculino'))` | `Género` (hard-required) |
| `phone_number` | `TEXT` | `NULL CHECK (char_length(phone_number) <= 25)` | `Teléfono` (soft-required; stored as trimmed string, local 8-digit numbers default to `+502` for WhatsApp links) |
| `email` | `TEXT` | `NULL CHECK (char_length(email) <= 254 AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')` | `Correo electrónico` (soft-required) |
| `emergency_contact1_name` | `TEXT` | `NULL CHECK (char_length(emergency_contact1_name) <= 150)` | `Nombre de contacto de emergencia 1` (soft-required) |
| `emergency_contact1_phone` | `TEXT` | `NULL CHECK (char_length(emergency_contact1_phone) <= 25)` | `Teléfono de contacto de emergencia 1` (soft-required) |
| `emergency_contact2_name` | `TEXT` | `NULL CHECK (char_length(emergency_contact2_name) <= 150)` | `Nombre de contacto de emergencia 2` (optional) |
| `emergency_contact2_phone` | `TEXT` | `NULL CHECK (char_length(emergency_contact2_phone) <= 25)` | `Teléfono de contacto de emergencia 2` (optional) |
| `active` | `BOOLEAN` | `NOT NULL DEFAULT true` | `Activo` (`false` = archived) |
| `created_by` | `UUID` | `NOT NULL REFERENCES staff_profiles(id)` | Authoring doctor |
| `updated_by` | `UUID` | `NOT NULL REFERENCES staff_profiles(id)` | Last editing doctor |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | `Fecha de creación` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | `Última actualización` |

**Indexes:**
- `CREATE UNIQUE INDEX patients_dpi_unique_idx ON patients (dpi) WHERE dpi IS NOT NULL;` (enforces uniqueness among real DPIs while allowing multiple patients without DPI).
- `CREATE INDEX patients_active_name_idx ON patients (active, last_name, given_name);`
- `CREATE INDEX patients_phone_idx ON patients (phone_number) WHERE phone_number IS NOT NULL;`
- Optional `pg_trgm` GIN index on `lower(given_name || ' ' || last_name)` for fast partial name search.

---

### 3.4 `past_medical_history` (`Antecedentes`)
Strict 1:1 companion table for `patients`. Created atomically alongside `patients`. Cannot be deleted.

| Column | PostgreSQL Type | Constraints | Spanish Label / Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `patient_id` | `UUID` | `NOT NULL UNIQUE REFERENCES patients(id)` | 1:1 with `patients` |
| `family_history` | `TEXT` | `NULL CHECK (char_length(family_history) <= 5000)` | `Antecedentes familiares` |
| `medical_history` | `TEXT` | `NULL CHECK (char_length(medical_history) <= 5000)` | `Antecedentes médicos` |
| `surgical_history` | `TEXT` | `NULL CHECK (char_length(surgical_history) <= 5000)` | `Antecedentes quirúrgicos` |
| `traumatic_history` | `TEXT` | `NULL CHECK (char_length(traumatic_history) <= 5000)` | `Antecedentes traumáticos` |
| `gynecological_history` | `TEXT` | `NULL CHECK (char_length(gynecological_history) <= 5000)` | `Antecedentes ginecológicos` — always `NULL` when patient `gender = 'Masculino'` |
| `allergies` | `TEXT` | `NULL CHECK (char_length(allergies) <= 5000)` | `Alergias` |
| `tobacco_use` | `TEXT` | `NULL CHECK (char_length(tobacco_use) <= 5000)` | `Consumo de tabaco` |
| `alcohol_use` | `TEXT` | `NULL CHECK (char_length(alcohol_use) <= 5000)` | `Consumo de alcohol` |
| `substance_use` | `TEXT` | `NULL CHECK (char_length(substance_use) <= 5000)` | `Consumo de sustancias` |
| `updated_by` | `UUID` | `NOT NULL REFERENCES staff_profiles(id)` | Last editing doctor |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |

---

### 3.5 `consultations` (`Consulta` — Initial Consultation)
One entry per distinct medical issue (episode) per patient. Paired 1:1 with a `plans` row created in the same transaction. Drafts may be discarded; finalized rows can never be deleted.

| Column | PostgreSQL Type | Constraints | Medical Bounds Rationale & Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `patient_id` | `UUID` | `NOT NULL REFERENCES patients(id)` | |
| `status` | `TEXT` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized'))` | Controls draft privacy, revision trigger, and delete protection |
| `consultation_date` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | `Fecha de la consulta` — defaults to now, editable by doctor |
| `systolic_bp` | `SMALLINT` | `NULL CHECK (systolic_bp BETWEEN 30 AND 350)` | `Presión arterial sistólica (mmHg)` — covers severe shock/neonates to extreme hypertensive crisis |
| `diastolic_bp` | `SMALLINT` | `NULL CHECK (diastolic_bp BETWEEN 10 AND 250)` | `Presión arterial diastólica (mmHg)` |
| `cardiac_frequency` | `SMALLINT` | `NULL CHECK (cardiac_frequency BETWEEN 0 AND 350)` | `Frecuencia cardíaca (lpm)` — asystole/severe bradycardia to neonatal SVT |
| `respiratory_frequency` | `SMALLINT` | `NULL CHECK (respiratory_frequency BETWEEN 0 AND 150)` | `Frecuencia respiratoria (rpm)` — apnea to severe neonatal tachypnea |
| `oxygen_saturation` | `SMALLINT` | `NULL CHECK (oxygen_saturation BETWEEN 0 AND 100)` | `Saturación de oxígeno (%)` — strict physical percentage bounds |
| `temperature` | `NUMERIC(4,1)` | `NULL CHECK (temperature BETWEEN 10.0 AND 47.0)` | `Temperatura (°C)` — profound survived accidental hypothermia (~13.7°C) to extreme hyperpyrexia (~46.5°C) |
| `weight` | `NUMERIC(5,2)` | `NULL CHECK (weight BETWEEN 0.20 AND 700.00)` | `Peso (kg)` — micro-preemie (~0.3 kg) to extreme morbid obesity (~635 kg) |
| `height` | `NUMERIC(5,1)` | `NULL CHECK (height BETWEEN 20.0 AND 280.0)` | `Altura (cm)` — premature newborn (~25 cm) to extreme gigantism (~272 cm) |
| `attitude` | `TEXT` | `NULL CHECK (char_length(attitude) <= 5000)` | `Actitud` (Examen físico) |
| `head_and_neck` | `TEXT` | `NULL CHECK (char_length(head_and_neck) <= 5000)` | `Cabeza y cuello` |
| `thorax` | `TEXT` | `NULL CHECK (char_length(thorax) <= 5000)` | `Tórax` |
| `abdomen` | `TEXT` | `NULL CHECK (char_length(abdomen) <= 5000)` | `Abdomen` |
| `genitourinary` | `TEXT` | `NULL CHECK (char_length(genitourinary) <= 5000)` | `Genitourinario` |
| `extremities` | `TEXT` | `NULL CHECK (char_length(extremities) <= 5000)` | `Extremidades` |
| `neurological` | `TEXT` | `NULL CHECK (char_length(neurological) <= 5000)` | `Neurológico` |
| `rectal` | `TEXT` | `NULL CHECK (char_length(rectal) <= 5000)` | `Rectal` |
| `chief_complaint` | `TEXT` | `NULL CHECK (char_length(chief_complaint) <= 5000)` | `Motivo de consulta` |
| `clinical_impression` | `TEXT` | `NULL CHECK (char_length(clinical_impression) <= 5000)` | `Impresión clínica` |
| `diagnosis` | `TEXT` | `NULL CHECK (char_length(diagnosis) <= 5000)` | `Diagnóstico` (optional) |
| `finalized_at` | `TIMESTAMPTZ` | `NULL` | Timestamp when first transitioned to `'finalized'` |
| `created_by` | `UUID` | `NOT NULL REFERENCES staff_profiles(id)` | Authoring doctor |
| `updated_by` | `UUID` | `NOT NULL REFERENCES staff_profiles(id)` | Last editing doctor |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |

**Table-level checks & indexes:**
- Blood pressure pairing check:
  `CHECK ((systolic_bp IS NULL AND diastolic_bp IS NULL) OR (systolic_bp IS NOT NULL AND diastolic_bp IS NOT NULL AND systolic_bp > diastolic_bp))`
- `CHECK (status = 'draft' OR finalized_at IS NOT NULL)`
- `CREATE INDEX consultations_patient_date_idx ON consultations (patient_id, consultation_date DESC);`
- `CREATE INDEX consultations_status_updated_idx ON consultations (status, updated_at DESC);` (powers dashboard drafts & recent visits).

---

### 3.6 `follow_up_consultations` (`Reconsulta`)
Linked to an existing `consultations` episode for the same patient. Includes `clinical_impression` and `diagnosis` (confirmed in updated `DATA_MODEL.md`), while omitting `chief_complaint`. Paired 1:1 with a `plans` row.

| Column | PostgreSQL Type | Constraints | Spanish Label / Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `patient_id` | `UUID` | `NOT NULL REFERENCES patients(id)` | Verified by trigger to match `consultations.patient_id` |
| `consultation_id` | `UUID` | `NOT NULL REFERENCES consultations(id)` | Parent initial consultation (episode) |
| `status` | `TEXT` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized'))` | |
| `consultation_date` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | `Fecha de la consulta` |
| `systolic_bp` | `SMALLINT` | `NULL CHECK (systolic_bp BETWEEN 30 AND 350)` | Same BP pairing check as `consultations` |
| `diastolic_bp` | `SMALLINT` | `NULL CHECK (diastolic_bp BETWEEN 10 AND 250)` | |
| `cardiac_frequency` | `SMALLINT` | `NULL CHECK (cardiac_frequency BETWEEN 0 AND 350)` | `Frecuencia cardíaca (FC)` |
| `respiratory_frequency` | `SMALLINT` | `NULL CHECK (respiratory_frequency BETWEEN 0 AND 150)` | `Frecuencia respiratoria (FR)` |
| `oxygen_saturation` | `SMALLINT` | `NULL CHECK (oxygen_saturation BETWEEN 0 AND 100)` | `Saturación de oxígeno (SatO2)` |
| `temperature` | `NUMERIC(4,1)` | `NULL CHECK (temperature BETWEEN 10.0 AND 47.0)` | `Temperatura (°C)` |
| `weight` | `NUMERIC(5,2)` | `NULL CHECK (weight BETWEEN 0.20 AND 700.00)` | `Peso (kg)` |
| `height` | `NUMERIC(5,1)` | `NULL CHECK (height BETWEEN 20.0 AND 280.0)` | `Altura (cm)` |
| `subjective_data` | `TEXT` | `NULL CHECK (char_length(subjective_data) <= 15000)` | `Datos subjetivos` |
| `objective_data` | `TEXT` | `NULL CHECK (char_length(objective_data) <= 15000)` | `Datos objetivos` |
| `clinical_impression` | `TEXT` | `NULL CHECK (char_length(clinical_impression) <= 5000)` | `Impresión clínica` |
| `diagnosis` | `TEXT` | `NULL CHECK (char_length(diagnosis) <= 5000)` | `Diagnóstico` (optional) |
| `finalized_at` | `TIMESTAMPTZ` | `NULL` | |
| `created_by` | `UUID` | `NOT NULL REFERENCES staff_profiles(id)` | |
| `updated_by` | `UUID` | `NOT NULL REFERENCES staff_profiles(id)` | |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |

**Table-level checks & indexes:**
- Same blood pressure pairing check (`systolic_bp > diastolic_bp` or both `NULL`).
- `CHECK (status = 'draft' OR finalized_at IS NOT NULL)`
- `CREATE INDEX follow_ups_consultation_date_idx ON follow_up_consultations (consultation_id, consultation_date DESC);`
- `CREATE INDEX follow_ups_patient_date_idx ON follow_up_consultations (patient_id, consultation_date DESC);`

---

### 3.7 `plans` (`Plan`)
Strict 1:1 treatment plan attached exclusively to either one `consultations` row or one `follow_up_consultations` row. Created atomically when its parent consultation/follow-up is created.

| Column | PostgreSQL Type | Constraints | Spanish Label / Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `patient_id` | `UUID` | `NOT NULL REFERENCES patients(id)` | Verified by trigger to match parent consultation's `patient_id` |
| `consultation_id` | `UUID` | `NULL REFERENCES consultations(id) ON DELETE CASCADE` | Cascade applies only when deleting an unfinalized draft |
| `follow_up_consultation_id` | `UUID` | `NULL REFERENCES follow_up_consultations(id) ON DELETE CASCADE` | Cascade applies only when deleting an unfinalized draft |
| `status` | `TEXT` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized'))` | Kept synchronized with parent consultation/follow-up |
| `therapeutic_prescription` | `TEXT` | `NULL CHECK (char_length(therapeutic_prescription) <= 15000)` | `Terapéutico / Receta` |
| `exams_medical_imaging` | `TEXT` | `NULL CHECK (char_length(exams_medical_imaging) <= 15000)` | `Exámenes e imágenes requeridas` |
| `share_token` | `TEXT` | `NULL UNIQUE CHECK (share_token IS NULL OR char_length(share_token) >= 32)` | Cryptographically random URL-safe token (`encode(gen_random_bytes(32), 'base64url')`); `NULL` while draft; generated on finalization; rotated on `Regenerar enlace` |
| `share_token_generated_at` | `TIMESTAMPTZ` | `NULL` | Timestamp of initial generation or last regeneration |
| `plan_date` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | `Fecha del plan` |
| `finalized_at` | `TIMESTAMPTZ` | `NULL` | |
| `created_by` | `UUID` | `NOT NULL REFERENCES staff_profiles(id)` | |
| `updated_by` | `UUID` | `NOT NULL REFERENCES staff_profiles(id)` | |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |

**Table-level checks & indexes:**
- Exclusive arc: `CHECK ((consultation_id IS NOT NULL) <> (follow_up_consultation_id IS NOT NULL))`
- Token invariant: `CHECK (status = 'draft' OR share_token IS NOT NULL)`
- Partial 1:1 unique indexes:
  - `CREATE UNIQUE INDEX plans_consultation_unique_idx ON plans (consultation_id) WHERE consultation_id IS NOT NULL;`
  - `CREATE UNIQUE INDEX plans_follow_up_unique_idx ON plans (follow_up_consultation_id) WHERE follow_up_consultation_id IS NOT NULL;`
- Fast public lookup: `CREATE UNIQUE INDEX plans_share_token_idx ON plans (share_token) WHERE share_token IS NOT NULL;`

---

### 3.8 `record_revisions` (`Historial de cambios`)
Unified, append-only revision history table tracking every modification made to finalized `consultations`, `follow_up_consultations`, and `plans`.

| Column | PostgreSQL Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `entity_type` | `TEXT` | `NOT NULL CHECK (entity_type IN ('consultation', 'follow_up_consultation', 'plan'))` | Identifies which clinical table was edited |
| `entity_id` | `UUID` | `NOT NULL` | Primary key of the modified record |
| `patient_id` | `UUID` | `NOT NULL REFERENCES patients(id)` | Scopes audit records per patient |
| `version_number` | `INTEGER` | `NOT NULL CHECK (version_number >= 1)` | Sequential version counter per `(entity_type, entity_id)` representing the **replaced** version (`1` = original finalized state before edit #1) |
| `previous_snapshot` | `JSONB` | `NOT NULL` | Full JSON object of clinical columns **before** the edit |
| `changed_fields` | `TEXT[]` | `NOT NULL CHECK (cardinality(changed_fields) > 0)` | Exact list of clinical column names that changed in this edit |
| `edit_reason` | `TEXT` | `NULL CHECK (char_length(edit_reason) <= 500)` | Optional doctor-provided `Motivo del cambio` |
| `edited_by` | `UUID` | `NOT NULL REFERENCES staff_profiles(id)` | Doctor who performed the update |
| `edited_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Timestamp of the modification |

**Indexes:**
- `CREATE UNIQUE INDEX record_revisions_entity_version_idx ON record_revisions (entity_type, entity_id, version_number);`
- `CREATE INDEX record_revisions_entity_recent_idx ON record_revisions (entity_type, entity_id, edited_at DESC);`

---

## 4. Database Triggers & Integrity Enforcement

1. **`set_updated_at()` (`BEFORE UPDATE` on all mutable tables):** Automatically updates `NEW.updated_at = now()`.
2. **`prevent_permanent_deletes()` (`BEFORE DELETE`):**
   - Unconditionally blocks `DELETE` on `patients`, `past_medical_history`, `record_revisions`, and `clinic_settings`.
   - Blocks `DELETE` on `consultations`, `follow_up_consultations`, and `plans` whenever `OLD.status = 'finalized'`.
   - Permits `DELETE` only when `OLD.status = 'draft'` (allowing `Descartar borrador`, which cascades cleanly to the paired draft `plan`).
3. **`prevent_unfinalize()` (`BEFORE UPDATE` on `consultations`, `follow_up_consultations`, `plans`):**
   - Rejects any attempt to transition `status` from `'finalized'` back to `'draft'`.
4. **`validate_clinical_relationships()` (`BEFORE INSERT OR UPDATE`):**
   - On `follow_up_consultations`: verifies `NEW.patient_id` matches `consultations.patient_id` for `NEW.consultation_id`, and rejects linking a follow-up to a consultation that belongs to a different patient.
   - On `plans`: verifies `NEW.patient_id` matches the parent `consultation` or `follow_up_consultation`.
5. **`capture_clinical_revision()` (`AFTER UPDATE` on `consultations`, `follow_up_consultations`, `plans`):**
   - Fires **only** when `OLD.status = 'finalized' AND NEW.status = 'finalized'` (draft saves and the initial `draft -> finalized` transition do not create revision entries).
   - Compares only tracked clinical columns (excluding `updated_at`, `updated_by`, and on `plans`, excluding `share_token` / `share_token_generated_at` so regenerating a share link never pollutes clinical revision history).
   - If one or more clinical columns changed:
     - Computes `next_version = COALESCE(MAX(version_number), 0) + 1` for `(entity_type, OLD.id)`.
     - Reads optional `edit_reason` from transaction-local `NULLIF(btrim(current_setting('app.edit_reason', true)), '')`.
     - Inserts a new row into `record_revisions` with `previous_snapshot` (the `OLD` clinical fields), `changed_fields`, `edit_reason`, `edited_by = NEW.updated_by`, and `edited_at = now()`.
6. **`protect_record_revisions()` (`BEFORE UPDATE OR DELETE` on `record_revisions`):**
   - Raises an exception to guarantee the audit log is strictly append-only.
7. **`clear_male_gynecological_history()` (`AFTER UPDATE OF gender` on `patients`):**
   - If a patient's `gender` is corrected from `'Femenino'` to `'Masculino'`, sets `past_medical_history.gynecological_history = NULL` so stale hidden data does not linger.

---

## 5. Row-Level Security (RLS) Policy Matrix

RLS is enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) on **every** table in the `public` schema. Two `SECURITY DEFINER` helper functions (`SET search_path = public`) read the authenticated user's status and role safely:
- `public.is_active_doctor() -> BOOLEAN` (`auth.uid()` matches an `'active'` row in `staff_profiles` with `role = 'doctor'`)
- `public.is_active_sysadmin() -> BOOLEAN` (`auth.uid()` matches an `'active'` row in `staff_profiles` with `role = 'sysadmin'`)

| Table | Active `doctor` | Active `sysadmin` | Pending / Deactivated / Unauthenticated |
| --- | --- | --- | --- |
| `staff_profiles` | `SELECT` all active/clinic doctors (for displaying author/editor names); `UPDATE` own display metadata (`full_name`, `specialty`, `colegiado_number`) only — cannot alter `role` or `status` | `SELECT`, `INSERT`, `UPDATE` all rows (role & status management) | `SELECT` own row only (to determine `/acceso-pendiente` state); zero access for unauthenticated |
| `clinic_settings` | `SELECT`, `UPDATE` | No access | No access |
| `patients` | `SELECT`, `INSERT`, `UPDATE` (no `DELETE`) | **Zero access** | **Zero access** |
| `past_medical_history` | `SELECT`, `INSERT`, `UPDATE` (no `DELETE`) | **Zero access** | **Zero access** |
| `consultations` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` (policy restricts `DELETE` to `status = 'draft'`) | **Zero access** | **Zero access** |
| `follow_up_consultations` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` (policy restricts `DELETE` to `status = 'draft'`) | **Zero access** | **Zero access** |
| `plans` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` (policy restricts `DELETE` to `status = 'draft'`) | **Zero access** | **Zero access** |
| `record_revisions` | `SELECT` only (`INSERT` performed by trigger; no `UPDATE`/`DELETE`) | **Zero access** | **Zero access** |

**Public Patient Plan access (`/plan/[token]`):**
- The `anon` role has **zero direct table access** to `plans`, `patients`, or `clinic_settings`.
- Public lookups execute exclusively via a server-side Route Handler calling a narrow `SECURITY DEFINER` function `get_public_plan_by_token(p_token TEXT)` that checks `plans.status = 'finalized'` and returns only the whitelisted latest-plan fields (clinic header, doctor header, patient full name, patient age at consultation date, `record_number`, consultation date, `therapeutic_prescription`, `exams_medical_imaging`).
