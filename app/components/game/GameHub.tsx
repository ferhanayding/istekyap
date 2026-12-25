"use client";

import { useCallback, useEffect, useState } from "react";
import { useLive } from "@/lib/live-client";
import { useT } from "@/lib/i18n";
import { GAME_TITLE, STEP_REVEAL_MS, newerState, stepCloses, stepOpens, type GameRound, type GameState, type MyPlayer } from "@/lib/game-types";
import JoinSheet from "./JoinSheet";
import RaceView from "./RaceView";
import PrizeWheel from "./PrizeWheel";
import { DISPLAY_MS } from "@/lib/prizes";
import WheelView from "./WheelView";
import MatchView from "./MatchView";
import TenView from "./TenView";
import TugView from "./TugView";
import WordsView from "./WordsView";
import { PlayerName } from "./shared";

// "Kim Sarhoş Olmak İster?" (lib/game.ts): grup dashboard'dan oyunu açınca herkesin ekranına
// "Katıl" penceresi düşer. Katılan bir isim alır; grup challenge başlatınca (at yarışı, şans çarkı,
// soru, kim daha yakın, tam 10 saniye, halat çekme) katılanların ekranında oyun açılır. Oyun yokken hiç yer kaplamaz.

const ME_KEY = "istekyap:oyuncu";
const DISMISS_KEY = "istekyap:oyun-sonra";
// Ziyaretçinin ismi: ilk girişte bir kere sorulur, siteden çıkınca da telefonda kalır
const NAME_KEY = "istekyap:isim";
const NAME_SKIP_KEY = "istekyap:isim-sonra";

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

// Yoklama: canlı bağlantı varken oyunun başladığı, bittiği, açıldığı canlı sinyalle gelir; telefon
// sadece yedek olarak arada bir sorar. Yarışta ve halat çekmede diğerlerinin yeri saniyede bir.
const LIVE_POLL_MS = 1_000; // yarış, halat çekme
const ROUND_POLL_MS = 3_000; // diğer oyunlar sürerken (canlı bağlantı varken)
const SESSION_POLL_MS = 30_000; // oyun açık, tur yok (canlı bağlantı varken)
const NOLIVE_PLAYER_MS = 3_000; // canlı bağlantı yokken oyuncu
const NOLIVE_VIEWER_MS = 15_000; // canlı bağlantı yokken katılmamış ziyaretçi
const IDLE_POLL_MS = 60_000;
const FALLBACK_POLL_MS = 8_000;

// Turun bir sonraki önemli anı (soru açılışından az önce, soru kapanışından az sonra, bitiş):
// telefon o an kendisi sorar. Herkes aynı adresi istediği için CDN tek cevabı herkese verir.
function nextMoment(round: GameRound, serverNow: number): number | null {
    const starts = Date.parse(round.startsAt);
    const moments: number[] = [];
    const match = round.quiz ?? round.closest;
    if (match) {
        for (let i = 0; i < match.total; i++) {
            if (i > 0) moments.push(stepOpens(starts, i, match.answerMs) - Math.min(2_500, STEP_REVEAL_MS / 2));
            // Cevap, kapanıştan yarım saniye sonra açıklanır (gecikme payı)
            moments.push(stepCloses(starts, i, match.answerMs) + 800);
        }
    }
    // İsim Şehir: yazma bitince herkesin cevabı gelsin
    if (round.words) moments.push(Date.parse(round.words.closesAt) + 1_500);
    moments.push(Date.parse(round.endsAt) + (round.kind === "race" || round.kind === "tug" ? 1700 : 700));
    return moments.filter((m) => m > serverNow).sort((a, b) => a - b)[0] ?? null;
}
// Biten challenge'ın sonucu katılanların ekranında kendiliğinden bu kadar açık kalır
const AUTO_RESULT_MS = 30_000;

