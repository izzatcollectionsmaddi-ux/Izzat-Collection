import type { SupabaseClient, User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Shop } from "@/types/database";

export interface AuthenticatedOwnerResult {
  user: User;
  shop: Shop | null;
  admin: SupabaseClient;
}

export async function getAuthenticatedOwnerContext(): Promise<
  | { ok: true; data: AuthenticatedOwnerResult }
  | { ok: false; response: NextResponse }
> {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Authentication required" },
          { status: 401 }
        ),
      };
    }

    const admin = createAdminSupabaseClient();
    const { data: shop, error: shopError } = await admin
      .from("shops")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (shopError) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Failed to load shop profile" },
          { status: 500 }
        ),
      };
    }

    return {
      ok: true,
      data: {
        user,
        shop: (shop as Shop | null) ?? null,
        admin,
      },
    };
  } catch (err) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Server authentication check failed",
        },
        { status: 500 }
      ),
    };
  }
}

export async function requireOwnerWithShop(): Promise<
  | { ok: true; user: User; shop: Shop; admin: SupabaseClient }
  | { ok: false; response: NextResponse }
> {
  const ctx = await getAuthenticatedOwnerContext();
  if (!ctx.ok) {
    return ctx;
  }
  if (!ctx.data.shop) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Please set up your shop profile first" },
        { status: 400 }
      ),
    };
  }
  return {
    ok: true,
    user: ctx.data.user,
    shop: ctx.data.shop,
    admin: ctx.data.admin,
  };
}
