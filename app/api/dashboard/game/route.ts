import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
    GameError,
    cancelRound,
    closeSession,
    getGameState,
    isGameTableMissing,
    openSession,
    startRound,
    usedQuestions,
} from "@/lib/game";
import { QUESTIONS } from "@/lib/game-questions";
import { GUESSES } from "@/lib/game-guesses";
import { formatGuess, type GameKind } from "@/lib/game-types";

const NO_STORE = { "Cache-Control": "no-store" };
const NEED_SQL = "Önce Supabase'de supabase/oyunlar.sql çalıştırılmalı.";

// Dashboard → Sistem → Kim Sarhoş Olmak İster?: durum (sorunun cevabı dahil), soru listeleri
export async function GET() {
    if (!(await requireUser())) {
        return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
    }
    try {
        const [state, used, usedGuesses] = await Promise.all([
            getGameState({ fresh: true, reveal: true }),
            usedQuestions("quiz"),
            usedQuestions("closest"),
        ]);
        return NextResponse.json(
            {
                ...state,
                now: Date.now(),
                used,
                questions: QUESTIONS.map((q) => ({ q: q.q, a: q.a })),
                usedGuesses,
                guesses: GUESSES.map((q) => ({ q: q.q, a: `${formatGuess(q.a)}${q.unit ? ` ${q.unit}` : ""}` })),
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

const KINDS: GameKind[] = ["race", "wheel", "quiz", "closest"];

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
                if (!KINDS.includes(body.kind)) {
                    return NextResponse.json({ error: "Geçersiz oyun." }, { status: 400 });
                }
                await startRound(body.kind, typeof body.question === "number" ? body.question : undefined);
                break;
            case "cancel":
                await cancelRound();
                break;
            default:
                return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
        }
        return NextResponse.json({ ok: true }, { headers: NO_STORE });
    } catch (e) {
        if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: 409 });
        if (isGameTableMissing(e)) return NextResponse.json({ error: NEED_SQL }, { status: 409 });
        console.error(e);
        return NextResponse.json({ error: "İşlem yapılamadı." }, { status: 500 });
    }
}
