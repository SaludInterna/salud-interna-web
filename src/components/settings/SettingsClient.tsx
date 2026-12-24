"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Building2, FileText, UserRound } from "lucide-react";
import {
  clinicSettingsSchema,
  doctorProfileSchema,
} from "@/lib/validation/schemas";
import { PrescriptionHeader } from "@/components/clinical/PrescriptionHeader";
import { SoftRequiredLabel } from "@/components/ui/SoftRequiredLabel";
import { Toast, type ToastTone } from "@/components/ui/Toast";

export interface ClinicSettingsData {
  id: number;
  clinic_name: string;
  address: string | null;
  phone_number: string | null;
  updated_at: string;
}

export interface DoctorProfileData {
  id: string;
  email: string;
  full_name: string | null;
  specialty: string | null;
  colegiado_number: string | null;
  updated_at: string;
}

interface SettingsClientProps {
  initialClinic: ClinicSettingsData;
  initialProfile: DoctorProfileData;
}

export function SettingsClient({
  initialClinic,
  initialProfile,
}: SettingsClientProps) {
  const router = useRouter();

  // Shared clinic settings form state
  const [clinicName, setClinicName] = useState(initialClinic.clinic_name);
  const [clinicAddress, setClinicAddress] = useState(
    initialClinic.address ?? ""
  );
  const [clinicPhone, setClinicPhone] = useState(
    initialClinic.phone_number ?? ""
  );
  const [clinicErrors, setClinicErrors] = useState<Record<string, string[]>>(
    {}
  );
  const [clinicToast, setClinicToast] = useState<{
    message: string;
    tone: ToastTone;
  } | null>(null);
  const [clinicSubmitting, setClinicSubmitting] = useState(false);

  // Personal doctor profile form state
  const [fullName, setFullName] = useState(initialProfile.full_name ?? "");
  const [specialty, setSpecialty] = useState(initialProfile.specialty ?? "");
  const [colegiadoNumber, setColegiadoNumber] = useState(
    initialProfile.colegiado_number ?? ""
  );
  const [profileErrors, setProfileErrors] = useState<Record<string, string[]>>(
    {}
  );
  const [profileToast, setProfileToast] = useState<{
    message: string;
    tone: ToastTone;
  } | null>(null);
  const [profileSubmitting, setProfileSubmitting] = useState(false);

  async function handleClinicSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setClinicErrors({});
    setClinicToast(null);

    const parsed = clinicSettingsSchema.safeParse({
      clinic_name: clinicName,
      address: clinicAddress,
      phone_number: clinicPhone,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "_form");
        nextErrors[key] = [...(nextErrors[key] ?? []), issue.message];
      }
      setClinicErrors(nextErrors);
      return;
    }

    setClinicSubmitting(true);
    try {
      const response = await fetch("/api/settings/clinic", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as {
        data?: { clinic: ClinicSettingsData };
        error?: { message: string; fieldErrors?: Record<string, string[]> };
      };

      if (!response.ok || !payload.data?.clinic) {
        if (payload.error?.fieldErrors) {
          setClinicErrors(payload.error.fieldErrors);
        }
        setClinicToast({
          message:
            payload.error?.message ??
            "No se pudieron guardar los datos de la clínica.",
          tone: "error",
        });
        return;
      }

      setClinicName(payload.data.clinic.clinic_name);
      setClinicAddress(payload.data.clinic.address ?? "");
      setClinicPhone(payload.data.clinic.phone_number ?? "");
      setClinicToast({
        message: "Datos de la clínica guardados correctamente.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setClinicToast({
        message: "Error de conexión al guardar los datos de la clínica.",
        tone: "error",
      });
    } finally {
      setClinicSubmitting(false);
    }
  }

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileErrors({});
    setProfileToast(null);

    const parsed = doctorProfileSchema.safeParse({
      full_name: fullName,
      specialty,
      colegiado_number: colegiadoNumber,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "_form");
        nextErrors[key] = [...(nextErrors[key] ?? []), issue.message];
      }
      setProfileErrors(nextErrors);
      return;
    }

    setProfileSubmitting(true);
    try {
      const response = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as {
        data?: { profile: DoctorProfileData };
        error?: { message: string; fieldErrors?: Record<string, string[]> };
      };

      if (!response.ok || !payload.data?.profile) {
        if (payload.error?.fieldErrors) {
          setProfileErrors(payload.error.fieldErrors);
        }
        setProfileToast({
          message:
            payload.error?.message ?? "No se pudo guardar su perfil médico.",
          tone: "error",
        });
        return;
      }

      setFullName(payload.data.profile.full_name ?? "");
      setSpecialty(payload.data.profile.specialty ?? "");
      setColegiadoNumber(payload.data.profile.colegiado_number ?? "");
      setProfileToast({
        message: "Perfil médico guardado correctamente.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setProfileToast({
        message: "Error de conexión al guardar su perfil médico.",
        tone: "error",
      });
    } finally {
      setProfileSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Configuración
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Administra los datos compartidos de la clínica y tu perfil médico para
          recetas y órdenes de exámenes.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Shared Clinic Settings Card */}
          <section className="rounded-xl border border-border-subtle bg-surface p-6">
            <div className="flex items-center gap-2.5">
              <Building2
                className="h-5 w-5 text-brand-primary"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Datos de la clínica
                </h2>
                <p className="text-xs text-ink-muted">
                  Información compartida visible en todos los planes impresos y
                  enlaces para pacientes.
                </p>
              </div>
            </div>

            {clinicToast && (
              <div className="mt-4">
                <Toast
                  message={clinicToast.message}
                  tone={clinicToast.tone}
                  onDismiss={() => setClinicToast(null)}
                />
              </div>
            )}

            <form
              onSubmit={handleClinicSubmit}
              className="mt-5 space-y-4"
              noValidate
            >
              <div>
                <SoftRequiredLabel htmlFor="clinic-name" requirement="hard">
                  Nombre de la clínica
                </SoftRequiredLabel>
                <input
                  id="clinic-name"
                  name="clinic_name"
                  type="text"
                  maxLength={150}
                  value={clinicName}
                  onChange={(event) => setClinicName(event.target.value)}
                  disabled={clinicSubmitting}
                  placeholder="Salud Interna"
                  aria-invalid={Boolean(clinicErrors.clinic_name)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:opacity-60"
                />
                {clinicErrors.clinic_name && (
                  <p className="mt-1 text-xs text-feedback-danger">
                    {clinicErrors.clinic_name[0]}
                  </p>
                )}
              </div>

              <div>
                <SoftRequiredLabel
                  htmlFor="clinic-address"
                  requirement="optional"
                >
                  Dirección
                </SoftRequiredLabel>
                <input
                  id="clinic-address"
                  name="address"
                  type="text"
                  maxLength={300}
                  value={clinicAddress}
                  onChange={(event) => setClinicAddress(event.target.value)}
                  disabled={clinicSubmitting}
                  placeholder="6a Avenida 10-20 Zona 10, Edificio Médico"
                  aria-invalid={Boolean(clinicErrors.address)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:opacity-60"
                />
                {clinicErrors.address && (
                  <p className="mt-1 text-xs text-feedback-danger">
                    {clinicErrors.address[0]}
                  </p>
                )}
              </div>

              <div>
                <SoftRequiredLabel
                  htmlFor="clinic-phone"
                  requirement="optional"
                >
                  Teléfono
                </SoftRequiredLabel>
                <input
                  id="clinic-phone"
                  name="phone_number"
                  type="tel"
                  maxLength={25}
                  value={clinicPhone}
                  onChange={(event) => setClinicPhone(event.target.value)}
                  disabled={clinicSubmitting}
                  placeholder="2334-5678"
                  aria-invalid={Boolean(clinicErrors.phone_number)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:opacity-60"
                />
                {clinicErrors.phone_number && (
                  <p className="mt-1 text-xs text-feedback-danger">
                    {clinicErrors.phone_number[0]}
                  </p>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={clinicSubmitting}
                  className="min-h-[44px] rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {clinicSubmitting
                    ? "Guardando..."
                    : "Guardar datos de la clínica"}
                </button>
              </div>
            </form>
          </section>

          {/* Personal Doctor Profile Card */}
          <section className="rounded-xl border border-border-subtle bg-surface p-6">
            <div className="flex items-center gap-2.5">
              <UserRound
                className="h-5 w-5 text-brand-primary"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Mi perfil médico
                </h2>
                <p className="text-xs text-ink-muted">
                  Datos personales que aparecerán en tus recetas y órdenes de
                  exámenes ({initialProfile.email}).
                </p>
              </div>
            </div>

            {profileToast && (
              <div className="mt-4">
                <Toast
                  message={profileToast.message}
                  tone={profileToast.tone}
                  onDismiss={() => setProfileToast(null)}
                />
              </div>
            )}

            <form
              onSubmit={handleProfileSubmit}
              className="mt-5 space-y-4"
              noValidate
            >
              <div>
                <SoftRequiredLabel
                  htmlFor="doctor-full-name"
                  requirement="optional"
                >
                  Nombre completo
                </SoftRequiredLabel>
                <input
                  id="doctor-full-name"
                  name="full_name"
                  type="text"
                  maxLength={150}
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  disabled={profileSubmitting}
                  placeholder="Dr. Adolfo Acevedo"
                  aria-invalid={Boolean(profileErrors.full_name)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:opacity-60"
                />
                {profileErrors.full_name && (
                  <p className="mt-1 text-xs text-feedback-danger">
                    {profileErrors.full_name[0]}
                  </p>
                )}
              </div>

              <div>
                <SoftRequiredLabel
                  htmlFor="doctor-specialty"
                  requirement="optional"
                >
                  Especialidad
                </SoftRequiredLabel>
                <input
                  id="doctor-specialty"
                  name="specialty"
                  type="text"
                  maxLength={150}
                  value={specialty}
                  onChange={(event) => setSpecialty(event.target.value)}
                  disabled={profileSubmitting}
                  placeholder="Medicina Interna"
                  aria-invalid={Boolean(profileErrors.specialty)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:opacity-60"
                />
                {profileErrors.specialty && (
                  <p className="mt-1 text-xs text-feedback-danger">
                    {profileErrors.specialty[0]}
                  </p>
                )}
              </div>

              <div>
                <SoftRequiredLabel
                  htmlFor="doctor-colegiado"
                  requirement="optional"
                >
                  Número de colegiado
                </SoftRequiredLabel>
                <input
                  id="doctor-colegiado"
                  name="colegiado_number"
                  type="text"
                  maxLength={50}
                  value={colegiadoNumber}
                  onChange={(event) => setColegiadoNumber(event.target.value)}
                  disabled={profileSubmitting}
                  placeholder="12345"
                  aria-invalid={Boolean(profileErrors.colegiado_number)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:opacity-60"
                />
                {profileErrors.colegiado_number && (
                  <p className="mt-1 text-xs text-feedback-danger">
                    {profileErrors.colegiado_number[0]}
                  </p>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={profileSubmitting}
                  className="min-h-[44px] rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {profileSubmitting
                    ? "Guardando..."
                    : "Guardar perfil médico"}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Live Prescription Header Preview */}
        <aside className="lg:col-span-5">
          <div className="rounded-xl border border-border-subtle bg-surface p-6 lg:sticky lg:top-24">
            <div className="flex items-center gap-2">
              <FileText
                className="h-4 w-4 text-brand-primary"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold text-ink">
                Vista previa del encabezado de receta
              </h2>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Así aparecerá el encabezado al imprimir o compartir un plan con el
              paciente.
            </p>

            <div
              data-testid="prescription-header-preview"
              className="mt-4 rounded-lg border border-border-subtle bg-white p-5"
            >
              <PrescriptionHeader
                clinicName={clinicName}
                clinicAddress={clinicAddress}
                clinicPhone={clinicPhone}
                doctorName={fullName}
                doctorSpecialty={specialty}
                doctorColegiado={colegiadoNumber}
              />

              <div className="mt-4 space-y-2 text-xs text-ink-muted">
                <div className="flex justify-between gap-2">
                  <span>Paciente: María Fernanda López</span>
                  <span>38 años</span>
                </div>
                <div className="mt-3 border-t border-dashed border-border-subtle pt-3">
                  <p className="font-medium text-ink">Terapéutico / Receta</p>
                  <p className="mt-1 leading-5">
                    Losartán 50 mg vía oral cada 12 horas.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
