import { z } from "zod";
import {
  normalizeNullableEmail,
  normalizeNullableText,
  normalizeOptionalNumber,
  normalizeRequiredText,
} from "./normalize";

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const DPI_REGEX = /^[0-9]{13}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function todayInGuatemalaIsoDate(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

function nullableText(maxLength: number, fieldLabel: string) {
  return z.preprocess(
    (val) =>
      typeof val === "string" || val === null || val === undefined
        ? normalizeNullableText(val)
        : val,
    z
      .string()
      .max(maxLength, `${fieldLabel} no puede exceder ${maxLength} caracteres.`)
      .nullable()
  );
}

function nullableInt(min: number, max: number, fieldLabel: string) {
  return z.preprocess(
    (val) =>
      typeof val === "string" ||
      typeof val === "number" ||
      val === null ||
      val === undefined
        ? normalizeOptionalNumber(val)
        : val,
    z
      .number({ message: `${fieldLabel} debe ser un número entero.` })
      .int(`${fieldLabel} debe ser un número entero.`)
      .min(min, `${fieldLabel} debe estar entre ${min} y ${max}.`)
      .max(max, `${fieldLabel} debe estar entre ${min} y ${max}.`)
      .nullable()
  );
}

function nullableDecimal(
  min: number,
  max: number,
  maxDecimals: number,
  fieldLabel: string
) {
  const factor = 10 ** maxDecimals;
  return z.preprocess(
    (val) =>
      typeof val === "string" ||
      typeof val === "number" ||
      val === null ||
      val === undefined
        ? normalizeOptionalNumber(val)
        : val,
    z
      .number({ message: `${fieldLabel} debe ser un valor numérico válido.` })
      .min(min, `${fieldLabel} debe estar entre ${min} y ${max}.`)
      .max(max, `${fieldLabel} debe estar entre ${min} y ${max}.`)
      .refine(
        (num) => Math.abs(num * factor - Math.round(num * factor)) < 1e-6,
        `${fieldLabel} admite máximo ${maxDecimals} decimal${maxDecimals === 1 ? "" : "es"}.`
      )
      .nullable()
  );
}

export const genderSchema = z.enum(["Femenino", "Masculino"], {
  message: "Seleccione un género válido (Femenino o Masculino).",
});

export const staffRoleSchema = z.enum(["doctor", "sysadmin"], {
  message: "Seleccione un rol válido.",
});

export const staffStatusSchema = z.enum(["pending", "active", "deactivated"], {
  message: "Seleccione un estado válido.",
});

export const birthDateSchema = z
  .string({ message: "La fecha de nacimiento es obligatoria." })
  .regex(ISO_DATE_REGEX, "Ingrese una fecha de nacimiento válida (AAAA-MM-DD).")
  .refine((val) => {
    const [year, month, day] = val.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }, "La fecha de nacimiento no es válida.")
  .refine(
    (val) => val >= "1900-01-01",
    "La fecha de nacimiento debe ser igual o posterior a 1900-01-01."
  )
  .refine(
    (val) => val <= todayInGuatemalaIsoDate(),
    "La fecha de nacimiento no puede ser una fecha futura."
  );

export const nullableEmailSchema = z.preprocess(
  (val) =>
    typeof val === "string" || val === null || val === undefined
      ? normalizeNullableEmail(val)
      : val,
  z
    .string()
    .max(254, "El correo electrónico no puede exceder 254 caracteres.")
    .regex(EMAIL_REGEX, "Ingrese un correo electrónico válido.")
    .nullable()
);

export const nullableDpiSchema = z.preprocess(
  (val) =>
    typeof val === "string" || val === null || val === undefined
      ? normalizeNullableText(val)
      : val,
  z
    .string()
    .regex(DPI_REGEX, "El DPI debe contener exactamente 13 dígitos numéricos.")
    .nullable()
);

const patientBaseFields = {
  given_name: z.preprocess(
    (val) => (typeof val === "string" ? normalizeRequiredText(val) : val),
    z
      .string({ message: "Los nombres son obligatorios." })
      .min(1, "Los nombres son obligatorios.")
      .max(150, "Los nombres no pueden exceder 150 caracteres.")
  ),
  last_name: z.preprocess(
    (val) => (typeof val === "string" ? normalizeRequiredText(val) : val),
    z
      .string({ message: "Los apellidos son obligatorios." })
      .min(1, "Los apellidos son obligatorios.")
      .max(150, "Los apellidos no pueden exceder 150 caracteres.")
  ),
  birth_date: birthDateSchema,
  gender: genderSchema,
  skip_dpi: z.boolean().default(false),
  dpi: nullableDpiSchema.optional().default(null),
  phone_number: nullableText(25, "El teléfono").optional().default(null),
  email: nullableEmailSchema.optional().default(null),
  emergency_contact1_name: nullableText(150, "El nombre de contacto 1")
    .optional()
    .default(null),
  emergency_contact1_phone: nullableText(25, "El teléfono de contacto 1")
    .optional()
    .default(null),
  emergency_contact2_name: nullableText(150, "El nombre de contacto 2")
    .optional()
    .default(null),
  emergency_contact2_phone: nullableText(25, "El teléfono de contacto 2")
    .optional()
    .default(null),
};

export const patientSchema = z
  .object(patientBaseFields)
  .superRefine((data, ctx) => {
    if (!data.skip_dpi && !data.dpi) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dpi"],
        message: "Ingrese un DPI de 13 dígitos o marque la opción Sin DPI.",
      });
    }
  })
  .transform((data) => ({
    ...data,
    dpi: data.skip_dpi ? null : data.dpi,
  }));

