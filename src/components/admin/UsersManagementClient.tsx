"use client";

import { useState, type FormEvent } from "react";
import { UserPlus, X } from "lucide-react";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { EmptyState } from "@/components/ui/FeedbackStates";
import { Toast, type ToastTone } from "@/components/ui/Toast";

export interface AdminStaffUser {
  id: string;
  email: string;
  role: "doctor" | "sysadmin" | null;
  status: "pending" | "active" | "deactivated";
  full_name: string | null;
  specialty: string | null;
  colegiado_number: string | null;
  created_at: string;
  updated_at: string;
}

interface UsersManagementClientProps {
  initialUsers: AdminStaffUser[];
  currentUserId: string;
}

const ROLE_LABELS: Record<string, string> = {
  doctor: "Doctor",
  sysadmin: "Administrador",
};

const STATUS_LABELS: Record<AdminStaffUser["status"], string> = {
  active: "Activo",
  pending: "Pendiente",
  deactivated: "Desactivado",
};

const STATUS_TEXT_CLASSES: Record<AdminStaffUser["status"], string> = {
  active: "text-feedback-success",
  pending: "text-feedback-warning",
  deactivated: "text-ink-muted",
};

const STATUS_SORT_ORDER: Record<AdminStaffUser["status"], number> = {
  pending: 0,
  active: 1,
  deactivated: 2,
};

function sortUsers(list: AdminStaffUser[]): AdminStaffUser[] {
  return [...list].sort((a, b) => {
    const diff = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
    if (diff !== 0) return diff;
    return b.created_at.localeCompare(a.created_at);
  });
}

