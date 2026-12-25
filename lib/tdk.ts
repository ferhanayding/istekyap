import "server-only";

// TDK Güncel Türkçe Sözlük (sozluk.gov.tr): ücretsiz, anahtarsız; ama resmî bir geliştirici servisi
// değil. Cevap vermezse null döner ve kelime dashboard'da gruba sorulur, oyun durmaz.
// Sadece kelimenin kendisi gönderilir.
const TIMEOUT_MS = 4_000;

type Entry = {
    anlamlarListe?: { ozelliklerListe?: { tam_adi?: string }[] }[];
};

export type TdkResult = { found: boolean; animal: boolean; plant: boolean };

export async function lookupTdk(word: string): Promise<TdkResult | null> {
    try {
        const res = await fetch(
            `https://sozluk.gov.tr/gts?ara=${encodeURIComponent(word.toLocaleLowerCase("tr").trim())}`,
            { cache: "no-store", headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(TIMEOUT_MS) }
        );
        if (!res.ok) return null;
        const data = (await res.json()) as Entry[] | { error?: string };
        if (!Array.isArray(data)) return data?.error ? { found: false, animal: false, plant: false } : null;
        const kinds = data.flatMap((e) =>
            (e.anlamlarListe ?? []).flatMap((a) => (a.ozelliklerListe ?? []).map((o) => o.tam_adi ?? ""))
        );
        return {
            found: data.length > 0,
            animal: kinds.includes("hayvan bilimi"),
            plant: kinds.includes("bitki bilimi"),
        };
    } catch {
        return null;
    }
}
