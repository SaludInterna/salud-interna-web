import { describe, expect, it } from "vitest";
import { calculateAge, formatAgeSpanish } from "@/lib/domain/age";
import {
  buildWhatsAppPlanUrl,
  normalizeWhatsAppPhone,
} from "@/lib/domain/whatsapp";
import {
  getBlankConsultationSoftRequiredFields,
  getBlankFollowUpSoftRequiredFields,
  getBlankPatientSoftRequiredFields,
} from "@/lib/domain/softRequired";
import { buildRevisionDiff } from "@/lib/domain/revisions";

describe("age calculation and Spanish formatting", () => {
  it("computes exact age before and after birthday in the reference year", () => {
    expect(calculateAge("1988-03-15", "2026-03-14")).toEqual({
      years: 37,
      months: 11,
    });
    expect(calculateAge("1988-03-15", "2026-03-15")).toEqual({
      years: 38,
      months: 0,
    });
    expect(formatAgeSpanish({ years: 38, months: 0 })).toBe("38 años");
    expect(formatAgeSpanish({ years: 1, months: 4 })).toBe("1 año");
  });

  it("formats infants under 1 year in months", () => {
    expect(calculateAge("2026-01-10", "2026-08-15")).toEqual({
      years: 0,
      months: 7,
    });
    expect(formatAgeSpanish({ years: 0, months: 7 })).toBe("7 meses");
    expect(formatAgeSpanish({ years: 0, months: 1 })).toBe("1 mes");
    expect(formatAgeSpanish({ years: 0, months: 0 })).toBe("Menos de 1 mes");
  });
});

describe("WhatsApp link helper", () => {
  it("prepends 502 to 8-digit local numbers and preserves existing country codes", () => {
    expect(normalizeWhatsAppPhone("5555-1234")).toBe("50255551234");
    expect(normalizeWhatsAppPhone("+502 5555 1234")).toBe("50255551234");
    expect(normalizeWhatsAppPhone("+1 (305) 555-0199")).toBe("13055550199");
    expect(normalizeWhatsAppPhone("123")).toBeNull();
    expect(normalizeWhatsAppPhone(null)).toBeNull();
  });

  it("builds a pre-filled Spanish WhatsApp URL with or without a valid phone", () => {
    const urlWithPhone = buildWhatsAppPlanUrl({
      phone: "5555-1234",
      planUrl: "https://saludinterna.app/plan/abc123",
      patientName: "María López",
      clinicName: "Salud Interna",
    });
    expect(urlWithPhone.startsWith("https://wa.me/50255551234?text=")).toBe(
      true
    );
    expect(decodeURIComponent(urlWithPhone)).toContain(
      "https://saludinterna.app/plan/abc123"
    );
    expect(decodeURIComponent(urlWithPhone)).toContain("María López");

    const urlWithoutPhone = buildWhatsAppPlanUrl({
      phone: null,
      planUrl: "https://saludinterna.app/plan/abc123",
    });
    expect(urlWithoutPhone.startsWith("https://wa.me/?text=")).toBe(true);
  });
});

describe("soft-required blank field detection", () => {
  it("excludes Antecedentes ginecológicos for Masculino patients", () => {
    const maleMissing = getBlankPatientSoftRequiredFields(
      { gender: "Masculino" },
      {}
    );
    expect(maleMissing).not.toContain("Antecedentes ginecológicos");
    expect(maleMissing).toContain("Teléfono");
    expect(maleMissing).toContain("Alergias");

    const femaleMissing = getBlankPatientSoftRequiredFields(
      { gender: "Femenino" },
      {}
    );
    expect(femaleMissing).toContain("Antecedentes ginecológicos");
  });

  it("excludes optional fields (temperature, weight, height, diagnosis) from consultation/follow-up warnings", () => {
    const consultMissing = getBlankConsultationSoftRequiredFields(
      {
        systolic_bp: 120,
        diastolic_bp: 80,
        cardiac_frequency: 72,
        respiratory_frequency: 16,
        oxygen_saturation: 98,
        chief_complaint: "Cefalea",
        attitude: "Normal",
        head_and_neck: "Normal",
        thorax: "Normal",
        abdomen: "Normal",
        genitourinary: "Normal",
        extremities: "Normal",
        neurological: "Normal",
        rectal: "Diferido",
        clinical_impression: "Cefalea tensional",
      },
      {
        therapeutic_prescription: "Acetaminofén 500 mg",
        exams_medical_imaging: "Ninguno",
      }
    );
    expect(consultMissing).toEqual([]);

    const followUpMissing = getBlankFollowUpSoftRequiredFields(
      {
        systolic_bp: 120,
        diastolic_bp: 80,
        cardiac_frequency: 70,
        respiratory_frequency: 16,
        oxygen_saturation: 99,
        subjective_data: "Mejoría clínica",
        objective_data: "Sin alteraciones",
        clinical_impression: "Resolución parcial",
      },
      {
        therapeutic_prescription: "",
        exams_medical_imaging: "Control en 1 mes",
      }
    );
    expect(followUpMissing).toEqual(["Terapéutico / Receta"]);
  });
});

describe("revision diff builder", () => {
  it("formats Spanish field labels, units, and empty values cleanly", () => {
    const diff = buildRevisionDiff(
      { systolic_bp: 130, diagnosis: null },
      { systolic_bp: 120, diagnosis: "HTA esencial" },
      ["systolic_bp", "diagnosis"]
    );

    expect(diff).toEqual([
      {
        field: "systolic_bp",
        label: "Presión arterial sistólica",
        before: "130 mmHg",
        after: "120 mmHg",
      },
      {
        field: "diagnosis",
        label: "Diagnóstico",
        before: "Sin dato",
        after: "HTA esencial",
      },
    ]);
  });
});
