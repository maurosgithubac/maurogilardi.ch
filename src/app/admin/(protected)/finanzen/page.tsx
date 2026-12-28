import { requireAdmin } from "@/lib/admin-auth";
import { FinanceCockpit } from "@/components/admin/finance/finance-cockpit";
import { GOENNER_FINANCE_START_YEAR } from "@/lib/goenner-finance";
import { loadFinanceData } from "@/lib/finance-load";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ year?: string }>;

export default async function AdminFinanzenPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const current = new Date().getFullYear();
  const y = Number(sp.year);
  const year = Number.isInteger(y) && y >= GOENNER_FINANCE_START_YEAR && y <= current ? y : current;
  const data = await loadFinanceData();
  return <FinanceCockpit data={data} year={year} />;
}
