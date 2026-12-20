import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { addressLines, buildAveryDocx } from "@/lib/avery-labels";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Etiketten (Avery Zweckform 3652) als Word-Datei für die gewählten Kontakte.
 * Body: { ids: string[], start?: number }. Kontakte ohne vollständige Adresse werden übersprungen
 * (Anzahl im Header X-Labels-Skipped).
 */
export async function POST(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { ids?: unknown; start?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((v): v is string => typeof v === "string" && UUID.test(v)) : [];
  if (ids.length === 0) return NextResponse.json({ error: "Keine Kontakte gewählt." }, { status: 400 });
  if (ids.length > 500) return NextResponse.json({ error: "Höchstens 500 Etiketten auf einmal." }, { status: 400 });

  const supabase = await createSupabaseUserServerClient();
  const { data, error } = await supabase
    .from("goenner_members")
    .select("id,name,organization,street,postal_code,city")
    .in("id", ids)
    .order("name", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const addresses: string[][] = [];
  let skipped = 0;
  for (const c of data ?? []) {
    const lines = addressLines(c);
    if (lines) addresses.push(lines);
    else skipped += 1;
  }
  if (addresses.length === 0) return NextResponse.json({ error: "Keiner der gewählten Kontakte hat eine vollständige Adresse." }, { status: 400 });

  const docx = await buildAveryDocx(addresses, Number(body.start) || 1);
  const today = new Date().toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(docx), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="Etiketten-Avery-3652-${today}.docx"`,
      "Cache-Control": "no-store",
      "X-Labels-Count": String(addresses.length),
      "X-Labels-Skipped": String(skipped),
    },
  });
}
