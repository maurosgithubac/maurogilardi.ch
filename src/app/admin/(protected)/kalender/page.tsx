import { AdminKalenderClient } from "@/components/admin-kalender-client";
import { fallbackRows, selectKalenderRows } from "@/lib/kalender-events";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

export const dynamic = "force-dynamic";

export default async function AdminKalenderPage() {
  const supabase = await createSupabaseUserServerClient();
  const { rows, error, homeAfterMissing } = await selectKalenderRows(supabase);
  const missing = Boolean(error);

  return <AdminKalenderClient initial={missing || !rows ? fallbackRows() : rows} missing={missing} homeAfterMissing={homeAfterMissing} />;
}
