import type { NextRequest } from "next/server";
import { requireActiveDoctorApi } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { clinicSettingsSchema } from "@/lib/validation/schemas";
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

  const parsed = clinicSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Revise los datos de la clínica.",
      400,
      zodFieldErrors(parsed.error)
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: clinic, error } = await supabase
    .from("clinic_settings")
    .update({
      clinic_name: parsed.data.clinic_name,
      address: parsed.data.address,
      phone_number: parsed.data.phone_number,
      updated_by: guard.auth.userId,
    })
    .eq("id", 1)
    .select("id, clinic_name, address, phone_number, updated_by, updated_at")
    .single();

  if (error || !clinic) {
    return apiError(
      "UPDATE_FAILED",
      "No se pudieron guardar los datos de la clínica.",
      500
    );
  }

  return apiOk({ clinic });
}
