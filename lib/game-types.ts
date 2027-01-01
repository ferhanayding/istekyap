import type { PrizeSpin } from "./prizes";
import type { CakeEnd } from "./cake";
import type { SnakeEnd } from "./snake";
// Bar oyunları: sunucu ve tarayıcının ortak kuralları, tipleri ve isim listesi


/** Bir oturuma en fazla bu kadar kişi katılabilir. Değişirse supabase/oyun-kontenjan.sql de değişmeli */
export const GAME_MAX_PLAYERS = 60;
export const NAME_MIN = 2;
export const NAME_MAX = 20;
/** Biten challenge'ın sonucu bu kadar görünür */
export const ROUND_RESULT_MS = 3 * 60_000;

// Her challenge en fazla 30 saniye
/** Yarış ve soruda geri sayım (herkesin telefonuna sinyal ulaşsın) */
export const COUNTDOWN_MS = 4_000;
/** At yarışı: bitiş çizgisi (soldan sağa kaydırma sayısı), en uzun süre, ilk varandan sonra kalan süre */
export const RACE_GOAL = 50;
export const RACE_MAX_MS = 25_000;
export const RACE_AFTER_FIRST_MS = 3_000;
/** Saniyede en fazla sayılan kaydırma: otomatik araçla hile olmasın */
export const RACE_MAX_TPS = 8;
/** Gönderim için tanınan ağ payı. Sonuç için ayrıca yazmaların bitmesini bekle. */
export const ANSWER_GRACE_MS = 500;
export const SWIPE_GRACE_MS = 1500;
export const RESULT_BUFFER_MS = 1000;
/** Soru maçı: soru başına cevap süresi */
export const QUIZ_ANSWER_MS = 8_000;
/** Kim daha yakın maçı: soru başına sayı yazma süresi */
export const GUESS_ANSWER_MS = 20_000;
/** Maçta iki soru arası: doğru cevap ve sıralama görünür */
export const STEP_REVEAL_MS = 5_000;
/** Dashboard'dan seçilebilen soru sayıları */
export const MATCH_SIZES = [1, 3, 5, 10] as const;
/** Kim daha yakında her soruda en yakın üç tahminin puanı */
export const GUESS_POINTS = [3, 2, 1] as const;
/** Tam 10 saniye: hedef, sayacın görünür kaldığı süre, basmak için en geç an */
export const TEN_TARGET_MS = 10_000;
export const TEN_VISIBLE_MS = 5_000;
export const TEN_MAX_MS = 20_000;
/** İsim Şehir: yazma süresi, benzersiz ve aynı cevabın puanı */
export const WORDS_WRITE_MS = 40_000;
export const WORDS_POINTS = { unique: 10, shared: 5 } as const;
export const WORD_MAX = 24;
export const WORD_CATEGORIES = ["isim", "sehir", "hayvan", "bitki"] as const;
export type WordCategory = (typeof WORD_CATEGORIES)[number];
export type Words = Partial<Record<WordCategory, string>>;
/** Şarkıyı Bil: bir oyundaki şarkı sayısı */
export const SONG_COUNT = 3;
/** Şans çarkı: dönmeye başlamadan bekleme ve dönme süresi */
export const WHEEL_DELAY_MS = 1_500;
export const WHEEL_SPIN_MS = 7_000;

/** Bütün oyunlar. Dashboard API'si de bu listeyi kabul eder: yeni oyun sadece buraya eklenir. */
export const GAME_KINDS = ["race", "wheel", "quiz", "closest", "ten", "words", "snake", "cake", "song"] as const;
export type GameKind = (typeof GAME_KINDS)[number];
/** Telefonun içinde dönen oyunlar: herkes kendi başına oynar, sonunu bir kere gönderir */
export const isSoloGame = (kind?: GameKind): kind is "snake" | "cake" => kind === "snake" || kind === "cake";

