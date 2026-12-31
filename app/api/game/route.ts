import { NextRequest, NextResponse } from "next/server";
import { getGameState } from "@/lib/game";
import type { GameState } from "@/lib/game-types";
import { readVersion } from "@/lib/shared-read";
import { readDeviceId } from "@/lib/device";

// Kişiye özel cevap hiçbir ortak önbelleğe yazılamaz.
export async function GET(req: NextRequest) {
    const since = readVersion(req.nextUrl.searchParams);
    try {
        const body = await getGameState({ since, deviceId: await readDeviceId() });
        return NextResponse.json(body satisfies GameState, {
            headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
        });
    } catch (e) {
        console.error(e);
        return NextResponse.json({ error: "Oyun alınamadı." }, { status: 500 });
    }
}
