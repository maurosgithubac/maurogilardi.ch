import { requireAdmin } from "@/lib/admin-auth";
import { InvoiceHistory } from "@/components/admin/finance/invoice-history";
import { isMissingInvoicesTable, type InvoiceEventRow, type InvoiceRow } from "@/lib/invoices";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

export const dynamic = "force-dynamic";

export default async function AdminRechnungsverlaufPage({ searchParams }: { searchParams: Promise<{ nr?: string }> }) {
  await requireAdmin();
  const { nr } = await searchParams;
  const supabase = await createSupabaseUserServerClient();
  const [invRes, evRes] = await Promise.all([
    supabase.from("invoices").select("id,number,member_id,contact_id,recipient_name,recipient_email,year,issue_date,due_date,items,total_chf,status,reminder_level,note,created_at,updated_at").order("issue_date", { ascending: false }),
    supabase.from("invoice_events").select("id,invoice_id,kind,amount_chf,note,created_at").order("created_at", { ascending: true }),
  ]);
  const missing = isMissingInvoicesTable(invRes.error?.message) || Boolean(invRes.error);
  const invoices = ((invRes.data ?? []) as InvoiceRow[]).map((i) => ({ ...i, total_chf: Number(i.total_chf) }));
  const events = ((evRes.data ?? []) as InvoiceEventRow[]).map((e) => ({ ...e, amount_chf: e.amount_chf == null ? null : Number(e.amount_chf) }));
  return <InvoiceHistory invoices={invoices} events={events} missing={missing} error={invRes.error?.message ?? null} focusNumber={typeof nr === "string" ? nr : undefined} />;
}
