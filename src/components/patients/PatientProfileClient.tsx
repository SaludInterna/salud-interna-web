"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  Archive,
  ArrowLeft,
  ClipboardList,
  Pencil,
  RotateCcw,
  X,
} from "lucide-react";
import { calculateAge, formatAgeSpanish } from "@/lib/domain/age";
import { formatIsoDateSpanish } from "@/lib/domain/patients";
import {
  getBlankHistorySoftRequiredFields,
  getBlankPatientSoftRequiredFields,
} from "@/lib/domain/softRequired";
import {
  pastMedicalHistorySchema,
  patientSchema,
} from "@/lib/validation/schemas";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { EmptyState } from "@/components/ui/FeedbackStates";
import { IncompleteFieldsModal } from "@/components/ui/IncompleteFieldsModal";
import { SoftRequiredLabel } from "@/components/ui/SoftRequiredLabel";
import { Toast, type ToastTone } from "@/components/ui/Toast";
import {
  ANTECEDENTES_FIELDS,
  type HistoryFieldKey,
  type PastMedicalHistoryRow,
  type PatientRow,
} from "./types";

interface PatientProfileClientProps {
  initialPatient: PatientRow;
  initialHistory: PastMedicalHistoryRow | null;
}

interface EditPatientDraft {
  given_name: string;
  last_name: string;
  birth_date: string;
  gender: "Femenino" | "Masculino";
  skip_dpi: boolean;
  dpi: string;
  phone_number: string;
  email: string;
  emergency_contact1_name: string;
  emergency_contact1_phone: string;
  emergency_contact2_name: string;
  emergency_contact2_phone: string;
}

type EditHistoryDraft = Record<HistoryFieldKey, string>;

function patientToDraft(p: PatientRow): EditPatientDraft {
  return {
    given_name: p.given_name,
    last_name: p.last_name,
    birth_date: p.birth_date,
    gender: p.gender as "Femenino" | "Masculino",
    skip_dpi: p.dpi === null,
    dpi: p.dpi ?? "",
    phone_number: p.phone_number ?? "",
    email: p.email ?? "",
    emergency_contact1_name: p.emergency_contact1_name ?? "",
    emergency_contact1_phone: p.emergency_contact1_phone ?? "",
    emergency_contact2_name: p.emergency_contact2_name ?? "",
    emergency_contact2_phone: p.emergency_contact2_phone ?? "",
  };
}

function historyToDraft(h: PastMedicalHistoryRow | null): EditHistoryDraft {
  return {
    family_history: h?.family_history ?? "",
    medical_history: h?.medical_history ?? "",
    surgical_history: h?.surgical_history ?? "",
    traumatic_history: h?.traumatic_history ?? "",
    gynecological_history: h?.gynecological_history ?? "",
    allergies: h?.allergies ?? "",
    tobacco_use: h?.tobacco_use ?? "",
    alcohol_use: h?.alcohol_use ?? "",
    substance_use: h?.substance_use ?? "",
  };
}

