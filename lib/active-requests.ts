import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { sharedRead, type Shared } from "@/lib/shared-read";

// Yeni eklenenler sayfa sınırlarını kaydırmasın diye eskiden yeniye okuyoruz.
async function readActive() {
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
        if (error) throw error;
        rows.push(...data);
        if (data.length < 500) break;
    }

    return rows.reverse();
}

type Rows = Awaited<ReturnType<typeof readActive>>;
const activeRead = sharedRead(readActive, { ttl: 2_000, staleMs: 5 * 60_000 });

// Aynı anda soranlar tek okumayı paylaşır. since: bu andan sonra okunmuş olsun (canlı sinyal).
// Dönen dizi herkesle ortak: yerinde sıralama ya da değiştirme yapma.
export async function activeRequests(opts: { since?: number; strict?: boolean } = {}): Promise<Shared<Rows> | null> {
    try {
        return await activeRead.get(opts);
    } catch (e) {
        console.error(e);
        return null;
    }
}
