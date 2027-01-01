export type SongStat = {
    id: string;
    name: string;
    artists: string;
    cover: string | null;
    requests: number;
    nights: number;
    approved: number;
    rejected: number;
    plays: number;
    likes: number;
    dislikes: number;
    firstRequested: string | null;
    lastRequested: string | null;
    lastPlayed: string | null;
};

/** Oynanmış bir oyun (kazananı belli ya da en az bir kişinin oynadığı) */
export type GameStat = {
    id: string;
    /** "race", "quiz"… Instagram, çoğunluk ve matematik ayrı: "insta", "majority", "math" */
    kind: string;
    at: string;
    /** Gerçekten oynayan telefon sayısı */
    players: number;
    winner: string | null;
    /** Kazananın çarktan çıkan ödülü */
    prize: string | null;
    /** Kazananın derecesi ("9,71 sn"), sadece at yarışı ve Tam 10 saniye */
    result: string | null;
};

export type GameStats = {
    /** Oyuna katılan farklı telefon */
    people: number;
    /** Bir oturumda en fazla katılan */
    peak: number;
    /** Oyun başına ortalama oynayan */
    average: number | null;
    /** Farklı kazanan */
    winners: number;
    prizes: number;
    byKind: { kind: string; games: number; average: number; max: number }[];
    /** En çok kazananlar (telefona göre, son kullandığı isimle) */
    champions: { name: string; wins: number; games: number }[];
    /** Yeniden eskiye */
    games: GameStat[];
};

export type Stats = {
    totalRequests: number;
    requestedSongs: number;
    people: number;
    approvalRate: number | null;
    plays: number;
    likes: number;
    dislikes: number;
    medianWaitMin: number | null;
    avgRating: number | null;
    comments: number;
    /** Europe/Istanbul saatine göre 0–23 */
    hours: number[];
    songs: SongStat[];
    /** Oyun tabloları kurulmadıysa null */
    games: GameStats | null;
};

export type NightSummary = {
    archivedAt: string;
    startedAt: string;
    requests: number;
    played: number;
    rejected: number;
    /** O gece oynanan oyun ve oyuna katılan farklı telefon */
    games: number;
    gamePeople: number;
    songs: { id: string; name: string; artists: string; count: number; status: string }[];
};

export type StatsResponse = {
    since: string | null;
    /** Gece bittiyse bitiş anı ("Son gece"), açıksa null */
    until: string | null;
    nightOpen: boolean;
    night: Stats;
    total: Stats;
    nights: NightSummary[];
};
