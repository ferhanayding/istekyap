"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import GroupFact from "./GroupFact";
import { useLive } from "@/lib/live-client";
import { fetchTimed, usePoll } from "@/lib/use-poll";
import { useT } from "@/lib/i18n";
import { SWIPE_GRACE_MS, ANSWER_GRACE_MS, RESULT_BUFFER_MS, GAME_MAX_PLAYERS, ROUND_RESULT_MS, STEP_REVEAL_MS, isSoloGame, newerState, stepCloses, stepOpens, type GameRound, type GameState, type MyPlayer } from "@/lib/game-types";
import JoinSheet from "./JoinSheet";
import RaceView from "./RaceView";
import PrizeWheel from "./PrizeWheel";
import { DISPLAY_MS } from "@/lib/prizes";
import WheelView from "./WheelView";
import MatchView from "./MatchView";
import TenView from "./TenView";
import WordsView from "./WordsView";
import SnakeView from "./SnakeView";
import CakeView from "./CakeView";
import SongView from "./SongView";
import { PlayerName } from "./shared";

// Bar oyunları (lib/game.ts): grup dashboard'dan oyunu açınca herkesin ekranına
// "Katıl" penceresi düşer. Katılan bir isim alır; grup challenge başlatınca (at yarışı, şans çarkı,
// soru, kim daha yakın, tam 10 saniye, İsim Şehir, yılan, pasta kulesi, Şarkıyı Bil) katılanların ekranında oyun açılır. Oyun yokken hiç yer kaplamaz.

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
// sadece yedek olarak arada bir sorar. Yarışta diğerlerinin yeri saniyede bir.
const LIVE_POLL_MS = 1_000; // yarış
const ROUND_POLL_MS = 3_000; // diğer oyunlar sürerken (canlı bağlantı varken)
const SESSION_POLL_MS = 30_000; // oyun açık, tur yok (canlı bağlantı varken)
const NOLIVE_PLAYER_MS = 3_000; // canlı bağlantı yokken oyuncu
const NOLIVE_VIEWER_MS = 15_000; // canlı bağlantı yokken katılmamış ziyaretçi
const IDLE_POLL_MS = 60_000;
const FALLBACK_POLL_MS = 8_000;

// Turun bir sonraki önemli anı (soru açılışından az önce, soru kapanışından az sonra, bitiş):
// telefon o an kendisi sorar. Aynı sunucudaki okumalar birleşir.
function nextMoment(round: GameRound, serverNow: number): number | null {
    // Şarkıyı Bil'de süreyi grup tutar, her adım canlı sinyalle gelir
    if (round.song) return null;
    const starts = Date.parse(round.startsAt);
    const moments: number[] = [];
    const match = round.quiz ?? round.closest;
    if (match) {
        for (let i = 0; i < match.total; i++) {
            if (i > 0) moments.push(stepOpens(starts, i, match.answerMs) - Math.min(2_500, STEP_REVEAL_MS / 2));
            // Son cevaplar yazıldıktan sonra sonucu iste.
            moments.push(stepCloses(starts, i, match.answerMs) + ANSWER_GRACE_MS + RESULT_BUFFER_MS + 250);
        }
    }
    // İsim Şehir: yazma bitince herkesin cevabı gelsin
    if (round.words) moments.push(Date.parse(round.words.closesAt) + 1_500);
    if (!match && !round.words) {
        const grace = round.race || isSoloGame(round.kind) ? SWIPE_GRACE_MS : round.ten ? ANSWER_GRACE_MS : 0;
        moments.push(Date.parse(round.endsAt) + (grace ? grace + RESULT_BUFFER_MS : 0) + 250);
    }
    return moments.filter((m) => m > serverNow).sort((a, b) => a - b)[0] ?? null;
}
// Biten challenge'ın sonucu katılanların ekranında kendiliğinden bu kadar açık kalır
const AUTO_RESULT_MS = 30_000;

