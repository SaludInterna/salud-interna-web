import type { NextRequest } from "next/server";
import { requireActiveSysadminApi } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { staffInviteSchema } from "@/lib/validation/schemas";
import { apiError, apiOk, zodFieldErrors } from "@/lib/domain/api";

function mapAuthCreationError(error: {
  message?: string;
  code?: string;
  status?: number;
} | null) {
  const code = (error?.code ?? "").toLowerCase();
  const message = error?.message ?? "";
  const status = error?.status ?? 500;

  if (
    code === "email_exists" ||
    code === "user_already_exists" ||
    /already|exists|registered/i.test(message)
  ) {
    return {
      code: "USER_ALREADY_EXISTS",
      status: 409,
      message: "Ya existe una cuenta registrada con este correo electrónico.",
    };
  }

  if (
    status === 429 ||
    code === "over_email_send_rate_limit" ||
    /rate.?limit/i.test(message)
  ) {
    return {
      code: "EMAIL_RATE_LIMIT",
      status: 429,
      message:
        "Se alcanzó el límite temporal de envío de correos de invitación. Puede crear la cuenta asignando una contraseña temporal o intentar más tarde.",
    };
  }

  if (
    code === "email_address_not_authorized" ||
    /not authorized|smtp/i.test(message)
  ) {
    return {
      code: "EMAIL_NOT_AUTHORIZED",
      status: 400,
      message:
        "El servicio de correo predeterminado no autoriza enviar invitaciones a esta dirección. Asigne una contraseña temporal o configure un servidor SMTP personalizado.",
    };
  }

  return {
    code: "INVITE_FAILED",
    status: 500,
    message: "No se pudo crear o invitar al usuario.",
  };
}

export async function POST(request: NextRequest) {
  const guard = await requireActiveSysadminApi();
  if (!guard.ok) {
    return guard.response;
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

  const parsed = staffInviteSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Revise los campos ingresados.",
      400,
      zodFieldErrors(parsed.error)
    );
  }

  const { email, role, full_name, temporary_password } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data: existing } = await supabase
    .from("staff_profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (existing) {
    return apiError(
      "USER_ALREADY_EXISTS",
      "Ya existe una cuenta registrada con este correo electrónico.",
      409,
      { email: ["Este correo ya está registrado."] }
    );
  }

  const admin = createSupabaseAdminClient();
  let createdUserId: string | null = null;
  let deliveryMode: "invite_email" | "temporary_password" = "invite_email";

  if (temporary_password) {
    deliveryMode = "temporary_password";
    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password: temporary_password,
        email_confirm: true,
        user_metadata: full_name ? { full_name } : undefined,
      });

    if (createError || !created.user) {
      console.error("[admin/users/invite] createUser failed", {
        status: createError?.status,
        code: createError?.code,
      });
      const mapped = mapAuthCreationError(createError);
      return apiError(mapped.code, mapped.message, mapped.status);
    }

    createdUserId = created.user.id;
  } else {
    const redirectTo = `${request.nextUrl.origin}/auth/recuperar`;
    const { data: invited, error: inviteError } =
      await admin.auth.admin.inviteUserByEmail(email, {
        redirectTo,
        data: full_name ? { full_name } : undefined,
      });

    if (inviteError || !invited.user) {
      console.error("[admin/users/invite] inviteUserByEmail failed", {
        status: inviteError?.status,
        code: inviteError?.code,
      });
      const mapped = mapAuthCreationError(inviteError);
      return apiError(mapped.code, mapped.message, mapped.status);
    }

    createdUserId = invited.user.id;
  }

  const { data: profile, error: upsertError } = await admin
    .from("staff_profiles")
    .upsert(
      {
        id: createdUserId,
        email,
        role,
        status: "active",
        full_name,
      },
      { onConflict: "id" }
    )
    .select(
      "id, email, role, status, full_name, specialty, colegiado_number, created_at, updated_at"
    )
    .single();

  if (upsertError || !profile) {
    return apiError(
      "PROFILE_UPSERT_FAILED",
      "Se creó la cuenta pero no se pudo asignar el rol. Intente actualizar el usuario manualmente.",
      500
    );
  }

  return apiOk({ user: profile, deliveryMode }, 201);
}