export type GamePlayer = { id: string; name: string; color: string };

export type RaceProgress = { id: string; taps: number; finishedAt: string | null };

export type GameRound = {
    prize?: PrizeSpin;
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
    /** Soru maçı: 1, 3, 5 ya da 10 soru; doğru cevap 1 puan */
    quiz?: Match;
    wheel?: { order: string[]; winnerIndex: number; turns: number };
    /** Kim daha yakın maçı: her soruda en yakın üç tahmin 3, 2, 1 puan */
    closest?: Match;
    words?: WordsRound;
    /** Tam 10 saniye: guess = basılan an (ms, başlangıçtan), diff = 10 sn'ye uzaklık */
    ten?: {
        answered: number;
        /** Sadece bitince: 10 saniyeye yakınlığa göre herkes, en uçuk */
        top?: GuessResult[];
        worst?: GuessResult;
    };
    /** Yılan: yananlar, puana göre sıralı (oyun sürerken de gelir) */
    snake?: { board: SnakeResult[] };
    /** Pasta Kulesi: kulesi devrilenler, kat sayısına göre sıralı (oyun sürerken de gelir) */
    cake?: { board: CakeResult[] };
    song?: SongRound;
};

/** ms: kaç saniye hayatta kaldı, end: neden bitti */
export type SnakeResult = { id: string; points: number; ms: number; end: SnakeEnd };
/** slip: katların toplam kayması (mm), eşit katta az olan önde */
export type CakeResult = { id: string; floors: number; slip: number; end: CakeEnd };

/** Şarkıyı Bil: points bilinen şarkı, ms bildiklerinde geçen toplam süre (eşit puanda az olan önde) */
export type SongResult = { id: string; points: number; ms: number };
export type SongStep = {
    startsAt: string;
    /** Grup şarkıyı bitirdi. O ana kadar adı telefonlara gitmez, sadece dashboard görür. */
    endedAt: string | null;
    name?: string;
    artists?: string;
    cover?: string | null;
    /** Bilenler, ilk bilen başta */
    known: { id: string; ms: number }[];
};
export type SongRound = {
    total: number;
    /** Şimdiye kadar başlatılan şarkılar */
    steps: SongStep[];
    board: SongResult[];
    /** Kazananın çalınmasını istediği şarkı (steps'teki sırası) */
    pick?: number;
};

/** İsim Şehir. Yazılanlar ve puanlar sadece tur bitince herkese gider. */
export type WordsRound = {
    letter: string;
    /** Yazma bu anda biter; sonra grup cevaplara bakar, sonuç dashboard'daki düğmeyle açıklanır */
    closesAt: string;
    answered: number;
    board?: Standing[];
    /** Oyuncu → kutu → yazılan ve puanı (küfürlü cevap boş gelir) */
    answers?: Record<string, Partial<Record<WordCategory, { text: string; points: number }>>>;
    /** Kabul edilmeyen cevaplar (eğlencesine) */
    rejected?: string[];
    /** Sadece dashboard: bütün farklı cevaplar, sorulacaklar başta */
    review?: WordReview[];
};
export type WordReview = {
    category: WordCategory;
    /** Kararı gönderirken kullanılan anahtar */
    word: string;
    text: string;
    count: number;
    /** Grubun karar vermesi bekleniyor; dokunulmazsa ok geçerli */
    ask: boolean;
    ok: boolean;
    /** Kesin yanlış: değiştirilemez */
    fixed?: boolean;
    why: string;
};

/** Bir tahmin: fark doğru sayıya uzaklık, ms başlangıçtan beri geçen süre */
export type GuessResult = { id: string; guess: number; diff: number; ms: number };

