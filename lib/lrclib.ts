import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";

// Şarkı sözleri LRCLIB'den (lrclib.net): açık, ücretsiz söz veritabanı, anahtar istemez.
// Hem herkese açık sayfada hem dashboard'da Sözler butonuyla açılır (app/api/lyrics).
//
// Şarkı çalmaya başlayınca salondaki herkes aynı anda "Sözler"e basar. Her biri ayrı ayrı
// LRCLIB'e giderse LRCLIB yavaşlar ya da kısar, ilk açanlar "bulunamadı" görürdü. Bu yüzden:
//  - Bulunan söz veritabanında kalıcı saklanır (supabase/onbellek.sql → lyrics_cache), bütün
//    sunucu örnekleri oradan okur; bulunamayan 1 gün sonra yeniden aranır.
//  - Aynı şarkı için aynı anda gelen istekler tek LRCLIB sorgusunu bekler.
//  - Şarkı istenince ve çalınınca sözler önceden alınır (warmLyrics).
//  - LRCLIB'in geçici hatasında kısa bir beklemeyle bir kez daha denenir.

export type Lyrics = {
    title: string;
    artist: string;
    lyrics: string;
};

export type LyricsResult =
    | { ok: true; song: Lyrics }
    | { ok: false; reason: "not_found" | "instrumental" };

type Hit = {
    trackName: string;
    artistName: string;
    instrumental: boolean;
    plainLyrics: string | null;
};

// LRCLIB uygulamaların kendini tanıtmasını istiyor
const UA = "IstekYap/1.0 (sarki istek dashboard)";

