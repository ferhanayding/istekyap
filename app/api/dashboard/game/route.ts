import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
    GameError,
    announceWords,
    cancelRound,
    closeSession,
    decideWord,
    endSong,
    getGameState,
    isGameTableMissing,
    nextSong,
    openSession,
    startRound,
    usedQuestions,
    type SongPick,
} from "@/lib/game";
import { QUESTIONS } from "@/lib/game-questions";
import { GUESSES } from "@/lib/game-guesses";
import { GAME_KINDS, MATCH_SIZES, WORD_CATEGORIES, WORD_MAX } from "@/lib/game-types";
import { INSTA_CATEGORIES } from "@/lib/game-insta";
import { sharedRead } from "@/lib/shared-read";
import { getPlaylist } from "@/lib/playlist";
import { similarTitles } from "@/lib/song-guess";

const NO_STORE = { "Cache-Control": "no-store" };
const NEED_SQL = "Önce Supabase'de supabase/oyunlar.sql çalıştırılmalı.";

// Sorulmuş sorular sadece "kaç soru kaldı" yazısı için: saniyede bir okumaya gerek yok
const usedRead = sharedRead(() => Promise.all([usedQuestions("quiz"), usedQuestions("closest")]), {
    ttl: 10_000,
    staleMs: 10 * 60_000,
});

// Şarkıyı Bil: seçilen şarkı repertuvardan gelir, adı benzeyenler yanına yazılır
async function songFrom(id: unknown): Promise<SongPick> {
    const { tracks } = await getPlaylist();
    const track = tracks.find((t) => t.id === id);
    if (!track) throw new GameError("Önce bir şarkı seç.");
    const { name, artists, cover } = track;
    const rivals = similarTitles(name, tracks.map((t) => t.name));
    return { id: track.id, name, artists, cover, rivals };
}

// Dashboard → Oyunlar: durum (cevaplar dahil), sorulmamış soru sayıları
export async function GET() {
    if (!(await requireUser())) {
        return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
    }
    try {
        const [state, { value: [used, usedGuesses] }] = await Promise.all([
            getGameState({ reveal: true }),
            usedRead.get(),
        ]);
        return NextResponse.json(
            {
                ...state,
                // Bu oturumda henüz sorulmamış soru sayıları
                left: {
                    quiz: QUESTIONS.length - new Set(used).size,
                    closest: GUESSES.length - new Set(usedGuesses).size,
                },
            },
            { headers: NO_STORE }
        );
    } catch (e) {
        if (isGameTableMissing(e)) {
            return NextResponse.json({ error: NEED_SQL }, { status: 409, headers: NO_STORE });
        }
        console.error(e);
        return NextResponse.json({ error: "Oyun alınamadı." }, { status: 500 });
    }
}

// Oyunu aç / kapat, challenge başlat / iptal
export async function POST(req: NextRequest) {
    if (!(await requireUser())) {
        return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
    }
    const body = await req.json().catch(() => null);

    try {
        switch (body?.action) {
            case "open":
                await openSession();
                break;
            case "close":
                await closeSession();
                break;
            case "start":
                if (!GAME_KINDS.includes(body.kind)) {
                    return NextResponse.json({ error: "Geçersiz oyun." }, { status: 400 });
                }
                await startRound(body.kind, {
                    count: MATCH_SIZES.includes(body.count) ? body.count : 1,
                    insta: INSTA_CATEGORIES.includes(body.insta) ? body.insta : undefined,
                    majority: body.majority === true,
                    math: body.math === true,
                    song: body.kind === "song" ? await songFrom(body.song) : undefined,
                });
                break;
            // Şarkıyı Bil: sıradaki şarkı, çalan şarkıyı bitir
            case "song-next":
                await nextSong(await songFrom(body.song));
                break;
            case "song-end":
                if (!Number.isInteger(body.step)) {
                    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
                }
                await endSong(body.step);
                break;
            // İsim Şehir: kelimeye olur / olmaz, sonucu açıkla
            case "word":
                if (
                    !WORD_CATEGORIES.includes(body.category) ||
                    typeof body.word !== "string" ||
                    !body.word ||
                    body.word.length > WORD_MAX ||
                    typeof body.ok !== "boolean"
                ) {
                    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
                }
                await decideWord(body.category, body.word, body.ok);
                break;
            case "announce":
                await announceWords();
                break;
            case "cancel":
                await cancelRound();
                break;
            default:
                return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
        }
        if (["open", "start", "cancel", "close"].includes(body.action)) usedRead.clear();
        return NextResponse.json({ ok: true }, { headers: NO_STORE });
    } catch (e) {
        if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: 409 });
        if (isGameTableMissing(e)) return NextResponse.json({ error: NEED_SQL }, { status: 409 });
        console.error(e);
        return NextResponse.json({ error: "İşlem yapılamadı." }, { status: 500 });
    }
}
