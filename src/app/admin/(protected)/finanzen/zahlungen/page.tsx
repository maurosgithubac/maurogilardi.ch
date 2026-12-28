import { requireAdmin } from "@/lib/admin-auth";
import { FinancePayments } from "@/components/admin/finance/finance-payments";
import { loadFinanceData } from "@/lib/finance-load";

export const dynamic = "force-dynamic";

export default async function AdminFinanzenZahlungenPage() {
  await requireAdmin();
  const data = await loadFinanceData();
  return <FinancePayments data={data} />;
}
