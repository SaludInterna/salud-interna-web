import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireActiveDoctorApi } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { patientSchema } from "@/lib/validation/schemas";
import { apiError, apiOk, zodFieldErrors } from "@/lib/domain/api";

const uuidSchema = z.string().uuid();

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const guard = await requireActiveDoctorApi();
  if (!guard.ok) {
    return guard.response;
  }

  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError("INVALID_ID", "Identificador de paciente no válido.", 400);
  }

  const supabase = await createSupabaseServerClient();

  const [patientRes, historyRes] = await Promise.all([
    supabase.from("patients").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("past_medical_history")
      .select("*")
      .eq("patient_id", id)
      .maybeSingle(),
  ]);

  if (patientRes.error || historyRes.error) {
    return apiError(
      "DATABASE_ERROR",
      "No se pudo cargar el expediente del paciente.",
      500
    );
  }

  if (!patientRes.data) {
    return apiError("NOT_FOUND", "Paciente no encontrado.", 404);
  }

  return apiOk({
    patient: patientRes.data,
    past_medical_history: historyRes.data,
  });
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

  const parsed = patientSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Revise los datos del paciente.",
      400,
      zodFieldErrors(parsed.error)
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: updatedPatient, error } = await supabase
    .from("patients")
    .update({
      given_name: parsed.data.given_name,
      last_name: parsed.data.last_name,
      birth_date: parsed.data.birth_date,
      dpi: parsed.data.dpi,
      gender: parsed.data.gender,
      phone_number: parsed.data.phone_number,
      email: parsed.data.email,
      emergency_contact1_name: parsed.data.emergency_contact1_name,
      emergency_contact1_phone: parsed.data.emergency_contact1_phone,
      emergency_contact2_name: parsed.data.emergency_contact2_name,
      emergency_contact2_phone: parsed.data.emergency_contact2_phone,
      updated_by: guard.auth.userId,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    if (error.code === "23505" && /dpi/i.test(error.message)) {
      return apiError(
        "DUPLICATE_DPI",
        "Ya existe otro paciente registrado con este DPI.",
        409,
        { dpi: ["Ya existe otro paciente registrado con este DPI."] }
      );
    }

    return apiError(
      "UPDATE_FAILED",
      "No se pudieron actualizar los datos del paciente.",
      500
    );
  }

  if (!updatedPatient) {
    return apiError("NOT_FOUND", "Paciente no encontrado.", 404);
  }

  // Re-fetch history so any gender -> Masculino gynecological_history clearing is reflected immediately
  const { data: history } = await supabase
    .from("past_medical_history")
    .select("*")
    .eq("patient_id", id)
    .maybeSingle();

  return apiOk({
    patient: updatedPatient,
    past_medical_history: history,
  });
}
