import { NextRequest, NextResponse } from "next/server";
import { getAppState } from "@/lib/app-state";
import { readAtHeader } from "@/lib/fresh";
import { readVersion } from "@/lib/shared-read";

export async function GET(req: NextRequest) {
    // ?v=: canlı sinyalden sonra. Değişiklik yeni olduğu için bellekteki 2 sn'lik kopya atlanır;
    // aynı v'yi isteyen herkese CDN aynı cevabı verir.
    const since = readVersion(req.nextUrl.searchParams);
    try {
        const state = await getAppState({ since });
        return NextResponse.json(state, {
            headers: {
                // Sinyalden eski bir kopyaysa (veritabanına ulaşılamadı) uzun saklanmaz
                "Cache-Control": since !== undefined && state.readAt >= since
                    ? "public, s-maxage=30"
                    : "public, s-maxage=2, stale-while-revalidate=5",
                ...readAtHeader(state.readAt),
            },
        });
    } catch (e) {
        console.error(e);
        return NextResponse.json({ error: "Durum alınamadı." }, { status: 500 });
    }
}