export default function GameHub() {
    const [state, setState] = useState<GameState | null>(null);
    const [joining, setJoining] = useState<MyPlayer | null>(null);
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

    const readGame = useCallback(async (v?: number) => {
        try {
            const res = await fetchTimed(v ? `/api/game?v=${v}` : "/api/game");
            const data = (await res.json().catch(() => null)) as GameState | null;
            if (!res.ok || !data) return false;
            if (data.session?.selfId) setJoining(null);
            const offset = data.now - Date.now();
            setClock((c) => (c.precise ? c : { offset, precise: false }));
            setState((s) => newerState(s, data));
            return true;
        } catch {
            // Sessiz geç, bir sonraki turda tekrar dener
            return false;
        }
    }, []);

    // Yoklama, canlı sinyal ve görünürlük değişimi tek isteği paylaşır.
    // Yeni bir sürüm geldiyse sadece en son sürümü arkadan oku.
    const inFlight = useRef<Promise<boolean> | null>(null);
    const pending = useRef(0);
    const load = useCallback((v = 0): Promise<boolean> => {
        pending.current = Math.max(pending.current, v);
        if (inFlight.current) return inFlight.current;
        async function drain() {
            try {
                let ok = false;
                do {
                    const version = pending.current;
                    pending.current = 0;
                    ok = await readGame(version);
                    if (pending.current <= version) pending.current = 0;
                } while (pending.current && !document.hidden);
                return ok;
            } finally {
                inFlight.current = null;
            }
        }
        inFlight.current = drain();
        return inFlight.current;
    }, [readGame]);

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
    const amPlayer = !!session?.selfId || (!!joining && joining.session === session?.id);
    // Katıldı ama gelen cevap onu henüz tanımıyor (başka sunucunun 1 sn'lik kopyası): süren oyunu
    // görmek için 30 sn beklemesin
    const unseen = !!joining && joining.session === session?.id && !session.selfId;
    const fast = running && round?.kind === "race";
    usePoll(
        load,
        fast
            ? LIVE_POLL_MS
            : awaitingPrize
              ? live ? 7000 : ROUND_POLL_MS
              : running
              ? live
                  ? ROUND_POLL_MS
                  : LIVE_POLL_MS
              : session
                ? live && !unseen
                    ? SESSION_POLL_MS
                    : amPlayer
                      ? NOLIVE_PLAYER_MS
                      : NOLIVE_VIEWER_MS
                : live
                  ? IDLE_POLL_MS
                  : FALLBACK_POLL_MS
    );

    // Sorunun açılış / kapanış ve bitiş anında beklemeden sor (sürüm: o an, herkeste aynı)
    const lastMoment = useRef("");
    const serverNow = state?.now ?? 0;
    useEffect(() => {
        if (!round || round.status !== "running") return;
        const at = nextMoment(round, serverNow);
        if (at === null || lastMoment.current === round.id + ":" + at) return;
        const timer = setTimeout(
            () => {
                if (!document.hidden) {
                    lastMoment.current = round.id + ":" + at;
                    void load(at);
                }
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

    const self = session.players.find(p => p.id === session.selfId);
    const joined = self ? { ...self, session: session.id } : joining?.session === session.id ? joining : null;
    const count = session.count ?? session.players.length;
    const full = !joined && count >= GAME_MAX_PLAYERS;
    // Sunucudaki isim (dashboard'dan ya da başka sekmeden değişmiş olabilir)
    const myself = joined;
    const showSheet = !full && (sheet || (!joined && dismissed !== session.id));

    // Şarkıyı Bil'i kazanan, şarkısını seçene kadar ekranı kaybetmesin
    const choosing = !!round?.song && round.song.pick === undefined && !!joined && round.winner?.id === joined.id;
    const recent =
        !!round?.finishedAt && state.now - Date.parse(round.finishedAt) < (choosing ? ROUND_RESULT_MS : AUTO_RESULT_MS);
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
        if (serverNow !== null && Date.now() - sentAt < 800) onClock(serverNow - (sentAt + Date.now()) / 2);
        writeStored(ME_KEY, player);
        rememberName(player.name);
        setJoining(player);
        setSheet(false);
        // Katılan oyuncu zaten elimizde. Aynı saniyede gelenler aynı okuma sürümünü kullanır.
        void load(Math.floor((serverNow ?? Date.now()) / 1000) * 1000);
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
                  : k === "words"
                    ? t("İsim Şehir")
                    : k === "snake"
                      ? t("Yılan")
                      : k === "cake"
                        ? t("Pasta Kulesi")
                      : k === "song"
                        ? t("Şarkıyı Bil")
                        : round?.quiz?.majority
                          ? t("Çoğunluk Ne Dedi?")
                          : round?.quiz?.math
                            ? t("Matematik")
                            : t("Soru");
    const heading = !joined
        ? full
            ? t("Oyun doldu.")
            : t("Oyun başlıyor! Hemen katıl")
        : round?.status === "running"
          ? t("{game} sürüyor!", { game: roundTitle(round.kind) })
          : t("Oyuna katıldın");

    return (
        <>
            {joined && round?.prize && round.winner && state.now < round.prize.start + DISPLAY_MS && (
                <PrizeWheel key={round.id} spin={round.prize} winner={round.winner.name} offset={clock.offset} />
            )}
            <section className="relative z-10 px-5 py-2" aria-label={heading}>
                <div className="border-y-2 border-accent py-3">
                    <div className="flex items-center gap-2">
                        <h2 className="min-w-0 flex-1 text-balance font-display text-[22px] font-extrabold leading-none text-ink">{heading}</h2>
                        <div className="w-20 shrink-0 text-right">
                            <span className="font-mono text-[13px] font-medium tabular-nums text-ink">
                                {count}<span className="text-muted">/{GAME_MAX_PLAYERS}</span>
                            </span>
                            <div role="meter" aria-label={t("Oyuncu sayısı")} aria-valuenow={count}
                                aria-valuemin={0} aria-valuemax={GAME_MAX_PLAYERS}
                                className="mt-1 h-1 overflow-hidden rounded-full bg-line">
                                <div className="h-full rounded-full bg-accent motion-safe:transition-[width]"
                                    style={{ width: Math.min(100, count / GAME_MAX_PLAYERS * 100) + "%" }} />
                            </div>
                        </div>
                    </div>

                    <div className="mt-1.5 text-sm text-muted" role="status">
                        {!joined || round?.status === "running" ? null : round?.winner ? (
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

                    {/* Oyunlar arasında beklerken grup hakkında küçük bilgiler */}
                    {joined && round?.status !== "running" && <GroupFact everyMs={6_000} className="mt-3 min-h-[38px]" />}

                    {!full && <div className="mt-2 flex gap-2">
                        {!joined ? (
                            <button
                                type="button"
                                onClick={() => setSheet(true)}
                                className="h-11 flex-1 rounded-md font-display bg-accent text-[20px] font-extrabold text-on-accent transition active:scale-[0.98]"
                            >
                                {t("Katıl")}
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setSheet(true)}
                                className="h-11 flex-1 rounded-md font-display bg-raised text-[17px] font-semibold text-ink transition hover:bg-line active:scale-[0.98]"
                            >
                                {t("İsmi değiştir")}
                            </button>
                        )}
                        {joined && round && !showRound && (
                            <button
                                type="button"
                                onClick={() => {
                                    setOpenRound(round.id);
                                    setClosedRound(null);
                                }}
                                className="h-11 flex-1 rounded-md font-display bg-raised text-[17px] font-semibold text-ink transition hover:bg-line active:scale-[0.98]"
                            >
                                {round.status === "running"
                                    ? t("Oyuna dön")
                                    : t("Sonuçlar")}
                            </button>
                        )}
                    </div>}
                </div>
            </section>

            {showSheet && (
                <JoinSheet
                    key="isim"
                    intro={false}
                    current={myself?.name ?? null}
                    saved={name}
                    players={count}
                    onClose={dismiss}
                    onSave={rememberName}
                    onFull={() => {
                        dismiss();
                        void load(Date.now());
                    }}
                    onDone={joinedAs}
                />
            )}

            {joined && showRound && round && !showSheet && (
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
                    {round.kind === "snake" && (
                        <SnakeView
                            key={round.id}
                            round={round}
                            players={session.players}
                            me={joined}
                            offset={clock.offset}
                            onClose={closeRound}
                        />
                    )}
                    {round.kind === "cake" && (
                        <CakeView
                            key={round.id}
                            round={round}
                            players={session.players}
                            me={joined}
                            offset={clock.offset}
                            onClose={closeRound}
                        />
                    )}
                    {round.kind === "song" && (
                        <SongView
                            key={round.id}
                            round={round}
                            players={session.players}
                            me={joined}
                            offset={clock.offset}
                            onClock={onClock}
                            onClose={closeRound}
                            onPicked={() => void load(Date.now())}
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
                </>
            )}
        </>
    );
}
