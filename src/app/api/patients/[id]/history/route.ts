import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireActiveDoctorApi } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { pastMedicalHistorySchema } from "@/lib/validation/schemas";
import { apiError, apiOk, zodFieldErrors } from "@/lib/domain/api";

const uuidSchema = z.string().uuid();

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const guard = await requireActiveDoctorApi();
  if (!guard.ok) {
    return guard.response;
  }

  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError("INVALID_ID", "Identificador de paciente no válido.", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(
      "INVALID_JSON",
      "El cuerpo de la solicitud no es válido.",
      400
    );
  }

  const parsed = pastMedicalHistorySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Revise los antecedentes ingresados.",
      400,
      zodFieldErrors(parsed.error)
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: patient, error: patientErr } = await supabase
    .from("patients")
    .select("id, gender")
    .eq("id", id)
    .maybeSingle();

  if (patientErr) {
    return apiError(
      "DATABASE_ERROR",
      "No se pudo verificar el paciente.",
      500
    );
  }

  if (!patient) {
    return apiError("NOT_FOUND", "Paciente no encontrado.", 404);
  }

  const sanitizedGynecological =
    patient.gender === "Masculino" ? null : parsed.data.gynecological_history;

  const { data: updatedHistory, error: updateErr } = await supabase
    .from("past_medical_history")
    .update({
      family_history: parsed.data.family_history,
      medical_history: parsed.data.medical_history,
      surgical_history: parsed.data.surgical_history,
      traumatic_history: parsed.data.traumatic_history,
      gynecological_history: sanitizedGynecological,
      allergies: parsed.data.allergies,
      tobacco_use: parsed.data.tobacco_use,
      alcohol_use: parsed.data.alcohol_use,
      substance_use: parsed.data.substance_use,
      updated_by: guard.auth.userId,
    })
    .eq("patient_id", id)
    .select("*")
    .single();

  if (updateErr || !updatedHistory) {
    return apiError(
      "UPDATE_FAILED",
      "No se pudieron guardar los antecedentes del paciente.",
      500
    );
  }

  return apiOk({ past_medical_history: updatedHistory });
}
