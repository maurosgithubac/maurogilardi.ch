import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { isUuid, pickExpensePatch } from "@/lib/expenses";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

/** Eine Buchung ändern (Kategorie, Bereich, Fix/Variabel, Tags, Notiz, geprüft, gezählt). */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ error: "Ungültige ID." }, { status: 400 });
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Ungültige Eingabe." }, { status: 400 });
  }
  const patch = pickExpensePatch(body);
  if (!patch) return NextResponse.json({ error: "Nichts zu ändern." }, { status: 400 });
  const supabase = await createSupabaseUserServerClient();
  // Neue Tags gleich in die Tag-Liste aufnehmen, damit sie im Filter erscheinen
  if (Array.isArray(patch.tags) && patch.tags.length) {
    await supabase.from("expense_tags").upsert((patch.tags as string[]).map((name) => ({ name })), { onConflict: "name", ignoreDuplicates: true });
  }
  const { data, error } = await supabase
    .from("expense_transactions")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Buchung nicht gefunden." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
