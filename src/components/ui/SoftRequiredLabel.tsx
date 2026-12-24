import type { ReactNode } from "react";

export type FieldRequirement = "hard" | "soft" | "optional";

interface SoftRequiredLabelProps {
  htmlFor: string;
  children: ReactNode;
  requirement?: FieldRequirement;
  className?: string;
}

/**
 * Consistent form field label distinguishing:
 * - hard: strictly required (blocks submit if blank)
 * - soft: recommended/expected (shows subtle indicator, never blocks submit)
 * - optional: explicitly optional
 */
export function SoftRequiredLabel({
  htmlFor,
  children,
  requirement = "soft",
  className = "",
}: SoftRequiredLabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      className={`block text-sm font-medium text-ink ${className}`.trim()}
    >
      {children}
      {requirement === "hard" && (
        <>
          <span aria-hidden="true" className="ml-1 text-feedback-danger">
            *
          </span>
          <span className="sr-only"> (obligatorio)</span>
        </>
      )}
      {requirement === "soft" && (
        <>
          <span
            aria-hidden="true"
            title="Campo recomendado"
            className="ml-1 text-ink-muted"
          >
            *
          </span>
          <span className="sr-only"> (recomendado)</span>
        </>
      )}
      {requirement === "optional" && (
        <span className="ml-1 font-normal text-ink-muted">(opcional)</span>
      )}
    </label>
  );
}
