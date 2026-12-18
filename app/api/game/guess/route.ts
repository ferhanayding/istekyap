import { NextRequest, NextResponse } from "next/server";
import { readDeviceId } from "@/lib/device";
import { getIp, limitDeviceAndIp } from "@/lib/rate-limit";
import { GameError, answerGuess, gameNow } from "@/lib/game";
import { GUESS_MAX } from "@/lib/game-types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Kim daha yakın: tahmin gönder. İlk tahmin geçerli; en yakın olan bitince herkese görünür.
export async function POST(req: NextRequest) {
    const deviceId = await readDeviceId();
    const body = await req.json().catch(() => null);
    const round = body?.round;
    // Maçta kaçıncı soru (eski telefonlar göndermezse ilk soru)
    const step = Number.isInteger(body?.step) ? body.step : 0;
    const guess = body?.guess;
    if (
        !deviceId ||
        typeof round !== "string" ||
        !UUID.test(round) ||
        typeof guess !== "number" ||
        !Number.isFinite(guess) ||
        Math.abs(guess) > GUESS_MAX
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
        await answerGuess(deviceId, round, step, guess);
        return NextResponse.json({ ok: true, now: await gameNow() }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: 409 });
        console.error(e);
        return NextResponse.json({ error: "Cevap gönderilemedi, tekrar dene." }, { status: 500 });
    }
}
