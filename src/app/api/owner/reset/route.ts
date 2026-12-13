import { NextResponse } from "next/server";
import { requireOwnerWithShop } from "@/lib/owner/auth";

export async function POST(request: Request) {
  const ownerCtx = await requireOwnerWithShop();
  if (!ownerCtx.ok) return ownerCtx.response;

  const { user, shop, admin } = ownerCtx;

  let body: { cardId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const cardId = body.cardId?.trim() ?? "";
  if (!cardId) {
    return NextResponse.json({ error: "cardId is required" }, { status: 400 });
  }

  const { data: card } = await admin
    .from("cards")
    .select("id, shop_id")
    .eq("id", cardId)
    .maybeSingle();

  if (!card) {
    return NextResponse.json({ error: "Card not found" }, { status: 404 });
  }
  if (card.shop_id !== shop.id) {
    return NextResponse.json(
      { error: "This card belongs to a different shop." },
      { status: 403 }
    );
  }

  const { data: rpcRows, error: rpcError } = await admin.rpc(
    "redeem_and_reset_card",
    {
      p_card_id: card.id,
      p_owner_id: user.id,
    }
  );

  if (rpcError || !Array.isArray(rpcRows) || rpcRows.length === 0) {
    return NextResponse.json(
      { error: "Could not reset loyalty card" },
      { status: 500 }
    );
  }

  const result = rpcRows[0] as {
    status: "reset" | "not_ready" | "forbidden" | "not_found";
    stamp_count: number;
    stamps_required: number;
    completed_count: number;
  };

  if (result.status === "not_ready") {
    return NextResponse.json(
      {
        error: `Card has ${result.stamp_count}/${result.stamps_required} stamps and is not ready for redemption yet.`,
      },
      { status: 409 }
    );
  }
  if (result.status === "forbidden") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (result.status === "not_found") {
    return NextResponse.json({ error: "Card not found" }, { status: 404 });
  }

  return NextResponse.json({
    status: "reset",
    cardId: card.id,
    stampCount: result.stamp_count,
    stampsRequired: result.stamps_required,
    completedCount: result.completed_count,
  });
}
