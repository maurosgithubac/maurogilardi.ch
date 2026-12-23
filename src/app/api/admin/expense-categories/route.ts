import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { isCategoryArea, isColor } from "@/lib/expenses";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}
const nameOf = (v: unknown) => String(v ?? "").trim().slice(0, 60);

/** Kategorie anlegen. */
export async function POST(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await readBody(request);
  const name = nameOf(b?.name);
  if (!name) return NextResponse.json({ error: "Name fehlt." }, { status: 400 });
  const area = isCategoryArea(b?.area) ? b.area : "golf";
  const color = isColor(b?.color) ? b.color : "#6f6c66";
  const supabase = await createSupabaseUserServerClient();
  const { data: last } = await supabase.from("expense_categories").select("sort").order("sort", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase
    .from("expense_categories")
    .insert({ name, area, color, sort: (last?.sort ?? 0) + 10 })
    .select("id,name,area,color,sort")
    .single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Diese Kategorie gibt es schon." : error.message }, { status: 400 });
  return NextResponse.json({ category: data });
}

/** Kategorie umbenennen, Bereich oder Farbe ändern. */
export async function PATCH(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await readBody(request);
  const name = nameOf(b?.name);
  const newName = nameOf(b?.newName);
  if (!name) return NextResponse.json({ error: "Name fehlt." }, { status: 400 });
  const supabase = await createSupabaseUserServerClient();
  const set: Record<string, unknown> = {};
  if (isCategoryArea(b?.area)) set.area = b.area;
  if (isColor(b?.color)) set.color = b.color;
  if (Object.keys(set).length) {
    const { error } = await supabase.from("expense_categories").update(set).eq("name", name);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (newName && newName !== name) {
    const { error } = await supabase.rpc("expense_category_rename", { old_name: name, new_name: newName });
    if (error) return NextResponse.json({ error: error.code === "23505" ? "Diese Kategorie gibt es schon." : error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

/** Kategorie löschen. Buchungen behalten den Namen nicht: sie werden „ohne Kategorie“. */
export async function DELETE(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await readBody(request);
  const name = nameOf(b?.name);
  if (!name) return NextResponse.json({ error: "Name fehlt." }, { status: 400 });
  const supabase = await createSupabaseUserServerClient();
  const { error: e1 } = await supabase.from("expense_transactions").update({ category: "", updated_at: new Date().toISOString() }).eq("category", name);
  if (e1) return NextResponse.json({ error: e1.message }, { status: 500 });
  const { error } = await supabase.from("expense_categories").delete().eq("name", name);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
