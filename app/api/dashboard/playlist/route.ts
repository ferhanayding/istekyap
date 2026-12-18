import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { refreshPlaylist } from "@/lib/playlist";

// Dashboard → Playlist → "Spotify'dan yenile": Spotify'da playlist değiştiyse hemen alınır.
// Normalde gerekmez: "Geceyi başlat"ta ve günde bir kendiliğinden tazelenir (lib/playlist).
export async function POST() {
    if (!(await requireUser())) {
        return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
    }

    try {
        const playlist = await refreshPlaylist();
        return NextResponse.json(playlist, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        console.error(e);
        return NextResponse.json(
            { error: "Spotify'a ulaşılamadı, liste değişmedi. Biraz sonra tekrar dene." },
            { status: 502 }
        );
    }
}
