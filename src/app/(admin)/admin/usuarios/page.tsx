import { requireActiveSysadminPage } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import {
  UsersManagementClient,
  type AdminStaffUser,
} from "@/components/admin/UsersManagementClient";

export default async function AdminUsersPage() {
  const auth = await requireActiveSysadminPage();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("staff_profiles")
    .select(
      "id, email, role, status, full_name, specialty, colegiado_number, created_at, updated_at"
    )
    .order("created_at", { ascending: false });

  const users: AdminStaffUser[] = (data ?? []).map((row) => ({
    ...row,
    role: (row.role as AdminStaffUser["role"]) ?? null,
    status: row.status as AdminStaffUser["status"],
  }));

  return (
    <AuthenticatedShell
      role="sysadmin"
      userName={auth.profile?.full_name || auth.email}
      userSubtitle="Administrador"
    >
      <UsersManagementClient
        initialUsers={users}
        currentUserId={auth.userId}
      />
    </AuthenticatedShell>
  );
}
