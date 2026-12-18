"use client";

import { useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n";
import {
    GUESS_ANSWER_MS,
    formatGuess,
    parseGuess,
    type GamePlayer,
    type GameRound,
    type GuessResult,
    type MyPlayer,
} from "@/lib/game-types";
import { useToast } from "../Toast";
import { PlayerName, RoundShell, useServerNow } from "./shared";

const guessKey = (round: string) => `istekyap:tahmin:${round}`;

function readGuess(round: string): number | null {
    try {
        const v = sessionStorage.getItem(guessKey(round));
        return v === null ? null : Number(v);
    } catch {
        return null;
    }
}

// Tahmini gönderir; sunucu saatine göre telefonun saat farkını da döner
async function postGuess(round: string, guess: number): Promise<{ offset: number | null }> {
    const t0 = Date.now();
    const res = await fetch("/api/game/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ round, guess }),
    });
    const data = (await res.json().catch(() => null)) as { now?: number; error?: string } | null;
    if (!res.ok) throw new Error(data?.error ?? "");
    return { offset: typeof data?.now === "number" ? data.now - (t0 + Date.now()) / 2 : null };
}

// Kim daha yakın: herkes bir sayı yazar, doğru sayıya en yakın tahmin kazanır (eşitlikte önce
// gönderen). Doğru sayı ve tahminler soru bitince gelir.
export default function GuessView({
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
    const [sent, setSent] = useState<number | null>(() => readGuess(round.id));
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);

    const game = round.closest;
    const startsAt = Date.parse(round.startsAt);
    const endsAt = Date.parse(round.endsAt);
    const finished = round.status === "finished";
    const counting = !finished && now > 0 && now < startsAt;
    const open = !finished && now >= startsAt && now <= endsAt;
    const left = Math.max(0, endsAt - now);
    const byId = new Map(players.map((p) => [p.id, p]));
    const unit = game?.unit ? ` ${game.unit}` : "";
    const show = (n: number) => `${formatGuess(n)}${unit}`;
    const typed = parseGuess(text);

    async function submit(e: FormEvent) {
        e.preventDefault();
        if (!me || sent !== null || sending || !open) return;
        if (typed === null) {
            toast.error(t("Bir sayı yaz."));
            return;
        }
        setSending(true);
        setSent(typed);
        try {
            const { offset } = await postGuess(round.id, typed);
            if (offset !== null) onClock(offset);
            try {
                sessionStorage.setItem(guessKey(round.id), String(typed));
            } catch {
                // Saklanamazsa sadece kapatıp açınca tahmin görünmez
            }
        } catch (err) {
            setSent(null);
            toast.error((err as Error).message || t("Cevap gönderilemedi, tekrar dene."));
        } finally {
            setSending(false);
        }
    }

    const row = (x: GuessResult, medal: string) => {
        const pl = byId.get(x.id);
        return (
            <li key={x.id} className="flex items-center gap-2 text-sm">
                <span className="w-5 shrink-0">{medal}</span>
                <span className="min-w-0 flex-1">{pl ? <PlayerName player={pl} me={me?.id === x.id} /> : "?"}</span>
                <span className="shrink-0 text-right text-xs tabular-nums">
                    <span className="font-extrabold text-ink">{show(x.guess)}</span>
                    <span className="block text-muted">{t("fark {diff}", { diff: formatGuess(x.diff) })}</span>
                </span>
            </li>
        );
    };

    return (
        <RoundShell
            title={t("Kim daha yakın?")}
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
                    game && (
                        <>
                            {open && (
                                <div className="h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden>
                                    <div
                                        className="h-full rounded-full bg-accent transition-[width] duration-100 ease-linear"
                                        style={{ width: `${(left / GUESS_ANSWER_MS) * 100}%` }}
                                    />
                                </div>
                            )}
                            <p className="mt-4 text-xl font-extrabold leading-snug [overflow-wrap:anywhere]">
                                {game.question}
                            </p>

                            {finished && game.answer !== undefined && (
                                <div className="mt-4 rounded-2xl bg-accent p-4 text-center text-on-accent">
                                    <p className="text-xs font-bold uppercase tracking-widest opacity-80">
                                        {t("Doğru cevap")}
                                    </p>
                                    <p className="mt-1 text-3xl font-extrabold tabular-nums [overflow-wrap:anywhere]">
                                        {show(game.answer)}
                                    </p>
                                </div>
                            )}

                            {!finished && me && sent === null && (
                                <form onSubmit={(e) => void submit(e)} className="mt-4">
                                    <div className="flex items-center gap-2 rounded-2xl bg-raised p-2 pl-4 ring-accent focus-within:ring-2">
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            autoComplete="off"
                                            enterKeyHint="send"
                                            aria-label={t("Tahminini yaz")}
                                            placeholder={t("Tahminini yaz")}
                                            value={text}
                                            onChange={(e) => setText(e.target.value.slice(0, 24))}
                                            disabled={!open}
                                            className="h-11 min-w-0 flex-1 bg-transparent text-2xl font-extrabold tabular-nums text-ink placeholder:text-base placeholder:font-bold placeholder:text-faint focus:outline-none"
                                        />
                                        {game.unit && (
                                            <span className="shrink-0 text-sm font-bold text-muted">{game.unit}</span>
                                        )}
                                    </div>
                                    {text && (
                                        <p className="mt-1.5 px-1 text-xs text-muted" aria-live="polite">
                                            {typed === null ? t("Bir sayı yaz.") : `= ${show(typed)}`}
                                        </p>
                                    )}
                                    <button
                                        type="submit"
                                        disabled={!open || sending || typed === null}
                                        className="mt-3 h-12 w-full rounded-full bg-accent text-base font-extrabold text-on-accent transition active:scale-[0.98] disabled:opacity-50"
                                    >
                                        {t("Gönder")}
                                    </button>
                                </form>
                            )}

                            {sent !== null && (
                                <div className="mt-4 rounded-2xl bg-raised p-3 text-center">
                                    <p className="text-xs font-bold text-muted">
                                        {t("Tahminin: {guess}", { guess: show(sent) })}
                                    </p>
                                    {finished && game.answer !== undefined && (
                                        <p className="mt-0.5 text-sm font-extrabold">
                                            {t("fark {diff}", { diff: formatGuess(Math.abs(sent - game.answer)) })}
                                        </p>
                                    )}
                                </div>
                            )}

                            <p className="mt-3 text-center text-xs text-muted" role="status">
                                {finished
                                    ? sent === null
                                        ? t("Tahmin etmedin.")
                                        : round.winner?.id === me?.id
                                          ? t("En yakın sendin!")
                                          : t("Bu sefer başkası daha yakındı.")
                                    : !me
                                      ? t("Tahmin etmek için oyuna katıl.")
                                      : sent !== null
                                        ? t("Tahminin alındı, sonucu bekle.")
                                        : t("En yakın tahmin kazanır!")}
                                {" · "}
                                {t("{n} kişi cevapladı", { n: game.answered })}
                            </p>

                            {finished && game.top && game.top.length > 0 && (
                                <ol className="mt-4 space-y-2 rounded-2xl bg-surface p-3">
                                    <li className="text-xs font-bold uppercase tracking-widest text-faint">
                                        {t("En yakın tahminler")}
                                    </li>
                                    {game.top.map((x, i) => row(x, ["🥇", "🥈", "🥉"][i]))}
                                </ol>
                            )}
                            {finished && game.worst && (
                                <ol className="mt-2 space-y-2 rounded-2xl bg-surface p-3">
                                    <li className="text-xs font-bold uppercase tracking-widest text-faint">
                                        {t("En uçuk tahmin")}
                                    </li>
                                    {row(game.worst, "😂")}
                                </ol>
                            )}
                        </>
                    )
                )}
            </div>
        </RoundShell>
    );
}
