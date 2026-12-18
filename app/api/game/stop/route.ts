import { NextRequest, NextResponse } from "next/server";
import { readDeviceId } from "@/lib/device";
import { getIp, limitDeviceAndIp } from "@/lib/rate-limit";
import { GameError, answerTen, gameNow } from "@/lib/game";
import { TEN_MAX_MS } from "@/lib/game-types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Tam 10 saniye: "Dur"a basılan an (başlangıçtan beri ms, telefon ölçer). İlk basış geçerli.
export async function POST(req: NextRequest) {
    const deviceId = await readDeviceId();
    const body = await req.json().catch(() => null);
    const round = body?.round;
    const elapsed = body?.ms;
    if (
        !deviceId ||
        typeof round !== "string" ||
        !UUID.test(round) ||
        typeof elapsed !== "number" ||
        !Number.isFinite(elapsed) ||
        elapsed < 0 ||
        elapsed > TEN_MAX_MS
    ) {
        return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
    }

    const limit = limitDeviceAndIp(
        "game-answer",
        deviceId,
        getIp(req),
        { limit: 10, windowMs: 60_000 },
        { limit: 1_200, windowMs: 60_000 }
    );
    if (!limit.ok) {
        return NextResponse.json({ error: "Çok fazla deneme yaptın, biraz bekle." }, { status: 429 });
    }

    try {
        await answerTen(deviceId, round, elapsed);
        return NextResponse.json({ ok: true, now: await gameNow() }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: 409 });
        console.error(e);
        return NextResponse.json({ error: "Cevap gönderilemedi, tekrar dene." }, { status: 500 });
    }
}
