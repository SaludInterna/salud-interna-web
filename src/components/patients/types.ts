import type { Database } from "@/types/database";

export type PatientRow = Database["public"]["Tables"]["patients"]["Row"];
export type PastMedicalHistoryRow =
  Database["public"]["Tables"]["past_medical_history"]["Row"];

export type PatientSummaryItem = Pick<
  PatientRow,
  | "id"
  | "record_number"
  | "given_name"
  | "last_name"
  | "birth_date"
  | "dpi"
  | "gender"
  | "phone_number"
  | "email"
  | "active"
  | "created_at"
  | "updated_at"
>;

export type HistoryFieldKey =
  | "family_history"
  | "medical_history"
  | "surgical_history"
  | "traumatic_history"
  | "gynecological_history"
  | "allergies"
  | "tobacco_use"
  | "alcohol_use"
  | "substance_use";

export const ANTECEDENTES_FIELDS: ReadonlyArray<{
  key: HistoryFieldKey;
  label: string;
  placeholder: string;
  femaleOnly?: boolean;
}> = [
  {
    key: "family_history",
    label: "Antecedentes familiares",
    placeholder: "Ej. HTA (madre), diabetes tipo 2 (padre)",
  },
  {
    key: "medical_history",
    label: "Antecedentes médicos",
    placeholder: "Ej. Hipertensión arterial diagnosticada en 2019",
  },
  {
    key: "surgical_history",
    label: "Antecedentes quirúrgicos",
    placeholder: "Ej. Apendicectomía (2014)",
  },
  {
    key: "traumatic_history",
    label: "Antecedentes traumáticos",
    placeholder: "Ej. Fractura de muñeca izquierda (2018)",
  },
  {
    key: "gynecological_history",
    label: "Antecedentes ginecológicos",
    placeholder: "Ej. Menarquia, gestas, partos, cesáreas, FUM",
    femaleOnly: true,
  },
  {
    key: "allergies",
    label: "Alergias",
    placeholder: "Ej. Penicilina, sulfas, o niega alergias conocidas",
  },
  {
    key: "tobacco_use",
    label: "Consumo de tabaco",
    placeholder: "Ej. Niega, exfumador, o frecuencia actual",
  },
  {
    key: "alcohol_use",
    label: "Consumo de alcohol",
    placeholder: "Ej. Ocasional social o niega",
  },
  {
    key: "substance_use",
    label: "Consumo de sustancias",
    placeholder: "Ej. Niega consumo de otras sustancias",
  },
];
