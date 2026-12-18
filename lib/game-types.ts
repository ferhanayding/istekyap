// "Kim Sarhoş Olmak İster?": sunucu ve tarayıcının ortak kuralları, tipleri ve isim listesi

export const GAME_TITLE = "Kim Sarhoş Olmak İster?";

/** Bir oturuma en fazla bu kadar kişi katılabilir */
export const GAME_MAX_PLAYERS = 150;
export const NAME_MIN = 2;
export const NAME_MAX = 20;
/** Biten challenge'ın sonucu bu kadar görünür */
export const ROUND_RESULT_MS = 3 * 60_000;

// Her challenge en fazla 30 saniye
/** Yarış ve soruda geri sayım (herkesin telefonuna sinyal ulaşsın) */
export const COUNTDOWN_MS = 4_000;
/** At yarışı: bitiş çizgisi, en uzun süre, ilk varandan sonra kalan süre */
export const RACE_GOAL = 100;
export const RACE_MAX_MS = 25_000;
export const RACE_AFTER_FIRST_MS = 3_000;
/** Saniyede en fazla sayılan dokunuş: otomatik tıklayıcıyla hile olmasın */
export const RACE_MAX_TPS = 14;
/** Soru: cevap süresi (herkes cevaplarsa erken biter) */
export const QUIZ_ANSWER_MS = 15_000;
/** Kim daha yakın: sayı yazmak için süre (herkes cevaplarsa erken biter) */
export const GUESS_ANSWER_MS = 20_000;
/** Şans çarkı: dönmeye başlamadan bekleme ve dönme süresi */
export const WHEEL_DELAY_MS = 1_500;
export const WHEEL_SPIN_MS = 7_000;

export type GameKind = "race" | "wheel" | "quiz" | "closest";

export type GamePlayer = { id: string; name: string; color: string };

export type RaceProgress = { id: string; taps: number; finishedAt: string | null };

export type GameRound = {
    id: string;
    kind: GameKind;
    status: "running" | "finished";
    /** Koşu / cevap / dönüş bu anda başlar */
    startsAt: string;
    /** En geç bu anda biter */
    endsAt: string;
    finishedAt: string | null;
    winner: GamePlayer | null;
    race?: { goal: number; progress: RaceProgress[] };
    quiz?: {
        question: string;
        options: string[];
        answered: number;
        /** Sadece bitince: doğru şık, şık başına cevap sayısı, ilk doğru bilenler (ms: başlangıçtan beri) */
        answer?: number;
        counts?: number[];
        top?: { id: string; ms: number }[];
    };
    wheel?: { order: string[]; winnerIndex: number; turns: number };
    closest?: {
        question: string;
        /** Cevabın birimi ("ay", "metre"...), yoksa boş */
        unit: string;
        answered: number;
        /** Sadece bitince: doğru sayı, en yakın 3 tahmin, en uçuk tahmin */
        answer?: number;
        top?: GuessResult[];
        worst?: GuessResult;
    };
};

/** Bir tahmin: fark doğru sayıya uzaklık, ms başlangıçtan beri geçen süre */
export type GuessResult = { id: string; guess: number; diff: number; ms: number };

export type GameState = {
    now: number;
    session: { id: string; players: GamePlayer[] } | null;
    round: GameRound | null;
};

/** Bu telefonun oyuncusu (tarayıcıda saklanır) */
export type MyPlayer = { session: string; id: string; name: string; color: string };

