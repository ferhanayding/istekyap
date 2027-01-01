"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { VT323 } from "next/font/google";
import { fetchTimed } from "@/lib/use-poll";
import { useT } from "@/lib/i18n";
import { SHOW_BAND } from "@/lib/brand";
import {
    FOODS,
    SNAKE_COLS,
    SNAKE_END,
    SNAKE_MAX_MS,
    SNAKE_ROWS,
    TICKS,
    canTurn,
    cellX,
    cellY,
    packMove,
    replaySnake,
    snakeSeed,
    stepSnake,
    validMoves,
    type Dir,
    type FoodKind,
    type Snake,
    type SnakeEnd,
} from "@/lib/snake";
import type { GamePlayer, GameRound, MyPlayer } from "@/lib/game-types";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "../Instagram";
import Ranking from "./Ranking";
import { RoundShell, useServerNow } from "./shared";
import { AVATAR } from "./snake-avatar";
import { spritePath, type SpriteName } from "./snake-sprites";

// Yeşil ekranın yazı tipi: sadece bu oyun açılınca iner
const lcdFont = VT323({ weight: "400", subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const LCD = "#a9c61a";
const INK = "#1f2a08";

/** Yanınca ekranda yılanın yanıp söndüğü süre, sonra Instagram ekranı */
const BURN_MS = 2_000;
/** Geri sayımda kuralların kalktığı an: son saniyelerde herkes yılanını görsün */
const RULES_UNTIL_MS = 2_000;
/** Tur başladıktan bu kadar sonra ilk kez açan seyreder */
const LATE_MS = 1_000;

// ---- Basılan tuşlar telefonda saklanır: sayfa yenilense de aynı oyun kaldığı yerden sürer ----
const movesKey = (round: string) => `istekyap:yilan:${round}`;
function readMoves(round: string): number[] | null {
    try {
        const v: unknown = JSON.parse(sessionStorage.getItem(movesKey(round)) ?? "null");
        return validMoves(v) ? v : null;
    } catch {
        return null;
    }
}
function writeMoves(round: string, moves: number[]) {
    try {
        sessionStorage.setItem(movesKey(round), JSON.stringify(moves));
    } catch {
        // Saklanamazsa sadece yenileyince hatırlanmaz
    }
}

// Açılıştaki hâl: kayıtlı tuşlar; hiç kaydı yokken oyun çoktan başladıysa seyirci
function openGame(round: GameRound, offset: number): { moves: number[]; late: boolean } {
    const saved = readMoves(round.id);
    const late = !saved && (round.status === "finished" || Date.now() + offset > Date.parse(round.startsAt) + LATE_MS);
    return { moves: saved ?? [], late };
}

// ---- Çizim: bir kare 8×8 piksel ----
const CELL = 8;
const SCALE = 6;
const WIDTH = SNAKE_COLS * CELL;
const HEIGHT = SNAKE_ROWS * CELL;

// Eski ekranların pikselleri arasında ince boşluk olur: çizimin üstüne açık renk ızgara
function pixelGrid(): HTMLCanvasElement {
    const grid = document.createElement("canvas");
    grid.width = WIDTH * SCALE;
    grid.height = HEIGHT * SCALE;
    const g = grid.getContext("2d");
    if (!g) return grid;
    g.fillStyle = LCD;
    g.globalAlpha = 0.45;
    for (let x = 0; x < WIDTH; x++) g.fillRect(x * SCALE, 0, 1, grid.height);
    for (let y = 0; y < HEIGHT; y++) g.fillRect(0, y * SCALE, grid.width, 1);
    return grid;
}

function painter(canvas: HTMLCanvasElement) {
    const g = canvas.getContext("2d");
    const grid = pixelGrid();
    const paths = new Map<SpriteName, Path2D>();
    const sprite = (name: SpriteName, cell: number) => {
        if (!g) return;
        let path = paths.get(name);
        if (!path) paths.set(name, (path = new Path2D(spritePath(name))));
        g.save();
        g.translate(cellX(cell) * CELL, cellY(cell) * CELL);
        g.fill(path);
        g.restore();
    };

    return (s: Snake, blink: boolean, showSnake: boolean) => {
        if (!g) return;
        g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
        g.fillStyle = LCD;
        g.fillRect(0, 0, WIDTH, HEIGHT);
        g.fillStyle = INK;

        for (const f of s.foods) {
            // Yıldız kaybolmadan önce yanıp söner
            if (f.until && f.until - s.ms < 1_500 && blink) continue;
            sprite(f.kind, f.cell);
        }
        for (const b of s.bombs) {
            sprite("bomba", b.cell);
            if (blink) sprite("kivilcim", b.cell);
        }

        if (showSnake) {
            s.body.forEach((cell, i) => {
                const x = cellX(cell) * CELL;
                const y = cellY(cell) * CELL;
                const tail = i === s.body.length - 1;
                const size = tail ? 4 : 6;
                const pad = (CELL - size) / 2;
                g.fillRect(x + pad, y + pad, size, size);
                // Öndeki parçaya bağlantı
                const front = s.body[i - 1];
                if (front !== undefined) {
                    const dx = cellX(front) - cellX(cell);
                    const dy = cellY(front) - cellY(cell);
                    const w = 4;
                    const off = (CELL - w) / 2;
                    if (dx) g.fillRect(x + (dx > 0 ? CELL - 2 : -2), y + off, 4, w);
                    else g.fillRect(x + off, y + (dy > 0 ? CELL - 2 : -2), w, 4);
                }
            });
            // Pullar ve göz
            g.fillStyle = LCD;
            s.body.forEach((cell, i) => {
                const x = cellX(cell) * CELL;
                const y = cellY(cell) * CELL;
                if (i > 0 && i < s.body.length - 1) {
                    g.fillRect(x + 3, y + 3, 1, 1);
                    g.fillRect(x + 4, y + 4, 1, 1);
                } else if (i === 0) {
                    const side = s.dir % 2 === 1;
                    g.fillRect(x + (side ? (s.dir === 1 ? 4 : 2) : 2), y + (side ? 2 : s.dir === 2 ? 4 : 2), 2, 2);
                }
            });
        }

        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(grid, 0, 0);
    };
}

// ---- Oyun döngüsü: React'ten bağımsız, saniyede 60 kere bakar, değişince çizer ----
type Hud = { score: number; left: number; gain: number };
type Result = { score: number; ms: number; end: SnakeEnd; moves: number[] };

function runGame(opts: {
    round: string;
    /** Turun bu telefonun saatine göre başladığı an */
    startLocal: number;
    moves: number[];
    canvas: HTMLCanvasElement;
    onHud: (hud: Hud) => void;
    onOver: (result: Result) => void;
}) {
    const moves = [...opts.moves];
    const elapsed = () => Date.now() - opts.startLocal;
    const snake = replaySnake(snakeSeed(opts.round), moves, elapsed());
    const paint = painter(opts.canvas);
    const queue: Dir[] = [];
    let drawn = "";
    let hud = "";
    let gain = { points: 0, until: 0 };
    let overAt = 0;
    let frame = 0;

    function advance() {
        const now = elapsed();
        while (snake.end === null && (TICKS[snake.tick] ?? SNAKE_MAX_MS) <= now) {
            const turn = snake.tick < TICKS.length ? queue.shift() : undefined;
            if (turn !== undefined) {
                moves.push(packMove(snake.tick, turn));
                writeMoves(opts.round, moves);
            }
            const before = snake.score;
            stepSnake(snake, turn);
            if (snake.score > before) {
                gain = { points: snake.score - before, until: now + 900 };
                navigator.vibrate?.(25);
            }
        }
        const left = Math.ceil((SNAKE_MAX_MS - Math.min(SNAKE_MAX_MS, Math.max(0, snake.end === null ? now : snake.ms))) / 1000);
        const plus = gain.until > now ? gain.points : 0;
        const key = `${snake.score}|${left}|${plus}`;
        if (key !== hud) {
            hud = key;
            opts.onHud({ score: snake.score, left, gain: plus });
        }
        if (snake.end !== null && !overAt) {
            overAt = Date.now();
            if (snake.end !== SNAKE_END.sure) navigator.vibrate?.([60, 40, 120]);
            opts.onOver({
                score: snake.score,
                ms: snake.ms,
                end: moves.length ? snake.end : SNAKE_END.dokunmadi,
                moves,
            });
        }
    }

    function draw() {
        advance();
        const blink = Math.floor(Date.now() / 180) % 2 === 0;
        const show = !overAt || snake.end === SNAKE_END.sure || blink;
        const key = `${snake.tick}|${blink}|${show}`;
        if (key !== drawn) {
            drawn = key;
            paint(snake, blink, show);
        }
        frame = requestAnimationFrame(draw);
    }
    draw();
    // Sekme arkadayken çizim durur: oyun yine de ilerlesin, sonuç gitsin
    const timer = setInterval(advance, 500);

    return {
        press(dir: Dir) {
            // Çizim geride kaldıysa (yavaş telefon) önce geçen adımlar atılır: tuş basıldığı ana yazılsın
            advance();
            // Geri sayımda tuşları denemek yılanı döndürmesin
            if (snake.end !== null || elapsed() < -300 || queue.length >= 2) return;
            if (canTurn(queue.at(-1) ?? snake.dir, dir)) queue.push(dir);
        },
        stop() {
            cancelAnimationFrame(frame);
            clearInterval(timer);
        },
    };
}

// Tuşları gönderir (bir kere yeter; internet takılırsa tekrar dener). Dönen: sunucunun saati
async function sendMoves(round: string, moves: number[], stopped: () => boolean): Promise<void> {
    for (let i = 0; i < 8 && !stopped(); i++) {
        try {
            const res = await fetchTimed(
                "/api/game/snake",
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ round, moves }),
                    keepalive: true,
                },
                5_000
            );
            // 4xx: tur bitti ya da zaten alındı, tekrar denemek boşuna
            if (res.ok || (res.status < 500 && res.status !== 429)) return;
        } catch {
            // Aşağıda bekleyip tekrar dener
        }
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
}

