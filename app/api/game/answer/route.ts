import { NextRequest, NextResponse } from "next/server";
import { readDeviceId } from "@/lib/device";
import { getIp, limitDeviceAndIp } from "@/lib/rate-limit";
import { GameError, answerQuiz } from "@/lib/game";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Soru: cevap ver. İlk cevap geçerli; doğru mu, bitince herkes görür.
export async function POST(req: NextRequest) {
    const deviceId = await readDeviceId();
    const body = await req.json().catch(() => null);
    const round = body?.round;
    const choice = body?.choice;
    if (
        !deviceId ||
        typeof round !== "string" ||
        !UUID.test(round) ||
        !Number.isInteger(choice) ||
        choice < 0 ||
        choice > 3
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
        await answerQuiz(deviceId, round, choice);
        return NextResponse.json({ ok: true, now: Date.now() }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: 409 });
        console.error(e);
        return NextResponse.json({ error: "Cevap gönderilemedi, tekrar dene." }, { status: 500 });
    }
}
