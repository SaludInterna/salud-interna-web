import { PasswordResetForm } from "@/components/auth/PasswordResetForm";

interface RecuperarPageProps {
  searchParams: Promise<{ mode?: string }>;
}

export default async function RecuperarPage({
  searchParams,
}: RecuperarPageProps) {
  const params = await searchParams;
  const initialMode =
    params.mode === "update"
      ? "update"
      : params.mode === "invite"
        ? "invite"
        : "request";

  return <PasswordResetForm initialMode={initialMode} />;
}
