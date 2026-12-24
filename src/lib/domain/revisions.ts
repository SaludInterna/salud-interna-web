export const CLINICAL_FIELD_LABELS: Record<string, string> = {
  consultation_date: "Fecha de la consulta",
  plan_date: "Fecha del plan",
  systolic_bp: "Presión arterial sistólica",
  diastolic_bp: "Presión arterial diastólica",
  cardiac_frequency: "Frecuencia cardíaca",
  respiratory_frequency: "Frecuencia respiratoria",
  oxygen_saturation: "Saturación de oxígeno",
  temperature: "Temperatura",
  weight: "Peso",
  height: "Altura",
  attitude: "Actitud",
  head_and_neck: "Cabeza y cuello",
  thorax: "Tórax",
  abdomen: "Abdomen",
  genitourinary: "Genitourinario",
  extremities: "Extremidades",
  neurological: "Neurológico",
  rectal: "Rectal",
  chief_complaint: "Motivo de consulta",
  subjective_data: "Datos subjetivos",
  objective_data: "Datos objetivos",
  clinical_impression: "Impresión clínica",
  diagnosis: "Diagnóstico",
  therapeutic_prescription: "Terapéutico / Receta",
  exams_medical_imaging: "Exámenes e imágenes requeridas",
};

const FIELD_UNITS: Record<string, string> = {
  systolic_bp: "mmHg",
  diastolic_bp: "mmHg",
  cardiac_frequency: "lpm",
  respiratory_frequency: "rpm",
  oxygen_saturation: "%",
  temperature: "°C",
  weight: "kg",
  height: "cm",
};

export interface RevisionDiffEntry {
  field: string;
  label: string;
  before: string;
  after: string;
}

export function formatClinicalFieldValue(
  field: string,
  value: unknown
): string {
  if (value === null || value === undefined || value === "") {
    return "Sin dato";
  }
  const unit = FIELD_UNITS[field];
  return unit ? `${String(value)} ${unit}` : String(value);
}

/**
 * Builds an ordered list of changed clinical fields between `previousSnapshot`
 * and `nextSnapshot` for the doctor's `Historial de cambios` diff viewer.
 */
export function buildRevisionDiff(
  previousSnapshot: Record<string, unknown>,
  nextSnapshot: Record<string, unknown>,
  changedFields: string[]
): RevisionDiffEntry[] {
  return changedFields.map((field) => ({
    field,
    label: CLINICAL_FIELD_LABELS[field] ?? field,
    before: formatClinicalFieldValue(field, previousSnapshot[field]),
    after: formatClinicalFieldValue(field, nextSnapshot[field]),
  }));
}
