import { FinanceMatrix, type MatrixStatus } from "@/components/admin/finance/finance-matrix";
import { loadFinanceData } from "@/lib/finance-load";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ status?: string }>;

const STATUSES: MatrixStatus[] = ["all", "open", "arrears", "paid"];

export default async function AdminFinanzenMatrixPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as MatrixStatus) ? (sp.status as MatrixStatus) : "all";
  const data = await loadFinanceData();
  return <FinanceMatrix data={data} initialStatus={status} />;
}
