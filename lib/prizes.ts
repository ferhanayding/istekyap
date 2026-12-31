// Ödül çarkı: oyunu kazanan dashboard'dan çarkı çevirir, çıkan ödül stoktan düşer.
// Ödül listesi veritabanında (supabase/oduller.sql → app_state.prize_next_list / prize_stock_list):
// gece kapalıyken dashboard'dan ödül eklenir, silinir, adedi girilir; gece başlayınca kilitlenir.

import { SHOW_BAND, hasBandName } from "@/lib/brand";

/** Bir ödül: ad, simge, adet. rare: sabit %5 şanslı nadir ödül (ücretsiz giriş gibi) */
export type PrizeItem = { label: string; icon: string; count: number; rare: boolean };

export const MAX_PRIZES = 12;
export const LABEL_MAX = 40;
export const DEFAULT_ICON = "🎁";
/** Stokta olan her nadir ödülün şansı; başka ödül kalmadıysa nadirler eşit bölüşür */
export const RARE_SHARE = 0.05;

// Çark dilimleri sırayla bu renkleri alır
const COLORS = ["#fbb561", "#6edba6", "#f99db1", "#84c4fc", "#d2b0ff", "#f5c542", "#ff8f70", "#7fd3c8"];
export const prizeColor = (i: number) => COLORS[i % COLORS.length];

export const SPIN_MS = 7000;
export const DISPLAY_MS = SPIN_MS + 15000;

/** Telefona giden çekiliş: dilimler çekilişten hemen önceki stokla çizilir */
export type PrizeSpin = { index: number; start: number; weights: number[]; items: { label: string; icon: string }[] };
/** Turda saklanan çekiliş (ilk sürümün eski kayıtlarında items yok, onlar gösterilmez) */
export type PrizeRecord = { index: number; start: number; items?: PrizeItem[] };

export function prizeLabel(label: string) {
    return label === "Haftaya LƏYSAN sahnesine ücretsiz giriş" ? "Bir LƏYSAN sahnesine ücretsiz giriş" : label;
}

// Çarkta görünen ad: grubun adı gizliyken "Bir LƏYSAN sahnesine ücretsiz giriş" kısalır
const shownLabel = (label: string) => (!SHOW_BAND && hasBandName(label) ? "Ücretsiz giriş" : prizeLabel(label));

export function recordItems(r: PrizeRecord): PrizeItem[] {
    return (r.items ?? []).map((p) => ({ ...p, label: shownLabel(p.label) }));
}

/** Dashboard'dan gelen listeyi denetler ve temizler; sorun varsa Türkçe açıklama döner */
export function checkItems(x: unknown): { items: PrizeItem[] } | { error: string } {
    if (!Array.isArray(x)) return { error: "Ödül listesi okunamadı." };
    if (x.length > MAX_PRIZES) return { error: `En fazla ${MAX_PRIZES} ödül olabilir.` };
    const items: PrizeItem[] = [];
    for (const raw of x) {
        const p = raw as Partial<PrizeItem> | null;
        const label = typeof p?.label === "string" ? prizeLabel(p.label.replace(/\s+/g, " ").trim()) : "";
        if (!label) return { error: "Ödüllerin adı boş olamaz." };
        if (label.length > LABEL_MAX) return { error: `Ödül adı en fazla ${LABEL_MAX} harf olabilir.` };
        if (items.some((it) => it.label.toLocaleLowerCase("tr") === label.toLocaleLowerCase("tr"))) {
            return { error: `“${label}” iki kez yazılmış.` };
        }
        const count = p?.count;
        if (typeof count !== "number" || !Number.isInteger(count) || count < 0 || count > 9999) {
            return { error: `“${label}” için 0 ile 9999 arası bir adet gir.` };
        }
        const icon = typeof p?.icon === "string" ? p.icon.replace(/\s+/g, "").slice(0, 8) : "";
        items.push({ label, icon: icon || DEFAULT_ICON, count, rare: p?.rare === true });
    }
    return { items };
}

// Şanslar: stoktaki her nadir ödül %5, kalan pay diğer ödüllerin adetlerine göre bölünür.
// Başka ödül kalmadıysa nadirler eşit bölüşür. Aynı kural supabase/oduller.sql'de (spin_prize).
export function weights(items: PrizeItem[]) {
    const total = items.reduce((sum, p) => sum + (p.rare ? 0 : p.count), 0);
    const rares = items.filter((p) => p.rare && p.count > 0).length;
    return items.map((p) => {
        if (p.count <= 0) return 0;
        if (p.rare) return total ? RARE_SHARE : 1 / rares;
        return ((1 - RARE_SHARE * rares) * p.count) / total;
    });
}

export function slices(weights: number[]) {
    let angle = 0;
    return weights.map((weight, i) => {
        const from = angle;
        angle += weight * 360;
        return { i, from, to: angle, mid: (from + angle) / 2 };
    }).filter(s => s.to > s.from);
}
