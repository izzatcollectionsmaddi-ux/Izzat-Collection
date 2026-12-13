import { redirect } from "next/navigation";
import { OwnerResetPasswordForm } from "@/components/owner/OwnerResetPasswordForm";
import { isSupabaseConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function OwnerResetPasswordPage() {
  if (!isSupabaseConfigured()) {
    redirect("/owner/login");
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/owner/login");
  }

  return <OwnerResetPasswordForm email={user.email ?? ""} />;
}