export function PatientProfileClient({
  initialPatient,
  initialHistory,
}: PatientProfileClientProps) {
  const router = useRouter();

  const [patient, setPatient] = useState<PatientRow>(initialPatient);
  const [history, setHistory] = useState<PastMedicalHistoryRow | null>(
    initialHistory
  );
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(
    null
  );

  // Archive / reactivate confirmation
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archiveSubmitting, setArchiveSubmitting] = useState(false);

  // Edit Patient modal state
  const [editPatientOpen, setEditPatientOpen] = useState(false);
  const [patientDraft, setPatientDraft] = useState<EditPatientDraft>(() =>
    patientToDraft(initialPatient)
  );
  const [patientFieldErrors, setPatientFieldErrors] = useState<
    Record<string, string[]>
  >({});
  const [patientModalError, setPatientModalError] = useState<string | null>(
    null
  );
  const [patientSubmitting, setPatientSubmitting] = useState(false);

  // Edit History modal state
  const [editHistoryOpen, setEditHistoryOpen] = useState(false);
  const [historyDraft, setHistoryDraft] = useState<EditHistoryDraft>(() =>
    historyToDraft(initialHistory)
  );
  const [historyModalError, setHistoryModalError] = useState<string | null>(
    null
  );
  const [historySubmitting, setHistorySubmitting] = useState(false);

  // Soft-required incomplete fields modal shared by both edit forms
  const [incompleteTarget, setIncompleteTarget] = useState<
    "patient" | "history" | null
  >(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  const ageText = formatAgeSpanish(calculateAge(patient.birth_date));
  const visibleHistoryFields = ANTECEDENTES_FIELDS.filter(
    (field) => !(field.femaleOnly && patient.gender === "Masculino")
  );

  function openEditPatient() {
    setPatientDraft(patientToDraft(patient));
    setPatientFieldErrors({});
    setPatientModalError(null);
    setEditPatientOpen(true);
  }

  function openEditHistory() {
    setHistoryDraft(historyToDraft(history));
    setHistoryModalError(null);
    setEditHistoryOpen(true);
  }

  async function savePatientDraft(
    validated: ReturnType<typeof patientSchema.parse>
  ) {
    setPatientSubmitting(true);
    setPatientModalError(null);
    try {
      const response = await fetch(`/api/patients/${patient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
      });

      const payload = (await response.json()) as {
        data?: {
          patient: PatientRow;
          past_medical_history: PastMedicalHistoryRow | null;
        };
        error?: { message: string; fieldErrors?: Record<string, string[]> };
      };

      if (!response.ok || !payload.data?.patient) {
        setIncompleteTarget(null);
        const serverFieldErrors = payload.error?.fieldErrors ?? {};
        if (Object.keys(serverFieldErrors).length > 0) {
          setPatientFieldErrors(serverFieldErrors);
        }
        setPatientModalError(
          payload.error?.message ?? "No se pudieron guardar los datos."
        );
        const firstKey = Object.keys(serverFieldErrors)[0];
        if (firstKey) {
          requestAnimationFrame(() => {
            const el = document.getElementById(`edit-${firstKey}`);
            el?.scrollIntoView?.({ behavior: "smooth", block: "center" });
            el?.focus();
          });
        }
        return;
      }

      setPatient(payload.data.patient);
      if (payload.data.past_medical_history !== undefined) {
        setHistory(payload.data.past_medical_history);
      }
      setIncompleteTarget(null);
      setEditPatientOpen(false);
      setToast({
        message: "Datos del paciente actualizados correctamente.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setIncompleteTarget(null);
      setPatientModalError("Error de conexión al guardar los datos.");
    } finally {
      setPatientSubmitting(false);
    }
  }

  async function handleEditPatientSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPatientFieldErrors({});
    setPatientModalError(null);

    const parsed = patientSchema.safeParse(patientDraft);
    if (!parsed.success) {
      const nextErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "_form");
        nextErrors[key] = [...(nextErrors[key] ?? []), issue.message];
      }
      setPatientFieldErrors(nextErrors);
      setPatientModalError("Revise los campos marcados antes de guardar.");
      return;
    }

    const blanks = getBlankPatientSoftRequiredFields(
      parsed.data as unknown as Record<string, unknown>
    );
    if (blanks.length > 0) {
      setMissingFields(blanks);
      setIncompleteTarget("patient");
      return;
    }

    await savePatientDraft(parsed.data);
  }

  async function saveHistoryDraft(
    validated: ReturnType<typeof pastMedicalHistorySchema.parse>
  ) {
    setHistorySubmitting(true);
    setHistoryModalError(null);
    try {
      const response = await fetch(`/api/patients/${patient.id}/history`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
      });

      const payload = (await response.json()) as {
        data?: { past_medical_history: PastMedicalHistoryRow };
        error?: { message: string };
      };

      if (!response.ok || !payload.data?.past_medical_history) {
        setIncompleteTarget(null);
        setHistoryModalError(
          payload.error?.message ?? "No se pudieron guardar los antecedentes."
        );
        return;
      }

      setHistory(payload.data.past_medical_history);
      setIncompleteTarget(null);
      setEditHistoryOpen(false);
      setToast({
        message: "Antecedentes actualizados correctamente.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setIncompleteTarget(null);
      setHistoryModalError("Error de conexión al guardar los antecedentes.");
    } finally {
      setHistorySubmitting(false);
    }
  }

  async function handleEditHistorySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHistoryModalError(null);

    const parsed = pastMedicalHistorySchema.safeParse(historyDraft);
    if (!parsed.success) {
      setHistoryModalError("Revise los antecedentes ingresados.");
      return;
    }

    const blanks = getBlankHistorySoftRequiredFields(
      parsed.data as unknown as Record<string, unknown>,
      patient.gender as "Femenino" | "Masculino"
    );
    if (blanks.length > 0) {
      setMissingFields(blanks);
      setIncompleteTarget("history");
      return;
    }

    await saveHistoryDraft(parsed.data);
  }

  async function handleConfirmIncompleteSave() {
    if (incompleteTarget === "patient") {
      const parsed = patientSchema.safeParse(patientDraft);
      if (parsed.success) {
        await savePatientDraft(parsed.data);
      } else {
        setIncompleteTarget(null);
      }
    } else if (incompleteTarget === "history") {
      const parsed = pastMedicalHistorySchema.safeParse(historyDraft);
      if (parsed.success) {
        await saveHistoryDraft(parsed.data);
      } else {
        setIncompleteTarget(null);
      }
    }
  }

  async function handleConfirmArchiveToggle() {
    setArchiveSubmitting(true);
    setToast(null);
    const nextActive = !patient.active;
    try {
      const response = await fetch(`/api/patients/${patient.id}/archive`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: nextActive }),
      });

      const payload = (await response.json()) as {
        data?: { patient: PatientRow };
        error?: { message: string };
      };

      if (!response.ok || !payload.data?.patient) {
        setToast({
          message:
            payload.error?.message ??
            "No se pudo actualizar el estado del paciente.",
          tone: "error",
        });
        return;
      }

      setPatient(payload.data.patient);
      setArchiveModalOpen(false);
      setToast({
        message: nextActive
          ? "Paciente reactivado correctamente."
          : "Paciente archivado correctamente.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setToast({
        message: "Error de conexión al actualizar el estado del paciente.",
        tone: "error",
      });
    } finally {
      setArchiveSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/pacientes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Pacientes</span>
        </Link>
      </div>

      {toast && (
        <Toast
          message={toast.message}
          tone={toast.tone}
          onDismiss={() => setToast(null)}
        />
      )}

      {/* Patient Header Card */}
      <section className="rounded-xl border border-border-subtle bg-surface p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-2xl font-semibold tracking-tight text-ink">
                {patient.given_name} {patient.last_name}
              </h1>
              {!patient.active && (
                <span className="text-sm font-medium text-feedback-warning">
                  Archivado
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-ink-muted">
              {ageText} · {patient.gender} ·{" "}
              {patient.dpi ? `DPI: ${patient.dpi}` : "Sin DPI"} · Expediente:{" "}
              {patient.record_number}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openEditPatient}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-canvas"
            >
              <Pencil className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <span>Editar datos</span>
            </button>

            <button
              type="button"
              onClick={() => setArchiveModalOpen(true)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-medium ${
                patient.active
                  ? "text-ink-muted hover:bg-canvas hover:text-ink"
                  : "text-brand-primary hover:bg-canvas"
              }`}
            >
              {patient.active ? (
                <>
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  <span>Archivar paciente</span>
                </>
              ) : (
                <>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Reactivar paciente</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Two-Column Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Información general + Antecedentes */}
        <div className="space-y-6 lg:col-span-5">
          {/* Información general */}
          <section className="rounded-xl border border-border-subtle bg-surface p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">
                Información general
              </h2>
              <button
                type="button"
                onClick={openEditPatient}
                className="text-sm font-medium text-brand-primary hover:underline"
              >
                Editar
              </button>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-ink-muted">
                  Fecha de nacimiento
                </dt>
                <dd className="mt-0.5 text-ink">
                  {formatIsoDateSpanish(patient.birth_date)} ({ageText})
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-ink-muted">Teléfono</dt>
                <dd className="mt-0.5 text-ink">
                  {patient.phone_number ?? "Sin dato"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-ink-muted">
                  Correo electrónico
                </dt>
                <dd className="mt-0.5 break-all text-ink">
                  {patient.email ?? "Sin dato"}
                </dd>
              </div>
              <div className="border-t border-border-subtle pt-3">
                <dt className="text-xs font-medium text-ink-muted">
                  Contacto de emergencia 1
                </dt>
                <dd className="mt-0.5 text-ink">
                  {patient.emergency_contact1_name ||
                  patient.emergency_contact1_phone
                    ? [
                        patient.emergency_contact1_name,
                        patient.emergency_contact1_phone,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : "Sin dato"}
                </dd>
              </div>
              {(patient.emergency_contact2_name ||
                patient.emergency_contact2_phone) && (
                <div>
                  <dt className="text-xs font-medium text-ink-muted">
                    Contacto de emergencia 2
                  </dt>
                  <dd className="mt-0.5 text-ink">
                    {[
                      patient.emergency_contact2_name,
                      patient.emergency_contact2_phone,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {/* Antecedentes */}
          <section className="rounded-xl border border-border-subtle bg-surface p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">Antecedentes</h2>
              <button
                type="button"
                onClick={openEditHistory}
                className="text-sm font-medium text-brand-primary hover:underline"
              >
                Editar
              </button>
            </div>

            <dl className="mt-4 space-y-3.5 text-sm">
              {visibleHistoryFields.map((field) => {
                const value = history?.[field.key] ?? null;
                return (
                  <div key={field.key}>
                    <dt className="text-xs font-medium text-ink-muted">
                      {field.label}
                    </dt>
                    <dd className="mt-0.5 whitespace-pre-wrap text-ink">
                      {value ?? (
                        <span className="text-ink-muted">Sin dato</span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        </div>

        {/* Right Column: Historia clínica (wired in Phase 5) */}
        <section className="lg:col-span-7">
          <div className="rounded-xl border border-border-subtle bg-surface p-6">
            <h2 className="text-base font-semibold text-ink">
              Historia clínica
            </h2>
            <div className="mt-4">
              <EmptyState
                icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
                title="Sin consultas registradas"
                description="El registro de consultas iniciales, reconsultas y planes de manejo se habilitará en la siguiente fase."
              />
            </div>
          </div>
        </section>
      </div>

      {/* Edit Patient Modal */}
      {editPatientOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onClick={() => {
            if (!patientSubmitting && incompleteTarget === null) {
              setEditPatientOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-patient-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border-subtle bg-surface p-6 shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id="edit-patient-title"
                className="text-base font-semibold text-ink"
              >
                Editar datos del paciente
              </h2>
              <button
                type="button"
                onClick={() => setEditPatientOpen(false)}
                disabled={patientSubmitting}
                aria-label="Cerrar diálogo"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {patientModalError && (
              <div className="mt-4">
                <Toast message={patientModalError} tone="error" />
              </div>
            )}

            <form
              onSubmit={handleEditPatientSubmit}
              className="mt-4 space-y-4"
              noValidate
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <SoftRequiredLabel htmlFor="edit-given_name" requirement="hard">
                    Nombres
                  </SoftRequiredLabel>
                  <input
                    id="edit-given_name"
                    type="text"
                    maxLength={150}
                    value={patientDraft.given_name}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        given_name: event.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  />
                  {patientFieldErrors.given_name && (
                    <p className="mt-1 text-xs text-feedback-danger">
                      {patientFieldErrors.given_name[0]}
                    </p>
                  )}
                </div>

                <div>
                  <SoftRequiredLabel htmlFor="edit-last_name" requirement="hard">
                    Apellidos
                  </SoftRequiredLabel>
                  <input
                    id="edit-last_name"
                    type="text"
                    maxLength={150}
                    value={patientDraft.last_name}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        last_name: event.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  />
                  {patientFieldErrors.last_name && (
                    <p className="mt-1 text-xs text-feedback-danger">
                      {patientFieldErrors.last_name[0]}
                    </p>
                  )}
                </div>

                <div>
                  <SoftRequiredLabel htmlFor="edit-birth_date" requirement="hard">
                    Fecha de nacimiento
                  </SoftRequiredLabel>
                  <input
                    id="edit-birth_date"
                    type="date"
                    min="1900-01-01"
                    value={patientDraft.birth_date}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        birth_date: event.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  />
                  {patientFieldErrors.birth_date && (
                    <p className="mt-1 text-xs text-feedback-danger">
                      {patientFieldErrors.birth_date[0]}
                    </p>
                  )}
                </div>

                <div>
                  <SoftRequiredLabel htmlFor="edit-gender" requirement="hard">
                    Género
                  </SoftRequiredLabel>
                  <select
                    id="edit-gender"
                    value={patientDraft.gender}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        gender: event.target.value as "Femenino" | "Masculino",
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  >
                    <option value="Femenino">Femenino</option>
                    <option value="Masculino">Masculino</option>
                  </select>
                  {patient.gender === "Femenino" &&
                    patientDraft.gender === "Masculino" &&
                    history?.gynecological_history && (
                      <p className="mt-1 text-xs text-feedback-warning">
                        Al cambiar el género a Masculino, los antecedentes
                        ginecológicos guardados se eliminarán automáticamente.
                      </p>
                    )}
                </div>

                <div className="sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <SoftRequiredLabel
                      htmlFor="edit-dpi"
                      requirement={patientDraft.skip_dpi ? "optional" : "hard"}
                    >
                      DPI
                    </SoftRequiredLabel>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
                      <input
                        id="edit-skip-dpi"
                        type="checkbox"
                        checked={patientDraft.skip_dpi}
                        onChange={(event) => {
                          const checked = event.target.checked;
                          setPatientDraft((prev) => ({
                            ...prev,
                            skip_dpi: checked,
                            dpi: checked ? "" : prev.dpi,
                          }));
                        }}
                        className="h-4 w-4 rounded border-border-subtle text-brand-primary focus:ring-brand-primary"
                      />
                      <span>Sin DPI</span>
                    </label>
                  </div>
                  <input
                    id="edit-dpi"
                    type="text"
                    inputMode="numeric"
                    maxLength={13}
                    value={patientDraft.dpi}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        dpi: event.target.value.replace(/\D/g, ""),
                      }))
                    }
                    disabled={patientDraft.skip_dpi}
                    placeholder="13 dígitos numéricos"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:bg-canvas disabled:text-ink-muted"
                  />
                  {patientFieldErrors.dpi && (
                    <p className="mt-1 text-xs text-feedback-danger">
                      {patientFieldErrors.dpi[0]}
                    </p>
                  )}
                </div>

                <div>
                  <SoftRequiredLabel
                    htmlFor="edit-phone_number"
                    requirement="soft"
                  >
                    Teléfono
                  </SoftRequiredLabel>
                  <input
                    id="edit-phone_number"
                    type="tel"
                    maxLength={25}
                    value={patientDraft.phone_number}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        phone_number: event.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  />
                </div>

                <div>
                  <SoftRequiredLabel htmlFor="edit-email" requirement="soft">
                    Correo electrónico
                  </SoftRequiredLabel>
                  <input
                    id="edit-email"
                    type="email"
                    maxLength={254}
                    value={patientDraft.email}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        email: event.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  />
                  {patientFieldErrors.email && (
                    <p className="mt-1 text-xs text-feedback-danger">
                      {patientFieldErrors.email[0]}
                    </p>
                  )}
                </div>

                <div>
                  <SoftRequiredLabel
                    htmlFor="edit-ec1-name"
                    requirement="soft"
                  >
                    Nombre de contacto de emergencia 1
                  </SoftRequiredLabel>
                  <input
                    id="edit-ec1-name"
                    type="text"
                    maxLength={150}
                    value={patientDraft.emergency_contact1_name}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        emergency_contact1_name: event.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  />
                </div>

                <div>
                  <SoftRequiredLabel
                    htmlFor="edit-ec1-phone"
                    requirement="soft"
                  >
                    Teléfono de contacto de emergencia 1
                  </SoftRequiredLabel>
                  <input
                    id="edit-ec1-phone"
                    type="tel"
                    maxLength={25}
                    value={patientDraft.emergency_contact1_phone}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        emergency_contact1_phone: event.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  />
                </div>

                <div>
                  <SoftRequiredLabel
                    htmlFor="edit-ec2-name"
                    requirement="optional"
                  >
                    Nombre de contacto de emergencia 2
                  </SoftRequiredLabel>
                  <input
                    id="edit-ec2-name"
                    type="text"
                    maxLength={150}
                    value={patientDraft.emergency_contact2_name}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        emergency_contact2_name: event.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  />
                </div>

                <div>
                  <SoftRequiredLabel
                    htmlFor="edit-ec2-phone"
                    requirement="optional"
                  >
                    Teléfono de contacto de emergencia 2
                  </SoftRequiredLabel>
                  <input
                    id="edit-ec2-phone"
                    type="tel"
                    maxLength={25}
                    value={patientDraft.emergency_contact2_phone}
                    onChange={(event) =>
                      setPatientDraft((prev) => ({
                        ...prev,
                        emergency_contact2_phone: event.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditPatientOpen(false)}
                  disabled={patientSubmitting}
                  className="min-h-[44px] rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-canvas"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={patientSubmitting}
                  className="min-h-[44px] rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {patientSubmitting ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Antecedentes Modal */}
      {editHistoryOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onClick={() => {
            if (!historySubmitting && incompleteTarget === null) {
              setEditHistoryOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-history-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border-subtle bg-surface p-6 shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id="edit-history-title"
                className="text-base font-semibold text-ink"
              >
                Editar antecedentes
              </h2>
              <button
                type="button"
                onClick={() => setEditHistoryOpen(false)}
                disabled={historySubmitting}
                aria-label="Cerrar diálogo"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {historyModalError && (
              <div className="mt-4">
                <Toast message={historyModalError} tone="error" />
              </div>
            )}

            <form
              onSubmit={handleEditHistorySubmit}
              className="mt-4 space-y-4"
              noValidate
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {visibleHistoryFields.map((field) => (
                  <div key={field.key}>
                    <SoftRequiredLabel
                      htmlFor={`edit-history-${field.key}`}
                      requirement="soft"
                    >
                      {field.label}
                    </SoftRequiredLabel>
                    <textarea
                      id={`edit-history-${field.key}`}
                      rows={3}
                      maxLength={5000}
                      value={historyDraft[field.key]}
                      onChange={(event) =>
                        setHistoryDraft((prev) => ({
                          ...prev,
                          [field.key]: event.target.value,
                        }))
                      }
                      placeholder={field.placeholder}
                      className="mt-1.5 w-full resize-y rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditHistoryOpen(false)}
                  disabled={historySubmitting}
                  className="min-h-[44px] rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-canvas"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={historySubmitting}
                  className="min-h-[44px] rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {historySubmitting ? "Guardando..." : "Guardar antecedentes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive / Reactivate Confirmation Modal */}
      <ConfirmModal
        open={archiveModalOpen}
        title={patient.active ? "Archivar paciente" : "Reactivar paciente"}
        description={
          patient.active
            ? `¿Desea archivar a ${patient.given_name} ${patient.last_name}? Dejará de aparecer en la lista activa y búsquedas rápidas, pero su expediente permanecerá disponible en la pestaña Archivados.`
            : `¿Desea reactivar a ${patient.given_name} ${patient.last_name}? Volverá a aparecer en la lista de pacientes activos.`
        }
        confirmLabel={patient.active ? "Archivar paciente" : "Reactivar paciente"}
        tone={patient.active ? "danger" : "primary"}
        isSubmitting={archiveSubmitting}
        onCancel={() => setArchiveModalOpen(false)}
        onConfirm={() => void handleConfirmArchiveToggle()}
      />

      {/* Soft-Required Incomplete Fields Warning Modal */}
      <IncompleteFieldsModal
        open={incompleteTarget !== null}
        missingFields={missingFields}
        isSubmitting={patientSubmitting || historySubmitting}
        onReview={() => setIncompleteTarget(null)}
        onConfirmSave={() => void handleConfirmIncompleteSave()}
      />
    </div>
  );
}
