import { requireAdmin } from "@/lib/admin-auth";
import { ExpensesClient } from "@/components/admin/finance/expenses-client";
import { EXPENSE_COLUMNS, type ExpenseCategory, type ExpenseRow, type ExpenseTag } from "@/lib/expenses";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

export const dynamic = "force-dynamic";

export default async function AdminAusgabenPage() {
  await requireAdmin();
  const supabase = await createSupabaseUserServerClient();
  const [rowsRes, catRes, tagRes] = await Promise.all([
    supabase.from("expense_transactions").select(EXPENSE_COLUMNS).order("booked_on", { ascending: false }).order("created_at", { ascending: false }).limit(5000),
    supabase.from("expense_categories").select("id,name,area,color,sort").order("sort"),
    supabase.from("expense_tags").select("id,name,color").order("name"),
  ]);

  const missing = Boolean(rowsRes.error || catRes.error || tagRes.error);
  const rows = ((rowsRes.data ?? []) as Record<string, unknown>[]).map((r) => ({
    ...r,
    amount_chf: Number(r.amount_chf),
    original_amount: r.original_amount == null ? null : Number(r.original_amount),
    tags: Array.isArray(r.tags) ? r.tags : [],
  })) as unknown as ExpenseRow[];

  return (
    <ExpensesClient
      initialRows={rows}
      initialCategories={(catRes.data ?? []) as ExpenseCategory[]}
      initialTags={(tagRes.data ?? []) as ExpenseTag[]}
      setupMissing={missing}
    />
  );
}
