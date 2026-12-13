import { NextResponse } from "next/server";
import { getCustomerCardViewByToken } from "@/lib/cards";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const view = await getCustomerCardViewByToken(token);
  const shopName = view?.shop.name ?? "ShopCard";

  const manifest = {
    name: `${shopName} Loyalty Card`,
    short_name: shopName.slice(0, 14),
    description: view
      ? `Collect ${view.shop.stamps_required} stamps at ${shopName} for a free ${view.shop.reward_text}.`
      : "Digital shop loyalty card",
    start_url: `/c/${encodeURIComponent(token)}`,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fafaf9",
    theme_color: "#059669",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };

  return new NextResponse(JSON.stringify(manifest), {
    status: 200,
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}
