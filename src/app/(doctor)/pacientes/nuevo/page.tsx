import { requireActiveDoctorPage } from "@/lib/auth/guards";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { NewPatientFormClient } from "@/components/patients/NewPatientFormClient";

export default async function NuevoPacientePage() {
  const auth = await requireActiveDoctorPage();
  const displayName = auth.profile?.full_name || auth.email;
  const specialty = auth.profile?.specialty || "Médico";

  return (
    <AuthenticatedShell
      role="doctor"
      userName={displayName}
      userSubtitle={specialty}
    >
      <NewPatientFormClient />
    </AuthenticatedShell>
  );
}
