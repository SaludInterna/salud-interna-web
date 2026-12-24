import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireActiveSysadminApi } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { staffUpdateSchema } from "@/lib/validation/schemas";
import { apiError, apiOk, zodFieldErrors } from "@/lib/domain/api";

const uuidSchema = z.string().uuid();

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const guard = await requireActiveSysadminApi();
  if (!guard.ok) {
    return guard.response;
  }

  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError("INVALID_ID", "Identificador de usuario no válido.", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "El cuerpo de la solicitud no es válido.", 400);
  }

  const parsed = staffUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Revise los datos enviados.",
      400,
      zodFieldErrors(parsed.error)
    );
  }

  const { role, status } = parsed.data;
  if (role === undefined && status === undefined) {
    return apiError(
      "NO_CHANGES",
      "Debe especificar un rol o estado para actualizar.",
      400
    );
  }

  // Prevent sysadmin from locking themselves out
  if (id === guard.auth.userId) {
    if (status === "deactivated" || (role !== undefined && role !== "sysadmin")) {
      return apiError(
        "SELF_LOCKOUT_PREVENTED",
        "No puede desactivar su propia cuenta ni quitarse el rol de administrador.",
        400
      );
    }
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: fetchError } = await supabase
    .from("staff_profiles")
    .select("id, role, status")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return apiError(
      "DATABASE_ERROR",
      "No se pudo consultar el usuario.",
      500
    );
  }

  if (!existing) {
    return apiError("NOT_FOUND", "Usuario no encontrado.", 404);
  }

  const nextRole = role !== undefined ? role : existing.role;
  const nextStatus = status !== undefined ? status : existing.status;

  if (nextStatus === "active" && !nextRole) {
    return apiError(
      "ROLE_REQUIRED",
      "Debe asignar un rol antes de activar esta cuenta.",
      400,
      { role: ["Seleccione un rol para activar al usuario."] }
    );
  }

  const { data: updated, error: updateError } = await supabase
    .from("staff_profiles")
    .update({
      role: nextRole,
      status: nextStatus,
    })
    .eq("id", id)
    .select(
      "id, email, role, status, full_name, specialty, colegiado_number, created_at, updated_at"
    )
    .single();

  if (updateError || !updated) {
    return apiError(
      "UPDATE_FAILED",
      "No se pudo actualizar la cuenta del usuario.",
      500
    );
  }

  // Synchronize Auth ban status when deactivating or reactivating
  if (status === "deactivated" || status === "active") {
    const admin = createSupabaseAdminClient();
    const banDuration = status === "deactivated" ? "876000h" : "none";
    const { error: authErr } = await admin.auth.admin.updateUserById(id, {
      ban_duration: banDuration,
    });

    if (authErr) {
      return apiError(
        "AUTH_SYNC_FAILED",
        "Se actualizó el perfil pero falló la sincronización del acceso en Auth.",
        500
      );
    }
  }

  return apiOk({ user: updated });
}
