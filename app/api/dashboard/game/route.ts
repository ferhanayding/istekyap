import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
    GameError,
    announceWords,
    cancelRound,
    closeSession,
    decideWord,
    getGameState,
    isGameTableMissing,
    openSession,
    startRound,
    usedQuestions,
} from "@/lib/game";
import { QUESTIONS } from "@/lib/game-questions";
import { GUESSES } from "@/lib/game-guesses";
import { GAME_KINDS, MATCH_SIZES, WORD_CATEGORIES, WORD_MAX } from "@/lib/game-types";
import { INSTA_CATEGORIES } from "@/lib/game-insta";
import { sharedRead } from "@/lib/shared-read";

const NO_STORE = { "Cache-Control": "no-store" };
const NEED_SQL = "Önce Supabase'de supabase/oyunlar.sql çalıştırılmalı.";

// Sorulmuş sorular sadece "kaç soru kaldı" yazısı için: saniyede bir okumaya gerek yok
const usedRead = sharedRead(() => Promise.all([usedQuestions("quiz"), usedQuestions("closest")]), {
    ttl: 10_000,
    staleMs: 10 * 60_000,
});

// Dashboard → Oyunlar → Kim Sarhoş Olmak İster?: durum (cevaplar dahil), sorulmamış soru sayıları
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
                });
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
