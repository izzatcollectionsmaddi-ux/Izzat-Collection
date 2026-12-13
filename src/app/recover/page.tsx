import { RecoverCardForm } from "@/components/customer/RecoverCardForm";

export const dynamic = "force-dynamic";

export default async function RecoverPage({
  searchParams,
}: {
  searchParams: Promise<{ shop?: string; error?: string }>;
}) {
  const { shop, error } = await searchParams;
  return <RecoverCardForm shopSlug={shop} initialError={error} />;
}
