"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { createPatientWithHistorySchema } from "@/lib/validation/schemas";
import { getBlankPatientSoftRequiredFields } from "@/lib/domain/softRequired";
import { SoftRequiredLabel } from "@/components/ui/SoftRequiredLabel";
import { IncompleteFieldsModal } from "@/components/ui/IncompleteFieldsModal";
import { ANTECEDENTES_FIELDS, type HistoryFieldKey } from "./types";

interface PatientFormState {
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

type HistoryFormState = Record<HistoryFieldKey, string>;

const INITIAL_PATIENT: PatientFormState = {
  given_name: "",
  last_name: "",
  birth_date: "",
  gender: "Femenino",
  skip_dpi: false,
  dpi: "",
  phone_number: "",
  email: "",
  emergency_contact1_name: "",
  emergency_contact1_phone: "",
  emergency_contact2_name: "",
  emergency_contact2_phone: "",
};

const INITIAL_HISTORY: HistoryFormState = {
  family_history: "",
  medical_history: "",
  surgical_history: "",
  traumatic_history: "",
  gynecological_history: "",
  allergies: "",
  tobacco_use: "",
  alcohol_use: "",
  substance_use: "",
};

export function NewPatientFormClient() {
  const router = useRouter();

  const [patient, setPatient] = useState<PatientFormState>(INITIAL_PATIENT);
  const [history, setHistory] = useState<HistoryFormState>(INITIAL_HISTORY);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [showIncompleteModal, setShowIncompleteModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updatePatientField<K extends keyof PatientFormState>(
    key: K,
    value: PatientFormState[K]
  ) {
    setPatient((prev) => ({ ...prev, [key]: value }));
  }

  function updateHistoryField(key: HistoryFieldKey, value: string) {
    setHistory((prev) => ({ ...prev, [key]: value }));
  }

  function focusFirstErrorField(errors: Record<string, string[]>) {
    const firstKey = Object.keys(errors)[0];
    if (!firstKey) return;
    requestAnimationFrame(() => {
      const elementId = firstKey.replace(/\./g, "-");
      const el = document.getElementById(elementId);
      if (el) {
        el.scrollIntoView?.({ behavior: "smooth", block: "center" });
        el.focus();
      }
    });
  }

  function validateHardFields() {
    const parsed = createPatientWithHistorySchema.safeParse({
      patient,
      history,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        nextErrors[key] = [...(nextErrors[key] ?? []), issue.message];
      }
      setFieldErrors(nextErrors);
      setFormError(
        "Revise los campos obligatorios marcados antes de guardar."
      );
      focusFirstErrorField(nextErrors);
      return null;
    }

    setFieldErrors({});
    setFormError(null);
    return parsed.data;
  }

  async function persistPatient(
    validatedPayload: NonNullable<ReturnType<typeof validateHardFields>>
  ) {
    setIsSubmitting(true);
    setFormError(null);
    try {
      const response = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validatedPayload),
      });

      const payload = (await response.json()) as {
        data?: { patient: { id: string } };
        error?: { message: string; fieldErrors?: Record<string, string[]> };
      };

      if (!response.ok || !payload.data?.patient?.id) {
        setShowIncompleteModal(false);
        const serverFieldErrors = payload.error?.fieldErrors ?? {};
        if (Object.keys(serverFieldErrors).length > 0) {
          setFieldErrors(serverFieldErrors);
        }
        setFormError(
          payload.error?.message ?? "No se pudo registrar al paciente."
        );
        focusFirstErrorField(serverFieldErrors);
        return;
      }

      router.push(`/pacientes/${payload.data.patient.id}`);
      router.refresh();
    } catch {
      setShowIncompleteModal(false);
      setFormError("Error de conexión al guardar el paciente.");
      focusFirstErrorField({});
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validated = validateHardFields();
    if (!validated) {
      return;
    }

    const blankSoftFields = getBlankPatientSoftRequiredFields(
      validated.patient as unknown as Record<string, unknown>,
      validated.history as unknown as Record<string, unknown>
    );

    if (blankSoftFields.length > 0) {
      setMissingFields(blankSoftFields);
      setShowIncompleteModal(true);
      return;
    }

    await persistPatient(validated);
  }

  async function handleConfirmSaveWithBlanks() {
    const validated = validateHardFields();
    if (!validated) {
      setShowIncompleteModal(false);
      return;
    }
    await persistPatient(validated);
  }

  const visibleHistoryFields = ANTECEDENTES_FIELDS.filter(
    (field) => !(field.femaleOnly && patient.gender === "Masculino")
  );

