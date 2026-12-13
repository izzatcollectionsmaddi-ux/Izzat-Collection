import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function loadDotEnvIfPresent(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function slugify(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}

async function main(): Promise<void> {
  loadDotEnvIfPresent(path.resolve(process.cwd(), ".env.local"));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const ownerPassword = process.env.OWNER_PASSWORD ?? "";

  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment."
    );
  }
  if (!ownerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ownerEmail)) {
    throw new Error("Please set a valid OWNER_EMAIL in .env.local.");
  }
  if (ownerPassword.length < 8) {
    throw new Error(
      "Please set OWNER_PASSWORD (at least 8 characters) in .env.local."
    );
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Look up existing user by email so script is safe to run twice
  let ownerId: string | null = null;
  let page = 1;
  while (!ownerId) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) {
      throw new Error(`Failed to list auth users: ${error.message}`);
    }
    const found = data.users.find(
      (u) => u.email?.toLowerCase() === ownerEmail
    );
    if (found) {
      ownerId = found.id;
      break;
    }
    if (data.users.length < 200) break;
    page += 1;
  }

  if (ownerId) {
    const { error: updateErr } = await admin.auth.admin.updateUserById(
      ownerId,
      {
        password: ownerPassword,
        email_confirm: true,
      }
    );
    if (updateErr) {
      throw new Error(`Failed to update owner user: ${updateErr.message}`);
    }
    console.log(`Updated existing owner account (${ownerEmail}).`);
  } else {
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email: ownerEmail,
        password: ownerPassword,
        email_confirm: true,
      });
    if (createErr || !created.user) {
      throw new Error(
        `Failed to create owner user: ${createErr?.message ?? "unknown error"}`
      );
    }
    ownerId = created.user.id;
    console.log(`Created owner account (${ownerEmail}).`);
  }

  // Create initial shop row if this owner does not have one yet
  const { data: existingShop, error: shopLookupErr } = await admin
    .from("shops")
    .select("id, slug, name")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (shopLookupErr) {
    throw new Error(`Failed to check shops table: ${shopLookupErr.message}`);
  }

  if (existingShop) {
    console.log(
      `Shop already exists ("${existingShop.name}", slug: ${existingShop.slug}).`
    );
    return;
  }

  const shopName = process.env.OWNER_SHOP_NAME?.trim() || "My Shop";
  const rewardText =
    process.env.OWNER_REWARD_TEXT?.trim() || "Free Loyalty Gift";
  const baseSlug = slugify(shopName) || "my-shop";

  const { data: slugTaken } = await admin
    .from("shops")
    .select("id")
    .eq("slug", baseSlug)
    .maybeSingle();

  const finalSlug = slugTaken
    ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`
    : baseSlug;

  const { data: createdShop, error: insertShopErr } = await admin
    .from("shops")
    .insert({
      owner_id: ownerId,
      name: shopName,
      slug: finalSlug,
      reward_text: rewardText,
      stamps_required: 5,
      allow_self_registration: false,
      default_language: "en",
    })
    .select("id, slug, name")
    .single();

  if (insertShopErr || !createdShop) {
    throw new Error(
      `Failed to create initial shop: ${insertShopErr?.message ?? "unknown error"}`
    );
  }

  console.log(
    `Created shop "${createdShop.name}" (slug: ${createdShop.slug}). Remember to change your password after first login!`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
