import { requireActiveDoctorPage } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { PatientsDirectoryClient } from "@/components/patients/PatientsDirectoryClient";
import type { PatientSummaryItem } from "@/components/patients/types";

const PAGE_SIZE = 20;

export default async function PacientesPage() {
  const auth = await requireActiveDoctorPage();
  const supabase = await createSupabaseServerClient();

  const { data, count } = await supabase
    .from("patients")
    .select(
      "id, record_number, given_name, last_name, birth_date, dpi, gender, phone_number, email, active, created_at, updated_at",
      { count: "exact" }
    )
    .eq("active", true)
    .order("updated_at", { ascending: false })
    .range(0, PAGE_SIZE - 1);

  const displayName = auth.profile?.full_name || auth.email;
  const specialty = auth.profile?.specialty || "Médico";

  return (
    <AuthenticatedShell
      role="doctor"
      userName={displayName}
      userSubtitle={specialty}
    >
      <PatientsDirectoryClient
        initialItems={(data ?? []) as PatientSummaryItem[]}
        initialTotal={count ?? 0}
        initialPageSize={PAGE_SIZE}
      />
    </AuthenticatedShell>
  );
}
