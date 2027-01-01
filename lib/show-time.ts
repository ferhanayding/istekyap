// Dashboard'da yazılan "sonraki sahne" metnini okur: "Çarşamba 20:00", "7 Ocak 21:30",
// "07.01 20:00 · Yer". Saat bulunamazsa null döner, ekranda metnin kendisi görünür.

const DAYS = ["pazar", "pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"];
const MONTHS = [
    "ocak", "şubat", "mart", "nisan", "mayıs", "haziran",
    "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık",
];
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
/** Türkiye saati: yaz saati uygulaması yok, hep +3 */
const OFFSET = 3 * 60 * MIN;
/** Sahne saatinden sonra bu kadar süre "birazdan başlıyoruz" görünür, sonra geçmiş sayılır */
const SHOW_MS = 4 * 60 * MIN;

/** at: başlama anı; extra: gün ve saat dışında yazılanlar (yazıldıysa yer) */
export type Show = { at: number; extra: string };

export function parseShow(text: string, now: number): Show | null {
    const times = [...text.matchAll(/\b(\d{1,2})[:.](\d{2})\b/g)];
    const time = times.at(-1);
    if (!time || Number(time[1]) > 23 || Number(time[2]) > 59) return null;
    const clock = (Number(time[1]) * 60 + Number(time[2])) * MIN;

    const words = text.toLocaleLowerCase("tr-TR").match(/[\p{L}]+|\d+/gu) ?? [];
    const weekday = words.map((w) => DAYS.indexOf(w)).find((i) => i >= 0);
    const monthAt = words.findIndex((w) => MONTHS.includes(w));

    // Takvim günü: "7 Ocak" ya da saatten önce yazılan "07.01"
    let day = monthAt > 0 ? Number(words[monthAt - 1]) : NaN;
    let month = monthAt > 0 ? MONTHS.indexOf(words[monthAt]) : NaN;
    if (Number.isNaN(day) && times.length > 1) {
        day = Number(times[0][1]);
        month = Number(times[0][2]) - 1;
    }

    const local = new Date(now + OFFSET);
    const today = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
    let at: number;
    if (day >= 1 && day <= 31 && month >= 0 && month <= 11) {
        at = Date.UTC(local.getUTCFullYear(), month, day) + clock - OFFSET;
        // Aralıkta yazılan "7 Ocak" gelecek yılındır
        if (at < now - 180 * DAY) at = Date.UTC(local.getUTCFullYear() + 1, month, day) + clock - OFFSET;
        if (at + SHOW_MS < now) return null;
    } else if (weekday !== undefined) {
        at = today + ((weekday - local.getUTCDay() + 7) % 7) * DAY + clock - OFFSET;
        if (at + SHOW_MS < now) at += 7 * DAY;
    } else {
        return null;
    }

    const extra = text
        .replace(/\b\d{1,2}[:.]\d{2}\b/g, " ")
        .replace(/\b\d{1,2}(?=\s+\p{L})/gu, (n) => (Number(n) === day ? " " : n))
        .replace(/\p{L}+/gu, (w) => {
            const low = w.toLocaleLowerCase("tr-TR");
            return DAYS.includes(low) || MONTHS.includes(low) ? " " : w;
        })
        .replace(/\s+/g, " ")
        .replace(/^[\s·,|\-–—/]+|[\s·,|\-–—/]+$/g, "");
    return { at, extra };
}

/** Kalan süre: dakikaya yuvarlanır, 0 ise başladı */
export function countdown(at: number, now: number) {
    const minutes = Math.max(0, Math.ceil((at - now) / MIN));
    return { days: Math.floor(minutes / 1440), hours: Math.floor(minutes / 60) % 24, minutes: minutes % 60, over: minutes === 0 };
}
