import { readdir } from "node:fs/promises";
import path from "node:path";
import { StoryCreator, type PrizeOption } from "@/components/admin/story/story-creator";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

export const dynamic = "force-dynamic";

/** Story-Creator: pro Turnier drei Story-Seiten im Branding, als PNG herunterladen. */
export default async function AdminStoryCreatorPage() {
  const dir = path.join(process.cwd(), "public", "brand-assets", "gallerie");
  const files = (await readdir(dir).catch(() => [] as string[])).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
  const gallery = files.map((f) => `/brand-assets/gallerie/${encodeURIComponent(f)}`);

  const supabase = await createSupabaseUserServerClient();
  const prizeRes = await supabase.from("prize_money").select("id,tournament,tour,event_date,placement,amount_chf").order("event_date", { ascending: false }).limit(30);
  const prizes = ((prizeRes.data ?? []) as PrizeOption[]).map((p) => ({ ...p, amount_chf: Number(p.amount_chf) }));

  return <StoryCreator gallery={gallery} prizes={prizes} />;
}