const NON_ALNUM = new RegExp("[^\\p{L}\\p{N}]+", "gu");
const norm = (s: string) => s.toLocaleLowerCase("tr").replace(NON_ALNUM, " ").trim();
// "Şarkı (feat. X) - Remastered 2011" -> "şarkı"
const baseTitle = (s: string) =>
    norm(s.replace(/\s*[([].*$/, "").replace(/\s+-\s+.*$/, ""));

const TIMEOUT_MS = 7000;

async function searchOnce(params: Record<string, string>): Promise<Hit[]> {
    const res = await fetch(
        `https://lrclib.net/api/search?${new URLSearchParams(params)}`,
        {
            headers: { "User-Agent": UA },
            cache: "no-store",
            signal: AbortSignal.timeout(TIMEOUT_MS),
        }
    );
    if (!res.ok) throw Object.assign(new Error(`LRCLIB: ${res.status}`), { status: res.status });
    const data: unknown = await res.json();
    return Array.isArray(data) ? (data as Hit[]) : [];
}

// Geçici hatada (429, 5xx, bağlantı) bir kez daha; zaman aşımında tekrar beklenmez
async function search(params: Record<string, string>): Promise<Hit[]> {
    try {
        return await searchOnce(params);
    } catch (e) {
        const err = e as Error & { status?: number };
        const timedOut = err.name === "TimeoutError" || err.name === "AbortError";
        const permanent = err.status !== undefined && err.status < 500 && err.status !== 429;
        if (timedOut || permanent) throw e;
        await new Promise((r) => setTimeout(r, 700));
        return searchOnce(params);
    }
}

function pick(hits: Hit[], name: string, artist: string): Hit | null {
    const wantTitle = baseTitle(name);
    const wantArtist = norm(artist);

    let best: { hit: Hit; score: number } | null = null;
    for (const hit of hits) {
        if (!hit.plainLyrics && !hit.instrumental) continue;
        const title = baseTitle(hit.trackName);
        const artists = norm(hit.artistName);

        let score = 0;
        if (title === wantTitle) score += 3;
        else if (title.includes(wantTitle) || wantTitle.includes(title)) score += 1;
        else continue;

        if (wantArtist) {
            if (artists === wantArtist) score += 3;
            else if (artists.includes(wantArtist) || wantArtist.includes(artists)) score += 2;
            else continue; // başka sanatçının cover'ı
        }
        if (!/remix|mix|live|canlı|karaoke/.test(norm(hit.trackName))) score += 1;

        if (!best || score > best.score) best = { hit, score };
    }
    return best?.hit ?? null;
}

const DAY = 24 * 60 * 60 * 1000;
// Bulunamayan ya da enstrümantal: sonradan eklenmiş olabilir, 1 gün sonra yeniden aranır
const MISS_TTL = DAY;

// Bu sunucu örneğinin belleği (veritabanına da gitmeden)
const memory = new Map<string, { value: LyricsResult; expires: number }>();
// Şu an LRCLIB'e sorulan şarkılar: aynı anda gelen istekler aynı cevabı bekler
const inflight = new Map<string, Promise<LyricsResult>>();

function remember(key: string, value: LyricsResult, expires: number) {
    if (memory.size >= 300) memory.clear();
    memory.set(key, { value, expires });
}

// onbellek.sql çalıştırılmadıysa tablo yoktur: sadece bellek kullanılır
const isMissing = (code?: string) => code === "PGRST205" || code === "42P01";

async function readSaved(key: string): Promise<{ value: LyricsResult; expires: number } | null> {
    try {
        const { data, error } = await supabaseAdmin
            .from("lyrics_cache")
            .select("result, fetched_at")
            .eq("key", key)
            .maybeSingle();
        if (error) {
            if (!isMissing(error.code)) console.error(error);
            return null;
        }
        if (!data) return null;
        const value = data.result as LyricsResult;
        // Bulunan söz değişmez: süresiz. Bulunamayan 1 gün geçerli.
        const expires = value.ok ? Infinity : new Date(data.fetched_at).getTime() + MISS_TTL;
        return Date.now() < expires ? { value, expires } : null;
    } catch (e) {
        console.error(e);
        return null;
    }
}

async function save(key: string, value: LyricsResult) {
    try {
        const { error } = await supabaseAdmin
            .from("lyrics_cache")
            .upsert({ key, result: value, fetched_at: new Date().toISOString() });
        if (error && !isMissing(error.code)) console.error(error);
    } catch (e) {
        console.error(e);
    }
}

async function fromLrclib(name: string, artist: string): Promise<LyricsResult> {
    const title = baseTitle(name) || norm(name);
    let hit = pick(
        await search({ track_name: title, ...(artist ? { artist_name: artist } : {}) }),
        name,
        artist
    );
    // Alan aramasında çıkmazsa serbest arama
    if (!hit) hit = pick(await search({ q: `${artist} ${title}`.trim() }), name, artist);

    return !hit
        ? { ok: false, reason: "not_found" }
        : hit.instrumental || !hit.plainLyrics
            ? { ok: false, reason: "instrumental" }
            : {
                ok: true,
                song: {
                    title: hit.trackName,
                    artist: hit.artistName,
                    lyrics: hit.plainLyrics.trim(),
                },
            };
}

// Bellek → veritabanı → LRCLIB. LRCLIB'e ulaşılamazsa hata fırlatır (hiçbir yere kaydedilmez,
// bir sonraki deneme yeniden sorar).
async function lookup(key: string, name: string, artist: string): Promise<LyricsResult> {
    const saved = await readSaved(key);
    if (saved) {
        remember(key, saved.value, saved.expires);
        return saved.value;
    }
    const value = await fromLrclib(name, artist);
    remember(key, value, value.ok ? Date.now() + 7 * DAY : Date.now() + MISS_TTL);
    await save(key, value);
    return value;
}

export async function getLyrics(name: string, artists: string): Promise<LyricsResult> {
    // Birden fazla sanatçı varsa ilki
    const artist = artists.split(",")[0].trim();
    const key = `${norm(artist)}|${norm(name)}`;
    const hit = memory.get(key);
    if (hit && Date.now() < hit.expires) return hit.value;

    let pending = inflight.get(key);
    if (!pending) {
        pending = lookup(key, name, artist).finally(() => inflight.delete(key));
        inflight.set(key, pending);
    }
    return pending;
}

// Şarkı istenince ve çalınınca: sözler önceden alınsın, "Sözler"e basan beklemesin.
// Hata sessizce geçilir (ziyaretçi açınca yine denenir).
export async function warmLyrics(name: string, artists: string): Promise<void> {
    await getLyrics(name, artists).catch((e) => console.error(e));
}

// Gece başlarken playlistin sözleri sırayla, tek tek alınır (LRCLIB yorulmasın). Saklanmış olanlar
// için sadece veritabanına bakılır. En fazla budgetMs sürer; kalanlar ilk açılışta alınır.
export async function warmMany(
    songs: { name: string; artists: string }[],
    budgetMs = 45_000
): Promise<void> {
    const until = Date.now() + budgetMs;
    for (const s of songs) {
        if (Date.now() > until) break;
        await warmLyrics(s.name, s.artists);
    }
}
