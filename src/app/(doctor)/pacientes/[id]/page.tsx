import { notFound } from "next/navigation";
import { z } from "zod";
import { requireActiveDoctorPage } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { PatientProfileClient } from "@/components/patients/PatientProfileClient";

const uuidSchema = z.string().uuid();

interface PacienteDetallePageProps {
  params: Promise<{ id: string }>;
}

export default async function PacienteDetallePage({
  params,
}: PacienteDetallePageProps) {
  const auth = await requireActiveDoctorPage();
  const { id } = await params;

  if (!uuidSchema.safeParse(id).success) {
    notFound();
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

  if (!patientRes.data) {
    notFound();
  }

  const displayName = auth.profile?.full_name || auth.email;
  const specialty = auth.profile?.specialty || "Médico";

  return (
    <AuthenticatedShell
      role="doctor"
      userName={displayName}
      userSubtitle={specialty}
    >
      <PatientProfileClient
        initialPatient={patientRes.data}
        initialHistory={historyRes.data}
      />
    </AuthenticatedShell>
  );
}
