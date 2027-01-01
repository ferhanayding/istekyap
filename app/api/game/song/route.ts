import { NextRequest, NextResponse } from "next/server";
import { readDeviceId } from "@/lib/device";
import { getIp, limitDeviceAndIp } from "@/lib/rate-limit";
import { GameError, answerSong, gameNow, pickSong } from "@/lib/game";
import { SONG_GUESS_MAX } from "@/lib/song-guess";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { "Cache-Control": "no-store" };

// Şarkıyı Bil: { text } yazılan şarkı adı (bilene kadar denenir), { pick } kazananın istediği şarkı
export async function POST(req: NextRequest) {
    const deviceId = await readDeviceId();
    const body = await req.json().catch(() => null);
    const round = body?.round;
    const picking = Number.isInteger(body?.pick);
    if (
        !deviceId ||
        typeof round !== "string" ||
        !UUID.test(round) ||
        (!picking &&
            (!Number.isInteger(body?.step) ||
                typeof body?.text !== "string" ||
                !body.text.trim() ||
                body.text.length > SONG_GUESS_MAX))
    ) {
        return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
    }

    // Yanlış tahmin veritabanına gitmez: diğer oyunlardan çok deneme hakkı var
    const limit = limitDeviceAndIp(
        "game-song",
        deviceId,
        getIp(req),
        { limit: 40, windowMs: 60_000 },
        { limit: 3_000, windowMs: 60_000 }
    );
    if (!limit.ok) {
        return NextResponse.json({ error: "Çok fazla deneme yaptın, biraz bekle." }, { status: 429 });
    }

    try {
        if (picking) {
            await pickSong(deviceId, round, body.pick);
            return NextResponse.json({ ok: true }, { headers: NO_STORE });
        }
        const ms = await answerSong(deviceId, round, body.step, body.text);
        return NextResponse.json({ ok: true, correct: ms !== null, ms, now: await gameNow() }, { headers: NO_STORE });
    } catch (e) {
        if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: 409 });
        console.error(e);
        return NextResponse.json({ error: "Cevap gönderilemedi, tekrar dene." }, { status: 500 });
    }
}
