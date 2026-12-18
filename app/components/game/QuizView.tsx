"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useT } from "@/lib/i18n";
import { QUIZ_ANSWER_MS, type GamePlayer, type GameRound, type MyPlayer } from "@/lib/game-types";
import { useToast } from "../Toast";
import { PlayerName, RoundShell, useServerNow } from "./shared";

const LETTERS = ["A", "B", "C", "D"];
const answerKey = (round: string) => `istekyap:cevap:${round}`;

function readChoice(round: string): number | null {
    try {
        const v = sessionStorage.getItem(answerKey(round));
        return v === null ? null : Number(v);
    } catch {
        return null;
    }
}

// Cevabı gönderir; sunucu saatine göre telefonun saat farkını da döner
async function postAnswer(round: string, choice: number): Promise<{ offset: number | null }> {
    const t0 = Date.now();
    const res = await fetch("/api/game/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ round, choice }),
    });
    const data = (await res.json().catch(() => null)) as { now?: number; error?: string } | null;
    if (!res.ok) throw new Error(data?.error ?? "");
    return { offset: typeof data?.now === "number" ? data.now - (t0 + Date.now()) / 2 : null };
}

// Soru: 4 şık, ilk cevap geçerli. En hızlı doğru bilen kazanır. Doğru cevap soru bitince gelir.
export default function QuizView({
    round,
    players,
    me,
    offset,
    onClock,
    onClose,
}: {
    round: GameRound;
    players: GamePlayer[];
    me: MyPlayer | null;
    offset: number;
    onClock: (offset: number) => void;
    onClose: () => void;
}) {
    const t = useT();
    const toast = useToast();
    const now = useServerNow(offset);
    const [chosen, setChosen] = useState<number | null>(() => readChoice(round.id));
    const [sending, setSending] = useState(false);

    const quiz = round.quiz;
    const startsAt = Date.parse(round.startsAt);
    const endsAt = Date.parse(round.endsAt);
    const finished = round.status === "finished";
    const counting = !finished && now > 0 && now < startsAt;
    const open = !finished && now >= startsAt && now <= endsAt;
    const left = Math.max(0, endsAt - now);
    const byId = new Map(players.map((p) => [p.id, p]));

    async function answer(i: number) {
        if (!me || chosen !== null || sending || !open) return;
        setSending(true);
        setChosen(i);
        try {
            const { offset } = await postAnswer(round.id, i);
            if (offset !== null) onClock(offset);
            try {
                sessionStorage.setItem(answerKey(round.id), String(i));
            } catch {
                // Saklanamazsa sadece kapatıp açınca işaret görünmez
            }
        } catch (e) {
            setChosen(null);
            toast.error((e as Error).message || t("Cevap gönderilemedi, tekrar dene."));
        } finally {
            setSending(false);
        }
    }

    return (
        <RoundShell
            title={t("Soru")}
            badge={
                open ? (
                    <span className="rounded-full bg-raised px-2.5 py-1 text-xs font-bold tabular-nums text-muted">
                        {t("Kalan {s} sn", { s: Math.ceil(left / 1000) })}
                    </span>
                ) : undefined
            }
            winner={finished ? round.winner : undefined}
            meWon={finished && !!me && round.winner?.id === me.id}
            onClose={onClose}
        >
            <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
                {counting ? (
                    <div className="flex h-full flex-col items-center justify-center text-center">
                        <p className="text-sm font-bold text-muted">{t("Soru geliyor…")}</p>
                        <p className="mt-2 text-7xl font-extrabold tabular-nums">
                            {Math.max(1, Math.ceil((startsAt - now) / 1000))}
                        </p>
                    </div>
                ) : (
                    quiz && (
                        <>
                            {open && (
                                <div className="h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden>
                                    <div
                                        className="h-full rounded-full bg-accent transition-[width] duration-100 ease-linear"
                                        style={{ width: `${(left / QUIZ_ANSWER_MS) * 100}%` }}
                                    />
                                </div>
                            )}
                            <p className="mt-4 text-xl font-extrabold leading-snug [overflow-wrap:anywhere]">{quiz.question}</p>

                            <ul className="mt-4 space-y-2">
                                {quiz.options.map((o, i) => {
                                    const correct = finished && quiz.answer === i;
                                    const wrongPick = finished && chosen === i && quiz.answer !== i;
                                    const picked = chosen === i;
                                    return (
                                        <li key={i}>
                                            <button
                                                type="button"
                                                onClick={() => void answer(i)}
                                                disabled={!me || chosen !== null || !open}
                                                aria-pressed={picked}
                                                className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition enabled:active:scale-[0.98] ${
                                                    correct
                                                        ? "bg-accent text-on-accent"
                                                        : wrongPick
                                                          ? "bg-danger/25 text-ink"
                                                          : picked
                                                            ? "bg-accent/20 text-ink ring-2 ring-accent"
                                                            : "bg-raised text-ink"
                                                }`}
                                            >
                                                <span
                                                    className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                                                        correct ? "bg-on-accent/15" : "bg-page/60"
                                                    }`}
                                                >
                                                    {correct ? <Check size={16} strokeWidth={3} /> : LETTERS[i]}
                                                </span>
                                                <span className="min-w-0 flex-1 text-base font-bold">{o}</span>
                                                {finished && quiz.counts && (
                                                    <span className="shrink-0 text-xs font-bold tabular-nums opacity-80">
                                                        {quiz.counts[i]}
                                                    </span>
                                                )}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>

                            <p className="mt-3 text-center text-xs text-muted" role="status">
                                {finished
                                    ? chosen === null
                                        ? t("Cevap vermedin.")
                                        : chosen === quiz.answer
                                          ? t("Doğru bildin!")
                                          : t("Bilemedin.")
                                    : !me
                                      ? t("Cevaplamak için oyuna katıl.")
                                      : chosen !== null
                                        ? t("Cevabın alındı, sonucu bekle.")
                                        : t("En hızlı doğru cevap kazanır!")}
                                {" · "}
                                {t("{n} kişi cevapladı", { n: quiz.answered })}
                            </p>

                            {finished && quiz.top && quiz.top.length > 0 && (
                                <ol className="mt-4 space-y-1.5 rounded-2xl bg-surface p-3">
                                    <li className="text-xs font-bold uppercase tracking-widest text-faint">
                                        {t("En hızlı doğrular")}
                                    </li>
                                    {quiz.top.map((x, i) => {
                                        const pl = byId.get(x.id);
                                        return (
                                            <li key={x.id} className="flex items-center gap-2 text-sm">
                                                <span className="w-5">{["🥇", "🥈", "🥉"][i]}</span>
                                                {pl ? <PlayerName player={pl} me={me?.id === x.id} /> : "?"}
                                                <span className="ml-auto shrink-0 text-xs tabular-nums text-muted">
                                                    {(x.ms / 1000).toFixed(2).replace(".", ",")} sn
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ol>
                            )}
                        </>
                    )
                )}
            </div>
        </RoundShell>
    );
}
