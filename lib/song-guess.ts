import { fold } from "./fold";

// Şarkıyı Bil: yazılan ad doğru mu? Barda, tek elle ve aceleyle yazılır: Türkçe karakter, boşluk ve
// birkaç harf hatası sorun olmaz. Uzun adın büyük kısmı da yeter ("Kafam Senden Bile").

/** Yazılabilecek en uzun tahmin */
export const SONG_GUESS_MAX = 80;

const words = (s: string) =>
    fold(s).replace(/ə/g, "e").replace(/['’`]/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// "Şarkı (feat. X)", "Şarkı - Remastered" → "Şarkı"
const core = (title: string) =>
    title.replace(/\s*[([][^)\]]*[)\]]/g, "").replace(/\s+[-–]\s+.*$/, "").trim() || title;

const allowed = (length: number) => (length <= 3 ? 0 : length <= 6 ? 1 : length <= 12 ? 2 : 3);

// Kaç harf farklı (eksik, fazla, yanlış ya da yan yana yer değiştirmiş)
function distance(a: string, b: string): number {
    let before: number[] = [];
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const row = [i];
        for (let j = 1; j <= b.length; j++) {
            const same = a[i - 1] === b[j - 1];
            row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (same ? 0 : 1));
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                row[j] = Math.min(row[j], before[j - 2] + 1);
            }
        }
        before = prev;
        prev = row;
    }
    return prev[b.length];
}

// Tahminin ada uzaklığı; kabul edilmeyecek kadar uzaksa null
function closeness(guess: string[], title: string[]): number | null {
    const text = guess.join("");
    const full = title.join("");
    if (!text || !full) return null;
    const d = distance(text, full);
    if (d <= allowed(full.length)) return d;
    // Adın art arda en az iki kelimesi ve harflerinin yarıdan fazlası
    if (guess.length < 2) return null;
    let best: number | null = null;
    for (let i = 0; i < title.length; i++) {
        for (let j = i + 2; j <= title.length; j++) {
            const part = title.slice(i, j).join("");
            if (part.length < full.length * 0.6) continue;
            const p = distance(text, part);
            if (p <= allowed(part.length) && (best === null || p < best)) best = p;
        }
    }
    return best;
}

/** rivals: listedeki benzer adlı şarkılar (similarTitles). Tahmin onlardan birine daha yakınsa yanlıştır. */
export function isSongGuess(guess: string, song: { name: string; artists: string; rivals?: string[] }): boolean {
    const typed = words(guess.slice(0, SONG_GUESS_MAX));
    const title = words(core(song.name));
    // "Öpücük Athena" da olur
    const artist = new Set(words(song.artists));
    const bare = typed.filter((w) => !artist.has(w) || title.includes(w));
    const found = [closeness(typed, title), closeness(bare, title)].filter((d) => d !== null);
    if (found.length === 0) return false;
    const mine = Math.min(...found);
    return !(song.rivals ?? []).some((r) => {
        const d = closeness(bare, words(core(r)));
        return d !== null && d < mine;
    });
}

/** Adı bu şarkının yerine geçebilecek kadar benzeyen diğer şarkılar */
export function similarTitles(name: string, others: string[]): string[] {
    const title = words(core(name));
    return [...new Set(others)].filter((o) => {
        const other = words(core(o));
        return other.join("") !== title.join("") && distance(other.join(""), title.join("")) <= 2 * allowed(title.join("").length) + 1
            || closeness(other, title) !== null && other.join("") !== title.join("");
    });
}