  return (
    <div className="pb-24">
      <div className="mb-6">
        <Link
          href="/pacientes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Volver a pacientes</span>
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
          Nuevo paciente
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Complete la información general, contactos de emergencia y
          antecedentes médicos del paciente.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Card 1: Datos generales */}
        <section className="rounded-xl border border-border-subtle bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">Datos generales</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Los campos con asterisco rojo son obligatorios para crear el
            expediente.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <SoftRequiredLabel htmlFor="patient-given_name" requirement="hard">
                Nombres
              </SoftRequiredLabel>
              <input
                id="patient-given_name"
                name="given_name"
                type="text"
                maxLength={150}
                value={patient.given_name}
                onChange={(event) =>
                  updatePatientField("given_name", event.target.value)
                }
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors["patient.given_name"])}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
              {fieldErrors["patient.given_name"] && (
                <p className="mt-1 text-xs text-feedback-danger">
                  {fieldErrors["patient.given_name"][0]}
                </p>
              )}
            </div>

            <div>
              <SoftRequiredLabel htmlFor="patient-last_name" requirement="hard">
                Apellidos
              </SoftRequiredLabel>
              <input
                id="patient-last_name"
                name="last_name"
                type="text"
                maxLength={150}
                value={patient.last_name}
                onChange={(event) =>
                  updatePatientField("last_name", event.target.value)
                }
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors["patient.last_name"])}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
              {fieldErrors["patient.last_name"] && (
                <p className="mt-1 text-xs text-feedback-danger">
                  {fieldErrors["patient.last_name"][0]}
                </p>
              )}
            </div>

            <div>
              <SoftRequiredLabel htmlFor="patient-birth_date" requirement="hard">
                Fecha de nacimiento
              </SoftRequiredLabel>
              <input
                id="patient-birth_date"
                name="birth_date"
                type="date"
                min="1900-01-01"
                value={patient.birth_date}
                onChange={(event) =>
                  updatePatientField("birth_date", event.target.value)
                }
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors["patient.birth_date"])}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
              {fieldErrors["patient.birth_date"] && (
                <p className="mt-1 text-xs text-feedback-danger">
                  {fieldErrors["patient.birth_date"][0]}
                </p>
              )}
            </div>

            <div>
              <SoftRequiredLabel htmlFor="patient-gender" requirement="hard">
                Género
              </SoftRequiredLabel>
              <select
                id="patient-gender"
                name="gender"
                value={patient.gender}
                onChange={(event) => {
                  const nextGender = event.target.value as
                    | "Femenino"
                    | "Masculino";
                  updatePatientField("gender", nextGender);
                  if (nextGender === "Masculino") {
                    updateHistoryField("gynecological_history", "");
                  }
                }}
                disabled={isSubmitting}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              >
                <option value="Femenino">Femenino</option>
                <option value="Masculino">Masculino</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SoftRequiredLabel
                  htmlFor="patient-dpi"
                  requirement={patient.skip_dpi ? "optional" : "hard"}
                >
                  DPI
                </SoftRequiredLabel>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
                  <input
                    id="patient-skip-dpi"
                    type="checkbox"
                    checked={patient.skip_dpi}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      updatePatientField("skip_dpi", checked);
                      if (checked) {
                        updatePatientField("dpi", "");
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next["patient.dpi"];
                          return next;
                        });
                      }
                    }}
                    disabled={isSubmitting}
                    className="h-4 w-4 rounded border-border-subtle text-brand-primary focus:ring-brand-primary"
                  />
                  <span>Sin DPI</span>
                </label>
              </div>
              <input
                id="patient-dpi"
                name="dpi"
                type="text"
                inputMode="numeric"
                maxLength={13}
                value={patient.dpi}
                onChange={(event) =>
                  updatePatientField(
                    "dpi",
                    event.target.value.replace(/\D/g, "")
                  )
                }
                disabled={isSubmitting || patient.skip_dpi}
                placeholder={
                  patient.skip_dpi
                    ? "DPI omitido"
                    : "13 dígitos numéricos sin espacios"
                }
                aria-invalid={Boolean(fieldErrors["patient.dpi"])}
                className={`mt-1.5 min-h-[44px] w-full rounded-lg border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 disabled:bg-canvas disabled:text-ink-muted ${
                  fieldErrors["patient.dpi"]
                    ? "border-feedback-danger focus:border-feedback-danger focus:ring-red-200"
                    : "border-border-subtle focus:border-brand-primary focus:ring-brand-primary/20"
                }`}
              />
              {patient.skip_dpi && (
                <p className="mt-1 text-xs text-ink-muted">
                  Se asignará automáticamente un número de expediente único al
                  guardar. Podrás agregar el DPI más adelante.
                </p>
              )}
              {fieldErrors["patient.dpi"] && (
                <p className="mt-1 text-xs text-feedback-danger">
                  {fieldErrors["patient.dpi"][0]}
                </p>
              )}
            </div>

            <div>
              <SoftRequiredLabel
                htmlFor="patient-phone_number"
                requirement="soft"
              >
                Teléfono
              </SoftRequiredLabel>
              <input
                id="patient-phone_number"
                name="phone_number"
                type="tel"
                maxLength={25}
                value={patient.phone_number}
                onChange={(event) =>
                  updatePatientField("phone_number", event.target.value)
                }
                disabled={isSubmitting}
                placeholder="5555-1234"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
              {fieldErrors["patient.phone_number"] && (
                <p className="mt-1 text-xs text-feedback-danger">
                  {fieldErrors["patient.phone_number"][0]}
                </p>
              )}
            </div>

            <div>
              <SoftRequiredLabel htmlFor="patient-email" requirement="soft">
                Correo electrónico
              </SoftRequiredLabel>
              <input
                id="patient-email"
                name="email"
                type="email"
                maxLength={254}
                value={patient.email}
                onChange={(event) =>
                  updatePatientField("email", event.target.value)
                }
                disabled={isSubmitting}
                placeholder="paciente@correo.com"
                aria-invalid={Boolean(fieldErrors["patient.email"])}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
              {fieldErrors["patient.email"] && (
                <p className="mt-1 text-xs text-feedback-danger">
                  {fieldErrors["patient.email"][0]}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Card 2: Contactos de emergencia */}
        <section className="rounded-xl border border-border-subtle bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">
            Contactos de emergencia
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <SoftRequiredLabel
                htmlFor="patient-emergency_contact1_name"
                requirement="soft"
              >
                Nombre de contacto de emergencia 1
              </SoftRequiredLabel>
              <input
                id="patient-emergency_contact1_name"
                name="emergency_contact1_name"
                type="text"
                maxLength={150}
                value={patient.emergency_contact1_name}
                onChange={(event) =>
                  updatePatientField(
                    "emergency_contact1_name",
                    event.target.value
                  )
                }
                disabled={isSubmitting}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <div>
              <SoftRequiredLabel
                htmlFor="patient-emergency_contact1_phone"
                requirement="soft"
              >
                Teléfono de contacto de emergencia 1
              </SoftRequiredLabel>
              <input
                id="patient-emergency_contact1_phone"
                name="emergency_contact1_phone"
                type="tel"
                maxLength={25}
                value={patient.emergency_contact1_phone}
                onChange={(event) =>
                  updatePatientField(
                    "emergency_contact1_phone",
                    event.target.value
                  )
                }
                disabled={isSubmitting}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <div>
              <SoftRequiredLabel
                htmlFor="patient-emergency_contact2_name"
                requirement="optional"
              >
                Nombre de contacto de emergencia 2
              </SoftRequiredLabel>
              <input
                id="patient-emergency_contact2_name"
                name="emergency_contact2_name"
                type="text"
                maxLength={150}
                value={patient.emergency_contact2_name}
                onChange={(event) =>
                  updatePatientField(
                    "emergency_contact2_name",
                    event.target.value
                  )
                }
                disabled={isSubmitting}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <div>
              <SoftRequiredLabel
                htmlFor="patient-emergency_contact2_phone"
                requirement="optional"
              >
                Teléfono de contacto de emergencia 2
              </SoftRequiredLabel>
              <input
                id="patient-emergency_contact2_phone"
                name="emergency_contact2_phone"
                type="tel"
                maxLength={25}
                value={patient.emergency_contact2_phone}
                onChange={(event) =>
                  updatePatientField(
                    "emergency_contact2_phone",
                    event.target.value
                  )
                }
                disabled={isSubmitting}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>
          </div>
        </section>

        {/* Card 3: Antecedentes */}
        <section className="rounded-xl border border-border-subtle bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">Antecedentes</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Campos recomendados; si queda alguno en blanco se solicitará
            confirmación antes de guardar.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {visibleHistoryFields.map((field) => (
              <div key={field.key}>
                <SoftRequiredLabel
                  htmlFor={`history-${field.key}`}
                  requirement="soft"
                >
                  {field.label}
                </SoftRequiredLabel>
                <textarea
                  id={`history-${field.key}`}
                  name={field.key}
                  rows={3}
                  maxLength={5000}
                  value={history[field.key]}
                  onChange={(event) =>
                    updateHistoryField(field.key, event.target.value)
                  }
                  disabled={isSubmitting}
                  placeholder={field.placeholder}
                  className="mt-1.5 w-full resize-y rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                />
                {fieldErrors[`history.${field.key}`] && (
                  <p className="mt-1 text-xs text-feedback-danger">
                    {fieldErrors[`history.${field.key}`][0]}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Sticky bottom action bar */}
        <div className="sticky bottom-0 z-10 -mx-4 border-t border-border-subtle bg-surface/95 px-4 py-3 backdrop-blur-xs sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              {formError && (
                <p
                  role="alert"
                  className="flex items-center gap-2 text-sm font-medium text-feedback-danger"
                >
                  <AlertCircle
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{formError}</span>
                </p>
              )}
            </div>
            <div className="flex items-center justify-end gap-3">
              <Link
                href="/pacientes"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-canvas"
              >
                Cancelar
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[44px] rounded-lg bg-brand-primary px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {isSubmitting ? "Guardando..." : "Guardar paciente"}
              </button>
            </div>
          </div>
        </div>
      </form>

      <IncompleteFieldsModal
        open={showIncompleteModal}
        missingFields={missingFields}
        isSubmitting={isSubmitting}
        onReview={() => setShowIncompleteModal(false)}
        onConfirmSave={() => void handleConfirmSaveWithBlanks()}
      />
    </div>
  );
}
