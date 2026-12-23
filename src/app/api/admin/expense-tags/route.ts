import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { isColor } from "@/lib/expenses";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}
const nameOf = (v: unknown) => String(v ?? "").trim().slice(0, 40);

/** Tag anlegen. */
export async function POST(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await readBody(request);
  const name = nameOf(b?.name);
  if (!name) return NextResponse.json({ error: "Name fehlt." }, { status: 400 });
  const color = isColor(b?.color) ? b.color : "#6f6c66";
  const supabase = await createSupabaseUserServerClient();
  const { data, error } = await supabase.from("expense_tags").insert({ name, color }).select("id,name,color").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Diesen Tag gibt es schon." : error.message }, { status: 400 });
  return NextResponse.json({ tag: data });
}

/** Tag umbenennen und/oder Farbe ändern. */
export async function PATCH(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await readBody(request);
  const name = nameOf(b?.name);
  const newName = nameOf(b?.newName);
  if (!name) return NextResponse.json({ error: "Name fehlt." }, { status: 400 });
  const supabase = await createSupabaseUserServerClient();
  if (isColor(b?.color)) {
    const { error } = await supabase.from("expense_tags").update({ color: b.color }).eq("name", name);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (newName && newName !== name) {
    const { error } = await supabase.rpc("expense_tag_rename", { old_name: name, new_name: newName });
    if (error) return NextResponse.json({ error: error.code === "23505" ? "Diesen Tag gibt es schon." : error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

/** Tag löschen (auch aus allen Buchungen). */
export async function DELETE(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await readBody(request);
  const name = nameOf(b?.name);
  if (!name) return NextResponse.json({ error: "Name fehlt." }, { status: 400 });
  const supabase = await createSupabaseUserServerClient();
  const { error } = await supabase.rpc("expense_tag_delete", { tag_name: name });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
