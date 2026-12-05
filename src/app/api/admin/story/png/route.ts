import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { renderStoryPng } from "@/lib/story-render";

export const maxDuration = 60;

/** Story-Seite als PNG herunterladen. Es wird nichts veröffentlicht. */
export async function POST(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: { html?: string; page?: number; name?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Ungültige Eingabe." }, { status: 400 });
  }
  const page = body.page === 2 || body.page === 3 ? body.page : 1;
  if (typeof body.html !== "string" || !body.html.startsWith('<div class="st ') || body.html.length > 12_000_000) {
    return NextResponse.json({ error: "Story-Seite fehlt." }, { status: 400 });
  }
  try {
    const png = await renderStoryPng(body.html);
    const slug = (body.name || "turnier").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="${body.html.includes(" is-feed") ? "feed" : "story"}-${slug}-${page}.png"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "PNG konnte nicht erstellt werden." }, { status: 500 });
  }
}
