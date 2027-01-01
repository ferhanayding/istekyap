"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import GroupFact from "./GroupFact";
import { useT } from "@/lib/i18n";
import {
    CAKE_END,
    CAKE_MAX_MS,
    dropSlab,
    floorsOf,
    replayCake,
    validDrops,
    type CakeEnd,
} from "@/lib/cake";
import type { GamePlayer, GameRound, MyPlayer } from "@/lib/game-types";
import Ranking from "./Ranking";
import { cakePainter } from "./cake-painter";
import { RoundShell, millimetres, useServerNow } from "./shared";
import { LATE_MS, readSaved, sendOnce, writeSaved } from "./solo";

/** Oyun bitince kulenin ekranda kaldığı süre, sonra sıralama */
const SHOW_MS = 2_200;
/** Geri sayımda kuralların kalktığı an */
const RULES_UNTIL_MS = 2_000;
/** "Tam isabet!" yazısının ekranda kaldığı süre */
const NOTE_MS = 900;

const dropsKey = (round: string) => `istekyap:pasta:${round}`;
const readDrops = (round: string) => readSaved(dropsKey(round), validDrops);

// Açılıştaki hâl: kayıtlı bırakmalar; hiç kaydı yokken oyun çoktan başladıysa seyirci
function openGame(round: GameRound, offset: number): { drops: number[]; late: boolean } {
    const saved = readDrops(round.id);
    const late = !saved && (round.status === "finished" || Date.now() + offset > Date.parse(round.startsAt) + LATE_MS);
    return { drops: saved ?? [], late };
}

type Hud = { floors: number; left: number; note: { perfect: boolean; off: number } | null };
type Result = { floors: number; slip: number; end: CakeEnd; drops: number[] };

// ---- Oyun döngüsü: React'ten bağımsız, her karede çizer ----
function runGame(opts: {
    round: string;
    /** Turun bu telefonun saatine göre başladığı an */
    startLocal: number;
    drops: number[];
    canvas: HTMLCanvasElement;
    onHud: (hud: Hud) => void;
    onOver: (result: Result) => void;
}) {
    const drops = [...opts.drops];
    const cake = replayCake(drops);
    const painter = cakePainter(opts.canvas);
    const elapsed = () => Math.floor(Date.now() - opts.startLocal);
    let shown = -Infinity;
    let over = false;
    let hud = "";
    let frame = 0;

    function advance() {
        const now = elapsed();
        if (cake.end === null && now >= CAKE_MAX_MS) cake.end = CAKE_END.sure;
        const left = Math.ceil((CAKE_MAX_MS - Math.min(CAKE_MAX_MS, Math.max(0, now))) / 1000);
        const last = cake.last;
        const note = last && cake.end === null && now - last.at < NOTE_MS
            ? { perfect: last.perfect, off: Math.abs(last.offset) / 100 }
            : null;
        const key = `${floorsOf(cake)}|${left}|${note ? last?.at : ""}`;
        // Oyun bitince süre durur
        if (key !== hud && !over) {
            hud = key;
            opts.onHud({ floors: floorsOf(cake), left, note });
        }
        if (cake.end !== null && !over) {
            over = true;
            if (cake.end === CAKE_END.dustu) navigator.vibrate?.([60, 40, 120]);
            opts.onOver({
                floors: floorsOf(cake),
                slip: cake.slip / 100,
                end: drops.length ? cake.end : CAKE_END.dokunmadi,
                drops,
            });
        }
        return now;
    }

    function draw() {
        shown = advance();
        painter.paint(cake, shown);
        frame = requestAnimationFrame(draw);
    }
    draw();
    // Sekme arkadayken çizim durur: süre yine de bitsin, sonuç gitsin
    const timer = setInterval(advance, 500);

    return {
        // Dilim, oyuncunun ekranda gördüğü yerde bırakılır: son çizilen an yazılır
        drop() {
            if (shown < 0 || !dropSlab(cake, shown)) return;
            drops.push(shown);
            writeSaved(dropsKey(opts.round), drops);
            navigator.vibrate?.(cake.last?.perfect ? 30 : 10);
        },
        stop() {
            cancelAnimationFrame(frame);
            clearInterval(timer);
            painter.stop();
        },
    };
}

