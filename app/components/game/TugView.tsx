"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import {
    TUG_COLORS,
    tugCap,
    tugScore,
    type GamePlayer,
    type GameRound,
    type MyPlayer,
    type TugTeam,
} from "@/lib/game-types";
import { PlayerName, RoundShell, useServerNow, useSwipe } from "./shared";

const SEND_MS = 800;

// Halat çekme: herkes Kırmızı ya da Mavi takımda. İpi kendi tarafına kaydırarak çekersin
// (kırmızı sola, mavi sağa). Takım skoru kişi başı ortalama; kazanan takımın en çok çekeni
// shot'ı alır. Çekişler telefonda sayılır, sunucuya saniyede bir toplu gider.
export default function TugView({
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
    const now = useServerNow(offset);
    const [pulls, setPulls] = useState(0);
    const [flash, setFlash] = useState(0);
    const pullsRef = useRef(0);
    const sentRef = useRef(0);

    const tug = round.tug ?? { red: [], blue: [], pulls: {} };
    const team: TugTeam | null = me ? (tug.red.includes(me.id) ? "red" : tug.blue.includes(me.id) ? "blue" : null) : null;
    const startsAt = Date.parse(round.startsAt);
    const endsAt = Date.parse(round.endsAt);
    const running = round.status === "running";
    const finished = round.status === "finished";
    const counting = running && now > 0 && now < startsAt;
    const pulling = running && now >= startsAt && now <= endsAt;
    const credited = team ? Math.min(pulls, tugCap(Math.max(0, now - startsAt))) : 0;
    const canPull = !!team && pulling;

    const send = useCallback(async () => {
        if (!team) return;
        const n = pullsRef.current;
        if (n <= sentRef.current) return;
        sentRef.current = n;
        const t0 = Date.now();
        try {
            const res = await fetch("/api/game/tap", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ round: round.id, taps: n }),
                keepalive: true,
            });
            const data = (await res.json().catch(() => null)) as { now?: number } | null;
            if (typeof data?.now === "number") onClock(data.now - (t0 + Date.now()) / 2);
            if (!res.ok) sentRef.current = 0;
        } catch {
            sentRef.current = 0;
        }
    }, [team, round.id, onClock]);

    useEffect(() => {
        if (!team || !running) return;
        const timer = setInterval(() => void send(), SEND_MS);
        return () => clearInterval(timer);
    }, [team, running, send]);

    // Süre bitince son çekişleri beklemeden gönder
    useEffect(() => {
        if (team && running && now > endsAt) void send();
    }, [team, running, now, endsAt, send]);

    // Kırmızı sola, mavi sağa çeker
    const swipe = useSwipe(team === "red" ? -1 : 1, canPull, () => {
        pullsRef.current += 1;
        setPulls(pullsRef.current);
        setFlash((f) => f + 1);
        navigator.vibrate?.(8);
    });

    // Kendi çekişim sunucudan değil telefondaki sayıdan (anında)
    const live = team ? { ...tug, pulls: { ...tug.pulls, [me!.id]: Math.max(tug.pulls[me!.id] ?? 0, credited) } } : tug;
    const score = tugScore(live);
    const winnerTeam: TugTeam | null = finished
        ? round.winner
            ? tug.red.includes(round.winner.id)
                ? "red"
                : "blue"
            : score.leader
        : null;
    const teamName = (x: TugTeam) => (x === "red" ? t("Kırmızı") : t("Mavi"));
    // Bitince en çok çeken üç kişi
    const byId = new Map(players.map((p) => [p.id, p]));
    const topPullers = [...tug.red, ...tug.blue]
        .map((id) => ({ id, n: tug.pulls[id] ?? 0 }))
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n)
        .slice(0, 3);
    const fmt = (n: number) => n.toFixed(1).replace(".", ",");

    return (
        <RoundShell
            title={t("Halat çekme")}
            badge={
                pulling ? (
                    <span className="rounded-full bg-raised px-2.5 py-1 text-xs font-bold tabular-nums text-muted">
                        {t("Kalan {s} sn", { s: Math.max(0, Math.ceil((endsAt - now) / 1000)) })}
                    </span>
                ) : undefined
            }
            winner={finished ? round.winner : undefined}
            meWon={finished && !!me && round.winner?.id === me.id}
            onClose={onClose}
        >
            {/* Takımım */}
            {team && !finished && (
                <p
                    className="mt-3 shrink-0 rounded-xl px-3 py-2 text-center text-sm font-extrabold"
                    style={{ background: `${TUG_COLORS[team]}22`, color: TUG_COLORS[team] }}
                >
                    {team === "red"
                        ? t("Kırmızı takımdasın: ipi SOLA kaydır! ⬅️")
                        : t("Mavi takımdasın: ipi SAĞA kaydır! ➡️")}
                </p>
            )}
            {finished && winnerTeam && (
                <p
                    className="mt-3 shrink-0 rounded-xl px-3 py-2 text-center text-sm font-extrabold"
                    style={{ background: `${TUG_COLORS[winnerTeam]}22`, color: TUG_COLORS[winnerTeam] }}
                >
                    {t("{team} takım kazandı! 🎉", { team: teamName(winnerTeam) })}
                    {team === winnerTeam && round.winner?.id !== me?.id && ` ${t("Takımın kazandı!")}`}
                </p>
            )}

            {/* İp */}
            <div className="mt-4 shrink-0">
                <div className="flex items-end justify-between text-xs font-extrabold tabular-nums">
                    <span style={{ color: TUG_COLORS.red }}>
                        {t("Kırmızı")} · {tug.red.length}
                        <span className="block text-[11px] font-bold opacity-80">
                            {t("kişi başı {n}", { n: fmt(score.red) })}
                        </span>
                    </span>
                    <span className="text-right" style={{ color: TUG_COLORS.blue }}>
                        {t("Mavi")} · {tug.blue.length}
                        <span className="block text-[11px] font-bold opacity-80">
                            {t("kişi başı {n}", { n: fmt(score.blue) })}
                        </span>
                    </span>
                </div>
                <div className="relative mt-2 h-14 overflow-hidden rounded-2xl bg-raised" aria-hidden>
                    <span className="absolute inset-y-0 left-0 w-1/2" style={{ background: `${TUG_COLORS.red}1f` }} />
                    <span className="absolute inset-y-0 right-0 w-1/2" style={{ background: `${TUG_COLORS.blue}1f` }} />
                    <span className="absolute inset-y-2 left-1/2 w-0.5 -translate-x-1/2 bg-line" />
                    {/* İp ve düğüm */}
                    <span className="absolute inset-x-3 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[repeating-linear-gradient(90deg,#c9a46a_0_6px,#8a6a3c_6px_12px)]" />
                    {/* Düğüm: önde olan takımın rengiyle (emoji her cihazda çıkmıyor) */}
                    <span
                        className="absolute top-1/2 size-8 rounded-lg border-[3px] border-[#8a6a3c] shadow-md transition-[left,background-color] duration-700 ease-out"
                        style={{
                            left: `calc(${50 + score.pos * 42}% - 16px)`,
                            transform: "translateY(-50%) rotate(45deg)",
                            background: score.leader ? TUG_COLORS[score.leader] : "#c9a46a",
                        }}
                    />
                </div>
            </div>

            {/* Kaydırma alanı */}
            {!finished && (
                <div className="mt-auto shrink-0 pt-4">
                    {team ? (
                        <div
                            role="button"
                            tabIndex={-1}
                            aria-label={team === "red" ? t("Kırmızı takımdasın: ipi SOLA kaydır! ⬅️") : t("Mavi takımdasın: ipi SAĞA kaydır! ➡️")}
                            {...swipe}
                            onContextMenu={(e) => e.preventDefault()}
                            style={{
                                touchAction: "none",
                                WebkitTouchCallout: "none",
                                WebkitUserSelect: "none",
                                background: canPull ? TUG_COLORS[team] : undefined,
                            }}
                            className={`flex h-48 w-full select-none flex-col items-center justify-center rounded-3xl ${
                                canPull ? "text-[#121110]" : "bg-raised text-muted"
                            }`}
                        >
                            {counting ? (
                                <>
                                    <span className="text-6xl font-extrabold tabular-nums text-ink">
                                        {Math.max(1, Math.ceil((startsAt - now) / 1000))}
                                    </span>
                                    <span className="mt-1 text-sm font-bold text-muted">{t("Hazır ol!")}</span>
                                </>
                            ) : pulling ? (
                                <>
                                    <span
                                        key={flash}
                                        className="animate-[mini-in_0.2s_ease-out] text-5xl font-extrabold motion-reduce:animate-none"
                                    >
                                        {team === "red" ? "⬅️ ⬅️ ⬅️" : "➡️ ➡️ ➡️"}
                                    </span>
                                    <span className="mt-2 text-sm font-extrabold tabular-nums opacity-80">
                                        {t("{n} çekiş", { n: credited })}
                                    </span>
                                </>
                            ) : (
                                <span className="text-lg font-extrabold">{t("Süre bitti")}</span>
                            )}
                        </div>
                    ) : (
                        <p className="rounded-2xl bg-raised p-4 text-center text-sm text-muted">
                            {t("İzliyorsun. Bir sonraki oyuna katılabilirsin.")}
                        </p>
                    )}
                </div>
            )}

            {finished && topPullers.length > 0 && (
                <ol className="mt-4 shrink-0 space-y-1.5 rounded-2xl bg-surface p-3">
                    {topPullers.map((x, i) => {
                        const pl = byId.get(x.id);
                        const side: TugTeam = tug.red.includes(x.id) ? "red" : "blue";
                        return (
                            <li key={x.id} className="flex items-center gap-2 text-sm">
                                <span className="w-5 shrink-0">{["🥇", "🥈", "🥉"][i]}</span>
                                <span className="size-2.5 shrink-0 rounded-full" style={{ background: TUG_COLORS[side] }} aria-hidden />
                                <span className="min-w-0 flex-1">{pl ? <PlayerName player={pl} me={me?.id === x.id} /> : "?"}</span>
                                <span className="shrink-0 text-xs font-bold tabular-nums text-muted">{t("{n} çekiş", { n: x.n })}</span>
                            </li>
                        );
                    })}
                </ol>
            )}
            {finished && (
                <p className="mt-3 shrink-0 text-center text-xs text-muted">
                    {t("Kazanan takımın en çok çekeni shot'ı alır.")}
                    {team && ` ${t("Sen: {n} çekiş", { n: tug.pulls[me!.id] ?? credited })}`}
                </p>
            )}
        </RoundShell>
    );
}
