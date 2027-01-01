// Yılan oyununun kuralları: telefon ve sunucu aynı kodu çalıştırır. Oyun sadece tohuma (tur) ve basılan
// tuşlara bağlıdır: telefon puanını değil tuşlarını gönderir, sunucu baştan oynatıp puanı kendi bulur.

export const SNAKE_COLS = 15;
export const SNAKE_ROWS = 12;
/** En uzun süre ve geri sayım (kurallar okunsun, canlı bağlantısı olmayan telefon da yetişsin) */
export const SNAKE_MAX_MS = 30_000;
export const SNAKE_COUNTDOWN_MS = 6_000;
const START_LENGTH = 7;
const START_ROW = 3;

/** Hız: [oyunun kaçıncı ms'si, adım arası ms]. Aradaki değerler doğrusal. Zorluk ayarı burada. */
const SPEED = [
    [0, 270],
    [5_000, 175],
    [20_000, 120],
    [SNAKE_MAX_MS, 95],
] as const;

export type FoodKind = "kiraz" | "fistik" | "limon" | "bira" | "yildiz";
export const FOODS: Record<FoodKind, { points: number; weight: number }> = {
    kiraz: { points: 1, weight: 35 },
    fistik: { points: 2, weight: 30 },
    limon: { points: 3, weight: 20 },
    bira: { points: 5, weight: 15 },
    // Zamanı gelince ayrıca çıkar
    yildiz: { points: 10, weight: 0 },
};
/** Yıldızın çıktığı anlar ve ekranda kalma süresi */
const STARS_AT = [7_000, 16_000, 24_000];
const STAR_MS = 4_000;
/** Bombaların çıktığı anlar; her biri bu kadar sonra yer değiştirir */
const BOMBS_AT = [3_000, 10_000, 18_000];
const BOMB_MOVE_MS = 6_000;

/** 0 yukarı, 1 sağ, 2 aşağı, 3 sol */
export type Dir = 0 | 1 | 2 | 3;
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

/** Neden bitti (game_entries.choice). dokunmadı: hiç tuşa basmadı, sıralamaya girmez */
export const SNAKE_END = { duvar: 0, kendi: 1, bomba: 2, sure: 3, dokunmadi: 4 } as const;
export type SnakeEnd = (typeof SNAKE_END)[keyof typeof SNAKE_END];

// Her adımın anı (ms) baştan belli
export const TICKS: readonly number[] = (() => {
    const out: number[] = [];
    let at = 0;
    for (;;) {
        const i = Math.max(1, SPEED.findIndex(([t]) => t > at));
        const [t0, d0] = SPEED[i - 1];
        const [t1, d1] = SPEED[i];
        at += Math.round(d0 + ((d1 - d0) * (at - t0)) / (t1 - t0));
        if (at >= SNAKE_MAX_MS) return out;
        out.push(at);
    }
})();

export type Snake = {
    seed: number;
    /** Atılan adım sayısı */
    tick: number;
    dir: Dir;
    /** Hücre numaraları (satır * SNAKE_COLS + sütun), baş en önde */
    body: number[];
    foods: { kind: FoodKind; cell: number; until?: number }[];
    /** slot: kaçıncı bomba, turn: kaçıncı yeri */
    bombs: { cell: number; slot: number; turn: number }[];
    spawned: number;
    score: number;
    end: SnakeEnd | null;
    /** Yandığı an (ms) */
    ms: number;
};

export const cellX = (cell: number) => cell % SNAKE_COLS;
export const cellY = (cell: number) => Math.floor(cell / SNAKE_COLS);
const at = (x: number, y: number) => y * SNAKE_COLS + x;
const distance = (a: number, b: number) => Math.abs(cellX(a) - cellX(b)) + Math.abs(cellY(a) - cellY(b));

export function snakeSeed(roundId: string): number {
    let h = 2166136261;
    for (let i = 0; i < roundId.length; i++) h = Math.imul(h ^ roundId.charCodeAt(i), 16777619);
    return h >>> 0;
}

