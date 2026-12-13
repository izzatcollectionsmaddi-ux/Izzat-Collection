import { NextResponse } from "next/server";
import { BRAND_EMBLEM_PATH } from "@/lib/brand";
import { getCustomerCardViewByToken } from "@/lib/cards";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const view = await getCustomerCardViewByToken(token);
  const shopName = view?.shop.name ?? "Izzat Collections";
  const iconUrl = view?.shop.logo_url?.trim() || BRAND_EMBLEM_PATH;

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
    background_color: "#F7F3EC",
    theme_color: "#D9663B",
    icons: [
      {
        src: iconUrl,
        sizes: "1254x1254",
        type: "image/png",
        purpose: "any maskable",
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
