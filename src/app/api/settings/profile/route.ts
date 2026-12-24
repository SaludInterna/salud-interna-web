import type { NextRequest } from "next/server";
import { requireActiveDoctorApi } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { doctorProfileSchema } from "@/lib/validation/schemas";
import { apiError, apiOk, zodFieldErrors } from "@/lib/domain/api";

export async function PATCH(request: NextRequest) {
  const guard = await requireActiveDoctorApi();
  if (!guard.ok) {
    return guard.response;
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

  const parsed = doctorProfileSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Revise los datos de su perfil médico.",
      400,
      zodFieldErrors(parsed.error)
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: profile, error } = await supabase
    .from("staff_profiles")
    .update({
      full_name: parsed.data.full_name,
      specialty: parsed.data.specialty,
      colegiado_number: parsed.data.colegiado_number,
    })
    .eq("id", guard.auth.userId)
    .select(
      "id, email, role, status, full_name, specialty, colegiado_number, updated_at"
    )
    .single();

  if (error || !profile) {
    return apiError(
      "UPDATE_FAILED",
      "No se pudo guardar su perfil médico.",
      500
    );
  }

  return apiOk({ profile });
}