const secs = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} sn`;

function Sprite({ name, size }: { name: SpriteName; size: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden className="shrink-0">
            <path d={spritePath(name)} fill="currentColor" />
        </svg>
    );
}

// Yılan: herkes kendi telefonunda aynı yemlerle, aynı anda oynar. Duvara, kendine ya da bombaya
// çarpan yanar; en çok puan kazanır, eşitlikte daha uzun dayanan. Kurallar: lib/snake.ts
export default function SnakeView({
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
    // Saat farkı tur boyunca sabit: sonradan düzelse yılan ileri sıçramasın
    const [clockOffset] = useState(offset);
    const [opened] = useState(() => openGame(round, offset));
    const now = useServerNow(clockOffset, 100);
    const [hud, setHud] = useState<Hud>({ score: 0, left: SNAKE_MAX_MS / 1000, gain: 0 });
    const [result, setResult] = useState<Result | null>(null);
    const [burned, setBurned] = useState(false);
    const canvas = useRef<HTMLCanvasElement>(null);
    const game = useRef<ReturnType<typeof runGame> | null>(null);

    const startsAt = Date.parse(round.startsAt);
    const finished = round.status === "finished";
    const wait = now > 0 ? startsAt - now : 0;
    const counting = !finished && !opened.late && wait > 0;
    const playing = !opened.late && !burned;
    const board = round.snake?.board ?? [];
    const inBoard = board.some((x) => x.id === me.id);
    const won = finished && round.winner?.id === me.id;

    useEffect(() => {
        if (opened.late || !canvas.current) return;
        if (opened.moves.length === 0) writeMoves(round.id, []);
        const g = runGame({
            round: round.id,
            startLocal: startsAt - clockOffset,
            moves: readMoves(round.id) ?? opened.moves,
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

    // Yanınca bir kere gönder. Geç kalan da boş gönderir: herkes bitince tur 30 saniyeyi beklemesin
    useEffect(() => {
        if (finished || (!result && !opened.late)) return;
        let stopped = false;
        void sendMoves(round.id, result?.moves ?? [], () => stopped);
        return () => {
            stopped = true;
        };
    }, [result, opened.late, finished, round.id]);

    useEffect(() => {
        if (!result) return;
        const timer = setTimeout(() => setBurned(true), finished ? 0 : BURN_MS);
        return () => clearTimeout(timer);
    }, [result, finished]);

    // Bilgisayarda klavye: ok tuşları ya da telefondaki rakamlar
    useEffect(() => {
        const keys: Record<string, Dir> = {
            ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, "2": 0, "6": 1, "8": 2, "4": 3,
        };
        const onKey = (e: KeyboardEvent) => {
            const dir = keys[e.key];
            if (dir === undefined || e.repeat) return;
            e.preventDefault();
            game.current?.press(dir);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const press = (dir: Dir) => (e: PointerEvent) => {
        e.preventDefault();
        navigator.vibrate?.(8);
        game.current?.press(dir);
    };

    const endText: Record<SnakeEnd, string> = {
        [SNAKE_END.duvar]: t("Duvara tosladın!"),
        [SNAKE_END.kendi]: t("Kendini ısırdın!"),
        [SNAKE_END.bomba]: t("Bombayı yedin!"),
        [SNAKE_END.sure]: t("30 saniye dayandın!"),
        [SNAKE_END.dokunmadi]: t("Hiç tuşa basmadın."),
    };

    const screen = playing ? (
        <>
            <div className="flex h-7 items-center justify-between px-1 text-[28px] leading-none tabular-nums">
                <span>{String(hud.score).padStart(4, "0")}</span>
                {hud.gain > 0 && <span className="bg-[#1f2a08] px-1.5 text-[#a9c61a]">+{hud.gain}</span>}
                <span>{String(hud.left).padStart(2, "0")}</span>
            </div>
            <div className="relative border-2 border-[#1f2a08]">
                <canvas
                    ref={canvas}
                    width={WIDTH * SCALE}
                    height={HEIGHT * SCALE}
                    className="block w-full"
                    style={{ aspectRatio: `${SNAKE_COLS} / ${SNAKE_ROWS}` }}
                    aria-label={t("Yılan")}
                />
                {counting && (
                    <div className="absolute inset-x-0 bottom-0 top-[37%] flex flex-col items-center justify-center gap-1 text-center">
                        {wait > RULES_UNTIL_MS ? (
                            <div className="flex size-full flex-col items-center justify-evenly bg-[#a9c61a] px-1 text-[19px] leading-[1.05]">
                                <p>
                                    {t("2 yukarı, 8 aşağı")}
                                    <br />
                                    {t("4 sol, 6 sağ")}
                                </p>
                                <p className="flex items-center justify-center gap-2.5">
                                    {(Object.keys(FOODS) as FoodKind[]).map((k) => (
                                        <span key={k} className="flex items-center gap-0.5">
                                            <Sprite name={k} size={18} />
                                            {FOODS[k].points}
                                        </span>
                                    ))}
                                </p>
                                <p className="flex items-center gap-1.5 bg-[#1f2a08] px-2 py-0.5 text-[#a9c61a]">
                                    <Sprite name="bomba" size={18} /> {t("Bombayı yiyen yanar!")}
                                </p>
                            </div>
                        ) : (
                            <p className="text-[64px] leading-none">{Math.max(1, Math.ceil(wait / 1000))}</p>
                        )}
                    </div>
                )}
                {result && (
                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-y-2 border-[#1f2a08] bg-[#a9c61a] py-1 text-center leading-none">
                        <p className="text-[34px]">
                            {result.end === SNAKE_END.sure ? t("SÜRE BİTTİ!") : t("YANDIN!")}
                        </p>
                        <p className="text-[19px]">{endText[result.end]}</p>
                    </div>
                )}
            </div>
        </>
    ) : (
        <InstagramScreen
            title={
                result
                    ? `${t("{n} puan", { n: result.score })} · ${secs(result.ms)}`
                    : t("Geç kaldın, bu turu izliyorsun.")
            }
            note={result ? endText[result.end] : null}
        />
    );

    return (
        <RoundShell
            title={t("Yılan")}
            winner={finished ? round.winner : undefined}
            meWon={won}
            flash={won ? "kazandın" : null}
            onClose={onClose}
        >
            {playing ? (
                <div className="mt-2 min-h-0 flex-1 [container-type:size]">
                    <PhoneCase className="h-full" screen={screen} tall>
                        <Keypad press={press} />
                    </PhoneCase>
                </div>
            ) : (
                <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
                    {finished && <Ranking round={round} players={players} me={me} />}
                    <PhoneCase className={finished ? "mt-3" : ""} screen={screen} />
                    {!finished && (
                        <>
                            <p className="mt-3 text-center text-xs text-muted" role="status">
                                {t("{n} kişi yandı, oyun sürüyor…", { n: board.length })}
                            </p>
                            <Ranking round={round} players={players} me={inBoard ? me : null} />
                        </>
                    )}
                </div>
            )}
        </RoundShell>
    );
}

// Lacivert kasa ve yeşil ekran
function PhoneCase({
    screen,
    children,
    className = "",
    tall = false,
}: {
    screen: ReactNode;
    children?: ReactNode;
    className?: string;
    tall?: boolean;
}) {
    return (
        <div
            className={`flex flex-col rounded-[2.25rem] bg-gradient-to-b from-[#3d4a86] via-[#2a3568] to-[#1b2349] px-3 pb-3 pt-2 shadow-[inset_0_2px_3px_rgba(255,255,255,0.25),inset_0_-4px_8px_rgba(0,0,0,0.35)] ${className}`}
        >
            <div className="flex shrink-0 flex-col items-center gap-1 pb-1.5" aria-hidden>
                <span className="h-1 w-12 rounded-full bg-black/45" />
                <span className="text-[13px] font-extrabold leading-none tracking-[0.3em] text-[#d5dbee]">
                    {SHOW_BAND ? "LƏYSAN" : "İSTEKYAP"}
                </span>
            </div>
            {/* Kısa telefonlarda tuşlara yer kalsın: ekran yüksekliğin yarısını geçmez */}
            <div
                className={`mx-auto shrink-0 rounded-2xl rounded-b-[1.75rem] bg-[#12172f] p-2.5 ${
                    tall ? "w-[min(100%,calc((50cqh-48px)*1.25))]" : "w-full"
                }`}
            >
                <div
                    className={`${lcdFont.className} select-none rounded-md bg-[#a9c61a] p-1 text-[#1f2a08] shadow-[inset_0_2px_6px_rgba(0,0,0,0.35)]`}
                >
                    {screen}
                </div>
            </div>
            {children}
        </div>
    );
}

