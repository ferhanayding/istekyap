import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getPlaylist } from "@/lib/playlist";
import { getVoteTotals } from "@/lib/votes";

// Playlist ortak önbellekten gelir (lib/playlist), Spotify'a her turda gidilmez
const tracks = async () => (await getPlaylist()).tracks;

export async function GET() {
    if (!(await requireUser())) {
        return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
    }

    // Beğeni/beğenmeme: bugüne kadarki toplam, ziyaretçinin sitede gördüğüyle aynı
    // (gecelik döküm İstatistik sekmesinde). Oylar alınamasa da liste gelsin: sahnede
    // önemli olan şarkılar.
    const totals = getVoteTotals().catch((e) => {
        console.error(e);
        return [];
    });

    let list: Awaited<ReturnType<typeof tracks>>;
    try {
        list = await tracks();
    } catch (e) {
        // Önbellek boşken (yeni sunucu örneği) Spotify cevap vermezse buraya düşülür.
        // Dashboard bu cihazda en son aldığı listeyi göstermeye devam eder.
        console.error(e);
        return NextResponse.json(
            { error: "Spotify'dan playlist alınamadı, tekrar deneniyor." },
            { status: 502 }
        );
    }

    const counts = new Map((await totals).map((v) => [v.spotify_id, v]));
    const out = list.map((t) => ({
        id: t.id,
        name: t.name,
        artists: t.artists,
        album: t.album,
        cover: t.cover,
        url: t.url,
        // "Yeni" etiketi ve "En yeni / En eski eklenen" sıralaması için
        addedAt: t.addedAt ?? null,
        likes: counts.get(t.id)?.likes ?? 0,
        dislikes: counts.get(t.id)?.dislikes ?? 0,
    }));

    return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