/** Maçın bir sorusu. Soru açılmadan gelmez; cevap, sorunun süresi bitince gelir. */
export type MatchStep = {
    winners?: number[];
    question: string;
    /** Soru: şıklar */
    options?: string[];
    /** Kim daha yakın: birim ("ay", "metre"...) */
    unit?: string;
    answered: number;
    /** Soru: doğru şıkkın sırası; kim daha yakın: doğru sayı */
    answer?: number;
    /** Soru: şık başına cevap sayısı */
    counts?: number[];
    /** Soru: en hızlı doğrular; kim daha yakın: en yakın üç (puan alanlar) */
    top?: GuessResult[];
    /** Cevapla birlikte şıkların altında görünen not (Instagram: takipçi sayısı) */
    notes?: string[];
};

/** Sıralama: puan, eşitlikte averaj (puan getiren cevaplarda kalan sürelerin toplamı, ms) */
export type Standing = { id: string; points: number; spare: number; answered: number };

export type Match = {
    majority?: boolean;
    /** Matematik: işlemler büyük yazılır */
    math?: boolean;
    /** Toplam soru sayısı ve soru başına süre */
    total: number;
    answerMs: number;
    /** Şimdiye kadar açılan sorular */
    steps: MatchStep[];
    /** Süresi biten sorulara göre sıralama */
    board: Standing[];
};

/** Maçta i. sorunun açıldığı an (ms) */
export const stepOpens = (startsAt: number, i: number, answerMs: number) =>
    startsAt + i * (answerMs + STEP_REVEAL_MS);
/** Maçta i. sorunun kapandığı an (ms) */
export const stepCloses = (startsAt: number, i: number, answerMs: number) =>
    stepOpens(startsAt, i, answerMs) + answerMs;

/** Maçın şu anki sorusu ve evresi */
export function matchPhase(
    now: number,
    startsAt: number,
    answerMs: number,
    total: number
): { index: number; phase: "countdown" | "open" | "reveal" } {
    if (now < startsAt) return { index: 0, phase: "countdown" };
    const i = Math.min(total - 1, Math.floor((now - startsAt) / (answerMs + STEP_REVEAL_MS)));
    return { index: i, phase: now < stepCloses(startsAt, i, answerMs) ? "open" : "reveal" };
}

/** Sıralama: önce puan, eşitlikte averaj (kalan süre toplamı) */
export const byStanding = (a: Standing, b: Standing) => b.points - a.points || b.spare - a.spare;

export type GameState = {
    now: number;
    /** Ödül çarkı açık mı (kapalıyken telefonlar kazanandan sonra çark beklemez) */
    prizeOn?: boolean;
    session: { id: string; players: GamePlayer[]; count?: number; selfId?: string } | null;
    round: GameRound | null;
};

/**
 * Yavaş internette ya da önbellekten geç gelen eski cevap yenisinin üstüne yazmasın (açık oyun
 * ekrandan kapanırdı): sunucu saati daha eski olan cevap atlanır. Fark 1 dakikadan büyükse saat
 * düzeltilmiş demektir, yeni cevap alınır.
 */
export function newerState<T extends { now: number }>(current: T | null, next: T): T {
    const behind = current ? current.now - next.now : 0;
    return current && behind > 0 && behind < 60_000 ? current : next;
}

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

/** Koşu başladıktan elapsedMs sonra en fazla kaç kaydırma sayılır */
export function tapCap(elapsedMs: number, goal: number): number {
    return Math.min(goal, Math.max(0, Math.ceil((elapsedMs / 1000) * RACE_MAX_TPS) + 3));
}

/** Yarış sıralaması: önce bitirenler (bitiş anına göre), sonra en çok dokunan */
export function rankRace(progress: RaceProgress[]): RaceProgress[] {
    return [...progress].sort((a, b) => {
        if (a.finishedAt && b.finishedAt) return a.finishedAt.localeCompare(b.finishedAt) || a.id.localeCompare(b.id);
        if (a.finishedAt) return -1;
        if (b.finishedAt) return 1;
        return b.taps - a.taps || a.id.localeCompare(b.id);
    });
}
