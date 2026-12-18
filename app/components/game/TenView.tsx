"use client";

import { useState, type PointerEvent } from "react";
import { useT } from "@/lib/i18n";
import {
    TEN_TARGET_MS,
    TEN_VISIBLE_MS,
    type GamePlayer,
    type GameRound,
    type GuessResult,
    type MyPlayer,
} from "@/lib/game-types";
import { useToast } from "../Toast";
import { PlayerName, RoundShell, useServerNow } from "./shared";

const pressKey = (round: string) => `istekyap:dur:${round}`;
const secs = (ms: number) => `${(ms / 1000).toFixed(2).replace(".", ",")} sn`;

function readPress(round: string): number | null {
    try {
        const v = sessionStorage.getItem(pressKey(round));
        return v === null ? null : Number(v);
    } catch {
        return null;
    }
}

// Basılan an, sayacın bu telefonda başladığı andan beri (internet gecikmesi sonucu bozmaz)
const elapsedSince = (startLocal: number) => Date.now() - startLocal;

// Basılan anı gönderir; sunucu saatine göre telefonun saat farkını da döner
async function postStop(round: string, ms: number): Promise<{ offset: number | null }> {
    const t0 = Date.now();
    const res = await fetch("/api/game/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ round, ms }),
    });
    const data = (await res.json().catch(() => null)) as { now?: number; error?: string } | null;
    if (!res.ok) throw new Error(data?.error ?? "");
    return { offset: typeof data?.now === "number" ? data.now - (t0 + Date.now()) / 2 : null };
}