const KEYS: { digit: string; letters: string; dir?: Dir }[] = [
    { digit: "1", letters: "" },
    { digit: "2", letters: "abc", dir: 0 },
    { digit: "3", letters: "def" },
    { digit: "4", letters: "ghi", dir: 3 },
    { digit: "5", letters: "jkl" },
    { digit: "6", letters: "mno", dir: 1 },
    { digit: "7", letters: "pqrs" },
    { digit: "8", letters: "tuv", dir: 2 },
    { digit: "9", letters: "wxyz" },
    { digit: "*", letters: "" },
    { digit: "0", letters: "" },
    { digit: "#", letters: "" },
];

// Sadece 2, 4, 6, 8 çalışır ve büyüktür. Dokunma alanları yandaki boş tuşlara da taşar:
// loş ışıkta tam ortasına basmak gerekmesin.
function Keypad({ press }: { press: (dir: Dir) => (e: PointerEvent) => void }) {
    const t = useT();
    const names: Record<Dir, string> = { 0: t("Yukarı"), 1: t("Sağ"), 2: t("Aşağı"), 3: t("Sol") };
    const face = "flex items-baseline justify-center gap-1 rounded-[50%/46%] leading-none text-[#1c2447]";
    return (
        <div
            className="mt-2 grid min-h-0 flex-1 select-none grid-cols-3 grid-rows-[1fr_1fr_1fr_0.5fr]"
            style={{ touchAction: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
            onContextMenu={(e) => e.preventDefault()}
        >
            {KEYS.map(({ digit, letters, dir }) =>
                dir === undefined ? (
                    <span key={digit} aria-hidden className="flex items-center justify-center">
                        <span className={`${face} h-[58%] w-[58%] items-center bg-gradient-to-b from-[#aeb6cf] to-[#8089ab] opacity-70`}>
                            <span className="text-base font-extrabold">{digit}</span>
                            <span className="text-[9px] font-bold">{letters}</span>
                        </span>
                    </span>
                ) : (
                    <button
                        key={digit}
                        type="button"
                        aria-label={`${digit}: ${names[dir]}`}
                        onPointerDown={press(dir)}
                        style={{ touchAction: "none" }}
                        className="group relative z-10 p-0.5 before:absolute before:-inset-5 before:content-['']"
                    >
                        <span
                            className={`${face} relative size-full items-center bg-gradient-to-b from-[#f7f9ff] to-[#b9c1da] shadow-[0_3px_0_#0e1330,inset_0_1px_2px_#fff] transition-transform duration-75 group-active:translate-y-0.5 group-active:brightness-90`}
                        >
                            <span className="text-3xl font-extrabold">{digit}</span>
                            <span className="text-xs font-bold">{letters}</span>
                        </span>
                    </button>
                )
            )}
        </div>
    );
}

// Instagram 2002'de olsaydı: yananın ekranına grubun profili gelir
function InstagramScreen({ title, note }: { title: string; note: string | null }) {
    const t = useT();
    const line = (
        <div className="flex items-center justify-between gap-2 px-1 text-[20px] leading-6">
            <span className="truncate">{title}</span>
            {note && <span className="truncate text-right">{note}</span>}
        </div>
    );
    if (!SHOW_BAND) return <div className="py-6">{line}</div>;
    return (
        <>
            {line}
            <div className="flex items-center justify-between bg-[#1f2a08] px-1.5 text-[20px] leading-6 text-[#a9c61a]">
                <span>wap.instagram</span>
                <span>2002</span>
            </div>
            <div className="border-2 border-t-0 border-[#1f2a08] p-2">
                <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element -- satır içi 64×64 piksel resim */}
                    <img src={AVATAR} alt="" width={80} height={80} className="size-20 shrink-0 [image-rendering:pixelated]" />
                    <div className="min-w-0 leading-none">
                        <p className="truncate text-[30px]">{INSTAGRAM_HANDLE.slice(1)}</p>
                        <p className="text-[19px]">{t("Müzisyen/Grup")}</p>
                        <p className="mt-1 text-[19px] leading-[1.05]">{t("Önce EĞLENELİM, 5 dk sonra müzik yaparız")}</p>
                    </div>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {(["mikrofon", "gitar", "nota"] as const).map((name) => (
                        <span key={name} className="flex h-12 items-center justify-center border-2 border-[#1f2a08]">
                            <Sprite name={name} size={32} />
                        </span>
                    ))}
                </div>
                <a
                    href={INSTAGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 flex h-12 items-center justify-center bg-[#1f2a08] text-[30px] leading-none text-[#a9c61a] active:opacity-80"
                >
                    [ {t("TAKİP ET")} ]
                </a>
            </div>
        </>
    );
}
