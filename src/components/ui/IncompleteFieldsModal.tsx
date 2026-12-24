"use client";

import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

interface IncompleteFieldsModalProps {
  open: boolean;
  missingFields: string[];
  onReview: () => void;
  onConfirmSave: () => void;
  isSubmitting?: boolean;
}

/**
 * Non-blocking confirmation modal shown when a doctor submits a form with
 * blank soft-required fields (UI_DESIGN.md Section 3.1).
 */
export function IncompleteFieldsModal({
  open,
  missingFields,
  onReview,
  onConfirmSave,
  isSubmitting = false,
}: IncompleteFieldsModalProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        onReview();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isSubmitting, onReview]);

  if (!open) {
    return null;
  }

  const count = missingFields.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="presentation"
      onClick={() => {
        if (!isSubmitting) onReview();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="incomplete-fields-title"
        className="w-full max-w-lg rounded-xl border border-border-subtle bg-surface p-6 shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-feedback-warning">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2
              id="incomplete-fields-title"
              className="text-base font-semibold text-ink"
            >
              Campos sin completar
            </h2>
          </div>
          <button
            type="button"
            onClick={onReview}
            disabled={isSubmitting}
            aria-label="Cerrar diálogo"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-6 text-ink-muted">
          Hay {count} {count === 1 ? "campo recomendado" : "campos recomendados"}{" "}
          sin completar. ¿Desea guardar de todos modos?
        </p>

        {count > 0 && (
          <ul className="mt-3 max-h-48 list-disc space-y-1 overflow-y-auto rounded-lg border border-border-subtle bg-canvas px-6 py-3 text-sm text-ink">
            {missingFields.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onReview}
            disabled={isSubmitting}
            className="min-h-[44px] rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50"
          >
            Revisar campos
          </button>
          <button
            type="button"
            onClick={onConfirmSave}
            disabled={isSubmitting}
            className="min-h-[44px] rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? "Guardando..." : "Guardar de todos modos"}
          </button>
        </div>
      </div>
    </div>
  );
}