// Pasta Kulesi: kayan dilimi tam zamanında bırakıp üst üste dizersin. Taşan kısım kesilir, kule
// daralır; altına denk gelmeyen dilim kuleyi devirir. En çok kat kazanır, eşitlikte toplam kayması
// az olan. Kurallar: lib/cake.ts
export default function CakeView({
    round,
    players,
    me,
    offset,
    onClose,
}: {
    round: GameRound;
    players: GamePlayer[];
    me: MyPlayer;
    offset: number;
    onClose: () => void;
}) {
    const t = useT();
    // Saat farkı tur boyunca sabit: sonradan düzelse dilim sıçramasın
    const [clockOffset] = useState(offset);
    const [opened] = useState(() => openGame(round, offset));
    const now = useServerNow(clockOffset, 100);
    const [hud, setHud] = useState<Hud>({ floors: 0, left: CAKE_MAX_MS / 1000, note: null });
    const [result, setResult] = useState<Result | null>(null);
    const [done, setDone] = useState(false);
    const canvas = useRef<HTMLCanvasElement>(null);
    const game = useRef<ReturnType<typeof runGame> | null>(null);

    const startsAt = Date.parse(round.startsAt);
    const finished = round.status === "finished";
    const wait = now > 0 ? startsAt - now : 0;
    const playing = !opened.late && !done;
    const counting = !finished && wait > 0;
    const board = round.cake?.board ?? [];
    const inBoard = board.some((x) => x.id === me.id);
    const won = finished && round.winner?.id === me.id;

    useEffect(() => {
        if (opened.late || !canvas.current) return;
        if (opened.drops.length === 0) writeSaved(dropsKey(round.id), []);
        const g = runGame({
            round: round.id,
            startLocal: startsAt - clockOffset,
            drops: readDrops(round.id) ?? opened.drops,
            canvas: canvas.current,
            onHud: setHud,
            onOver: setResult,
        });
        game.current = g;
        return () => {
            g.stop();
            game.current = null;
        };
    }, [round.id, startsAt, clockOffset, opened]);

    // Bitince bir kere gönder. Geç kalan da boş gönderir: herkes bitince tur 30 saniyeyi beklemesin
    useEffect(() => {
        if (finished || (!result && !opened.late)) return;
        let stopped = false;
        void sendOnce("/api/game/cake", { round: round.id, drops: result?.drops ?? [] }, () => stopped);
        return () => {
            stopped = true;
        };
    }, [result, opened.late, finished, round.id]);

    useEffect(() => {
        if (!result) return;
        const timer = setTimeout(() => setDone(true), finished ? 0 : SHOW_MS);
        return () => clearTimeout(timer);
    }, [result, finished]);

    // Bilgisayarda boşluk tuşu
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== " " || e.repeat || !game.current) return;
            e.preventDefault();
            game.current.drop();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const drop = (e: PointerEvent) => {
        e.preventDefault();
        game.current?.drop();
    };

    const endText: Record<CakeEnd, string> = {
        [CAKE_END.dustu]: t("DEVRİLDİ!"),
        [CAKE_END.sure]: t("SÜRE BİTTİ!"),
        [CAKE_END.dokunmadi]: t("Hiç bırakmadın."),
    };

    return (
        <RoundShell
            title={t("Pasta Kulesi")}
            winner={finished ? round.winner : undefined}
            meWon={won}
            flash={won ? "kazandın" : null}
            onClose={onClose}
        >
            {playing ? (
                <div
                    className="mt-2 flex min-h-0 flex-1 select-none flex-col"
                    style={{ touchAction: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
                    onContextMenu={(e) => e.preventDefault()}
                >
                    <div className="flex shrink-0 items-baseline justify-between px-1 pb-1.5 tabular-nums">
                        <p className="text-3xl font-extrabold leading-none">{t("{n} kat", { n: hud.floors })}</p>
                        <p className="text-lg font-extrabold leading-none text-muted">{t("Kalan {s} sn", { s: hud.left })}</p>
                    </div>
                    <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl" onPointerDown={drop}>
                        <canvas ref={canvas} className="absolute inset-0 size-full" aria-label={t("Pasta Kulesi")} />
                        {hud.note && (
                            <p
                                className={`absolute inset-x-0 top-3 text-center font-extrabold ${
                                    hud.note.perfect ? "text-2xl text-ok" : "text-base text-ink"
                                }`}
                            >
                                {hud.note.perfect
                                    ? t("Tam isabet!")
                                    : t("{mm} mm kaydı", { mm: millimetres(hud.note.off) })}
                            </p>
                        )}
                        {counting && (
                            <div className="absolute inset-x-0 top-0 flex flex-col items-center px-4 pt-5 text-center">
                                {wait > RULES_UNTIL_MS ? (
                                    <div className="space-y-2 rounded-2xl bg-page/90 p-4 text-sm font-bold">
                                        <p className="text-base font-extrabold text-accent">
                                            {t("Pasta tam ortaya gelince BIRAK'a bas")}
                                        </p>
                                        <p>{t("Taşan kısım kesilir, pasta gittikçe daralır")}</p>
                                        <p>{t("En çok kat kazanır, eşitlikte en düzgün dizen")}</p>
                                    </div>
                                ) : (
                                    <>
                                        <p className="text-7xl font-extrabold tabular-nums">
                                            {Math.max(1, Math.ceil(wait / 1000))}
                                        </p>
                                        <GroupFact className="mt-2 rounded-md bg-page/90 px-4 py-2" />
                                    </>
                                )}
                            </div>
                        )}
                        {result && (
                            <div className="absolute inset-x-0 top-6 bg-page/85 py-3 text-center" role="status">
                                <p
                                    className={`text-3xl font-extrabold ${
                                        result.end === CAKE_END.sure ? "text-ok" : "text-danger"
                                    }`}
                                >
                                    {endText[result.end]}
                                </p>
                                <p className="mt-0.5 text-lg font-bold">{t("{n} kat", { n: result.floors })}</p>
                            </div>
                        )}
                    </div>
                    <button
                        type="button"
                        onPointerDown={drop}
                        disabled={!!result}
                        style={{ touchAction: "none" }}
                        className="mt-3 h-[clamp(4rem,14dvh,6rem)] w-full shrink-0 rounded-3xl bg-accent text-3xl font-extrabold tracking-wide text-on-accent transition-transform duration-75 active:scale-[0.98] disabled:opacity-40"
                    >
                        {t("BIRAK")}
                    </button>
                </div>
            ) : (
                <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
                    {finished && <Ranking round={round} players={players} me={me} />}
                    {/* Oynayıp sayfayı kapatan geç kalmış sayılmaz: derecesi zaten sıralamada */}
                    {(result || !inBoard) && (
                        <div className={`rounded-2xl bg-raised p-4 text-center ${finished ? "mt-3" : ""}`}>
                            {result ? (
                                <>
                                    <p className="text-xs font-bold text-muted">{endText[result.end]}</p>
                                    <p className="mt-1 text-3xl font-extrabold">{t("{n} kat", { n: result.floors })}</p>
                                    <p className="mt-1 text-sm font-bold text-muted">
                                        {t("kayma {mm} mm", { mm: millimetres(result.slip) })}
                                    </p>
                                </>
                            ) : (
                                <p className="text-sm font-bold">{t("Geç kaldın, bu turu izliyorsun.")}</p>
                            )}
                        </div>
                    )}
                    {!finished && (
                        <>
                            <p className="mt-3 text-center text-xs text-muted" role="status">
                                {t("{n} kişi bitirdi, oyun sürüyor…", { n: board.length })}
                            </p>
                            <Ranking round={round} players={players} me={inBoard ? me : null} />
                        </>
                    )}
                </div>
            )}
        </RoundShell>
    );
}
