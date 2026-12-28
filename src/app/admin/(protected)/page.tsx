import { requireAdmin } from "@/lib/admin-auth";
import { ManagementDashboard, type MgmtPost, type MgmtTournament } from "@/components/admin/management/management-dashboard";
import { loadBeehiivStats, type NewsletterStats } from "@/lib/beehiiv-stats";
import { loadUpcomingEvents } from "@/lib/kalender-upcoming";
import type { TournamentInviteRow, TournamentRow } from "@/lib/tournament";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";
import type { GoennerInquiryRow } from "@/types/content";

export const dynamic = "force-dynamic";

/** Management: Termine, Gönnerturnier, Anfragen, Newsletter, Posts. Bewusst ohne Geldbeträge (die stehen unter Finanzen). */
export default async function AdminManagementPage() {
  await requireAdmin();
  const supabase = await createSupabaseUserServerClient();
  const [events, inquiriesRes, tournamentRes, postsRes, membersRes, newsletterRes, beehiiv] = await Promise.all([
    loadUpcomingEvents(8),
    supabase.from("goenner_inquiries").select("*").or("status.eq.open,status.is.null,seen_at.is.null").order("created_at", { ascending: false }).limit(8),
    supabase.from("tournaments").select("*").is("archived_at", null).order("event_date", { ascending: false }).limit(1),
    supabase.from("posts").select("id,slug,title,published,created_at").order("created_at", { ascending: false }).limit(5),
    supabase.from("goenner_members").select("category,active"),
    supabase.from("newsletter_subscribers").select("id", { count: "exact", head: true }),
    loadBeehiivStats(),
  ]);

  const inquiries = inquiriesRes.error
    ? (((await supabase.from("goenner_inquiries").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(8)).data ?? []) as GoennerInquiryRow[])
    : ((inquiriesRes.data ?? []) as GoennerInquiryRow[]);

  const tRows = tournamentRes.error ? (await supabase.from("tournaments").select("*").order("event_date", { ascending: false }).limit(1)).data : tournamentRes.data;
  const latest = (tRows?.[0] ?? null) as TournamentRow | null;
  let tournament: MgmtTournament | null = null;
  if (latest) {
    const inv = ((await supabase.from("tournament_invites").select("*").eq("tournament_id", latest.id)).data ?? []) as TournamentInviteRow[];
    tournament = {
      title: latest.title,
      event_date: latest.event_date,
      status: latest.status,
      invited: inv.length,
      responded: inv.filter((i) => i.responded_at).length,
      clinic: inv.filter((i) => i.clinic).length,
      round: inv.filter((i) => i.golf_round).length,
      dinner: inv.filter((i) => i.dinner).length,
    };
  }

  const newsletter: NewsletterStats | null =
    beehiiv ?? (newsletterRes.error ? null : { subscribers: newsletterRes.count ?? 0, openRate: null, clickRate: null, sent: null, source: "supabase" });

  const members = (membersRes.data ?? []) as { category: string | null; active: boolean }[];
  const community = {
    goenner: members.filter((m) => m.active && (!m.category || m.category === "goenner")).length,
    sponsor: members.filter((m) => m.active && m.category === "sponsor").length,
    partner: members.filter((m) => m.active && m.category === "partner").length,
  };

  return (
    <ManagementDashboard
      events={events}
      inquiries={inquiries}
      tournament={tournament}
      posts={(postsRes.data ?? []) as MgmtPost[]}
      newsletter={newsletter}
      community={community}
    />
  );
}