export const pastMedicalHistorySchema = z.object({
  family_history: nullableText(5000, "Antecedentes familiares")
    .optional()
    .default(null),
  medical_history: nullableText(5000, "Antecedentes médicos")
    .optional()
    .default(null),
  surgical_history: nullableText(5000, "Antecedentes quirúrgicos")
    .optional()
    .default(null),
  traumatic_history: nullableText(5000, "Antecedentes traumáticos")
    .optional()
    .default(null),
  gynecological_history: nullableText(5000, "Antecedentes ginecológicos")
    .optional()
    .default(null),
  allergies: nullableText(5000, "Alergias").optional().default(null),
  tobacco_use: nullableText(5000, "Consumo de tabaco").optional().default(null),
  alcohol_use: nullableText(5000, "Consumo de alcohol")
    .optional()
    .default(null),
  substance_use: nullableText(5000, "Consumo de sustancias")
    .optional()
    .default(null),
});

export const createPatientWithHistorySchema = z
  .object({
    patient: patientSchema,
    history: pastMedicalHistorySchema.default({
      family_history: null,
      medical_history: null,
      surgical_history: null,
      traumatic_history: null,
      gynecological_history: null,
      allergies: null,
      tobacco_use: null,
      alcohol_use: null,
      substance_use: null,
    }),
  })
  .transform((payload) => ({
    patient: payload.patient,
    history: {
      ...payload.history,
      gynecological_history:
        payload.patient.gender === "Masculino"
          ? null
          : payload.history.gynecological_history,
    },
  }));

const vitalsShape = {
  systolic_bp: nullableInt(30, 350, "La presión sistólica")
    .optional()
    .default(null),
  diastolic_bp: nullableInt(10, 250, "La presión diastólica")
    .optional()
    .default(null),
  cardiac_frequency: nullableInt(0, 350, "La frecuencia cardíaca")
    .optional()
    .default(null),
  respiratory_frequency: nullableInt(0, 150, "La frecuencia respiratoria")
    .optional()
    .default(null),
  oxygen_saturation: nullableInt(0, 100, "La saturación de oxígeno")
    .optional()
    .default(null),
  temperature: nullableDecimal(10.0, 47.0, 1, "La temperatura")
    .optional()
    .default(null),
  weight: nullableDecimal(0.2, 700.0, 2, "El peso").optional().default(null),
  height: nullableDecimal(20.0, 280.0, 1, "La altura").optional().default(null),
};

function validateBloodPressurePairing(
  data: { systolic_bp: number | null; diastolic_bp: number | null },
  ctx: z.RefinementCtx
) {
  const hasSystolic = data.systolic_bp !== null;
  const hasDiastolic = data.diastolic_bp !== null;

  if (hasSystolic !== hasDiastolic) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [hasSystolic ? "diastolic_bp" : "systolic_bp"],
      message: "Ingrese tanto la presión sistólica como la diastólica.",
    });
    return;
  }

  if (
    hasSystolic &&
    hasDiastolic &&
    (data.systolic_bp as number) <= (data.diastolic_bp as number)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["systolic_bp"],
      message: "La presión sistólica debe ser mayor que la diastólica.",
    });
  }
}

export const vitalsSchema = z
  .object(vitalsShape)
  .superRefine(validateBloodPressurePairing);

