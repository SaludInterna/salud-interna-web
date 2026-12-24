/**
 * Splits a search query into sanitized tokens safe for PostgREST `.or()` filters.
 * Strips filter-syntax delimiters so user input can never break or inject filter logic.
 */
export function tokenizePatientSearchQuery(rawQuery: string | null): string[] {
  if (!rawQuery) {
    return [];
  }

  return rawQuery
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/[,().*%\\]/g, "").trim())
    .filter((token) => token.length > 0)
    .slice(0, 4);
}

/**
 * Formats an ISO date (`YYYY-MM-DD`) into `DD/MM/YYYY` for Spanish clinical displays.
 */
export function formatIsoDateSpanish(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) {
    return isoDate;
  }
  return `${match[3]}/${match[2]}/${match[1]}`;
}