// Her yem ve bomba kendi zarını atar: biri geç yese de sonraki yemler herkeste aynı sırayla gelir
function dice(seed: number, stream: number, index: number) {
    let a = (seed ^ Math.imul(stream + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const pick = (random: () => number, from: number, to: number) => from + Math.floor(random() * (to - from + 1));

function pickFood(random: () => number): FoodKind {
    const all = Object.entries(FOODS) as [FoodKind, { weight: number }][];
    let n = random() * all.reduce((sum, [, f]) => sum + f.weight, 0);
    for (const [kind, f] of all) if ((n -= f.weight) < 0) return kind;
    return "kiraz";
}

// Boş ve uygun bir yer; bulunamazsa (yılan her yeri kapladıysa) null
function place(s: Snake, next: () => number, ok: (cell: number) => boolean): number | null {
    for (let i = 0; i < 60; i++) {
        const cell = next();
        if (s.body.includes(cell) || s.foods.some((f) => f.cell === cell) || s.bombs.some((b) => b.cell === cell)) continue;
        if (ok(cell)) return cell;
    }
    return null;
}

function addFood(s: Snake, kind: FoodKind, random: () => number, until?: number) {
    const cell = place(
        s,
        () => {
            // Bira köşelerde, diğerleri duvara yapışmadan
            if (kind !== "bira") return at(pick(random, 1, SNAKE_COLS - 2), pick(random, 1, SNAKE_ROWS - 2));
            const x = pick(random, 0, 2);
            const y = pick(random, 0, 2);
            return at(random() < 0.5 ? x : SNAKE_COLS - 1 - x, random() < 0.5 ? y : SNAKE_ROWS - 1 - y);
        },
        (c) => distance(c, s.body[0]) >= 2 && s.bombs.every((b) => distance(b.cell, c) >= 2)
    );
    if (cell !== null) s.foods.push({ kind, cell, until });
}

// Başın hemen yakınında ve gittiği çizgide bomba çıkmaz; yemin dibine de konmaz
function bombFits(s: Snake, cell: number): boolean {
    const head = s.body[0];
    const ahead = (cellX(cell) - cellX(head)) * DX[s.dir] + (cellY(cell) - cellY(head)) * DY[s.dir];
    const sameLine = DX[s.dir] ? cellY(cell) === cellY(head) : cellX(cell) === cellX(head);
    return distance(cell, head) >= 4 && !(sameLine && ahead > 0) && s.foods.every((f) => distance(f.cell, cell) >= 2);
}

function refill(s: Snake, now: number) {
    while (s.foods.filter((f) => !f.until).length < 2) {
        const random = dice(s.seed, 0, s.spawned++);
        const before = s.foods.length;
        addFood(s, pickFood(random), random);
        if (s.foods.length === before) break;
    }
    BOMBS_AT.forEach((from, slot) => {
        if (now < from) return;
        const turn = Math.floor((now - from) / BOMB_MOVE_MS);
        const old = s.bombs.findIndex((b) => b.slot === slot);
        if (old >= 0 && s.bombs[old].turn === turn) return;
        if (old >= 0) s.bombs.splice(old, 1);
        const random = dice(s.seed, 10 + slot, turn);
        const cell = place(
            s,
            () => at(pick(random, 0, SNAKE_COLS - 1), pick(random, 0, SNAKE_ROWS - 1)),
            (c) => bombFits(s, c)
        );
        if (cell !== null) s.bombs.push({ cell, slot, turn });
    });
}

export function newSnake(seed: number): Snake {
    const s: Snake = {
        seed,
        tick: 0,
        dir: 1,
        body: Array.from({ length: START_LENGTH }, (_, i) => at(START_LENGTH - 1 - i, START_ROW)),
        foods: [],
        bombs: [],
        spawned: 0,
        score: 0,
        end: null,
        ms: 0,
    };
    refill(s, 0);
    return s;
}

/** Bu yöne dönülebilir mi (geri dönüş ve aynı yön sayılmaz) */
export const canTurn = (from: Dir, to: Dir) => (from + to) % 2 === 1;

/** Bir adım. s değişir. */
export function stepSnake(s: Snake, turn?: Dir): void {
    if (s.end !== null) return;
    if (s.tick >= TICKS.length) {
        s.end = SNAKE_END.sure;
        s.ms = SNAKE_MAX_MS;
        return;
    }
    const now = TICKS[s.tick++];
    if (turn !== undefined && canTurn(s.dir, turn)) s.dir = turn;
    s.ms = now;

    const x = cellX(s.body[0]) + DX[s.dir];
    const y = cellY(s.body[0]) + DY[s.dir];
    if (x < 0 || y < 0 || x >= SNAKE_COLS || y >= SNAKE_ROWS) {
        s.end = SNAKE_END.duvar;
        return;
    }
    const head = at(x, y);
    const food = s.foods.findIndex((f) => f.cell === head);
    // Kuyruğun boşalttığı kareye girilebilir
    if ((food < 0 ? s.body.slice(0, -1) : s.body).includes(head)) {
        s.end = SNAKE_END.kendi;
        return;
    }
    if (s.bombs.some((b) => b.cell === head)) {
        s.end = SNAKE_END.bomba;
        return;
    }
    s.body.unshift(head);
    if (food >= 0) {
        s.score += FOODS[s.foods[food].kind].points;
        s.foods.splice(food, 1);
    } else s.body.pop();

    s.foods = s.foods.filter((f) => !f.until || f.until > now);
    const star = STARS_AT.findIndex((t) => t <= now && t > (TICKS[s.tick - 2] ?? 0));
    if (star >= 0) addFood(s, "yildiz", dice(s.seed, 1, star), now + STAR_MS);
    refill(s, now);
}

/** Basılan tuşlar: adım * 4 + yön */
export const packMove = (tick: number, dir: Dir) => tick * 4 + dir;
export const MAX_MOVES = TICKS.length;

/** Gönderilen tuş listesi okunabilir mi: artan adımlar, sınır içinde */
export function validMoves(v: unknown): v is number[] {
    return (
        Array.isArray(v) &&
        v.length <= MAX_MOVES &&
        v.every(
            (m, i) =>
                Number.isInteger(m) &&
                m >= 0 &&
                m < TICKS.length * 4 &&
                (i === 0 || Math.floor(m / 4) > Math.floor(v[i - 1] / 4))
        )
    );
}

/** Oyunu tuşlarla baştan oynatır; untilMs: bu ana kadar (verilmezse sonuna kadar) */
export function replaySnake(seed: number, moves: number[], untilMs = Infinity): Snake {
    const s = newSnake(seed);
    const turns = new Map(moves.map((m) => [Math.floor(m / 4), (m % 4) as Dir]));
    while (s.end === null && (s.tick < TICKS.length ? TICKS[s.tick] : SNAKE_MAX_MS) <= untilMs) {
        stepSnake(s, turns.get(s.tick));
    }
    return s;
}
