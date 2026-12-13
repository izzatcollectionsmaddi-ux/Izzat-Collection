import { UnsubscribeClient } from "@/components/customer/UnsubscribeClient";

export const dynamic = "force-dynamic";

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <UnsubscribeClient token={token ?? ""} />;
}
