import { FinanceMatrix } from "@/components/admin/finance/finance-matrix";
import { loadFinanceData } from "@/lib/finance-load";

export const dynamic = "force-dynamic";

/** Zahlungen pro Kontakt und Saison (ohne Status; der steht in der Gesamtübersicht). */
export default async function AdminFinanzenMatrixPage() {
  const data = await loadFinanceData();
  return <FinanceMatrix data={data} />;
}
