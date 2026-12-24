import { requireActiveDoctorApi } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk } from "@/lib/domain/api";

export async function GET() {
  const guard = await requireActiveDoctorApi();
  if (!guard.ok) {
    return guard.response;
  }

  const supabase = await createSupabaseServerClient();

  const [clinicResult, profileResult] = await Promise.all([
    supabase
      .from("clinic_settings")
      .select("id, clinic_name, address, phone_number, updated_by, updated_at")
      .eq("id", 1)
      .single(),
    supabase
      .from("staff_profiles")
      .select(
        "id, email, role, status, full_name, specialty, colegiado_number, updated_at"
      )
      .eq("id", guard.auth.userId)
      .single(),
  ]);

  if (clinicResult.error || !clinicResult.data) {
    return apiError(
      "DATABASE_ERROR",
      "No se pudieron cargar los datos de la clínica.",
      500
    );
  }

  if (profileResult.error || !profileResult.data) {
    return apiError(
      "DATABASE_ERROR",
      "No se pudo cargar tu perfil médico.",
      500
    );
  }

  return apiOk({
    clinic: clinicResult.data,
    profile: profileResult.data,
  });
}
