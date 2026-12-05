import { NewsletterManager } from "@/components/admin/management/newsletter-manager";
import { listNewsletterContacts } from "@/lib/beehiiv-admin";
import { loadBeehiivStats } from "@/lib/beehiiv-stats";

export const dynamic = "force-dynamic";

export default async function AdminNewsletterPage() {
  const [list, stats] = await Promise.all([listNewsletterContacts(), loadBeehiivStats()]);
  return <NewsletterManager contacts={list?.contacts ?? []} error={list ? list.error : "Beehiiv ist nicht konfiguriert (BEEHIIV_API_KEY, BEEHIIV_PUBLICATION_ID)."} stats={stats} />;
}
