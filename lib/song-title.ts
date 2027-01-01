// Şarkı adları Spotify'dan karışık gelir: "RÜYA", "Ağlama ben ağlarım", "Saydim", "Dilerim Ki".
// Ekranda hepsi aynı düzende yazılır. Sadece görünüm: söz arama, oy ve istek Spotify'daki adı kullanır.

const TR = "tr-TR";

/** Kelimenin içinde kalan yazım hataları: harf büyüklüğünden anlaşılmaz, tek tek yazılır */
const FIXES: Record<string, string> = {
    herşey: "her şey",
    herşeyi: "her şeyi",
    herşeye: "her şeye",
    akiyor: "akıyor",
    hayir: "hayır",
    saydim: "saydım",
    nagmesi: "nağmesi",
    ıslandi: "ıslandı",
};

// Başlıkta küçük yazılanlar (TDK): bağlaçlar ve soru eki; bir de "feat.". İlk kelimeyse yine büyük başlar.
const SMALL = /^(ve|ile|ya|veya|ki|da|de|feat|ft|m[ıiuü](s[ıiuü]n|y[ıiuü]m|y[ıiuü]z|d[ıiuü]r)?)$/u;

// İngilizce şarkıda I, ı olmasın ("SHINE" → "Shine")
const ENGLISH = /[qwx]|\b(the|you|my|of|and|love|in|is|to|on|me|it)\b|ing\b/iu;

// Kesme ve tire kelimeyi bölmez: "Polonya'nın", "Sultan-ı Yegâh"
const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
const letters = (s: string) => s.replace(/[^\p{L}]/gu, "");
const isUpper = (s: string) => s === s.toLocaleUpperCase(TR) && s !== s.toLocaleLowerCase(TR);
const hasVowel = (s: string) => /[aeıioöuüâîû]/iu.test(s);

const cache = new Map<string, string>();

export function songTitle(name: string): string {
    let title = cache.get(name);
    if (title === undefined) {
        title = format(name);
        // Ziyaretçinin gördüğü şarkılar sayılı; yine de sonsuza büyümesin
        if (cache.size > 2_000) cache.clear();
        cache.set(name, title);
    }
    return title;
}

function format(name: string): string {
    const shouting = isUpper(letters(name));
    const locale = ENGLISH.test(name) && !/[çğıöşüİ]/u.test(name) ? "en-US" : TR;
    const capital = (w: string) => w.charAt(0).toLocaleUpperCase(locale) + w.slice(1);
    let first = true;
    // U+0307: bazı adlarda "i"nin üstünde ikinci bir nokta var ("Şehveti̇n")
    return name.replace(/\u0307/gu, "").trim().replace(/\s+/gu, " ").replace(WORD, (word) => {
        const start = first;
        first = false;
        // Kısaltma (TNK, DJ) ve içinde büyük harf olan özel yazımlar (iPhone) olduğu gibi kalır
        const upper = isUpper(word);
        if (upper && word.length > 1 && (!hasVowel(word) || (!shouting && word.length < 4))) return word;
        if (!upper && word.slice(1) !== word.slice(1).toLocaleLowerCase(locale)) return word;
        const low = word.toLocaleLowerCase(locale);
        const fixed = FIXES[low] ?? low;
        if (!start && locale === TR && SMALL.test(fixed)) return fixed;
        return fixed.split(" ").map(capital).join(" ");
    });
}
