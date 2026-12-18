import { NextRequest, NextResponse } from "next/server";
import { getGameState } from "@/lib/game";
import type { GameState } from "@/lib/game-types";

// Açık oyun, oyuncular ve süren / biten challenge. Herkese aynı cevap gider (kendi oyuncun
// tarayıcıda durur), CDN'de 1 sn saklanır: yarışta 100 telefon saniyede bir sorsa da fonksiyon
// saniyede bir çalışır. Sorunun doğru cevabı soru bitmeden bu cevaba girmez.
// ?v=: canlı sinyalden sonra (açıldı, başladı, bitti), bellekteki kopya atlanır.
export async function GET(req: NextRequest) {
    const v = req.nextUrl.searchParams.has("v");
    try {
        const body: GameState = { ...(await getGameState({ fresh: v })), now: Date.now() };
        return NextResponse.json(body, {
            headers: { "Cache-Control": v ? "public, s-maxage=5" : "public, s-maxage=1" },
        });
    } catch (e) {
        console.error(e);
        return NextResponse.json({ error: "Oyun alınamadı." }, { status: 500 });
    }
}
