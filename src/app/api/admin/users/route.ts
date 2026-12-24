import { requireActiveSysadminApi } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk } from "@/lib/domain/api";

const STATUS_SORT_ORDER: Record<string, number> = {
  pending: 0,
  active: 1,
  deactivated: 2,
};

export async function GET() {
  const guard = await requireActiveSysadminApi();
  if (!guard.ok) {
    return guard.response;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("staff_profiles")
    .select(
      "id, email, role, status, full_name, specialty, colegiado_number, created_at, updated_at"
    )
    .order("created_at", { ascending: false });

  if (error) {
    return apiError(
      "DATABASE_ERROR",
      "No se pudo obtener la lista de usuarios.",
      500
    );
  }

  const sorted = [...(data ?? [])].sort((a, b) => {
    const orderDiff =
      (STATUS_SORT_ORDER[a.status] ?? 99) - (STATUS_SORT_ORDER[b.status] ?? 99);
    if (orderDiff !== 0) {
      return orderDiff;
    }
    return b.created_at.localeCompare(a.created_at);
  });

  return apiOk({ users: sorted });
}
