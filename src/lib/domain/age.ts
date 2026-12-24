export interface ComputedAge {
  years: number;
  months: number;
}

function toUtcDateParts(input: string | Date): {
  year: number;
  month: number;
  day: number;
} {
  if (typeof input === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(input.trim());
    if (match) {
      return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
      };
    }
    const parsed = new Date(input);
    return toGuatemalaDateParts(parsed);
  }
  return toGuatemalaDateParts(input);
}

function toGuatemalaDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
  };
}

/**
 * Computes exact patient age in years and remaining months as of `referenceDate`
 * (defaults to today in America/Guatemala timezone).
 */
export function calculateAge(
  birthDate: string | Date,
  referenceDate: string | Date = new Date()
): ComputedAge {
  const birth = toUtcDateParts(birthDate);
  const ref =
    referenceDate instanceof Date
      ? toGuatemalaDateParts(referenceDate)
      : toUtcDateParts(referenceDate);

  let years = ref.year - birth.year;
  let months = ref.month - birth.month;

  if (ref.day < birth.day) {
    months -= 1;
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years < 0) {
    return { years: 0, months: 0 };
  }

  return { years, months };
}

/**
 * Formats computed age in Spanish (years for >= 1 year, months for infants).
 */
export function formatAgeSpanish(age: ComputedAge): string {
  if (age.years >= 1) {
    return age.years === 1 ? "1 año" : `${age.years} años`;
  }
  if (age.months >= 1) {
    return age.months === 1 ? "1 mes" : `${age.months} meses`;
  }
  return "Menos de 1 mes";
}
