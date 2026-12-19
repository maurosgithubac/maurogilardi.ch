import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { parseAmountOrNull } from "@/lib/goenner-finance";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

const UUID = /^[0-9a-f-]{36}$/i;

function missing(message: string) {
  return /goenner_amount_changes|schema cache|does not exist/i.test(message);
}

/** «Ab 2027 gebe ich 1000»: Betragswechsel ab einem Jahr speichern (gleiches Jahr = überschreiben). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Ungültige ID." }, { status: 400 });

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const year = Number(body.from_year);
  const current = new Date().getFullYear();
  if (!Number.isInteger(year) || year < current - 1 || year > current + 3) {
    return NextResponse.json({ error: "Bitte ein Jahr wählen." }, { status: 400 });
  }
  const amount = parseAmountOrNull(body.amount_chf);
  if (amount === null || amount === "invalid") return NextResponse.json({ error: "Bitte einen gültigen Betrag eingeben." }, { status: 400 });

  const supabase = await createSupabaseUserServerClient();
  const { error } = await supabase
    .from("goenner_amount_changes")
    .upsert(
      { member_id: id, from_year: year, amount_chf: amount, note: String(body.note ?? "").trim().slice(0, 300) || null },
      { onConflict: "member_id,from_year" },
    );
  if (error) {
    return NextResponse.json(
      { error: missing(error.message) ? "Bitte zuerst Migration 034 in Supabase ausführen (supabase/034_sonderfaelle.sql)." : error.message },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true });
}

/** Betragswechsel entfernen: ?change=<id> */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const change = new URL(request.url).searchParams.get("change") ?? "";
  if (!UUID.test(id) || !UUID.test(change)) return NextResponse.json({ error: "Ungültige ID." }, { status: 400 });
  const supabase = await createSupabaseUserServerClient();
  const { error } = await supabase.from("goenner_amount_changes").delete().eq("id", change).eq("member_id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
