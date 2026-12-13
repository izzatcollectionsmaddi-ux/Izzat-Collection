import { redirect } from "next/navigation";
import { OwnerLoginForm } from "@/components/owner/OwnerLoginForm";
import { isSupabaseConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function OwnerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const configured = isSupabaseConfigured();

  if (configured) {
    try {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        redirect("/owner/dashboard");
      }
    } catch {
      // Show login form if session lookup fails
    }
  }

  return <OwnerLoginForm supabaseReady={configured} authError={error} />;
}
