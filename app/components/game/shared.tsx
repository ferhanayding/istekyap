"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { GAME_TITLE, type GamePlayer } from "@/lib/game-types";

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

export function PlayerName({ player, me = false }: { player: Pick<GamePlayer, "name" | "color">; me?: boolean }) {
    const t = useT();
    return (
        <span className="inline-flex min-w-0 items-center gap-1.5 font-extrabold" style={{ color: player.color }}>
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: player.color }} aria-hidden />
            <span className="truncate">{player.name}</span>
            {me && <span className="shrink-0 text-xs font-bold text-muted">({t("Sen")})</span>}
        </span>
    );
}

// Tam ekran oyun çerçevesi: başlık, kapat, içerik, kazanan
export function RoundShell({
    title,
    badge,
    winner,
    meWon,
    onClose,
    children,
}: {
    title: string;
    badge?: ReactNode;
    winner?: GamePlayer | null;
    meWon?: boolean;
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
            <div className="flex h-full w-full max-w-[480px] flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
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
                            <p className="mt-1 truncate text-2xl font-extrabold" style={{ color: winner.color }}>
                                🥃 {winner.name}
                            </p>
                        ) : (
                            <p className="mt-1 text-sm text-muted">{t("Bu sefer kazanan çıkmadı.")}</p>
                        )}
                        {meWon && (
                            <p className="mt-1 text-sm font-bold text-ink">{t("Sen kazandın! Shot'ını bardan al 🥃")}</p>
                        )}
                    </div>
                )}

                {children}
            </div>
        </div>,
        document.body
    );
}
