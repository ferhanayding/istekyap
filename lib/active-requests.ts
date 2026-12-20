import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";

// Yeni eklenenler sayfa sınırlarını kaydırmasın diye eskiden yeniye okuyoruz.
export async function activeRequests() {
    // Önce tüm aktif kayıtları al. Eski ama çok istenen parçalar da sıralamaya girsin.
    const page = (offset: number) => supabaseAdmin
        .from("requests")
        .select("id, spotify_id, name, artists, cover, status, request_count, created_at, last_requested_at")
        .is("archived_at", null)
        .order("created_at", { ascending: true })
        .order("id")
        .range(offset, offset + 499);

    const rows = [];
    for (;;) {
        const { data, error } = await page(rows.length);
        if (error) {
            console.error(error);
            return null;
        }
        rows.push(...data);
        if (data.length < 500) break;
    }

    return rows.reverse();
}
