"use client";

import PrizePanel from "./PrizePanel";
import SongPicker from "./SongPicker";
import SongRoundDash from "./SongRoundDash";
import PrizeWheel from "../game/PrizeWheel";
import Ranking from "../game/Ranking";
import { millimetres } from "../game/shared";
import { DISPLAY_MS } from "@/lib/prizes";
import { useCallback, useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { useLive } from "@/lib/live-client";
import { fetchTimed, usePoll } from "@/lib/use-poll";
import {
    COUNTDOWN_MS,
    GAME_MAX_PLAYERS,
    GUESS_ANSWER_MS,
    MATCH_SIZES,
    QUIZ_ANSWER_MS,
    formatGuess,
    matchPhase,
    newerState,
    stepCloses,
    type GameKind,
    type GamePlayer,
    type GameState,
    type Match,
    type Standing,
    type WordCategory,
} from "@/lib/game-types";
import { INSTA_AS_OF, type InstaCategory } from "@/lib/game-insta";
import { useToast } from "../Toast";

type DashState = GameState & { left: { quiz: number; closest: number } };

const KIND_LABEL: Record<GameKind, string> = {
    race: "At yarışı",
    wheel: "Şans çarkı",
    quiz: "Soru",
    closest: "Kim daha yakın",
    ten: "Tam 10 saniye",
    words: "İsim Şehir",
    snake: "Yılan",
    cake: "Pasta Kulesi",
    song: "Şarkıyı Bil",
};

// Dashboard'da seçilen oyunlar. Instagram sunucuda bir soru maçı (kind: quiz) ama burada kendi
// düğmesi var: ne açılacağı baştan belli olsun.
type GameId = GameKind | "insta" | "majority" | "math";
type GameCard = { id: GameId; name: string; about: string };

const MOVE_GAMES: GameCard[] = [
    {
        id: "race",
        name: "At yarışı",
        about: "Herkes ekranı sağa kaydırıp atını koşturur, ilk bitiren kazanır. En fazla 25 saniye.",
    },
    {
        id: "ten",
        name: "Tam 10 saniye",
        about: "Sayaç 5 saniye sonra gizlenir. DUR'a tam 10. saniyeye en yakın basan kazanır.",
    },
    {
        id: "snake",
        name: "Yılan",
        about: "Herkesin ekranına eski tuşlu telefon gelir, 2-4-6-8 ile yılanını yönetir. Duvara, kendine ya da bombaya çarpan yanar. En çok puan kazanır, en fazla 30 saniye.",
    },
    {
        id: "cake",
        name: "Pasta Kulesi",
        about: "Kayan pasta dilimini tam zamanında bırakıp üst üste dizersin, taşan kısım kesilir. En çok kat dizen kazanır, eşitlikte daha düzgün dizen. En fazla 30 saniye.",
    },
    {
        id: "wheel",
        name: "Şans çarkı",
        about: "Katılan herkesin adı çarkta döner, kazanan şansa çıkar. 7 saniye.",
    },
];
const QUESTION_GAMES: GameCard[] = [
    {
        id: "quiz",
        name: "Soru",
        about: "4 şıklı karışık sorular: genel kültür ve Azerbaycan. Her doğru 1 puan.",
    },
    {
        id: "majority",
        name: "Çoğunluk Ne Dedi?",
        about: "En çok seçilen şıkkı bul, 1 puan kazan. Eşit oy alan lider şıkların hepsi puan getirir. Eşit puanda hız belirler.",
    },
    {
        id: "insta",
        name: "Instagram",
        about: "“Kimin takipçisi daha çok?” 2 ünlüden biri seçilir (futbolcular ya da ünlü kadınlar). Her doğru 1 puan.",
    },
    {
        id: "math",
        name: "Matematik",
        about: "“3 + 5 − 1” ya da “10 × 3 − 27” gibi kısa, kolay işlemler, 4 şık. Her doğru 1 puan, her maçta yeni işlemler.",
    },
    {
        id: "closest",
        name: "Kim daha yakın",
        about: "Cevabı sayı olan sorular, örneğin “Filler kaç ay hamile kalır?”. En yakın 3 tahmin 3, 2, 1 puan alır.",
    },
];
const WORD_GAMES: GameCard[] = [
    {
        id: "song",
        name: "Şarkıyı Bil",
        about: "Listeden bir şarkı seçip bir yerini çalarsınız, herkes adını yazmaya çalışır. Biri bilince bitirir, sıradakini seçersin. 3 şarkıda en çok bilen kazanır, eşitlikte daha hızlı bilen. Kazanan bu 3 şarkıdan birini çaldırır. Şarkıyı Playlist'te “çalıyor” yapma, cevap görünür.",
    },
    {
        id: "words",
        name: "İsim Şehir",
        about: "Herkese aynı harf düşer: 40 saniyede isim, şehir, hayvan ve bitki Türkçe yazılır. Kimsenin yazmadığı cevap 10, aynı olan 5 puan. Sonra belli olmayan kelimeler buraya düşer, olur ya da olmaz dersin. Sonuç sen açıklayınca çıkar.",
    },
];
const WORD_LABEL: Record<WordCategory, string> = { isim: "İsim", sehir: "Şehir", hayvan: "Hayvan", bitki: "Bitki" };
const INSTA_LABEL: Record<InstaCategory, string> = {
    erkek: "Futbolcular",
    kadin: "Kadınlar",
    karisik: "Karışık",
};

// Maçın yaklaşık süresi: "1 dk 14 sn"
function matchTime(count: number, answerMs: number): string {
    const total = Math.round((COUNTDOWN_MS + stepCloses(0, count - 1, answerMs)) / 1000);
    const min = Math.floor(total / 60);
    const sec = total % 60;
    return [min ? `${min} dk` : "", sec ? `${sec} sn` : ""].filter(Boolean).join(" ");
}

const secs = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} sn`;

/** İsim Şehir: birincinin ikinciye farkı (puan, eşitse kaç saniye önce gönderdiği) */
function wordsLead([first, second]: Standing[]): string | null {
    if (!first || !second) return null;
    if (first.points !== second.points) return `${first.points - second.points} puan farkla kazandı`;
    const gap = first.spare - second.spare;
    if (gap <= 0) return "Puan da süre de eşit";
    return `Puanlar eşit, ${(gap / 1000).toFixed(2).replace(".", ",")} sn önce gönderdiği için kazandı`;
}

function dashboardReader(read: () => Promise<boolean>) {
    // Sinyal ve zamanlayıcı aynı anda gelirse ikinci okuma açma. Yönetim
    // işleminden önce başlamış bir okuma varsa ardından bir defa yenile.
    let active: Promise<boolean> | null = null;
    let refresh = false;
    return (force = false) => {
        if (active) {
            if (force) refresh = true;
            return active;
        }
        async function drain() {
            try {
                let ok: boolean;
                do {
                    refresh = false;
                    ok = await read();
                } while (refresh);
                return ok;
            } finally {
                active = null;
            }
        }
        active = drain();
        return active;
    };
}

// Dashboard → Oyunlar: oyunu aç (herkese "Katıl" penceresi), oyun
// başlat, kazananın adı burada büyük görünür. Ziyaretçi tarafı: app/components/game/GameHub.tsx
export default function GameDash({ nightOpen, onDirty }: { nightOpen: boolean; onDirty: (dirty: boolean) => void }) {
    const [state, setState] = useState<DashState | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const [offset, setOffset] = useState(0);
    const [now, setNow] = useState(0);
    const [busy, setBusy] = useState(false);
    // Başlatılacak oyun; sorulu oyunlarda kaç soru, Instagram'da kimler
    const [picked, setPicked] = useState<GameId>("race");
    const [count, setCount] = useState<number>(5);
    const [insta, setInsta] = useState<InstaCategory>("karisik");
    const toast = useToast();

    const read = useCallback(async () => {
        try {
            const res = await fetchTimed("/api/dashboard/game", { cache: "no-store" });
            const data = (await res.json().catch(() => null)) as (DashState & { error?: string }) | null;
            if (!res.ok || !data) {
                setProblem(data?.error ?? "Oyun alınamadı.");
                return false;
            }
            setProblem(null);
            setOffset(data.now - Date.now());
            setState((s) => newerState(s, data));
            return true;
        } catch {
            // Sessiz geç
            return false;
        }
    }, []);

    const load = useMemo(() => dashboardReader(read), [read]);

    useLive("game", () => void load(true), { whenHidden: true });

    const running = state?.round?.status === "running";
    const hasSession = !!state?.session;
    useEffect(() => {
        const first = setTimeout(() => void load(), 0);
        return () => clearTimeout(first);
    }, [load]);
    usePoll(load, running ? 1000 : hasSession ? 2000 : 15000, true);

    useEffect(() => {
        const tick = () => setNow(Date.now() + offset);
        const first = setTimeout(tick, 0);
        const timer = setInterval(tick, 250);
        return () => {
            clearTimeout(first);
            clearInterval(timer);
        };
    }, [offset]);

    async function act(body: Record<string, unknown>, confirmText?: string) {
        if (confirmText && !window.confirm(confirmText)) return;
        setBusy(true);
        try {
            const res = await fetchTimed("/api/dashboard/game", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            if (!res.ok) {
                const data = (await res.json().catch(() => null)) as { error?: string } | null;
                toast.error(data?.error ?? "İşlem yapılamadı.");
            }
            await load(true);
        } catch {
            toast.error("Bağlantı kesildi. Tekrar dene.");
            await load(true);
        } finally {
            setBusy(false);
        }
    }

    const btn =
        "flex h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-extrabold transition active:scale-[0.98] disabled:opacity-50";
    const session = state?.session ?? null;
    const round = state?.round ?? null;
    const players = session?.players ?? [];
    const byId = new Map(players.map((p) => [p.id, p]));
    const name = (p: GamePlayer | undefined | null) =>
        p ? (
            <span className="font-extrabold" style={{ color: p.color }}>
                {p.name}
            </span>
        ) : (
            "—"
        );

    const startsAt = round ? Date.parse(round.startsAt) : 0;
    const endsAt = round ? Date.parse(round.endsAt) : 0;
    const counting = running && now > 0 && now < startsAt && !round?.song;
    const firstHome = round?.race?.progress.find((p) => p.finishedAt);
    const match: Match | undefined = round?.quiz ?? round?.closest;
    const stepIndex =
        match && round
            ? round.status === "finished"
                ? match.total - 1
                : matchPhase(Math.max(now, 1), startsAt, match.answerMs, match.total).index
            : 0;
    const step = match?.steps[stepIndex];
    const words = round?.words;
    const song = round?.song;
    const songStep = song?.steps[song.steps.length - 1];
    const closesAt = words ? Date.parse(words.closesAt) : 0;
    const reviewing = running && !!words && now >= closesAt;
    const asks = words?.review?.filter((w) => w.ask).length ?? 0;
    const lead = words?.board ? wordsLead(words.board) : null;

    const game = [...MOVE_GAMES, ...QUESTION_GAMES, ...WORD_GAMES].find((g) => g.id === picked) ?? MOVE_GAMES[0];
    const hasQuestions = QUESTION_GAMES.some((g) => g.id === picked);
    const needPlayers = picked === "majority" ? 2 : 1;
    const ready = players.length >= needPlayers;
    const left = picked === "quiz" ? state?.left.quiz : picked === "closest" ? state?.left.closest : undefined;

    function startPicked() {
        void act({
            action: "start",
            kind: picked === "insta" || picked === "majority" || picked === "math" ? "quiz" : picked,
            majority: picked === "majority",
            math: picked === "math",
            ...(hasQuestions ? { count } : {}),
            ...(picked === "insta" ? { insta } : {}),
        });
    }

    const gameTile = (g: GameCard) => (
        <button
            key={g.id}
            type="button"
            role="radio"
            aria-checked={picked === g.id}
            onClick={() => setPicked(g.id)}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-xs font-extrabold leading-tight transition active:scale-[0.97] ${
                picked === g.id ? "bg-accent text-on-accent" : "bg-raised text-ink hover:bg-line"
            }`}
        >
            {g.name}
        </button>
    );
    // Yan yana seçenekler (soru sayısı, Instagram kategorisi)
    const choice = (key: string, label: string, on: boolean, pick: () => void) => (
        <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={pick}
            className={`h-10 flex-1 rounded-full px-2 text-xs font-extrabold transition active:scale-[0.98] ${
                on ? "bg-ink text-page" : "bg-page text-ink hover:bg-line"
            }`}
        >
            {label}
        </button>
    );

    return (
        <div className="flex flex-col rounded-lg bg-surface p-4">
            <p className="flex items-center gap-2 text-base font-bold text-ink">
                Oyunlar
                {session && <span className="ml-auto text-xs font-bold text-muted">{players.length}/{GAME_MAX_PLAYERS} kişi</span>}
            </p>

            {/* Ödüller en altta durur; gecede kazanan çıkınca çark düğmesi hemen adının altına gelir */}
            <div className={nightOpen && round?.status === "finished" && round.winner ? "order-1" : "order-3"}>
                <PrizePanel key={String(nightOpen)} open={nightOpen} round={round} reload={async () => void (await load(true))} now={now} onDirty={onDirty} />
            </div>
            {round?.prize && round.winner && now > 0 && now < round.prize.start + DISPLAY_MS && (
                <PrizeWheel key={round.id} spin={round.prize} winner={round.winner.name} offset={offset} />
            )}
            {problem && <p className="mt-2 rounded-md bg-danger/15 px-3 py-2 text-xs font-bold text-danger">{problem}</p>}

            {!session && !problem && (
                <>
                    <p className="mt-3 text-xs text-muted">
                        Açınca sitedeki herkesin ekranına &quot;Katıl&quot; penceresi düşer, herkes bir isimle
                        katılır (yazmayana komik bir isim verilir). Sonra buradan oyun başlatırsın; kazananın
                        adı burada çıkar.
                    </p>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => void act({ action: "open" })}
                        className={`${btn} mt-3 w-full bg-accent text-on-accent`}
                    >
                        Oyunu aç
                    </button>
                </>
            )}

            {session && (
                <>
                    {players.length > 0 ? (
                        <div className="mt-2 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                            {players.map((p) => (
                                <span key={p.id} className="rounded-full bg-raised px-2 py-0.5 text-xs font-bold" style={{ color: p.color }}>
                                    {p.name}
                                </span>
                            ))}
                        </div>
                    ) : (
                        <p className="mt-1 text-xs text-muted">Katılanlar bekleniyor…</p>
                    )}

                    {/* Süren ya da biten oyun */}
                    {round && (
                        <div className="mt-3 rounded-lg bg-raised p-3">
                            <p className="flex items-center gap-2 text-sm font-extrabold">
                                {match?.majority ? "Çoğunluk Ne Dedi?" : match?.math ? "Matematik" : step?.notes ? "Instagram" : KIND_LABEL[round.kind]}
                                {song && (
                                    <span className="text-xs font-bold text-muted">
                                        · Şarkı {song.steps.length}/{song.total}
                                    </span>
                                )}
                                {match && (
                                    <span className="text-xs font-bold text-muted">
                                        · Soru {stepIndex + 1}/{match.total}
                                    </span>
                                )}
                                <span className="ml-auto text-xs font-bold text-muted">
                                    {round.status === "finished"
                                        ? "Bitti"
                                        : song && songStep
                                          ? songStep.endedAt
                                              ? song.steps.length < song.total ? "Sıradakini seç" : "Sonuç hazırlanıyor"
                                              : now < Date.parse(songStep.startsAt)
                                                ? `Başlıyor: ${Math.max(1, Math.ceil((Date.parse(songStep.startsAt) - now) / 1000))}`
                                                : `${Math.floor((now - Date.parse(songStep.startsAt)) / 1000)} sn oldu`
                                        : counting
                                          ? `Başlıyor: ${Math.max(1, Math.ceil((startsAt - now) / 1000))}`
                                          : words && !reviewing
                                            ? `Yazıyorlar: ${Math.max(0, Math.ceil((closesAt - now) / 1000))} sn`
                                            : words
                                              ? "Sonucu sen açıklayacaksın"
                                              : `Kalan ${Math.max(0, Math.ceil((endsAt - now) / 1000))} sn`}
                                </span>
                            </p>

                            {/* Soru / kim daha yakın maçı: şu anki soru, cevabı, sıralama */}
                            {match && step && (
                                <div className="mt-2 text-sm">
                                    <p className="font-bold [overflow-wrap:anywhere]">{step.question}</p>
                                    <p className="mt-1 text-xs text-muted">
                                        {" "}{match.majority ? "En çok oy alan" : "Cevap"}:{" "}
                                        <span className="font-extrabold text-accent">
                                            {match.majority
                                                ? step.winners ? step.winners.map(i => step.options?.[i]).join(" / ") || "Oy yok" : "Oylama sürüyor"
                                                : step.answer === undefined
                                                ? "—"
                                                : round.kind === "quiz"
                                                  ? step.options?.[step.answer]
                                                  : `${formatGuess(step.answer)}${step.unit ? ` ${step.unit}` : ""}`}
                                        </span>{" "}
                                        · {step.answered} kişi cevapladı
                                    </p>
                                </div>
                            )}
                            {match && running && match.board.length > 0 && (
                                <ol className="mt-2 space-y-0.5 text-xs">
                                    {match.board.slice(0, 5).map((s, i) => (
                                        <li key={s.id} className="flex items-center gap-2">
                                            <span className="w-5 text-right font-extrabold text-faint">{i + 1}.</span>
                                            {name(byId.get(s.id))}
                                            <span className="ml-auto tabular-nums text-muted">
                                                {s.points} puan · averaj {secs(s.spare)}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            )}

                            {song && (
                                <SongRoundDash round={round} players={byId} now={now} busy={busy} name={name} act={act} />
                            )}

                            {words && (
                                <div className="mt-2 text-sm">
                                    <p>
                                        Harf: <span className="text-lg font-extrabold text-accent">{words.letter}</span>
                                        <span className="text-xs text-muted"> · {words.answered} kişi gönderdi</span>
                                    </p>
                                    {!!words.review?.length && (
                                        <>
                                            <p className="mt-2 text-xs text-muted">
                                                {asks > 0
                                                    ? `${asks} kelime sana soruluyor. Dokunmazsan işaretli olan geçerli.`
                                                    : "Sorulan kelime yok. İstersen yine de değiştirebilirsin."}
                                            </p>
                                            <ul className="mt-1.5 max-h-80 space-y-1 overflow-y-auto">
                                                {words.review.map((w) => (
                                                    <li
                                                        key={`${w.category}:${w.word}`}
                                                        className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${w.ask ? "bg-accent/15" : "bg-page"}`}
                                                    >
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block truncate font-extrabold">
                                                                {w.text}
                                                                {w.count > 1 && <span className="text-muted"> ×{w.count}</span>}
                                                            </span>
                                                            <span className="block truncate text-[11px] text-muted">
                                                                {WORD_LABEL[w.category]} · {w.why}
                                                            </span>
                                                        </span>
                                                        {w.fixed ? (
                                                            <span className="shrink-0 text-xs font-bold text-danger">Olmaz</span>
                                                        ) : (
                                                            [true, false].map((ok) => (
                                                                <button
                                                                    key={String(ok)}
                                                                    type="button"
                                                                    disabled={busy}
                                                                    aria-pressed={w.ok === ok}
                                                                    onClick={() =>
                                                                        void act({ action: "word", category: w.category, word: w.word, ok })
                                                                    }
                                                                    className={`h-9 shrink-0 rounded-full px-3 text-xs font-extrabold transition active:scale-95 ${
                                                                        w.ok !== ok
                                                                            ? "bg-raised text-muted"
                                                                            : ok
                                                                              ? "bg-accent text-on-accent"
                                                                              : "bg-danger/20 text-danger"
                                                                    }`}
                                                                >
                                                                    {ok ? "Olur" : "Olmaz"}
                                                                </button>
                                                            ))
                                                        )}
                                                    </li>
                                                ))}
                                            </ul>
                                        </>
                                    )}
                                    {reviewing && (
                                        <button
                                            type="button"
                                            disabled={busy || now < closesAt + 4_500}
                                            onClick={() => void act({ action: "announce" })}
                                            className={`${btn} mt-2 w-full bg-accent text-on-accent`}
                                        >
                                            Sonucu açıkla
                                        </button>
                                    )}
                                    {!!words.rejected?.length && (
                                        <p className="mt-2 text-xs text-muted [overflow-wrap:anywhere]">
                                            Olmayanlar: {words.rejected.join(" · ")}
                                        </p>
                                    )}
                                </div>
                            )}

                            {round.race && !round.winner && (
                                <p className="mt-2 text-sm">
                                    İlk bitiren: {firstHome ? name(byId.get(firstHome.id)) : "henüz yok"}
                                </p>
                            )}

                            {round.ten && (
                                <div className="mt-2 text-xs">
                                    <p className="text-muted">{round.ten.answered} kişi bastı</p>
                                    {running && round.ten.top?.slice(0, 3).map((x, i) => (
                                        <p key={x.id} className="mt-0.5 flex items-center gap-2">
                                            <span>{i + 1}.</span>
                                            {name(byId.get(x.id))}
                                            <span className="ml-auto tabular-nums text-muted">
                                                {(x.guess / 1000).toFixed(2).replace(".", ",")} sn
                                            </span>
                                        </p>
                                    ))}
                                </div>
                            )}

                            {round.snake && (
                                <div className="mt-2 text-xs">
                                    <p className="text-muted">{round.snake.board.length} kişi yandı</p>
                                    {running && round.snake.board.slice(0, 3).map((x, i) => (
                                        <p key={x.id} className="mt-0.5 flex items-center gap-2">
                                            <span>{i + 1}.</span>
                                            {name(byId.get(x.id))}
                                            <span className="ml-auto tabular-nums text-muted">
                                                {x.points} puan · {secs(x.ms)}
                                            </span>
                                        </p>
                                    ))}
                                </div>
                            )}

                            {round.cake && (
                                <div className="mt-2 text-xs">
                                    <p className="text-muted">{round.cake.board.length} kişi bitirdi</p>
                                    {running && round.cake.board.slice(0, 3).map((x, i) => (
                                        <p key={x.id} className="mt-0.5 flex items-center gap-2">
                                            <span>{i + 1}.</span>
                                            {name(byId.get(x.id))}
                                            <span className="ml-auto tabular-nums text-muted">
                                                {x.floors} kat · kayma {millimetres(x.slip)} mm
                                            </span>
                                        </p>
                                    ))}
                                </div>
                            )}

                            {round.kind === "wheel" && round.status === "running" && (
                                <p className="mt-2 text-xs text-muted">Çark herkesin ekranında dönüyor…</p>
                            )}

                            {round.winner && (
                                <p className="mt-3 rounded-lg bg-accent/15 p-3 text-center text-lg">
                                    Kazanan: {name(round.winner)}
                                    {lead && <span className="mt-1 block text-xs font-bold text-muted">{lead}</span>}
                                </p>
                            )}
                            {round.status === "finished" && <Ranking round={round} players={players} full />}
                            {round.status === "finished" && !round.winner && (
                                <p className="mt-3 text-center text-sm text-muted">Bu sefer kazanan çıkmadı.</p>
                            )}

                            {round.status === "running" && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void act({ action: "cancel" }, "Bu oyun iptal edilsin mi?")}
                                    className={`${btn} mt-3 w-full bg-page text-danger`}
                                >
                                    <X size={16} />
                                    İptal
                                </button>
                            )}
                            {round.status === "finished" && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void act({ action: "cancel" })}
                                    className={`${btn} mt-3 w-full bg-page text-ink`}
                                >
                                    Sonucu ekranlardan kaldır
                                </button>
                            )}
                        </div>
                    )}

                    {/* Oyun başlat: önce oyun, sonra ayarı, en altta tek başlat düğmesi */}
                    {!running && (
                        <div className="order-2 mt-4">
                            <p className="text-sm font-extrabold text-ink">Hangi oyunu başlatalım?</p>
                            <div role="radiogroup" aria-label="Oyun seç">
                                <p className="mt-2 text-[11px] font-bold text-muted">Hareketli oyunlar</p>
                                <div className="mt-1 grid grid-cols-3 gap-1.5 sm:grid-cols-5">{MOVE_GAMES.map(gameTile)}</div>
                                <p className="mt-3 text-[11px] font-bold text-muted">Sorulu oyunlar</p>
                                <div className="mt-1 grid grid-cols-3 gap-1.5 sm:grid-cols-5">{QUESTION_GAMES.map(gameTile)}</div>
                                <p className="mt-3 text-[11px] font-bold text-muted">Yazmalı oyunlar</p>
                                <div className="mt-1 grid grid-cols-2 gap-1.5">{WORD_GAMES.map(gameTile)}</div>
                            </div>

                            <div className="mt-3 rounded-xl bg-raised p-3">
                                <p className="text-sm font-extrabold text-ink">
                                    {game.name}
                                </p>
                                <p className="mt-0.5 text-xs leading-relaxed text-muted">{game.about}</p>

                                {picked === "insta" && (
                                    <>
                                        <p className="mt-3 text-xs font-bold text-ink">Kimler sorulsun?</p>
                                        <div className="mt-1.5 flex gap-1.5" role="radiogroup" aria-label="Kimler sorulsun">
                                            {(Object.keys(INSTA_LABEL) as InstaCategory[]).map((c) =>
                                                choice(c, INSTA_LABEL[c], insta === c, () => setInsta(c))
                                            )}
                                        </div>
                                    </>
                                )}

                                {hasQuestions && (
                                    <>
                                        <p className="mt-3 text-xs font-bold text-ink">Kaç soru?</p>
                                        <div className="mt-1.5 flex gap-1.5" role="radiogroup" aria-label="Kaç soru">
                                            {MATCH_SIZES.map((n) =>
                                                choice(String(n), `${n} soru`, count === n, () => setCount(n))
                                            )}
                                        </div>
                                        <p className="mt-2 text-[11px] leading-relaxed text-muted">
                                            Soru başına {(picked === "closest" ? GUESS_ANSWER_MS : QUIZ_ANSWER_MS) / 1000} saniye,
                                            toplam {matchTime(count, picked === "closest" ? GUESS_ANSWER_MS : QUIZ_ANSWER_MS)}.
                                            {" Puanlar eşitse daha hızlı cevaplayan kazanır."}
                                            {left !== undefined && ` Bu gece sorulmamış ${left} soru var.`}
                                            {picked === "insta" && ` Takipçi sayıları ${INSTA_AS_OF} verisi.`}
                                        </p>
                                    </>
                                )}

                                {picked === "song" ? (
                                    <SongPicker
                                        disabled={busy || !ready}
                                        label="Başlat"
                                        onStart={(id) => act({ action: "start", kind: "song", song: id })}
                                    />
                                ) : (
                                    <button
                                        type="button"
                                        disabled={busy || !ready}
                                        onClick={startPicked}
                                        className={`${btn} mt-3 h-12 w-full bg-accent text-base text-on-accent`}
                                    >
                                        Başlat: {game.name}
                                        {hasQuestions ? ` · ${count} soru` : ""}
                                    </button>
                                )}
                                {!ready && (
                                    <p className="mt-2 text-center text-xs font-bold text-ink">
                                        {needPlayers === 2
                                            ? `${game.name} için en az 2 kişi katılmalı (şu an ${players.length}).`
                                            : "Başlatmak için en az 1 kişi katılmalı."}
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                            void act({ action: "close" }, "Oyun kapatılsın mı? Kart herkesin ekranından kalkar.")
                        }
                        className={`${btn} order-2 mt-3 w-full bg-raised text-danger`}
                    >
                        Oyunu kapat
                    </button>
                </>
            )}
        </div>
    );
}
