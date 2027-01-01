// Pasta Kulesi'nin kuralları: telefon ve sunucu aynı kodu çalıştırır. Dilimin yeri sadece zamana bağlıdır:
// telefon kat sayısını değil "bıraktım" anlarını gönderir, sunucu baştan oynatıp sonucu kendi bulur.
// Uzunluklar tam sayı: 100 = ekranda 1 mm (alan 290 mm genişliğinde).

/** En uzun süre ve geri sayım (kurallar okunsun) */
export const CAKE_MAX_MS = 30_000;
export const CAKE_COUNTDOWN_MS = 6_000;
export const FIELD = 29_000;
/** En alttaki pastanın genişliği; kule bundan geniş olamaz */
const BASE_WIDTH = 11_600;
/** Bu kadar kayma "tam isabet" sayılır: pasta kesilmez, biraz da genişler */
const PERFECT = 450;
const PERFECT_GROW = 500;
/** Altındakine bundan az oturan dilim düşer */
const MIN_OVERLAP = 400;
/** Bırakınca yerine oturma süresi; yeni dilim bundan sonra gelir */
export const DROP_MS = 180;

/** Dilimin saniyede aldığı yol. Zorluk ayarı burada. */
const SPEED_START = 11_000;
const SPEED_STEP = 1_000;
const SPEED_MAX = 32_000;

/** Neden bitti (game_entries.choice). dokunmadı: hiç bırakmadı, sıralamaya girmez */
export const CAKE_END = { dustu: 0, sure: 3, dokunmadi: 4 } as const;
export type CakeEnd = (typeof CAKE_END)[keyof typeof CAKE_END];

export type Slab = { x: number; w: number };
export type Cake = {
    /** En altta hazır duran pasta, üstünde dizilen katlar */
    layers: Slab[];
    /** Şu anki dilimin yola çıktığı an (ms) */
    spawn: number;
    /** Dizilen katların toplam kayması: eşit katta az olan kazanır */
    slip: number;
    end: CakeEnd | null;
    /** Son bırakılan dilim: kesilmeden önceki hâli, bırakıldığı an, altındakine göre kayması */
    last: (Slab & { at: number; offset: number; perfect: boolean }) | null;
};

export const newCake = (): Cake => ({
    layers: [{ x: (FIELD - BASE_WIDTH) / 2, w: BASE_WIDTH }],
    spawn: 0,
    slip: 0,
    end: null,
    last: null,
});

/** Dizilen kat sayısı (alttaki hazır pasta sayılmaz) */
export const floorsOf = (s: Cake) => s.layers.length - 1;

/** Kayan dilimin o andaki yeri: iki kenar arasında gider gelir, her katta öbür taraftan başlar */
export function slabAt(s: Cake, now: number): Slab {
    const { w } = s.layers[s.layers.length - 1];
    const left = -Math.floor(w * 0.3);
    const span = FIELD - Math.floor(w * 0.7) - left;
    const speed = Math.min(SPEED_MAX, SPEED_START + floorsOf(s) * SPEED_STEP);
    const way = Math.floor((Math.max(0, now - s.spawn) * speed) / 1000) % (span * 2);
    const from = way <= span ? way : span * 2 - way;
    return { w, x: floorsOf(s) % 2 === 0 ? left + from : left + span - from };
}

/** Bırak. s değişir; dilim daha gelmediyse ya da oyun bittiyse false */
export function dropSlab(s: Cake, now: number): boolean {
    if (s.end !== null || now < s.spawn || now >= CAKE_MAX_MS) return false;
    const below = s.layers[s.layers.length - 1];
    const slab = slabAt(s, now);
    const offset = slab.x - below.x;
    const miss = Math.abs(offset);
    const perfect = miss <= PERFECT;
    s.last = { ...slab, at: now, offset, perfect };
    if (slab.w - miss < MIN_OVERLAP) {
        s.end = CAKE_END.dustu;
        return true;
    }
    s.slip += miss;
    s.spawn = now + DROP_MS;
    if (perfect) {
        const w = Math.min(BASE_WIDTH, below.w + PERFECT_GROW);
        s.layers.push({ x: below.x - Math.floor((w - below.w) / 2), w });
    } else s.layers.push({ x: Math.max(slab.x, below.x), w: slab.w - miss });
    return true;
}

/** Gönderilen anlar okunabilir mi: artan tam sayılar, süre içinde, yetişilebilecek kadar */
export function validDrops(v: unknown): v is number[] {
    return (
        Array.isArray(v) &&
        v.length <= CAKE_MAX_MS / DROP_MS &&
        v.every((t, i) => Number.isInteger(t) && t >= 0 && t < CAKE_MAX_MS && (i === 0 || t >= v[i - 1] + DROP_MS))
    );
}

/** Oyunu bırakma anlarıyla baştan oynatır */
export function replayCake(drops: number[]): Cake {
    const s = newCake();
    for (const t of drops) dropSlab(s, t);
    return s;
}
