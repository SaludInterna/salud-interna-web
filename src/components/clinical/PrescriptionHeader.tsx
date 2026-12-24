interface PrescriptionHeaderProps {
  clinicName?: string | null;
  clinicAddress?: string | null;
  clinicPhone?: string | null;
  doctorName?: string | null;
  doctorSpecialty?: string | null;
  doctorColegiado?: string | null;
}

/**
 * Reusable printed and public-plan header displaying clinic branding and doctor credentials.
 * Used as a live preview in Configuración (Phase 3) and on public/printed plans (Phase 7).
 */
export function PrescriptionHeader({
  clinicName,
  clinicAddress,
  clinicPhone,
  doctorName,
  doctorSpecialty,
  doctorColegiado,
}: PrescriptionHeaderProps) {
  const resolvedClinicName = clinicName?.trim() || "Salud Interna";
  const resolvedAddress = clinicAddress?.trim() || null;
  const resolvedPhone = clinicPhone?.trim() || null;
  const resolvedDoctorName = doctorName?.trim() || null;
  const resolvedSpecialty = doctorSpecialty?.trim() || null;
  const resolvedColegiado = doctorColegiado?.trim() || null;

  return (
    <div className="flex flex-col gap-4 border-b border-border-subtle pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-3">
        <svg
          aria-hidden="true"
          viewBox="0 0 32 32"
          className="mt-0.5 h-9 w-9 shrink-0"
          fill="none"
        >
          <rect width="32" height="32" rx="8" fill="#0B1F4D" />
          <path d="M14 8h4v6h6v4h-6v6h-4v-6H8v-4h6V8Z" fill="#60A5FA" />
        </svg>
        <div className="min-w-0">
          <p className="text-base font-semibold tracking-tight text-ink">
            {resolvedClinicName}
          </p>
          {resolvedAddress && (
            <p className="mt-0.5 text-xs leading-5 text-ink-muted">
              {resolvedAddress}
            </p>
          )}
          {resolvedPhone && (
            <p className="text-xs leading-5 text-ink-muted">
              Tel. {resolvedPhone}
            </p>
          )}
        </div>
      </div>

      <div className="text-left sm:text-right">
        <p className="text-sm font-semibold text-ink">
          {resolvedDoctorName ?? "Nombre del médico"}
        </p>
        {resolvedSpecialty && (
          <p className="mt-0.5 text-xs text-ink-muted">{resolvedSpecialty}</p>
        )}
        {resolvedColegiado && (
          <p className="text-xs text-ink-muted">
            Colegiado No. {resolvedColegiado}
          </p>
        )}
      </div>
    </div>
  );
}
