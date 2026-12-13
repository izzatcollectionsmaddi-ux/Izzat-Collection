import { NextResponse } from "next/server";
import { requireOwnerWithShop } from "@/lib/owner/auth";
import { validateCustomerFields } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { shop, admin } = ownerCtx;
  const { customerId } = await context.params;
  if (!customerId) {
    return NextResponse.json({ error: "Customer ID required" }, { status: 400 });
  }

  let body: { name?: string; email?: string; phone?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { data: existing } = await admin
    .from("customers")
    .select("id, shop_id, name, email, phone")
    .eq("id", customerId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }
  if (existing.shop_id !== shop.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const validated = validateCustomerFields({
    name: body.name ?? existing.name,
    email: body.email ?? existing.email,
    phone: body.phone ?? existing.phone,
  });
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const { name, email, phone } = validated;

  // Check duplicate email or phone belonging to another customer in the same shop
  const [{ data: dupEmail }, { data: dupPhone }] = await Promise.all([
    admin
      .from("customers")
      .select("id")
      .eq("shop_id", shop.id)
      .ilike("email", email)
      .neq("id", customerId)
      .maybeSingle(),
    admin
      .from("customers")
      .select("id")
      .eq("shop_id", shop.id)
      .eq("phone", phone)
      .neq("id", customerId)
      .maybeSingle(),
  ]);

  if (dupEmail) {
    return NextResponse.json(
      { error: "Another customer in your shop already uses this email." },
      { status: 409 }
    );
  }
  if (dupPhone) {
    return NextResponse.json(
      { error: "Another customer in your shop already uses this phone number." },
      { status: 409 }
    );
  }

  const { data: updated, error: updateErr } = await admin
    .from("customers")
    .update({ name, email, phone })
    .eq("id", customerId)
    .eq("shop_id", shop.id)
    .select("id, name, email, phone")
    .single();

  if (updateErr || !updated) {
    if (updateErr?.code === "23505") {
      return NextResponse.json(
        { error: "Another customer already uses this email or phone." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Could not update customer" },
      { status: 500 }
    );
  }

  return NextResponse.json({ customer: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { shop, admin } = ownerCtx;
  const { customerId } = await context.params;
  if (!customerId) {
    return NextResponse.json({ error: "Customer ID required" }, { status: 400 });
  }

  const { data: existing } = await admin
    .from("customers")
    .select("id, shop_id")
    .eq("id", customerId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }
  if (existing.shop_id !== shop.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { error: deleteErr } = await admin
    .from("customers")
    .delete()
    .eq("id", customerId)
    .eq("shop_id", shop.id);

  if (deleteErr) {
    return NextResponse.json(
      { error: "Could not delete customer" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, deletedCustomerId: customerId });
}
