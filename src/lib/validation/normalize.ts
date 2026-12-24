/**
 * Input normalization helpers ensuring blank or whitespace-only strings
 * are consistently persisted as `null` in PostgreSQL.
 */
export function normalizeNullableText(
  value: string | null | undefined
): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function normalizeRequiredText(value: string): string {
  return value.trim();
}

export function normalizeNullableEmail(
  value: string | null | undefined
): string | null {
  const normalized = normalizeNullableText(value);
  return normalized ? normalized.toLowerCase() : null;
}

export function normalizeOptionalNumber(
  value: number | string | null | undefined
): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    const parsed = Number(trimmed);
    return Number.isNaN(parsed) ? Number.NaN : parsed;
  }
  return value;
}
