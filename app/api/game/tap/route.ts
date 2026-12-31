import { NextRequest, NextResponse } from "next/server";
import { readDeviceId } from "@/lib/device";
import { getIp, limitDeviceAndIp } from "@/lib/rate-limit";
import { gameNow, tapRace } from "@/lib/game";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// At yarışı: telefon saniyede bir toplam dokunuş sayısını yollar.
// Cevaptaki now: telefon geri sayımı sunucu saatine göre ayarlar. İsteğin sunucudaki süresinin
// ortasıdır: telefon gidiş dönüşün ortasıyla karşılaştırır, dokunuşların toplanma payı saati kaydırmaz.
export async function POST(req: NextRequest) {
    const deviceId = await readDeviceId();
    const body = await req.json().catch(() => null);
    const round = body?.round;
    const taps = body?.taps;
    if (!deviceId || typeof round !== "string" || !UUID.test(round) || typeof taps !== "number") {
        return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
    }

    // Telefon saniyede bir yollar; fazlası yok sayılır. Aynı IP'de (salonun Wi-Fi'ı) çok kişi var.
    const limit = limitDeviceAndIp(
        "game-tap",
        deviceId,
        getIp(req),
        { limit: 8, windowMs: 2_000 },
        { limit: 1_200, windowMs: 2_000 }
    );
    if (!limit.ok) return NextResponse.json({ ok: false, now: await gameNow() }, { status: 429 });

    try {
        const received = await gameNow();
        const result = await tapRace(deviceId, round, taps);
        return NextResponse.json(
            { ok: !!result, taps: result?.taps ?? null, now: Math.round((received + (await gameNow())) / 2) },
            { headers: { "Cache-Control": "no-store" } }
        );
    } catch (e) {
        console.error(e);
        return NextResponse.json({ ok: false, now: await gameNow() }, { status: 500 });
    }
}
