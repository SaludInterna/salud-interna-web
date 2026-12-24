import { describe, expect, it } from "vitest";
import {
  clinicSettingsSchema,
  consultationSchema,
  createPatientWithHistorySchema,
  doctorProfileSchema,
  editReasonSchema,
  followUpConsultationSchema,
  patientSchema,
  planSchema,
  staffInviteSchema,
  staffUpdateSchema,
  vitalsSchema,
} from "@/lib/validation/schemas";
import {
  normalizeNullableEmail,
  normalizeNullableText,
  normalizeOptionalNumber,
} from "@/lib/validation/normalize";

describe("normalization helpers", () => {
  it("converts empty or whitespace-only text to null and trims valid strings", () => {
    expect(normalizeNullableText("   ")).toBeNull();
    expect(normalizeNullableText("")).toBeNull();
    expect(normalizeNullableText(undefined)).toBeNull();
    expect(normalizeNullableText("  Hola mundo  ")).toBe("Hola mundo");
  });

  it("normalizes nullable emails to trimmed lowercase", () => {
    expect(normalizeNullableEmail("  DOC@SaludInterna.GT ")).toBe(
      "doc@saludinterna.gt"
    );
    expect(normalizeNullableEmail("   ")).toBeNull();
  });

  it("normalizes blank numeric strings to null and parses valid numeric strings", () => {
    expect(normalizeOptionalNumber("")).toBeNull();
    expect(normalizeOptionalNumber("   ")).toBeNull();
    expect(normalizeOptionalNumber("36.5")).toBe(36.5);
  });
});

describe("patient & history schemas", () => {
  it("validates 13-digit DPI and allows Sin DPI with null dpi", () => {
    const withDpi = patientSchema.parse({
      given_name: "  María Fernanda ",
      last_name: " López ",
      birth_date: "1988-03-15",
      gender: "Femenino",
      skip_dpi: false,
      dpi: "1234567890101",
      phone_number: "   ",
      email: "  TEST@Example.com ",
    });

    expect(withDpi.given_name).toBe("María Fernanda");
    expect(withDpi.last_name).toBe("López");
    expect(withDpi.dpi).toBe("1234567890101");
    expect(withDpi.phone_number).toBeNull();
    expect(withDpi.email).toBe("test@example.com");

    const withoutDpi = patientSchema.parse({
      given_name: "Carlos",
      last_name: "Méndez",
      birth_date: "2015-06-10",
      gender: "Masculino",
      skip_dpi: true,
      dpi: null,
    });
    expect(withoutDpi.dpi).toBeNull();
  });

  it("rejects missing DPI when skip_dpi is false, invalid DPI format, and invalid birth dates", () => {
    const missing = patientSchema.safeParse({
      given_name: "Ana",
      last_name: "Pérez",
      birth_date: "1990-01-01",
      gender: "Femenino",
      skip_dpi: false,
      dpi: "",
    });
    expect(missing.success).toBe(false);

    const shortDpi = patientSchema.safeParse({
      given_name: "Ana",
      last_name: "Pérez",
      birth_date: "1990-01-01",
      gender: "Femenino",
      skip_dpi: false,
      dpi: "12345",
    });
    expect(shortDpi.success).toBe(false);

    const futureDate = patientSchema.safeParse({
      given_name: "Ana",
      last_name: "Pérez",
      birth_date: "2999-01-01",
      gender: "Femenino",
      skip_dpi: true,
    });
    expect(futureDate.success).toBe(false);

    const invalidCalendarDate = patientSchema.safeParse({
      given_name: "Ana",
      last_name: "Pérez",
      birth_date: "1990-02-30",
      gender: "Femenino",
      skip_dpi: true,
    });
    expect(invalidCalendarDate.success).toBe(false);
  });

  it("forces gynecological_history to null when gender is Masculino", () => {
    const parsed = createPatientWithHistorySchema.parse({
      patient: {
        given_name: "Jorge",
        last_name: "Castillo",
        birth_date: "1980-05-10",
        gender: "Masculino",
        skip_dpi: true,
      },
      history: {
        family_history: "HTA",
        gynecological_history: "No debería guardarse",
      },
    });

    expect(parsed.history.family_history).toBe("HTA");
    expect(parsed.history.gynecological_history).toBeNull();
  });
});

describe("vitals, consultation, follow-up, and plan schemas", () => {
  it("accepts extreme real-world clinical bounds and rejects out-of-range or unpaired BP", () => {
    const validExtreme = vitalsSchema.parse({
      systolic_bp: "310",
      diastolic_bp: "190",
      cardiac_frequency: "0",
      respiratory_frequency: "150",
      oxygen_saturation: "100",
      temperature: "13.7",
      weight: "0.35",
      height: "272.0",
    });
    expect(validExtreme.systolic_bp).toBe(310);
    expect(validExtreme.weight).toBe(0.35);

    // Unpaired BP
    expect(
      vitalsSchema.safeParse({ systolic_bp: 120, diastolic_bp: "" }).success
    ).toBe(false);

    // Systolic <= Diastolic
    expect(
      vitalsSchema.safeParse({ systolic_bp: 80, diastolic_bp: 120 }).success
    ).toBe(false);
    expect(
      vitalsSchema.safeParse({ systolic_bp: 100, diastolic_bp: 100 }).success
    ).toBe(false);

    // SatO2 > 100
    expect(vitalsSchema.safeParse({ oxygen_saturation: 101 }).success).toBe(
      false
    );

    // Temperature decimal precision (max 1 decimal)
    expect(vitalsSchema.safeParse({ temperature: 36.55 }).success).toBe(false);
  });

  it("enforces text length caps on clinical narratives, plans, and edit reasons", () => {
    expect(
      consultationSchema.safeParse({ chief_complaint: "a".repeat(5001) })
        .success
    ).toBe(false);
    expect(
      followUpConsultationSchema.safeParse({
        subjective_data: "a".repeat(15000),
      }).success
    ).toBe(true);
    expect(
      planSchema.safeParse({ therapeutic_prescription: "a".repeat(15001) })
        .success
    ).toBe(false);
    expect(editReasonSchema.safeParse("a".repeat(501)).success).toBe(false);
    expect(editReasonSchema.parse("   ")).toBeNull();
  });

  it("validates settings and staff invite/update schemas", () => {
    expect(
      clinicSettingsSchema.parse({
        clinic_name: "  Salud Interna  ",
        address: "   ",
      })
    ).toEqual({
      clinic_name: "Salud Interna",
      address: null,
      phone_number: null,
    });

    expect(
      doctorProfileSchema.parse({ full_name: "Dr. Acevedo" }).colegiado_number
    ).toBeNull();

    expect(
      staffInviteSchema.parse({
        email: "  Nuevo@Clinic.GT ",
        role: "doctor",
      })
    ).toMatchObject({
      email: "nuevo@clinic.gt",
      temporary_password: null,
    });

    expect(
      staffInviteSchema.safeParse({
        email: "nuevo@clinic.gt",
        role: "doctor",
        temporary_password: "short",
      }).success
    ).toBe(false);

    expect(
      staffInviteSchema.parse({
        email: "nuevo@clinic.gt",
        role: "doctor",
        temporary_password: "TempPassword123!",
      }).temporary_password
    ).toBe("TempPassword123!");

    expect(
      staffUpdateSchema.safeParse({ status: "active", role: null }).success
    ).toBe(false);
  });
});
