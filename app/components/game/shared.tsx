"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useT, type T } from "@/lib/i18n";
import { GAME_TITLE, type GamePlayer, type Standing } from "@/lib/game-types";

// Sunucu saatiyle şimdiki an (geri sayım ve dönüş herkeste aynı anda biter). İlk çizimde 0.
export function useServerNow(offset: number, everyMs = 100): number {
    const [now, setNow] = useState(0);
    useEffect(() => {
        const tick = () => setNow(Date.now() + offset);
        const first = setTimeout(tick, 0);
        const timer = setInterval(tick, everyMs);
        return () => {
            clearTimeout(first);
            clearInterval(timer);
        };
    }, [offset, everyMs]);
    return now;
}

// Bu telefonun sahibi her ekranda sitenin yeşiliyle görünür (kimseye yeşil verilmez: lib/game.ts)
export const ME_COLOR = "var(--color-accent)";

export function PlayerName({ player, me = false }: { player: Pick<GamePlayer, "name" | "color">; me?: boolean }) {
    const color = me ? ME_COLOR : player.color;
    return (
        <span className="inline-flex min-w-0 items-center gap-1.5 font-extrabold" style={{ color }}>
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
            <span className="truncate">{player.name}</span>
        </span>
    );
}

// Sıralama ve sonuç satırı: sıra ya da madalya, isim, sağda değer. Benim satırım baştan sona yeşil.
export function PlayerRow({
    lead,
    player,
    mine,
    dot,
    value,
    note,
}: {
    lead: ReactNode;
    player: Pick<GamePlayer, "name" | "color"> | undefined;
    mine: boolean;
    /** İsmin başındaki nokta (halat çekmede takım rengi), yoksa oyuncunun rengi */
    dot?: string;
    value?: ReactNode;
    note?: ReactNode;
}) {
    const t = useT();
    return (
        <li
            className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm ${mine ? "bg-accent text-on-accent" : "text-ink"}`}
        >
            <span className={`w-6 shrink-0 text-center text-xs font-extrabold tabular-nums ${mine ? "" : "text-faint"}`}>
                {lead}
            </span>
            <span
                className="flex min-w-0 flex-1 items-center gap-1.5 font-extrabold"
                style={mine ? undefined : { color: player?.color }}
            >
                <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: dot ?? (mine ? "currentColor" : player?.color) }}
                    aria-hidden
                />
                <span className="truncate">{player?.name ?? "?"}</span>
                {mine && (
                    <span className="shrink-0 rounded-full bg-on-accent/15 px-1.5 py-0.5 text-[11px] leading-none">
                        {t("Sen")}
                    </span>
                )}
            </span>
            <span className="shrink-0 text-right tabular-nums">
                {value && <span className="text-sm font-extrabold">{value}</span>}
                {note && <span className={`block text-[11px] ${mine ? "opacity-80" : "text-muted"}`}>{note}</span>}
            </span>
        </li>
    );
}

// Kaydırma sayacı (at yarışı, halat çekme): parmak dir yönünde (1 sağa, -1 sola) SWIPE_PX
// kayınca bir sayılır; geri gelince ya da parmak kalkınca yeniden kurulur. Uzun tek bir
// kaydırma bir sayılır, ileri geri hızlı kaydırmak çok sayılır. Alanın touch-action'ı none
// olmalı (sayfa kaymasın, geri gitme hareketi tetiklenmesin).
const SWIPE_PX = 45;
const REARM_PX = 15;

export function useSwipe(dir: 1 | -1, enabled: boolean, onSwipe: () => void) {
    const state = useRef<{ x: number; run: number; back: number; armed: boolean } | null>(null);
    const end = () => {
        state.current = null;
    };
    return {
        onPointerDown(e: PointerEvent<HTMLElement>) {
            if (!enabled) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            state.current = { x: e.clientX, run: 0, back: 0, armed: true };
        },
        onPointerMove(e: PointerEvent<HTMLElement>) {
            const s = state.current;
            if (!s || !enabled) return;
            const dx = (e.clientX - s.x) * dir;
            s.x = e.clientX;
            if (dx > 0) {
                s.run += dx;
                s.back = 0;
                if (s.armed && s.run >= SWIPE_PX) {
                    s.armed = false;
                    onSwipe();
                }
            } else if (dx < 0) {
                s.back -= dx;
                if (s.back >= REARM_PX) {
                    s.armed = true;
                    s.run = 0;
                }
            }
        },
        onPointerUp: end,
        onPointerCancel: end,
    };
}

// Tam ekran oyun çerçevesi: başlık, kapat, içerik, kazanan
export function RoundShell({
    title,
    badge,
    winner,
    meWon,
    flash,
    onClose,
    children,
}: {
    title: string;
    badge?: ReactNode;
    winner?: GamePlayer | null;
    meWon?: boolean;
    /** Bilince / kazanınca ekran bir an yeşile döner; değer değişince yeniden */
    flash?: string | null;
    onClose: () => void;
    children: ReactNode;
}) {
    const t = useT();
    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-0 z-[65] flex justify-center bg-page/95 backdrop-blur-sm"
        >
            {flash && (
                <div
                    key={flash}
                    aria-hidden
                    className="pointer-events-none absolute inset-0 animate-[correct-flash_1.8s_ease-out_forwards] bg-accent opacity-0"
                />
            )}
            <div className="relative flex h-full w-full max-w-[480px] flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
                <div className="flex shrink-0 items-center gap-2">
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-bold uppercase tracking-[2px] text-accent">
                            🍻 {GAME_TITLE}
                        </p>
                        <h2 className="truncate text-lg font-extrabold tracking-tight">{title}</h2>
                    </div>
                    {badge}
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t("Kapat")}
                        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-raised text-muted transition hover:bg-line"
                    >
                        <X size={17} />
                    </button>
                </div>

                {winner !== undefined && (
                    <div className="mt-3 shrink-0 animate-[mini-in_0.3s_ease-out] rounded-2xl border border-accent/30 bg-accent/10 p-3 text-center motion-reduce:animate-none">
                        <p className="text-xs font-bold uppercase tracking-widest text-accent">{t("Kazanan")}</p>
                        {winner ? (
                            <p
                                className="mt-1 truncate text-2xl font-extrabold"
                                style={{ color: meWon ? ME_COLOR : winner.color }}
                            >
                                🏆 {winner.name}
                            </p>
                        ) : (
                            <p className="mt-1 text-sm text-muted">{t("Bu sefer kazanan çıkmadı.")}</p>
                        )}
                        {meWon && (
                            <p className="mt-1 text-sm font-bold text-ink">{t("Sen kazandın! 🎉")}</p>
                        )}
                    </div>
                )}

                {children}
            </div>
        </div>,
        document.body
    );
}

/** Puanlı oyunlarda satırın sağı: puan ve averaj */
export const standingText = (t: T, s: Standing) => ({
    value: t("{n} puan", { n: s.points }),
    note: t("averaj {s} sn", { s: (s.spare / 1000).toFixed(1).replace(".", ",") }),
});

// Maç sürerken sıralama (bitince: Ranking.tsx): puan, eşitlikte averaj (puan getiren cevaplarda kalan saniyelerin toplamı). İlk `limit`
// kişi; ben aşağıdaysam en altta kendi satırım.
export function Standings({
    board,
    players,
    me,
    title,
    limit = 5,
}: {
    board: Standing[];
    players: GamePlayer[];
    me: { id: string } | null;
    title: string;
    limit?: number;
}) {
    const t = useT();
    if (board.length === 0) return null;
    const byId = new Map(players.map((p) => [p.id, p]));
    const myRank = me ? board.findIndex((s) => s.id === me.id) : -1;
    const row = (s: Standing, rank: number) => (
        <PlayerRow
            key={s.id}
            lead={rank <= 3 ? ["🥇", "🥈", "🥉"][rank - 1] : `${rank}.`}
            player={byId.get(s.id)}
            mine={s.id === me?.id}
            {...standingText(t, s)}
        />
    );
    return (
        <ol className="mt-4 space-y-0.5 rounded-2xl bg-surface p-2.5">
            <li className="px-1.5 pb-1 text-xs font-bold uppercase tracking-widest text-faint">{title}</li>
            {board.slice(0, limit).map((s, i) => row(s, i + 1))}
            {myRank >= limit && (
                <>
                    <li className="px-1.5 text-center text-xs text-faint" aria-hidden>
                        ⋯
                    </li>
                    {row(board[myRank], myRank + 1)}
                </>
            )}
        </ol>
    );
}
