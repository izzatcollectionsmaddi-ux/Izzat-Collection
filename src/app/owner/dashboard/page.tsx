import { redirect } from "next/navigation";
import { OwnerDashboardClient } from "@/components/owner/OwnerDashboardClient";
import { isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Shop } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function OwnerDashboardPage() {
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

  const admin = createAdminSupabaseClient();
  const { data: shop } = await admin
    .from("shops")
    .select("*")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  return (
    <OwnerDashboardClient
      initialShop={(shop as Shop | null) ?? null}
      ownerEmail={user.email ?? ""}
    />
  );
}
