import { requireActiveDoctorPage } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import {
  SettingsClient,
  type ClinicSettingsData,
  type DoctorProfileData,
} from "@/components/settings/SettingsClient";
import { ErrorState } from "@/components/ui/FeedbackStates";

export default async function ConfiguracionPage() {
  const auth = await requireActiveDoctorPage();
  const supabase = await createSupabaseServerClient();

  const { data: clinicRow } = await supabase
    .from("clinic_settings")
    .select("id, clinic_name, address, phone_number, updated_at")
    .eq("id", 1)
    .maybeSingle();

  const displayName = auth.profile?.full_name || auth.email;
  const specialty = auth.profile?.specialty || "Médico";

  const initialClinic: ClinicSettingsData | null = clinicRow ?? null;
  const initialProfile: DoctorProfileData | null = auth.profile
    ? {
        id: auth.profile.id,
        email: auth.profile.email,
        full_name: auth.profile.full_name,
        specialty: auth.profile.specialty,
        colegiado_number: auth.profile.colegiado_number,
        updated_at: auth.profile.updated_at,
      }
    : null;

  return (
    <AuthenticatedShell
      role="doctor"
      userName={displayName}
      userSubtitle={specialty}
    >
      {initialClinic && initialProfile ? (
        <SettingsClient
          initialClinic={initialClinic}
          initialProfile={initialProfile}
        />
      ) : (
        <ErrorState message="No se pudo cargar la configuración de la clínica. Intente recargar la página." />
      )}
    </AuthenticatedShell>
  );
}