// Rastgele komik isimler: yazmayana biri verilir, sonuna iki haneli sayı eklenir
export const FUNNY_NAMES = [
    "HızlıKaplumbağa", "UykucuKartal", "DansçıPenguen", "SarhoşBaykuş", "ÇakırkeyfAyı",
    "GevezeBalık", "TembelÇita", "ŞaşkınZürafa", "KorkakAslan", "AceleciSalyangoz",
    "FiyakalıHoroz", "MeraklıKedi", "ÇapkınPapağan", "AlınganKirpi", "HavalıKoyun",
    "ŞımarıkTavşan", "HuysuzKeçi", "NeşeliMaymun", "MahcupFil", "ÇılgınHamster",
    "YakışıklıKurbağa", "AsabiArı", "RomantikÖrdek", "SporcuPanda", "DalgınYunus",
    "ŞanslıUğurböceği", "AçgözlüMartı", "KibarTimsah", "CesurSerçe", "SakarFlamingo",
    "KıskançKalamar", "UtangaçAhtapot", "YaramazRakun", "ÜşengeçKoala", "HaylazOğlak",
    "FilozofEşek", "RockçıKaplan", "ArabeskKarga", "DiskocuDeve", "RapçiKanguru",
    "JazzcıKunduz", "TangocuTavuk", "ZeybekçiYengeç", "HalaycıLeylek", "KaraokeciMorsa",
    "GitaristSincap", "DavulcuGoril", "BasçıBalina", "SolistSolucan", "VokalistVaşak",
    "KlavyeciKelebek", "SazcıSaksağan", "ŞarkıcıŞahin", "KemancıKarınca", "TrompetçiTavus",
    "TatlıTırtıl", "KocamanSivrisinek", "MinikMamut", "DevKarides", "UçanHalı",
    "DönerciKurt", "SimitçiAkbaba", "ÇaycıTilki", "KahveciKöstebek", "LahmacuncuLama",
    "KokoreççiKoç", "MantıcıManda", "KumpirciKuzu", "PilavcıPelikan", "BörekçiBukalemun",
    "LokumcuLeopar", "TurşucuTurna", "GeceKuşu", "HorlayanHipopotam", "ZıplayanZebra",
    "GülenGergedan", "AğlakAyıcık", "KaprisliKanarya", "MızmızMandalina", "SevimliSucuk",
    "ÇıtırPatates", "KıtırKurabiye", "TüylüTerlik", "KafasıGüzelKuzgun", "BeyinsizBezelye",
    "AkıllıAvokado", "DertliDomates", "HüzünlüHavuç", "KeyifliKabak", "UmursamazUskumru",
    "HevesliHamsi", "CoşkuluCaretta", "ÖfkeliÖrümcek", "TakıntılıTukan", "ŞakacıŞebek",
    "PofuduPanter", "FırlamaFare", "DalgacıDenizatı", "EfsaneEşekarısı", "ŞampiyonSardalya",
] as const;

export function randomName(): string {
    const base = FUNNY_NAMES[Math.floor(Math.random() * FUNNY_NAMES.length)];
    return `${base} ${10 + Math.floor(Math.random() * 90)}`;
}

// İsim tek satır: kontrol karakterleri boşluk olur, fazla boşluk teke iner
export const cleanName = (s: string) =>
    s
        .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();

/** Tahminlerde kabul edilen en büyük sayı */
export const GUESS_MAX = 1e13;

/**
 * Telefona yazılan sayıyı okur. Türkçe yazım: "1.500" bin beş yüz, "8,2" sekiz virgül iki.
 * "5.5" gibi binlik olamayacak noktalar ondalık sayılır. Okunamazsa null.
 */
export function parseGuess(raw: string): number | null {
    let s = raw.replace(/[\s\u00a0']/g, "").replace(/^\+/, "").replace(/−/g, "-");
    if (!s) return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) && Math.abs(n) <= GUESS_MAX ? n : null;
}

/** Sayıyı Türkçe yazar: 10.000 ve üstü binlik noktalı (yıllar 1912 kalır), ondalık virgüllü */
export function formatGuess(n: number): string {
    return n.toLocaleString("tr-TR", { maximumFractionDigits: 3, useGrouping: Math.abs(n) >= 10_000 });
}

/** Koşu başladıktan elapsedMs sonra en fazla kaç dokunuş sayılır */
export function tapCap(elapsedMs: number, goal: number): number {
    return Math.min(goal, Math.max(0, Math.ceil((elapsedMs / 1000) * RACE_MAX_TPS) + 3));
}

/** Yarış sıralaması: önce bitirenler (bitiş anına göre), sonra en çok dokunan */
export function rankRace(progress: RaceProgress[]): RaceProgress[] {
    return [...progress].sort((a, b) => {
        if (a.finishedAt && b.finishedAt) return a.finishedAt < b.finishedAt ? -1 : 1;
        if (a.finishedAt) return -1;
        if (b.finishedAt) return 1;
        return b.taps - a.taps;
    });
}
