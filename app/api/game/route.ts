import { NextRequest, NextResponse } from "next/server";
import { getGameState } from "@/lib/game";
import type { GameState } from "@/lib/game-types";
import { readVersion } from "@/lib/shared-read";

// Açık oyun, oyuncular ve süren / biten challenge. Herkese aynı cevap gider (kendi oyuncun
// tarayıcıda durur), CDN'de 1 sn saklanır: yarışta 100 telefon saniyede bir sorsa da fonksiyon
// saniyede bir çalışır. Sorunun doğru cevabı soru bitmeden bu cevaba girmez.
// ?v=: canlı sinyalden sonra (açıldı, başladı, bitti), v'den eski kopya verilmez.
// Veritabanı yavaşsa CDN eski kopyayı verip arkada TEK istekle yeniler (stale-while-revalidate).
export async function GET(req: NextRequest) {
    const since = readVersion(req.nextUrl.searchParams);
    try {
        const { stale, ...body } = await getGameState({ since });
        return NextResponse.json(body satisfies GameState, {
            headers: {
                "Cache-Control":
                    since !== undefined && !stale
                        ? "public, s-maxage=5"
                        : "public, s-maxage=1, stale-while-revalidate=2",
            },
        });
    } catch (e) {
        console.error(e);
        return NextResponse.json({ error: "Oyun alınamadı." }, { status: 500 });
    }
}
