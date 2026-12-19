import type { SupabaseClient } from "@supabase/supabase-js";
import type { GoennerAmountChange } from "@/lib/goenner-finance";

/** Betragswechsel laden (Migration 034). Fehlt die Tabelle noch, gibt es einfach keine Wechsel. */
export async function loadAmountChanges(supabase: SupabaseClient, memberId?: string): Promise<GoennerAmountChange[]> {
  let q = supabase.from("goenner_amount_changes").select("id,member_id,from_year,amount_chf,note").order("from_year", { ascending: true });
  if (memberId) q = q.eq("member_id", memberId);
  const { data, error } = await q;
  if (error) return [];
  return (data ?? []).map((c) => ({ ...c, amount_chf: Number(c.amount_chf) })) as GoennerAmountChange[];
}
