function isBlank(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }
  if (typeof value === "string") {
    return value.trim().length === 0;
  }
  return false;
}

interface FieldCheck {
  key: string;
  label: string;
}

const PATIENT_CONTACT_SOFT_REQUIRED: FieldCheck[] = [
  { key: "phone_number", label: "Teléfono" },
  { key: "email", label: "Correo electrónico" },
  {
    key: "emergency_contact1_name",
    label: "Nombre de contacto de emergencia 1",
  },
  {
    key: "emergency_contact1_phone",
    label: "Teléfono de contacto de emergencia 1",
  },
];

const HISTORY_SOFT_REQUIRED: FieldCheck[] = [
  { key: "family_history", label: "Antecedentes familiares" },
  { key: "medical_history", label: "Antecedentes médicos" },
  { key: "surgical_history", label: "Antecedentes quirúrgicos" },
  { key: "traumatic_history", label: "Antecedentes traumáticos" },
  { key: "gynecological_history", label: "Antecedentes ginecológicos" },
  { key: "allergies", label: "Alergias" },
  { key: "tobacco_use", label: "Consumo de tabaco" },
  { key: "alcohol_use", label: "Consumo de alcohol" },
  { key: "substance_use", label: "Consumo de sustancias" },
];

const CORE_VITALS_SOFT_REQUIRED: FieldCheck[] = [
  { key: "cardiac_frequency", label: "Frecuencia cardíaca" },
  { key: "respiratory_frequency", label: "Frecuencia respiratoria" },
  { key: "oxygen_saturation", label: "Saturación de oxígeno" },
];

const CONSULTATION_SOFT_REQUIRED: FieldCheck[] = [
  { key: "chief_complaint", label: "Motivo de consulta" },
  { key: "attitude", label: "Actitud" },
  { key: "head_and_neck", label: "Cabeza y cuello" },
  { key: "thorax", label: "Tórax" },
  { key: "abdomen", label: "Abdomen" },
  { key: "genitourinary", label: "Genitourinario" },
  { key: "extremities", label: "Extremidades" },
  { key: "neurological", label: "Neurológico" },
  { key: "rectal", label: "Rectal" },
  { key: "clinical_impression", label: "Impresión clínica" },
];

const FOLLOW_UP_SOFT_REQUIRED: FieldCheck[] = [
  { key: "subjective_data", label: "Datos subjetivos" },
  { key: "objective_data", label: "Datos objetivos" },
  { key: "clinical_impression", label: "Impresión clínica" },
];

const PLAN_SOFT_REQUIRED: FieldCheck[] = [
  { key: "therapeutic_prescription", label: "Terapéutico / Receta" },
  { key: "exams_medical_imaging", label: "Exámenes e imágenes requeridas" },
];

function collectBlankVitals(record: Record<string, unknown>): string[] {
  const missing: string[] = [];
  if (isBlank(record.systolic_bp) || isBlank(record.diastolic_bp)) {
    missing.push("Presión arterial");
  }
  for (const field of CORE_VITALS_SOFT_REQUIRED) {
    if (isBlank(record[field.key])) {
      missing.push(field.label);
    }
  }
  return missing;
}

export function getBlankPatientSoftRequiredFields(
  patient: Record<string, unknown>,
  history?: Record<string, unknown>
): string[] {
  const missing: string[] = [];

  for (const field of PATIENT_CONTACT_SOFT_REQUIRED) {
    if (isBlank(patient[field.key])) {
      missing.push(field.label);
    }
  }

  if (history) {
    const isMale = patient.gender === "Masculino";
    for (const field of HISTORY_SOFT_REQUIRED) {
      if (isMale && field.key === "gynecological_history") {
        continue;
      }
      if (isBlank(history[field.key])) {
        missing.push(field.label);
      }
    }
  }

  return missing;
}

export function getBlankHistorySoftRequiredFields(
  history: Record<string, unknown>,
  gender: "Femenino" | "Masculino"
): string[] {
  const missing: string[] = [];
  for (const field of HISTORY_SOFT_REQUIRED) {
    if (gender === "Masculino" && field.key === "gynecological_history") {
      continue;
    }
    if (isBlank(history[field.key])) {
      missing.push(field.label);
    }
  }
  return missing;
}

export function getBlankPlanSoftRequiredFields(
  plan: Record<string, unknown>
): string[] {
  return PLAN_SOFT_REQUIRED.filter((f) => isBlank(plan[f.key])).map(
    (f) => f.label
  );
}

export function getBlankConsultationSoftRequiredFields(
  consultation: Record<string, unknown>,
  plan?: Record<string, unknown>
): string[] {
  const missing = collectBlankVitals(consultation);

  for (const field of CONSULTATION_SOFT_REQUIRED) {
    if (isBlank(consultation[field.key])) {
      missing.push(field.label);
    }
  }

  if (plan) {
    missing.push(...getBlankPlanSoftRequiredFields(plan));
  }

  return missing;
}

export function getBlankFollowUpSoftRequiredFields(
  followUp: Record<string, unknown>,
  plan?: Record<string, unknown>
): string[] {
  const missing = collectBlankVitals(followUp);

  for (const field of FOLLOW_UP_SOFT_REQUIRED) {
    if (isBlank(followUp[field.key])) {
      missing.push(field.label);
    }
  }

  if (plan) {
    missing.push(...getBlankPlanSoftRequiredFields(plan));
  }

  return missing;
}
