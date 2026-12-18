import { NextRequest, NextResponse } from "next/server";
import { getOrCreateDeviceId } from "@/lib/device";
import { getIp, limitDeviceAndIp } from "@/lib/rate-limit";
import { GameError, gameNow, joinGame } from "@/lib/game";

// Oyuna katıl ya da ismini değiştir. name boşsa rastgele komik bir isim verilir.
export async function POST(req: NextRequest) {
    const deviceId = await getOrCreateDeviceId();
    const body = await req.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.slice(0, 60) : undefined;

    // Cihaz başına dakikada 20 (isim değiştirmeye yeter), aynı IP'den (salonun Wi-Fi'ı) 600
    const limit = limitDeviceAndIp(
        "game-join",
        deviceId,
        getIp(req),
        { limit: 20, windowMs: 60_000 },
        { limit: 600, windowMs: 60_000 }
    );
    if (!limit.ok) {
        return NextResponse.json({ error: "Çok fazla deneme yaptın, biraz bekle." }, { status: 429 });
    }

    try {
        const player = await joinGame(deviceId, name);
        return NextResponse.json({ player, now: await gameNow() }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: 409 });
        console.error(e);
        return NextResponse.json({ error: "Katılınamadı, tekrar dene." }, { status: 500 });
    }
}
