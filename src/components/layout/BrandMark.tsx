interface BrandMarkProps {
  variant?: "dark" | "light";
  subtitle?: string;
}

/**
 * Salud Interna emblem: clean custom medical cross SVG paired with the clinic name.
 */
export function BrandMark({ variant = "light", subtitle }: BrandMarkProps) {
  const isDark = variant === "dark";

  return (
    <div className="flex items-center gap-3">
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        className="h-9 w-9 shrink-0"
        fill="none"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={isDark ? "#2563EB" : "#0B1F4D"}
        />
        <path
          d="M14 8h4v6h6v4h-6v6h-4v-6H8v-4h6V8Z"
          fill={isDark ? "#FFFFFF" : "#60A5FA"}
        />
      </svg>
      <div className="min-w-0">
        <span
          className={`block truncate text-base font-semibold tracking-tight ${
            isDark ? "text-white" : "text-ink"
          }`}
        >
          Salud Interna
        </span>
        {subtitle && (
          <span
            className={`block truncate text-xs ${
              isDark ? "text-blue-200" : "text-ink-muted"
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