export const consultationSchema = z
  .object({
    consultation_date: z.string().datetime({ offset: true }).optional(),
    ...vitalsShape,
    attitude: nullableText(5000, "Actitud").optional().default(null),
    head_and_neck: nullableText(5000, "Cabeza y cuello")
      .optional()
      .default(null),
    thorax: nullableText(5000, "Tórax").optional().default(null),
    abdomen: nullableText(5000, "Abdomen").optional().default(null),
    genitourinary: nullableText(5000, "Genitourinario")
      .optional()
      .default(null),
    extremities: nullableText(5000, "Extremidades").optional().default(null),
    neurological: nullableText(5000, "Neurológico").optional().default(null),
    rectal: nullableText(5000, "Rectal").optional().default(null),
    chief_complaint: nullableText(5000, "Motivo de consulta")
      .optional()
      .default(null),
    clinical_impression: nullableText(5000, "Impresión clínica")
      .optional()
      .default(null),
    diagnosis: nullableText(5000, "Diagnóstico").optional().default(null),
  })
  .superRefine(validateBloodPressurePairing);

export const followUpConsultationSchema = z
  .object({
    consultation_date: z.string().datetime({ offset: true }).optional(),
    ...vitalsShape,
    subjective_data: nullableText(15000, "Datos subjetivos")
      .optional()
      .default(null),
    objective_data: nullableText(15000, "Datos objetivos")
      .optional()
      .default(null),
    clinical_impression: nullableText(5000, "Impresión clínica")
      .optional()
      .default(null),
    diagnosis: nullableText(5000, "Diagnóstico").optional().default(null),
  })
  .superRefine(validateBloodPressurePairing);

export const planSchema = z.object({
  plan_date: z.string().datetime({ offset: true }).optional(),
  therapeutic_prescription: nullableText(15000, "Terapéutico / Receta")
    .optional()
    .default(null),
  exams_medical_imaging: nullableText(15000, "Exámenes e imágenes requeridas")
    .optional()
    .default(null),
});

export const editReasonSchema = nullableText(500, "El motivo del cambio")
  .optional()
  .default(null);

export const clinicSettingsSchema = z.object({
  clinic_name: z.preprocess(
    (val) => (typeof val === "string" ? normalizeRequiredText(val) : val),
    z
      .string({ message: "El nombre de la clínica es obligatorio." })
      .min(1, "El nombre de la clínica es obligatorio.")
      .max(150, "El nombre de la clínica no puede exceder 150 caracteres.")
  ),
  address: nullableText(300, "La dirección").optional().default(null),
  phone_number: nullableText(25, "El teléfono").optional().default(null),
});

export const doctorProfileSchema = z.object({
  full_name: nullableText(150, "El nombre completo").optional().default(null),
  specialty: nullableText(150, "La especialidad").optional().default(null),
  colegiado_number: nullableText(50, "El número de colegiado")
    .optional()
    .default(null),
});

export const staffInviteSchema = z.object({
  email: z.preprocess(
    (val) => (typeof val === "string" ? val.trim().toLowerCase() : val),
    z
      .string({ message: "El correo electrónico es obligatorio." })
      .min(1, "El correo electrónico es obligatorio.")
      .max(254, "El correo electrónico no puede exceder 254 caracteres.")
      .regex(EMAIL_REGEX, "Ingrese un correo electrónico válido.")
  ),
  role: staffRoleSchema,
  full_name: nullableText(150, "El nombre completo").optional().default(null),
  temporary_password: z
    .preprocess(
      (val) =>
        typeof val === "string" && val.trim().length === 0 ? null : val,
      z
        .string()
        .min(8, "La contraseña temporal debe tener al menos 8 caracteres.")
        .max(72, "La contraseña temporal no puede exceder 72 caracteres.")
        .nullable()
    )
    .optional()
    .default(null),
});

export const staffUpdateSchema = z
  .object({
    role: staffRoleSchema.nullable().optional(),
    status: staffStatusSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === "active" && data.role === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["role"],
        message: "Un usuario activo debe tener un rol asignado.",
      });
    }
  });

export type PatientInput = z.input<typeof patientSchema>;
export type PatientOutput = z.output<typeof patientSchema>;
export type PastMedicalHistoryOutput = z.output<typeof pastMedicalHistorySchema>;
export type ConsultationOutput = z.output<typeof consultationSchema>;
export type FollowUpConsultationOutput = z.output<
  typeof followUpConsultationSchema
>;
export type PlanOutput = z.output<typeof planSchema>;
export type ClinicSettingsOutput = z.output<typeof clinicSettingsSchema>;
export type DoctorProfileOutput = z.output<typeof doctorProfileSchema>;
