import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiOk } from "@/lib/domain/api";

export async function POST() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  return apiOk({ signedOut: true });
}
