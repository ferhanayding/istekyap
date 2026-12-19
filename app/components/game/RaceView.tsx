"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Flag } from "lucide-react";
import { useT } from "@/lib/i18n";
import { rankRace, tapCap, type GamePlayer, type GameRound, type MyPlayer, type RaceProgress } from "@/lib/game-types";
import { ME_COLOR, RoundShell, useServerNow, useSwipe } from "./shared";

const SEND_MS = 800;
const MAX_LANES = 6;

// At yarışı: soldan sağa kaydırdıkça atın koşar (her kaydırma bir adım). Kaydırmalar telefonda
// anında sayılır, sunucuya saniyede bir toplu gider; diğer atların yeri saniyede bir gelir.
export default function RaceView({
    round,
    players,
    me,
    offset,
    onClock,
    onClose,
}: {
    round: GameRound;
    players: GamePlayer[];
    /** Katılmadıysa null: sadece izler */
    me: MyPlayer | null;
    offset: number;
    onClock: (offset: number) => void;
    onClose: () => void;
}) {
    const t = useT();
    const now = useServerNow(offset);
    const [taps, setTaps] = useState(0);
    const tapsRef = useRef(0);
    const sentRef = useRef(0);

    const goal = round.race?.goal ?? 100;
    const startsAt = Date.parse(round.startsAt);
    const endsAt = Date.parse(round.endsAt);
    const running = round.status === "running";
    const counting = running && now > 0 && now < startsAt;
    const racing = running && now >= startsAt && now <= endsAt;
    // Sunucunun sayacağı kadar: saniyede 8'den hızlı kaydırsa da at o kadar gider
    const credited = me ? Math.min(taps, tapCap(Math.max(0, now - startsAt), goal)) : 0;
    const iFinished = !!me && credited >= goal;
    const canTap = !!me && racing && !iFinished;

    const send = useCallback(async () => {
        if (!me) return;
        const n = tapsRef.current;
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
            if (!res.ok) sentRef.current = 0; // bir sonraki turda yeniden
        } catch {
            sentRef.current = 0;
        }
    }, [me, round.id, onClock]);

    useEffect(() => {
        if (!me || !running) return;
        const timer = setInterval(() => void send(), SEND_MS);
        return () => clearInterval(timer);
    }, [me, running, send]);

    // Bitiş çizgisini geçince beklemeden gönder
    useEffect(() => {
        if (iFinished) void send();
    }, [iFinished, send]);

    const swipe = useSwipe(1, canTap, () => {
        tapsRef.current += 1;
        setTaps(tapsRef.current);
        navigator.vibrate?.(6);
    });

    const byId = new Map(players.map((p) => [p.id, p]));
    // Kendi atım sunucudan değil telefondaki sayıdan ilerler (anında)
    const progress: RaceProgress[] = (round.race?.progress ?? []).map((p) =>
        me && p.id === me.id ? { ...p, taps: Math.max(p.taps, credited) } : p
    );
    if (me && !progress.some((p) => p.id === me.id)) {
        progress.push({ id: me.id, taps: credited, finishedAt: null });
    }
    const ranked = rankRace(progress);
    const myIndex = me ? ranked.findIndex((p) => p.id === me.id) : -1;
    let lanes = ranked.slice(0, MAX_LANES);
    if (myIndex >= MAX_LANES) lanes = [...lanes.slice(0, MAX_LANES - 1), ranked[myIndex]];
    const finished = round.status === "finished";
    const firstHome = ranked.find((p) => p.finishedAt);

    return (
        <RoundShell
            title={t("At yarışı")}
            badge={
                racing ? (
                    <span className="rounded-full bg-raised px-2.5 py-1 text-xs font-bold tabular-nums text-muted">
                        {t("Kalan {s} sn", { s: Math.max(0, Math.ceil((endsAt - now) / 1000)) })}
                    </span>
                ) : undefined
            }
            winner={finished ? round.winner : undefined}
            meWon={finished && !!me && round.winner?.id === me.id}
            flash={iFinished || (finished && me && round.winner?.id === me.id) ? "bitirdi" : null}
            onClose={onClose}
        >
            {!finished && firstHome && (
                <p className="mt-2 shrink-0 rounded-xl bg-accent/10 px-3 py-2 text-center text-sm font-bold text-accent">
                    🏁 {t("İlk bitiren: {name}", { name: byId.get(firstHome.id)?.name ?? "?" })}
                </p>
            )}

            <ol className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto">
                {lanes.map((p) => {
                    const rank = ranked.indexOf(p) + 1;
                    const mine = me?.id === p.id;
                    const player = byId.get(p.id) ?? (mine && me ? me : { name: "?", color: "#948d82" });
                    const pct = Math.min(100, (p.taps / goal) * 100);
                    const speed = mine ? "duration-150" : "duration-1000 ease-linear";
                    return (
                        <li key={p.id} className="flex items-center gap-2">
                            <span className="w-6 shrink-0 text-right text-sm font-extrabold tabular-nums text-faint">
                                {finished && rank <= 3 ? ["🥇", "🥈", "🥉"][rank - 1] : rank}
                            </span>
                            <div className={`relative h-11 flex-1 overflow-hidden rounded-xl bg-raised ${mine ? "ring-2 ring-accent" : ""}`}>
                                <span
                                    aria-hidden
                                    className="absolute inset-y-0 right-2 w-1.5 bg-[repeating-linear-gradient(0deg,#f3eee5_0_4px,#121110_4px_8px)] opacity-70"
                                />
                                <span
                                    aria-hidden
                                    className={`absolute inset-y-0 left-0 transition-[width] ${speed}`}
                                    style={{
                                        width: `${pct}%`,
                                        background: mine ? ME_COLOR : player.color,
                                        opacity: mine ? 0.45 : 0.2,
                                    }}
                                />
                                <span
                                    className="absolute left-2.5 top-1.5 max-w-[60%] truncate text-xs font-extrabold"
                                    style={{ color: mine ? "var(--color-ink)" : player.color }}
                                >
                                    {player.name}
                                    {mine && ` · ${t("Sen")}`}
                                </span>
                                <span
                                    aria-hidden
                                    className={`absolute bottom-0 text-2xl leading-none transition-[left] ${speed}`}
                                    style={{ left: `calc(${pct}% - ${(pct / 100) * 34}px)` }}
                                >
                                    <span className="inline-block -scale-x-100">🏇</span>
                                </span>
                            </div>
                        </li>
                    );
                })}
            </ol>

            {!finished && (
                <div className="mt-3 shrink-0">
                    {me ? (
                        <div
                            role="button"
                            tabIndex={-1}
                            {...swipe}
                            onContextMenu={(e) => e.preventDefault()}
                            aria-disabled={!canTap}
                            aria-label={t("Atını koşturmak için soldan sağa kaydır")}
                            style={{ touchAction: "none", WebkitTouchCallout: "none", WebkitUserSelect: "none" }}
                            className={`flex h-48 w-full select-none flex-col items-center justify-center rounded-3xl text-on-accent ${
                                canTap ? "bg-accent" : "bg-raised text-muted"
                            }`}
                        >
                            {counting ? (
                                <>
                                    <span className="text-6xl font-extrabold tabular-nums text-ink">
                                        {Math.max(1, Math.ceil((startsAt - now) / 1000))}
                                    </span>
                                    <span className="mt-1 text-sm font-bold text-muted">{t("Hazır ol!")}</span>
                                </>
                            ) : iFinished ? (
                                <span className="text-2xl font-extrabold text-ink">{t("Bitirdin! 🎉")}</span>
                            ) : racing ? (
                                <>
                                    <span
                                        key={credited}
                                        className="animate-[mini-in_0.2s_ease-out] text-5xl font-extrabold motion-reduce:animate-none"
                                    >
                                        ➡️ ➡️ ➡️
                                    </span>
                                    <span className="mt-2 text-lg font-extrabold">{t("SAĞA KAYDIR!")}</span>
                                    <span className="mt-0.5 text-sm font-bold tabular-nums opacity-80">
                                        {credited} / {goal}
                                    </span>
                                </>
                            ) : (
                                <span className="flex items-center gap-2 text-lg font-extrabold">
                                    <Flag size={18} />
                                    {t("Yarış bitti")}
                                </span>
                            )}
                        </div>
                    ) : (
                        <p className="rounded-2xl bg-raised p-4 text-center text-sm text-muted">
                            {t("İzliyorsun. Bir sonraki oyuna katılabilirsin.")}
                        </p>
                    )}
                </div>
            )}
        </RoundShell>
    );
}
