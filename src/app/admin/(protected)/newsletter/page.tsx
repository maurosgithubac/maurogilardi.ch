import { requireAdmin } from "@/lib/admin-auth";
import { NewsletterManager } from "@/components/admin/management/newsletter-manager";
import { listNewsletterContacts } from "@/lib/beehiiv-admin";
import { loadBeehiivStats } from "@/lib/beehiiv-stats";

export const dynamic = "force-dynamic";

export default async function AdminNewsletterPage() {
  await requireAdmin();
  const [list, stats] = await Promise.all([listNewsletterContacts(), loadBeehiivStats()]);
  return <NewsletterManager contacts={list?.contacts ?? []} error={list ? list.error : "Beehiiv ist nicht konfiguriert (BEEHIIV_API_KEY, BEEHIIV_PUBLICATION_ID)."} stats={stats} />;
}
