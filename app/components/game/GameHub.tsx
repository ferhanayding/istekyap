"use client";

import { useCallback, useEffect, useState } from "react";
import { useLive } from "@/lib/live-client";
import { useT } from "@/lib/i18n";
import { GAME_TITLE, type GameState, type MyPlayer } from "@/lib/game-types";
import JoinSheet from "./JoinSheet";
import RaceView from "./RaceView";
import WheelView from "./WheelView";
import QuizView from "./QuizView";
import GuessView from "./GuessView";
import { PlayerName } from "./shared";

// "Kim Sarhoş Olmak İster?" (lib/game.ts): grup dashboard'dan oyunu açınca herkesin ekranına
// "Katıl" penceresi düşer. Katılan bir isim alır; grup challenge başlatınca (at yarışı, şans çarkı,
// soru, kim daha yakın) katılanların ekranında oyun açılır. Oyun yokken hiç yer kaplamaz.

const ME_KEY = "istekyap:oyuncu";
const DISMISS_KEY = "istekyap:oyun-sonra";

function readStored<T>(key: string, ok: (v: unknown) => v is T): T | null {
    if (typeof window === "undefined") return null;
    try {
        const v: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
        return ok(v) ? v : null;
    } catch {
        return null;
    }
}
function writeStored(key: string, v: unknown) {
    try {
        localStorage.setItem(key, JSON.stringify(v));
    } catch {
        // Yazılamazsa sadece hatırlanmaz
    }
}
const isPlayer = (v: unknown): v is MyPlayer =>
    !!v && typeof (v as MyPlayer).session === "string" && typeof (v as MyPlayer).id === "string";
const isString = (v: unknown): v is string => typeof v === "string";

const RUN_POLL_MS = 1_000;
const OPEN_POLL_MS = 3_000;
const IDLE_POLL_MS = 60_000;
const FALLBACK_POLL_MS = 8_000;
// Biten challenge'ın sonucu katılanların ekranında kendiliğinden bu kadar açık kalır
const AUTO_RESULT_MS = 30_000;

