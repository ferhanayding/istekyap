// Instagram takipçi oyunu: "Kimin takipçisi daha çok?" İki ünlü çıkar, daha çok takipçisi
// olanı bilen puan alır; cevapla birlikte herkesin takipçi sayısı görünür.
// Kategoriler: erkek (futbolcular), kadın (ünlü kadınlar), karışık (ikisi birden).
//
// Sayılar milyon takipçi. Kaynaklar (Aralık 2026'da toplandı):
// - Wikipedia "List of most-followed Instagram accounts", 14 Kasım 2026 (ilk 50 hesap)
// - Haberkenti / Famadex, 29 Kasım 2026 (Türk ünlüler)
// - Yeniçağ, 1 Aralık 2026 (Türk sporcular)
// - IBTimes, Şubat 2026 (Ronaldinho, Benzema, Ramos, Salah, Vinícius, Haaland: Mayıs 2026
//   bot temizliğinden önce, biraz eski olabilir)
// - Modash, 2026 (Lady Gaga, Adele, Madonna)
// Sayılar zamanla değişir: soru sadece birinciyle ikinci arasında en az %25 fark varsa sorulur,
// böylece birkaç aylık kayma cevabı değiştirmez. Yeni ünlü eklemek için listeye bir satır ekle.

export type InstaCategory = "erkek" | "kadin" | "karisik";
export const INSTA_CATEGORIES: InstaCategory[] = ["erkek", "kadin", "karisik"];
export const INSTA_AS_OF = "Kasım 2026";

type Celeb = { name: string; m: number; group: "erkek" | "kadin" };

export const CELEBS: Celeb[] = [
    // Futbolcular
    { name: "Cristiano Ronaldo", m: 681, group: "erkek" },
    { name: "Lionel Messi", m: 515, group: "erkek" },
    { name: "Neymar", m: 241, group: "erkek" },
    { name: "Kylian Mbappé", m: 137, group: "erkek" },
    { name: "David Beckham", m: 87.5, group: "erkek" },
    { name: "Ronaldinho", m: 78, group: "erkek" },
    { name: "Karim Benzema", m: 75, group: "erkek" },
    { name: "Sergio Ramos", m: 67.6, group: "erkek" },
    { name: "Mohamed Salah", m: 66, group: "erkek" },
    { name: "Vinícius Júnior", m: 58, group: "erkek" },
    { name: "Erling Haaland", m: 40, group: "erkek" },
    { name: "Arda Güler", m: 20.5, group: "erkek" },
    { name: "Arda Turan", m: 10.1, group: "erkek" },
    { name: "Hakan Çalhanoğlu", m: 6, group: "erkek" },
    { name: "Kenan Yıldız", m: 4.7, group: "erkek" },
    { name: "Barış Alper Yılmaz", m: 3.1, group: "erkek" },
    { name: "Merih Demiral", m: 2.5, group: "erkek" },
    { name: "Yunus Akgün", m: 2.1, group: "erkek" },

    // Ünlü kadınlar
    { name: "Selena Gomez", m: 402, group: "kadin" },
    { name: "Kylie Jenner", m: 381, group: "kadin" },
    { name: "Ariana Grande", m: 360, group: "kadin" },
    { name: "Kim Kardashian", m: 343, group: "kadin" },
    { name: "Beyoncé", m: 298, group: "kadin" },
    { name: "Khloé Kardashian", m: 291, group: "kadin" },
    { name: "Kendall Jenner", m: 277, group: "kadin" },
    { name: "Taylor Swift", m: 272, group: "kadin" },
    { name: "Jennifer Lopez", m: 239, group: "kadin" },
    { name: "Kourtney Kardashian", m: 208, group: "kadin" },
    { name: "Miley Cyrus", m: 205, group: "kadin" },
    { name: "Katy Perry", m: 195, group: "kadin" },
    { name: "Zendaya", m: 178, group: "kadin" },
    { name: "Cardi B", m: 160, group: "kadin" },
    { name: "Demi Lovato", m: 147, group: "kadin" },
    { name: "Rihanna", m: 145, group: "kadin" },
    { name: "Billie Eilish", m: 123, group: "kadin" },
    { name: "Lisa (BLACKPINK)", m: 105, group: "kadin" },
    { name: "Shakira", m: 103, group: "kadin" },
    { name: "Gal Gadot", m: 103, group: "kadin" },
    { name: "Jennie (BLACKPINK)", m: 89.3, group: "kadin" },
    { name: "Dua Lipa", m: 89, group: "kadin" },
    { name: "Lady Gaga", m: 61.1, group: "kadin" },
    { name: "Adele", m: 56.1, group: "kadin" },
    { name: "Hande Erçel", m: 32.1, group: "kadin" },
    { name: "Madonna", m: 20.5, group: "kadin" },
    { name: "Demet Özdemir", m: 17.8, group: "kadin" },
    { name: "Neslihan Atagül", m: 14.2, group: "kadin" },
    { name: "Hadise", m: 13.9, group: "kadin" },
    { name: "Serenay Sarıkaya", m: 11, group: "kadin" },
    { name: "Burcu Özberk", m: 10.7, group: "kadin" },
];

/** Birincinin ikinciye en az bu kadar katı olmalı (veri eskise de cevap değişmesin) */
const MIN_LEAD = 1.25;
/** En fazla bu kadar katı: "Ronaldo mu, Yunus Akgün mü" gibi bedava soru çıkmasın */
const MAX_LEAD = 5;
const OPTIONS = 2;

const millions = (m: number) =>
    `${m.toLocaleString("tr-TR", { maximumFractionDigits: m >= 100 ? 0 : 1 })} milyon takipçi`;

function shuffle<T>(list: T[]): T[] {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

export type InstaQuestion = { question: string; options: string[]; answer: number; notes: string[] };

/**
 * Kategoriden n soru. Her soruda iki ünlü, biri açık farkla önde. Bir maçta aynı kişi iki kez
 * doğru cevap olmaz; liste yettikçe iki kez de çıkmaz.
 */
export function instaQuestions(category: InstaCategory, n: number): InstaQuestion[] {
    const pool = category === "karisik" ? CELEBS : CELEBS.filter((c) => c.group === category);
    const usedAnswers = new Set<string>();
    const seen = new Set<string>();
    const out: InstaQuestion[] = [];
    for (let tries = 0; out.length < n && tries < 1500; tries++) {
        const pick = shuffle(pool).slice(0, OPTIONS);
        // Karışıkta en az bir futbolcu, bir kadın
        if (category === "karisik" && new Set(pick.map((c) => c.group)).size < 2) continue;
        const sorted = [...pick].sort((a, b) => b.m - a.m);
        const lead = sorted[0].m / sorted[1].m;
        if (lead < MIN_LEAD || lead > MAX_LEAD) continue;
        if (tries < 250 && pick.some((c) => seen.has(c.name))) continue;
        if (usedAnswers.has(sorted[0].name)) continue;
        usedAnswers.add(sorted[0].name);
        pick.forEach((c) => seen.add(c.name));
        out.push({
            question: "Instagram'da kimin takipçisi daha çok?",
            options: pick.map((c) => c.name),
            answer: pick.indexOf(sorted[0]),
            notes: pick.map((c) => millions(c.m)),
        });
    }
    return out;
}
