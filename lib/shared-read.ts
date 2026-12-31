import "server-only";

// Herkese aynı giden okumalar (oyun, durum, istek listesi, anket, oylar): aynı anda kaç telefon
// sorarsa sorsun veritabanına tek okuma gider, diğerleri onun cevabını bekler. 30 Aralık gecesi
// her telefon ayrı okuma açtığı için yavaşlayan veritabanı kendini toparlayamamıştı.
//
// - Bellekteki kopya ttl kadar kullanılır.
// - since: "bu andan sonra okunmuş olsun" (canlı sinyalin sürümü, ya da şimdi). Süren okuma daha
//   eskiyse arkasına TEK bir okuma sıraya girer, bekleyen herkes onu paylaşır.
// - Veritabanı hata verirse kısa bir süre hiç sorulmaz (her hatada uzar, en çok 8 sn), o sırada
//   en fazla staleMs eski olan son bilinen hâl verilir.
export type Shared<T> = {
    value: T;
    /** Okumanın başladığı an (sunucu saati, ms) */
    at: number;
    /** Veritabanına ulaşılamadı, bu son bilinen hâl */
    stale: boolean;
};

type Snapshot<T> = { value: T; at: number };

const MAX_PAUSE_MS = 8_000;

export function sharedRead<T>(read: () => Promise<T>, opts: { ttl: number; staleMs: number }) {
    let last: Snapshot<T> | null = null;
    let running: { at: number; done: Promise<Snapshot<T>> } | null = null;
    let queued: Promise<Snapshot<T>> | null = null;
    // clear() anı: daha önce başlayan okumalar değişikliği görmemiş olabilir
    let clearedAt = 0;
    let fails = 0;
    let pausedUntil = 0;
    let lastError: unknown = null;

    function start(): Promise<Snapshot<T>> {
        const at = Date.now();
        const done = (async () => {
            try {
                const snap = { value: await read(), at };
                last = snap;
                fails = 0;
                return snap;
            } catch (e) {
                fails++;
                lastError = e;
                pausedUntil = Date.now() + Math.min(MAX_PAUSE_MS, 500 * 2 ** fails);
                throw e;
            } finally {
                running = null;
            }
        })();
        running = { at, done };
        return done;
    }

    function next(need: number): Promise<Snapshot<T>> {
        if (!running) return start();
        if (running.at >= need) return running.done;
        queued ??= running.done
            .catch(() => {})
            .then(() => {
                queued = null;
                // Önündeki okuma hata aldıysa veritabanını bir de bununla yorma
                if (Date.now() < pausedUntil) throw lastError;
                return running?.done ?? start();
            });
        return queued;
    }

    return {
        /** strict: son bilinen hâl yerine hata ver (dashboard işlemleri) */
        async get({ since = 0, strict = false }: { since?: number; strict?: boolean } = {}): Promise<Shared<T>> {
            const now = Date.now();
            // Gelecekteki bir sürüm (saati ileri telefon) "şimdi" sayılır
            const need = Math.max(clearedAt, now - opts.ttl, Math.min(since, now));
            if (last && last.at >= need) return { ...last, stale: false };
            try {
                if (now < pausedUntil) throw lastError;
                return { ...(await next(need)), stale: false };
            } catch (e) {
                if (!strict && last && Date.now() - last.at < opts.staleMs) return { ...last, stale: true };
                throw e;
            }
        },
        clear() {
            clearedAt = Date.now();
        },
    };
}

/** ?v= (canlı sinyalin sürümü, ms). Yoksa undefined, sayı değilse şimdi. */
export function readVersion(params: URLSearchParams): number | undefined {
    const v = params.get("v");
    if (v === null) return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : Date.now();
}
