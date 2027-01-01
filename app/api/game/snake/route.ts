import { NextRequest, NextResponse } from "next/server";
import { readDeviceId } from "@/lib/device";
import { getIp, limitDeviceAndIp } from "@/lib/rate-limit";
import { GameError, gameNow, submitSnake } from "@/lib/game";
import { validMoves } from "@/lib/snake";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Yılan: yanınca ya da süre bitince bir kere, basılan tuşların tamamı
export async function POST(req: NextRequest) {
    const deviceId = await readDeviceId();
    const body = await req.json().catch(() => null);
    const round = body?.round;
    const moves = body?.moves;
    if (!deviceId || typeof round !== "string" || !UUID.test(round) || !validMoves(moves)) {
        return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
    }

    const limit = limitDeviceAndIp(
        "game-answer",
        deviceId,
        getIp(req),
        { limit: 20, windowMs: 60_000 },
        { limit: 1_200, windowMs: 60_000 }
    );
    if (!limit.ok) {
        return NextResponse.json({ error: "Çok fazla deneme yaptın, biraz bekle." }, { status: 429 });
    }

    try {
        await submitSnake(deviceId, round, moves);
        return NextResponse.json({ ok: true, now: await gameNow() }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: 409 });
        console.error(e);
        return NextResponse.json({ error: "Cevap gönderilemedi, tekrar dene." }, { status: 500 });
    }
}