export function UsersManagementClient({
  initialUsers,
  currentUserId,
}: UsersManagementClientProps) {
  const [users, setUsers] = useState<AdminStaffUser[]>(() =>
    sortUsers(initialUsers)
  );
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(
    null
  );

  // Invite modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<"doctor" | "sysadmin">("doctor");
  const [invitePassword, setInvitePassword] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSubmitting, setInviteSubmitting] = useState(false);

  // Role / Approval modal state
  const [roleTarget, setRoleTarget] = useState<AdminStaffUser | null>(null);
  const [selectedRole, setSelectedRole] = useState<"doctor" | "sysadmin">(
    "doctor"
  );
  const [roleModalMode, setRoleModalMode] = useState<
    "approve" | "change_role" | "reactivate"
  >("change_role");
  const [roleSubmitting, setRoleSubmitting] = useState(false);

  // Deactivate confirmation state
  const [deactivateTarget, setDeactivateTarget] =
    useState<AdminStaffUser | null>(null);
  const [deactivateSubmitting, setDeactivateSubmitting] = useState(false);

  function upsertUserInList(updated: AdminStaffUser) {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === updated.id);
      const next = exists
        ? prev.map((u) => (u.id === updated.id ? updated : u))
        : [updated, ...prev];
      return sortUsers(next);
    });
  }

  async function handleInviteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviteError(null);
    setInviteSubmitting(true);

    try {
      const response = await fetch("/api/admin/users/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail,
          full_name: inviteName,
          role: inviteRole,
          temporary_password: invitePassword,
        }),
      });

      const payload = (await response.json()) as {
        data?: {
          user: AdminStaffUser;
          deliveryMode?: "invite_email" | "temporary_password";
        };
        error?: { message: string };
      };

      if (!response.ok || !payload.data?.user) {
        setInviteError(
          payload.error?.message ?? "No se pudo invitar al usuario."
        );
        return;
      }

      upsertUserInList(payload.data.user);
      setInviteOpen(false);
      setInviteEmail("");
      setInviteName("");
      setInviteRole("doctor");
      setInvitePassword("");
      setToast({
        message:
          payload.data.deliveryMode === "temporary_password"
            ? `Cuenta creada y activada para ${payload.data.user.email}.`
            : `Invitación enviada a ${payload.data.user.email}.`,
        tone: "success",
      });
    } catch {
      setInviteError("Error de conexión al invitar al usuario.");
    } finally {
      setInviteSubmitting(false);
    }
  }

  function openRoleModal(
    user: AdminStaffUser,
    mode: "approve" | "change_role" | "reactivate"
  ) {
    setRoleTarget(user);
    setRoleModalMode(mode);
    setSelectedRole(user.role ?? "doctor");
  }

  async function handleRoleModalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!roleTarget) return;

    setRoleSubmitting(true);
    setToast(null);
    try {
      const body: { role: "doctor" | "sysadmin"; status?: "active" } = {
        role: selectedRole,
      };
      if (roleModalMode === "approve" || roleModalMode === "reactivate") {
        body.status = "active";
      }

      const response = await fetch(`/api/admin/users/${roleTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const payload = (await response.json()) as {
        data?: { user: AdminStaffUser };
        error?: { message: string };
      };

      if (!response.ok || !payload.data?.user) {
        setToast({
          message:
            payload.error?.message ?? "No se pudo actualizar el usuario.",
          tone: "error",
        });
        return;
      }

      upsertUserInList(payload.data.user);
      setRoleTarget(null);
      setToast({
        message:
          roleModalMode === "approve"
            ? `Cuenta de ${payload.data.user.email} aprobada.`
            : roleModalMode === "reactivate"
              ? `Cuenta de ${payload.data.user.email} reactivada.`
              : `Rol de ${payload.data.user.email} actualizado.`,
        tone: "success",
      });
    } catch {
      setToast({
        message: "Error de conexión al actualizar el usuario.",
        tone: "error",
      });
    } finally {
      setRoleSubmitting(false);
    }
  }

  async function handleConfirmDeactivate() {
    if (!deactivateTarget) return;
    setDeactivateSubmitting(true);
    setToast(null);
    try {
      const response = await fetch(`/api/admin/users/${deactivateTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "deactivated" }),
      });

      const payload = (await response.json()) as {
        data?: { user: AdminStaffUser };
        error?: { message: string };
      };

      if (!response.ok || !payload.data?.user) {
        setToast({
          message:
            payload.error?.message ?? "No se pudo desactivar la cuenta.",
          tone: "error",
        });
        return;
      }

      upsertUserInList(payload.data.user);
      setDeactivateTarget(null);
      setToast({
        message: `Cuenta de ${payload.data.user.email} desactivada.`,
        tone: "success",
      });
    } catch {
      setToast({
        message: "Error de conexión al desactivar la cuenta.",
        tone: "error",
      });
    } finally {
      setDeactivateSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Gestión de usuarios
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Administra invitaciones, aprobaciones y roles del personal de la
            clínica.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setInviteError(null);
            setInviteOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Invitar usuario</span>
        </button>
      </div>

      {toast && (
        <Toast
          message={toast.message}
          tone={toast.tone}
          onDismiss={() => setToast(null)}
        />
      )}

      {users.length === 0 ? (
        <EmptyState
          title="No hay usuarios registrados"
          description="Invita al personal de la clínica para asignar sus roles de acceso."
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-border-subtle bg-surface md:block">
            <table className="min-w-full divide-y divide-border-subtle text-left text-sm">
              <thead className="bg-canvas text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Usuario
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Rol
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Estado
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {users.map((user) => {
                  const isSelf = user.id === currentUserId;
                  return (
                    <tr key={user.id} className="hover:bg-canvas/50">
                      <td className="px-5 py-4">
                        <p className="font-medium text-ink">
                          {user.full_name || "Sin nombre"}
                          {isSelf ? " (Tú)" : ""}
                        </p>
                        <p className="text-xs text-ink-muted">{user.email}</p>
                      </td>
                      <td className="px-5 py-4 text-ink">
                        {user.role ? ROLE_LABELS[user.role] : "Sin asignar"}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`font-medium ${STATUS_TEXT_CLASSES[user.status]}`}
                        >
                          {STATUS_LABELS[user.status]}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {user.status === "pending" && (
                            <button
                              type="button"
                              onClick={() => openRoleModal(user, "approve")}
                              className="min-h-[36px] rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                            >
                              Aprobar
                            </button>
                          )}

                          {user.status === "active" && !isSelf && (
                            <button
                              type="button"
                              onClick={() => openRoleModal(user, "change_role")}
                              className="min-h-[36px] rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
                            >
                              Cambiar rol
                            </button>
                          )}

                          {user.status === "deactivated" && (
                            <button
                              type="button"
                              onClick={() => openRoleModal(user, "reactivate")}
                              className="min-h-[36px] rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-brand-primary hover:bg-canvas"
                            >
                              Reactivar
                            </button>
                          )}

                          {user.status !== "deactivated" && !isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeactivateTarget(user)}
                              className="min-h-[36px] rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-feedback-danger hover:bg-red-50"
                            >
                              Desactivar
                            </button>
                          )}

                          {isSelf && (
                            <span className="text-xs text-ink-muted">
                              Sesión actual
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {users.map((user) => {
              const isSelf = user.id === currentUserId;
              return (
                <article
                  key={user.id}
                  className="rounded-xl border border-border-subtle bg-surface p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">
                        {user.full_name || "Sin nombre"}
                        {isSelf ? " (Tú)" : ""}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {user.email}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-medium ${STATUS_TEXT_CLASSES[user.status]}`}
                    >
                      {STATUS_LABELS[user.status]}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-ink-muted">
                    Rol:{" "}
                    <span className="font-medium text-ink">
                      {user.role ? ROLE_LABELS[user.role] : "Sin asignar"}
                    </span>
                  </p>

                  {!isSelf && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {user.status === "pending" && (
                        <button
                          type="button"
                          onClick={() => openRoleModal(user, "approve")}
                          className="min-h-[44px] flex-1 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                        >
                          Aprobar
                        </button>
                      )}
                      {user.status === "active" && (
                        <button
                          type="button"
                          onClick={() => openRoleModal(user, "change_role")}
                          className="min-h-[44px] flex-1 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-canvas"
                        >
                          Cambiar rol
                        </button>
                      )}
                      {user.status === "deactivated" && (
                        <button
                          type="button"
                          onClick={() => openRoleModal(user, "reactivate")}
                          className="min-h-[44px] flex-1 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-brand-primary hover:bg-canvas"
                        >
                          Reactivar
                        </button>
                      )}
                      {user.status !== "deactivated" && (
                        <button
                          type="button"
                          onClick={() => setDeactivateTarget(user)}
                          className="min-h-[44px] flex-1 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-feedback-danger hover:bg-red-50"
                        >
                          Desactivar
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Invite User Modal */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onClick={() => {
            if (!inviteSubmitting) setInviteOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-user-title"
            className="w-full max-w-md rounded-xl border border-border-subtle bg-surface p-6 shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id="invite-user-title"
                className="text-base font-semibold text-ink"
              >
                Invitar usuario
              </h2>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                disabled={inviteSubmitting}
                aria-label="Cerrar diálogo"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {inviteError && (
              <div className="mt-4">
                <Toast message={inviteError} tone="error" />
              </div>
            )}

            <form onSubmit={handleInviteSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="invite-email"
                  className="block text-sm font-medium text-ink"
                >
                  Correo electrónico
                  <span aria-hidden="true" className="ml-1 text-feedback-danger">
                    *
                  </span>
                </label>
                <input
                  id="invite-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  disabled={inviteSubmitting}
                  placeholder="doctor@clinica.com"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                />
              </div>

              <div>
                <label
                  htmlFor="invite-name"
                  className="block text-sm font-medium text-ink"
                >
                  Nombre completo{" "}
                  <span className="font-normal text-ink-muted">(opcional)</span>
                </label>
                <input
                  id="invite-name"
                  type="text"
                  value={inviteName}
                  onChange={(event) => setInviteName(event.target.value)}
                  disabled={inviteSubmitting}
                  placeholder="Dr. Adolfo Acevedo"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                />
              </div>

              <div>
                <label
                  htmlFor="invite-role"
                  className="block text-sm font-medium text-ink"
                >
                  Rol
                  <span aria-hidden="true" className="ml-1 text-feedback-danger">
                    *
                  </span>
                </label>
                <select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(event) =>
                    setInviteRole(event.target.value as "doctor" | "sysadmin")
                  }
                  disabled={inviteSubmitting}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                >
                  <option value="doctor">Doctor</option>
                  <option value="sysadmin">Administrador</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="invite-password"
                  className="block text-sm font-medium text-ink"
                >
                  Contraseña temporal{" "}
                  <span className="font-normal text-ink-muted">(opcional)</span>
                </label>
                <input
                  id="invite-password"
                  type="password"
                  autoComplete="new-password"
                  value={invitePassword}
                  onChange={(event) => setInvitePassword(event.target.value)}
                  disabled={inviteSubmitting}
                  placeholder="Dejar en blanco para enviar invitación por correo"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                />
                <p className="mt-1 text-xs text-ink-muted">
                  Si ingresas una contraseña (mín. 8 caracteres), la cuenta se
                  activa de inmediato sin enviar correo.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  disabled={inviteSubmitting}
                  className="min-h-[44px] rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-canvas"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={inviteSubmitting}
                  className="min-h-[44px] rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {inviteSubmitting
                    ? "Procesando..."
                    : invitePassword.trim().length > 0
                      ? "Crear usuario"
                      : "Enviar invitación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approve / Change Role / Reactivate Modal */}
      {roleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onClick={() => {
            if (!roleSubmitting) setRoleTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-modal-title"
            className="w-full max-w-md rounded-xl border border-border-subtle bg-surface p-6 shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id="role-modal-title"
                className="text-base font-semibold text-ink"
              >
                {roleModalMode === "approve"
                  ? "Aprobar usuario"
                  : roleModalMode === "reactivate"
                    ? "Reactivar usuario"
                    : "Cambiar rol"}
              </h2>
              <button
                type="button"
                onClick={() => setRoleTarget(null)}
                disabled={roleSubmitting}
                aria-label="Cerrar diálogo"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-2 text-sm text-ink-muted">{roleTarget.email}</p>

            <form onSubmit={handleRoleModalSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="assign-role"
                  className="block text-sm font-medium text-ink"
                >
                  Rol asignado
                </label>
                <select
                  id="assign-role"
                  value={selectedRole}
                  onChange={(event) =>
                    setSelectedRole(event.target.value as "doctor" | "sysadmin")
                  }
                  disabled={roleSubmitting}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                >
                  <option value="doctor">Doctor</option>
                  <option value="sysadmin">Administrador</option>
                </select>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setRoleTarget(null)}
                  disabled={roleSubmitting}
                  className="min-h-[44px] rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-canvas"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={roleSubmitting}
                  className="min-h-[44px] rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {roleSubmitting
                    ? "Guardando..."
                    : roleModalMode === "approve"
                      ? "Aprobar y activar"
                      : roleModalMode === "reactivate"
                        ? "Reactivar cuenta"
                        : "Guardar rol"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate Confirmation Modal */}
      <ConfirmModal
        open={deactivateTarget !== null}
        title="Desactivar usuario"
        description={
          deactivateTarget
            ? `¿Desea desactivar la cuenta de ${deactivateTarget.email}? El usuario perderá el acceso inmediatamente, pero su historial de autoría se conservará intacto.`
            : ""
        }
        confirmLabel="Desactivar"
        tone="danger"
        isSubmitting={deactivateSubmitting}
        onCancel={() => setDeactivateTarget(null)}
        onConfirm={handleConfirmDeactivate}
      />
    </div>
  );
}
