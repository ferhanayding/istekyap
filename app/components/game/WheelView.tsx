"use client";

import { useT } from "@/lib/i18n";
import GroupFact from "./GroupFact";
import { WHEEL_SPIN_MS, type GamePlayer, type GameRound, type MyPlayer } from "@/lib/game-types";
import { ME_COLOR, RoundShell, useServerNow } from "./shared";

// Şans çarkı: kazanan sunucuda baştan çekilir; herkesin telefonunda çark aynı anda döner ve
// aynı isimde durur (dönüş başlangıç anından hesaplanır, sonradan açan da aynı yeri görür).
export default function WheelView({
    round,
    players,
    me,
    offset,
    onClose,
}: {
    round: GameRound;
    players: GamePlayer[];
    me: MyPlayer | null;
    offset: number;
    onClose: () => void;
}) {
    const t = useT();
    const now = useServerNow(offset, 33);
    const byId = new Map(players.map((p) => [p.id, p]));
    const order = (round.wheel?.order ?? []).map(
        (id) => {
            const pl = byId.get(id) ?? { id, name: "?", color: "#948d82" };
            return id === me?.id ? { ...pl, color: ME_COLOR } : pl;
        }
    );
    const n = Math.max(1, order.length);
    const seg = 360 / n;
    const winnerIndex = round.wheel?.winnerIndex ?? 0;
    const turns = round.wheel?.turns ?? 5;

    // Kazananın diliminin ortası tepedeki okun altında durur
    const finalAngle = turns * 360 + (360 - (winnerIndex + 0.5) * seg);
    const startsAt = Date.parse(round.startsAt);
    const p = now > 0 ? Math.min(1, Math.max(0, (now - startsAt) / WHEEL_SPIN_MS)) : 0;
    const angle = finalAngle * (1 - (1 - p) ** 3);
    const under = Math.floor((((360 - (angle % 360)) % 360) / seg)) % n;
    const current = order[under];
    const done = p >= 1;
    const finished = round.status === "finished";

    const gradient = order
        .map((pl, i) => `${pl.color} ${i * seg}deg ${(i + 1) * seg}deg`)
        .join(", ");

    return (
        <RoundShell
            title={t("Şans çarkı")}
            winner={finished ? round.winner : undefined}
            meWon={finished && !!me && round.winner?.id === me.id}
            flash={finished && me && round.winner?.id === me.id ? "kazandın" : null}
            onClose={onClose}
        >
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
                <div className="relative aspect-square w-full max-w-[320px]">
                    {/* Ok */}
                    <span
                        aria-hidden
                        className="absolute left-1/2 top-[-6px] z-10 size-0 -translate-x-1/2 border-x-[12px] border-t-[20px] border-x-transparent border-t-ink"
                    />
                    <div
                        className="absolute inset-0 overflow-hidden rounded-full border-4 border-ink/80 shadow-2xl"
                        style={{
                            background: `conic-gradient(${gradient})`,
                            transform: `rotate(${angle}deg)`,
                        }}
                    >
                        {/* Az kişi varken isimler dilimlerin üstünde */}
                        {order.length <= 12 &&
                            order.map((pl, i) => (
                                <span
                                    key={pl.id}
                                    aria-hidden
                                    className="absolute inset-0 flex justify-center pt-3"
                                    style={{ transform: `rotate(${(i + 0.5) * seg}deg)` }}
                                >
                                    <span
                                        className="max-h-[42%] overflow-hidden text-ellipsis whitespace-nowrap text-xs font-extrabold text-page"
                                        style={{ writingMode: "vertical-rl" }}
                                    >
                                        {pl.name}
                                    </span>
                                </span>
                            ))}
                    </div>
                    <span
                        aria-hidden
                        className="absolute left-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-ink/80 bg-page"
                    />
                </div>

                <p className="mt-6 text-xs font-bold uppercase tracking-widest text-muted" role="status">
                    {p <= 0 ? t("Çark hazırlanıyor…") : done ? t("Çark durdu!") : t("Çark dönüyor…")}
                </p>
                {current && (
                    <p
                        className={`mt-1 max-w-full truncate px-4 font-extrabold transition-all ${done ? "text-3xl" : "text-xl"}`}
                        style={{ color: current.color }}
                    >
                        {current.name}
                        {me?.id === current.id && ` · ${t("Sen")}`}
                    </p>
                )}
                <p className="mt-2 text-xs text-faint">{t("{n} kişi çarkta", { n: order.length })}</p>
                <div className="mt-4 h-10 text-center">{p <= 0 && <GroupFact />}</div>
            </div>
        </RoundShell>
    );
}
