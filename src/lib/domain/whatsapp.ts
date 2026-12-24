/**
 * Normalizes a phone string for WhatsApp `wa.me` links.
 * Local 8-digit Guatemalan numbers automatically receive the `502` country code.
 */
export function normalizeWhatsAppPhone(
  phone: string | null | undefined
): string | null {
  if (!phone) {
    return null;
  }

  const digits = phone.replace(/\D/g, "");
  if (digits.length === 8) {
    return `502${digits}`;
  }

  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }

  return null;
}

export interface WhatsAppPlanLinkOptions {
  phone?: string | null;
  planUrl: string;
  patientName?: string | null;
  clinicName?: string | null;
}

/**
 * Builds a `https://wa.me/...` URL with a pre-filled Spanish message containing
 * the patient's private plan link.
 */
export function buildWhatsAppPlanUrl({
  phone,
  planUrl,
  patientName,
  clinicName,
}: WhatsAppPlanLinkOptions): string {
  const clinicLabel = clinicName?.trim() || "Salud Interna";
  const greeting = patientName?.trim()
    ? `Hola ${patientName.trim()},`
    : "Hola,";
  const message = `${greeting} le compartimos su plan de manejo de ${clinicLabel}. Puede consultarlo e imprimirlo en el siguiente enlace:\n${planUrl}`;

  const normalizedPhone = normalizeWhatsAppPhone(phone);
  const encodedText = encodeURIComponent(message);

  if (normalizedPhone) {
    return `https://wa.me/${normalizedPhone}?text=${encodedText}`;
  }

  return `https://wa.me/?text=${encodedText}`;
}
