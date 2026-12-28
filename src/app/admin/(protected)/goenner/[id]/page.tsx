import { requireAdmin } from "@/lib/admin-auth";
import { notFound } from "next/navigation";
import { AdminGoennerMemberDetailClient } from "@/components/admin-goenner-member-detail-client";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";
import type { GoennerMemberRow, GoennerPaymentRow } from "@/lib/goenner-finance";
import type { InvoiceRow } from "@/lib/invoices";
import { loadAmountChanges } from "@/lib/goenner-amounts";

export default async function AdminGoennerMemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createSupabaseUserServerClient();
  const { data: member } = await supabase.from("goenner_members").select("*").eq("id", id).maybeSingle();
  if (!member) notFound();

  const ors = [`member_id.eq.${id}`, member.inquiry_id ? `inquiry_id.eq.${member.inquiry_id}` : null].filter(Boolean).join(",");
  const [{ data: payments }, invRes, changes] = await Promise.all([
    supabase.from("goenner_payments").select("*").eq("member_id", id).order("paid_on", { ascending: false }),
    supabase.from("invoices").select("*").or(ors).order("issue_date", { ascending: false }).order("number", { ascending: false }),
    loadAmountChanges(supabase, id),
  ]);
  // Ohne Migration 033 gibt es inquiry_id noch nicht: dann nur nach member_id suchen
  const invoicesRes =
    invRes.error && member.inquiry_id
      ? await supabase.from("invoices").select("*").eq("member_id", id).order("issue_date", { ascending: false })
      : invRes;

  return (
    <AdminGoennerMemberDetailClient
      member={member as GoennerMemberRow}
      payments={(payments as GoennerPaymentRow[]) ?? []}
      invoices={((invoicesRes.data ?? []) as InvoiceRow[]).map((i) => ({ ...i, total_chf: Number(i.total_chf) }))}
      invoicesMissing={Boolean(invoicesRes.error)}
      changes={changes}
    />
  );
}
