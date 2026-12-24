import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireActiveDoctorApi } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, zodFieldErrors } from "@/lib/domain/api";

const uuidSchema = z.string().uuid();
const archiveSchema = z.object({
  active: z.boolean({
    message: "Debe indicar el estado activo del paciente.",
  }),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const guard = await requireActiveDoctorApi();
  if (!guard.ok) {
    return guard.response;
  }

  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError("INVALID_ID", "Identificador de paciente no válido.", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(
      "INVALID_JSON",
      "El cuerpo de la solicitud no es válido.",
      400
    );
  }

  const parsed = archiveSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Revise los datos enviados.",
      400,
      zodFieldErrors(parsed.error)
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: updated, error } = await supabase
    .from("patients")
    .update({
      active: parsed.data.active,
      updated_by: guard.auth.userId,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    return apiError(
      "UPDATE_FAILED",
      "No se pudo actualizar el estado del paciente.",
      500
    );
  }

  if (!updated) {
    return apiError("NOT_FOUND", "Paciente no encontrado.", 404);
  }

  return apiOk({ patient: updated });
}
