import { requireAdmin } from "@/lib/admin-auth";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { StoryCreator, type PrizeOption, type StoryPrefill } from "@/components/admin/story/story-creator";
import type { KalenderEventRow } from "@/lib/kalender-events";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

export const dynamic = "force-dynamic";

const MONTHS = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];

/** "2027-01-21" bis "2027-01-24" → "21.–24. Jan. 2027" */
function dateRange(start: string, end: string): string {
  const [y1, m1, d1] = start.split("-").map(Number);
  const [y2, m2, d2] = (end || start).split("-").map(Number);
  if (start === end || !end) return `${d1}. ${MONTHS[m1 - 1]} ${y1}`;
  if (y1 === y2 && m1 === m2) return `${d1}.–${d2}. ${MONTHS[m1 - 1]} ${y1}`;
  if (y1 === y2) return `${d1}. ${MONTHS[m1 - 1]} – ${d2}. ${MONTHS[m2 - 1]} ${y1}`;
  return `${d1}. ${MONTHS[m1 - 1]} ${y1} – ${d2}. ${MONTHS[m2 - 1]} ${y2}`;
}

/** "2.", "Rang 2", "T4" → "2" / "T4" */
function cleanPlacement(p: string | null | undefined): string {
  return (p ?? "").replace(/^Rang\s*/i, "").replace(/\.$/, "").trim();
}

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

type SearchParams = Promise<{ event?: string; prize?: string }>;

/** Post-Creator: pro Turnier drei Seiten im Branding. Mit ?event=<Kalender-ID> oder ?prize=<Preisgeld-ID> vorbefüllt. */
export default async function AdminStoryCreatorPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const dir = path.join(process.cwd(), "public", "brand-assets", "gallerie");
  const files = (await readdir(dir).catch(() => [] as string[])).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
  const gallery = files.map((f) => `/brand-assets/gallerie/${encodeURIComponent(f)}`);

  const supabase = await createSupabaseUserServerClient();
  const prizeRes = await supabase.from("prize_money").select("id,tournament,tour,event_date,placement,amount_chf").order("event_date", { ascending: false }).limit(60);
  const prizes = ((prizeRes.data ?? []) as PrizeOption[]).map((p) => ({ ...p, amount_chf: Number(p.amount_chf) }));

  let prefill: StoryPrefill | null = null;
  const isId = (v?: string) => Boolean(v && /^[0-9a-f-]{36}$/i.test(v));

  if (isId(sp.event)) {
    const ev = (await supabase.from("kalender_events").select("*").eq("id", sp.event!).maybeSingle()).data as KalenderEventRow | null;
    if (ev) {
      // Preisgeld im Zeitraum des Turniers (bis 2 Tage danach), falls schon erfasst
      const prize = prizes.find((p) => p.event_date >= ev.start_date && p.event_date <= addDays(ev.end_date, 2));
      const place = cleanPlacement(prize?.placement);
      prefill = {
        source: `event:${ev.id}`,
        tournament: ev.name,
        tour: prize?.tour && prize.tour !== ev.name ? prize.tour : "",
        place: [ev.location, ev.country].filter(Boolean).join(", "),
        dates: dateRange(ev.start_date, ev.end_date),
        result: place,
        resultLabel: place === "1" ? "Sieg" : "Rang",
        prize: "",
      };
    }
  } else if (isId(sp.prize)) {
    const p = prizes.find((x) => x.id === sp.prize);
    if (p) {
      // Passendes Kalender-Turnier für Ort und Zeitraum
      const evRes = await supabase.from("kalender_events").select("*").lte("start_date", p.event_date).gte("end_date", addDays(p.event_date, -2)).limit(1);
      const ev = ((evRes.data ?? []) as KalenderEventRow[])[0];
      const place = cleanPlacement(p.placement);
      // Viele Einträge heissen nur nach der Tour («ProGolf Tour»): dann ist das die Tour, der Turniername fehlt noch
      const nameIsTour = !ev && (p.tournament === p.tour || /tour/i.test(p.tournament));
      prefill = {
        source: `prize:${p.id}`,
        tournament: ev?.name ?? (nameIsTour ? "" : p.tournament),
        tour: nameIsTour ? p.tournament : p.tour && p.tour !== (ev?.name ?? p.tournament) ? p.tour : "",
        place: ev ? [ev.location, ev.country].filter(Boolean).join(", ") : "",
        dates: ev ? dateRange(ev.start_date, ev.end_date) : dateRange(p.event_date, p.event_date),
        result: place,
        resultLabel: place === "1" ? "Sieg" : "Rang",
        prize: "",
      };
    }
  }

  return <StoryCreator key={prefill?.source ?? "frei"} gallery={gallery} prizes={prizes} prefill={prefill} />;
}
