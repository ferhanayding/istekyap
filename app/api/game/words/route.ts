import { NextRequest, NextResponse, after } from "next/server";
import { readDeviceId } from "@/lib/device";
import { getIp, limitDeviceAndIp } from "@/lib/rate-limit";
import { GameError, gameNow, lookupWords, submitWords } from "@/lib/game";
import { WORD_CATEGORIES, WORD_MAX, type Words } from "@/lib/game-types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// İsim Şehir: yazılanları gönder. İlk gönderilen geçerli; bilinmeyen kelimeler cevaptan sonra
// sözlüğe sorulur (telefon beklemez).
export async function POST(req: NextRequest) {
    const deviceId = await readDeviceId();
    const body = await req.json().catch(() => null);
    const round = body?.round;
    if (!deviceId || typeof round !== "string" || !UUID.test(round) || !body.words || typeof body.words !== "object") {
        return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
    }
    const words: Words = {};
    for (const c of WORD_CATEGORIES) {
        if (typeof body.words[c] === "string") words[c] = body.words[c].slice(0, WORD_MAX * 2);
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
        const unknown = await submitWords(deviceId, round, words);
        if (Object.keys(unknown).length > 0) after(() => lookupWords(unknown).catch((e) => console.error(e)));
        return NextResponse.json({ ok: true, now: await gameNow() }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: 409 });
        console.error(e);
        return NextResponse.json({ error: "Cevap gönderilemedi, tekrar dene." }, { status: 500 });
    }
}