export default function GameHub() {
    const [state, setState] = useState<GameState | null>(null);
    const [me, setMe] = useState<MyPlayer | null>(() => readStored(ME_KEY, isPlayer));
    // "Şimdi değil" denen oturum: pencere bir daha kendiliğinden açılmaz
    const [dismissed, setDismissed] = useState<string | null>(() => readStored(DISMISS_KEY, isString));
    const [sheet, setSheet] = useState(false);
    const [clock, setClock] = useState({ offset: 0, precise: false });
    const [openRound, setOpenRound] = useState<string | null>(null);
    const [closedRound, setClosedRound] = useState<string | null>(null);
    const t = useT();

    const load = useCallback(async (v?: number) => {
        try {
            const res = await fetch(v ? `/api/game?v=${v}` : "/api/game");
            const data = (await res.json().catch(() => null)) as GameState | null;
            if (!res.ok || !data) return;
            // CDN'den gelen cevap Age saniye eski: saati ona göre düzelt
            const age = Number(res.headers.get("age")) || 0;
            const offset = data.now + age * 1000 - Date.now();
            setClock((c) => (c.precise ? c : { offset, precise: false }));
            setState(data);
        } catch {
            // Sessiz geç, bir sonraki turda tekrar dener
        }
    }, []);

    const live = useLive("game", (v) => void load(v));

    useEffect(() => {
        const first = setTimeout(() => void load(), 0);
        const onVisible = () => {
            if (!document.hidden) void load();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            clearTimeout(first);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [load]);

    // Challenge sürerken saniyede bir; oyun açıkken 3 sn'de bir (başlangıç sinyali kaçarsa diye)
    const session = state?.session ?? null;
    const round = state?.round ?? null;
    const running = round?.status === "running";
    useEffect(() => {
        const every = running ? RUN_POLL_MS : session ? OPEN_POLL_MS : live ? IDLE_POLL_MS : FALLBACK_POLL_MS;
        const timer = setInterval(() => {
            if (!document.hidden) void load();
        }, every);
        return () => clearInterval(timer);
    }, [load, running, session, live]);

    const onClock = useCallback((offset: number) => setClock({ offset, precise: true }), []);

    if (!state || !session) return null;

    const joined = me?.session === session.id ? me : null;
    // Sunucudaki isim (dashboard'dan ya da başka sekmeden değişmiş olabilir)
    const myself = joined ? session.players.find((p) => p.id === joined.id) ?? joined : null;
    const showSheet = sheet || (!joined && dismissed !== session.id);

    const recent =
        !!round?.finishedAt && state.now - Date.parse(round.finishedAt) < AUTO_RESULT_MS;
    const showRound =
        !!round &&
        closedRound !== round.id &&
        (openRound === round.id || (!!joined && (round.status === "running" || recent)));

    function dismiss() {
        setSheet(false);
        if (!joined && session) {
            setDismissed(session.id);
            writeStored(DISMISS_KEY, session.id);
        }
    }

    function joinedAs(player: MyPlayer, serverNow: number | null, sentAt: number) {
        if (serverNow !== null) onClock(serverNow - (sentAt + Date.now()) / 2);
        writeStored(ME_KEY, player);
        setMe(player);
        setSheet(false);
        void load(Date.now());
    }

    const closeRound = () => {
        if (!round) return;
        setClosedRound(round.id);
        setOpenRound(null);
    };
    const roundTitle = (k: string) =>
        k === "race" ? t("At yarışı") : k === "wheel" ? t("Şans çarkı") : k === "closest" ? t("Kim daha yakın?") : t("Soru");

    return (
        <>
            <section className="relative z-10 shrink-0 px-5 pt-2" aria-label={GAME_TITLE}>
                <div className="rounded-2xl border border-accent/30 bg-accent/[0.07] p-3">
                    <div className="flex items-center gap-2">
                        <span aria-hidden className="text-base leading-none">🍻</span>
                        <h2 className="min-w-0 flex-1 truncate text-sm font-extrabold text-ink">{GAME_TITLE}</h2>
                        <span className="shrink-0 text-xs font-bold text-muted">
                            {t("{n} kişi oyunda", { n: session.players.length })}
                        </span>
                    </div>

                    <div className="mt-1 text-xs text-muted" role="status">
                        {!joined ? (
                            <p>{t("Oyun başlıyor! Katıl, kazanana shot bizden 🥃")}</p>
                        ) : round?.status === "running" ? (
                            <p>{t("{game} sürüyor!", { game: roundTitle(round.kind) })}</p>
                        ) : round?.winner ? (
                            <p className="flex min-w-0 items-center gap-1">
                                <span className="shrink-0">{t("Son kazanan:")}</span>
                                <PlayerName player={round.winner} me={round.winner.id === joined.id} />
                            </p>
                        ) : (
                            <p>{t("Grup bir oyun başlatınca ekranın açılacak.")}</p>
                        )}
                        {myself && (
                            <p className="mt-0.5 flex min-w-0 items-center gap-1">
                                <span className="shrink-0">{t("Oyundasın:")}</span>
                                <PlayerName player={myself} />
                            </p>
                        )}
                    </div>

                    <div className="mt-2 flex gap-2">
                        {!joined ? (
                            <button
                                type="button"
                                onClick={() => setSheet(true)}
                                className="h-10 flex-1 rounded-full bg-accent text-sm font-extrabold text-on-accent transition active:scale-[0.98]"
                            >
                                {t("Katıl")}
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setSheet(true)}
                                className="h-9 flex-1 rounded-full bg-raised text-xs font-extrabold text-ink transition hover:bg-line active:scale-[0.98]"
                            >
                                {t("İsmi değiştir")}
                            </button>
                        )}
                        {round && !showRound && (
                            <button
                                type="button"
                                onClick={() => {
                                    setOpenRound(round.id);
                                    setClosedRound(null);
                                }}
                                className="h-9 flex-1 rounded-full bg-raised text-xs font-extrabold text-ink transition hover:bg-line active:scale-[0.98]"
                            >
                                {round.status === "running"
                                    ? joined
                                        ? t("Oyuna dön")
                                        : t("İzle")
                                    : t("Sonuçlar")}
                            </button>
                        )}
                    </div>
                </div>
            </section>

            {showSheet && (
                <JoinSheet
                    current={myself?.name ?? null}
                    players={session.players.length}
                    onClose={dismiss}
                    onDone={joinedAs}
                />
            )}

            {showRound && round && !showSheet && (
                <>
                    {round.kind === "race" && (
                        <RaceView
                            key={round.id}
                            round={round}
                            players={session.players}
                            me={joined}
                            offset={clock.offset}
                            onClock={onClock}
                            onClose={closeRound}
                        />
                    )}
                    {round.kind === "wheel" && (
                        <WheelView
                            key={round.id}
                            round={round}
                            players={session.players}
                            me={joined}
                            offset={clock.offset}
                            onClose={closeRound}
                        />
                    )}
                    {round.kind === "closest" && (
                        <GuessView
                            key={round.id}
                            round={round}
                            players={session.players}
                            me={joined}
                            offset={clock.offset}
                            onClock={onClock}
                            onClose={closeRound}
                        />
                    )}
                    {round.kind === "quiz" && (
                        <QuizView
                            key={round.id}
                            round={round}
                            players={session.players}
                            me={joined}
                            offset={clock.offset}
                            onClock={onClock}
                            onClose={closeRound}
                        />
                    )}
                </>
            )}
        </>
    );
}
