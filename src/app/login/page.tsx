import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/guards";
import { getHomeRouteForStaff } from "@/lib/auth/routing";
import { LoginForm } from "@/components/auth/LoginForm";

interface LoginPageProps {
  searchParams: Promise<{ error?: string; reset?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const auth = await getAuthContext();
  if (auth) {
    redirect(getHomeRouteForStaff(auth.role, auth.status));
  }

  const params = await searchParams;
  const initialError =
    params.error === "auth_callback_failed"
      ? "El enlace de acceso no es válido o ha expirado. Intente iniciar sesión nuevamente."
      : null;
  const initialNotice =
    params.reset === "success"
      ? "Su contraseña se actualizó correctamente. Ahora puede iniciar sesión."
      : null;

  return (
    <LoginForm initialError={initialError} initialNotice={initialNotice} />
  );
}
