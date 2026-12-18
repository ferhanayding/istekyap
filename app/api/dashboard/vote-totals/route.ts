import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getVoteTotals } from "@/lib/votes";

// Dashboard Playlist sekmesi: şarkı başına bugüne kadarki beğeni/beğenmeme (sitede görünenle aynı,
// gecelik döküm İstatistik sekmesinde). Sadece veritabanı: Spotify'a gidilmez. Şarkı listesi
// /api/playlist'ten gelir.
export async function GET() {
    if (!(await requireUser())) {
        return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
    }

    try {
        const totals = await getVoteTotals();
        return NextResponse.json(totals, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        console.error(e);
        return NextResponse.json({ error: "Oylar alınamadı." }, { status: 500 });
    }
}