// Tam 10 saniye: sayaç herkeste aynı anda başlar, 3 sn sonra gizlenir. Tam 10,00'da "DUR"a
// basmaya çalışırsın; 10 saniyeye en yakın basan kazanır (eşitlikte önce basan).
export default function TenView({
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
    // Saat farkı tur boyunca sabit: sonradan düzelse sayaç zıplamasın, basılan an kaymasın
    const [clockOffset] = useState(offset);
    const now = useServerNow(clockOffset, 30);
    const [pressed, setPressed] = useState<number | null>(() => readPress(round.id));
    const [sending, setSending] = useState(false);

    const game = round.ten;
    const startsAt = Date.parse(round.startsAt);
    const endsAt = Date.parse(round.endsAt);
    const finished = round.status === "finished";
    const counting = !finished && now > 0 && now < startsAt;
    const open = !finished && now >= startsAt && now <= endsAt;
    const elapsed = Math.max(0, now - startsAt);
    const visible = elapsed < TEN_VISIBLE_MS;
    const byId = new Map(players.map((p) => [p.id, p]));

    async function stop(e: PointerEvent) {
        e.preventDefault();
        if (!me || pressed !== null || sending || !open) return;
        const ms = Math.round(elapsedSince(startsAt - clockOffset));
        setSending(true);
        setPressed(ms);
        navigator.vibrate?.(20);
        try {
            const { offset: o } = await postStop(round.id, ms);
            if (o !== null) onClock(o);
            try {
                sessionStorage.setItem(pressKey(round.id), String(ms));
            } catch {
                // Saklanamazsa sadece kapatıp açınca görünmez
            }
        } catch (err) {
            setPressed(null);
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
                    <span className="font-extrabold text-ink">{secs(x.guess)}</span>
                    <span className="block text-muted">{t("fark {diff}", { diff: secs(x.diff) })}</span>
                </span>
            </li>
        );
    };

    return (
        <RoundShell
            title={t("Tam 10 saniye")}
            winner={finished ? round.winner : undefined}
            meWon={finished && !!me && round.winner?.id === me.id}
            onClose={onClose}
        >
            <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto">
                {!finished && (
                    <p className="shrink-0 text-center text-sm text-muted">
                        {t("Sayaç 3 saniye görünür, sonra kafandan say. Tam 10,00'da DUR'a bas!")}
                    </p>
                )}

                {/* Sayaç: ilk 3 saniye görünür */}
                {!finished && (
                    <div className="mt-4 shrink-0 text-center" aria-live="off">
                        {counting ? (
                            <>
                                <p className="text-7xl font-extrabold tabular-nums">
                                    {Math.max(1, Math.ceil((startsAt - now) / 1000))}
                                </p>
                                <p className="mt-1 text-sm font-bold text-muted">{t("Hazır ol!")}</p>
                            </>
                        ) : open ? (
                            <>
                                <p
                                    className={`text-7xl font-extrabold tabular-nums transition-opacity duration-500 ${
                                        visible ? "opacity-100" : "opacity-30 blur-[2px]"
                                    }`}
                                >
                                    {visible ? (elapsed / 1000).toFixed(2).replace(".", ",") : "?,??"}
                                </p>
                                {!visible && pressed === null && (
                                    <p className="mt-1 text-sm font-bold text-muted">{t("Sayaç gizlendi, kafandan say! 🤫")}</p>
                                )}
                            </>
                        ) : null}
                    </div>
                )}

                {finished && pressed !== null && (
                    <div className="mt-2 shrink-0 rounded-2xl bg-raised p-4 text-center">
                        <p className="text-xs font-bold uppercase tracking-widest text-muted">
                            {t("Senin zamanın")}
                        </p>
                        <p className="mt-1 text-4xl font-extrabold tabular-nums">{secs(pressed)}</p>
                        <p className="mt-0.5 text-sm font-bold text-muted">
                            {t("fark {diff}", { diff: secs(Math.abs(pressed - TEN_TARGET_MS)) })}
                        </p>
                    </div>
                )}

                {!finished && (
                    <div className="mt-auto shrink-0 pt-4">
                        {me ? (
                            <button
                                type="button"
                                onPointerDown={(e) => void stop(e)}
                                onContextMenu={(e) => e.preventDefault()}
                                disabled={!open || pressed !== null}
                                style={{ touchAction: "manipulation", WebkitTouchCallout: "none", WebkitUserSelect: "none" }}
                                className={`flex h-44 w-full select-none flex-col items-center justify-center rounded-3xl transition active:scale-[0.97] ${
                                    open && pressed === null ? "bg-accent text-on-accent" : "bg-raised text-muted"
                                }`}
                            >
                                {pressed !== null ? (
                                    <span className="px-4 text-lg font-extrabold text-ink">
                                        {t("Bastın! 🤞 Sonuç tur bitince gelecek.")}
                                    </span>
                                ) : (
                                    <span className="text-5xl font-extrabold">{t("DUR!")}</span>
                                )}
                            </button>
                        ) : (
                            <p className="rounded-2xl bg-raised p-4 text-center text-sm text-muted">
                                {t("İzliyorsun. Bir sonraki oyuna katılabilirsin.")}
                            </p>
                        )}
                    </div>
                )}

                {game && (
                    <p className="mt-3 shrink-0 text-center text-xs text-muted" role="status">
                        {finished
                            ? pressed === null
                                ? t("Basmadın.")
                                : round.winner?.id === me?.id
                                  ? t("En yakın sendin!")
                                  : t("Bu sefer başkası daha yakındı.")
                            : null}
                        {finished ? " · " : ""}
                        {t("{n} kişi bastı", { n: game.answered })}
                    </p>
                )}

                {finished && game?.top && game.top.length > 0 && (
                    <ol className="mt-4 shrink-0 space-y-2 rounded-2xl bg-surface p-3">
                        <li className="text-xs font-bold uppercase tracking-widest text-faint">
                            {t("10 saniyeye en yakınlar")}
                        </li>
                        {game.top.map((x, i) => row(x, ["🥇", "🥈", "🥉"][i]))}
                    </ol>
                )}
                {finished && game?.worst && (
                    <ol className="mt-2 shrink-0 space-y-2 rounded-2xl bg-surface p-3">
                        <li className="text-xs font-bold uppercase tracking-widest text-faint">{t("En uçuk zaman")}</li>
                        {row(game.worst, "😂")}
                    </ol>
                )}
            </div>
        </RoundShell>
    );
}