export default function GameHub() {
    const [state, setState] = useState<GameState | null>(null);
    const [me, setMe] = useState<MyPlayer | null>(() => readStored(ME_KEY, isPlayer));
    // "Şimdi değil" denen oturum: pencere bir daha kendiliğinden açılmaz
    const [dismissed, setDismissed] = useState<string | null>(() => readStored(DISMISS_KEY, isString));
    // Daha önce oynamış olanın ismi zaten belli, ona tekrar sorulmaz
    const [name, setName] = useState<string | null>(
        () => readStored(NAME_KEY, isString) ?? readStored(ME_KEY, isPlayer)?.name ?? null
    );
    const [nameSkipped, setNameSkipped] = useState(() => readStored(NAME_SKIP_KEY, isString) !== null);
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
            setState((s) => newerState(s, data));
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

    const session = state?.session ?? null;
    const round = state?.round ?? null;
    const running = round?.status === "running";
    // Çark açıksa kazanan çıktıktan sonra çarkın çevrilmesi beklenir
    const awaitingPrize = state?.prizeOn !== false && !!round?.winner && !round.prize;
    const amPlayer = !!me && me.session === session?.id;
    const fast = running && (round?.kind === "race" || round?.kind === "tug");
    useEffect(() => {
        const every = fast
            ? LIVE_POLL_MS
            : awaitingPrize
              ? live ? 7000 : ROUND_POLL_MS
              : running
              ? live
                  ? ROUND_POLL_MS
                  : LIVE_POLL_MS
              : session
                ? live
                    ? SESSION_POLL_MS
                    : amPlayer
                      ? NOLIVE_PLAYER_MS
                      : NOLIVE_VIEWER_MS
                : live
                  ? IDLE_POLL_MS
                  : FALLBACK_POLL_MS;
        const timer = setInterval(() => {
            if (!document.hidden) void load();
        }, every);
        return () => clearInterval(timer);
    }, [load, fast, running, awaitingPrize, session, live, amPlayer]);

    // Sorunun açılış / kapanış ve bitiş anında beklemeden sor (sürüm: o an, herkeste aynı)
    const serverNow = state?.now ?? 0;
    useEffect(() => {
        if (!round || round.status !== "running") return;
        const at = nextMoment(round, serverNow);
        if (at === null) return;
        const timer = setTimeout(
            () => {
                if (!document.hidden) void load(at);
            },
            Math.max(0, at - (Date.now() + clock.offset))
        );
        return () => clearTimeout(timer);
    }, [round, serverNow, clock.offset, load]);

    const onClock = useCallback((offset: number) => setClock({ offset, precise: true }), []);

    function rememberName(n: string) {
        setName(n);
        writeStored(NAME_KEY, n);
    }

    if (!state) return null;
    if (!session) {
        if (name || nameSkipped) return null;
        // key aşağıdakiyle aynı: pencere açıkken oyun başlarsa yazılan isim kaybolmaz
        return (
            <>
                <JoinSheet
                    key="isim"
                    intro
                    current={null}
                    saved={null}
                    players={0}
                    onClose={() => {
                        setNameSkipped(true);
                        writeStored(NAME_SKIP_KEY, "1");
                    }}
                    onSave={rememberName}
                    onDone={() => {}}
                />
            </>
        );
    }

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
        rememberName(player.name);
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
        k === "race"
            ? t("At yarışı")
            : k === "wheel"
              ? t("Şans çarkı")
              : k === "closest"
                ? t("Kim daha yakın?")
                : k === "ten"
                  ? t("Tam 10 saniye")
                  : k === "tug"
                    ? t("Halat çekme")
                    : k === "words"
                    ? t("İsim Şehir")
                    : round?.quiz?.majority ? t("Çoğunluk Ne Dedi?") : t("Soru");

    return (
        <>
            {round?.prize && round.winner && state.now < round.prize.start + DISPLAY_MS && (
                <PrizeWheel key={round.id} spin={round.prize} winner={round.winner.name} offset={clock.offset} />
            )}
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
                            <p>{t("Oyun başlıyor! Hemen katıl 🎉")}</p>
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
                                <PlayerName player={myself} me />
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
                    key="isim"
                    intro={false}
                    current={myself?.name ?? null}
                    saved={name}
                    players={session.players.length}
                    onClose={dismiss}
                    onSave={rememberName}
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
                    {(round.kind === "quiz" || round.kind === "closest") && (
                        <MatchView
                            key={round.id}
                            round={round}
                            players={session.players}
                            me={joined}
                            offset={clock.offset}
                            onClock={onClock}
                            onClose={closeRound}
                        />
                    )}
                    {round.kind === "ten" && (
                        <TenView
                            key={round.id}
                            round={round}
                            players={session.players}
                            me={joined}
                            offset={clock.offset}
                            onClock={onClock}
                            onClose={closeRound}
                        />
                    )}
                    {round.kind === "words" && (
                        <WordsView
                            key={round.id}
                            round={round}
                            players={session.players}
                            me={joined}
                            offset={clock.offset}
                            onClock={onClock}
                            onClose={closeRound}
                        />
                    )}
                    {round.kind === "tug" && (
                        <TugView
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
