import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { isUuid, pickExpensePatch } from "@/lib/expenses";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

/** Mehrere Buchungen auf einmal ändern: Felder setzen und/oder einen Tag hinzufügen bzw. entfernen. */
export async function POST(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: { ids?: unknown; set?: unknown; addTag?: unknown; removeTag?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Ungültige Eingabe." }, { status: 400 });
  }
  const ids = Array.isArray(body.ids) ? body.ids.filter(isUuid).slice(0, 1000) : [];
  if (ids.length === 0) return NextResponse.json({ error: "Keine Buchungen gewählt." }, { status: 400 });
  const set = body.set && typeof body.set === "object" ? pickExpensePatch(body.set as Record<string, unknown>) : null;
  if (set && "tags" in set) delete set.tags; // Tags nur über addTag/removeTag, sonst gehen bestehende verloren
  const addTag = typeof body.addTag === "string" ? body.addTag.trim().slice(0, 40) : "";
  const removeTag = typeof body.removeTag === "string" ? body.removeTag.trim().slice(0, 40) : "";
  if (!set && !addTag && !removeTag) return NextResponse.json({ error: "Nichts zu ändern." }, { status: 400 });

  const supabase = await createSupabaseUserServerClient();
  if (set && Object.keys(set).length) {
    const { error } = await supabase.from("expense_transactions").update({ ...set, updated_at: new Date().toISOString() }).in("id", ids);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (addTag || removeTag) {
    if (addTag) await supabase.from("expense_tags").upsert({ name: addTag }, { onConflict: "name", ignoreDuplicates: true });
    const { error } = await supabase.rpc("expense_bulk_tag", { ids, add_tag: addTag || null, remove_tag: removeTag || null });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, count: ids.length });
}
