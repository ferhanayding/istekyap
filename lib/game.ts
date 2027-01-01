import { recordItems, weights, SPIN_MS, type PrizeRecord } from "@/lib/prizes";
import { MAJORITY } from "@/lib/game-majority";
import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { notifyLive } from "@/lib/live-server";
import { sharedRead } from "@/lib/shared-read";
import { isBlockedComment } from "@/lib/blocklist";
import { hasLink } from "@/lib/visitor-types";
import { QUESTIONS } from "@/lib/game-questions";
import { GUESSES } from "@/lib/game-guesses";
import { instaQuestions, type InstaCategory } from "@/lib/game-insta";
import { WORD_LETTERS, judge, needsLookup, wordKey, type Verdict, type WordRow } from "@/lib/game-words";
import { lookupTdk } from "@/lib/tdk";
import { SHOW_BAND, hasBandName } from "@/lib/brand";
import { answerSlots, placeAnswer, shuffle } from "@/lib/answer-slots";
import { mathQuestions } from "@/lib/game-math";
import { isSongGuess } from "@/lib/song-guess";
import { songTitle } from "@/lib/song-title";
import { CAKE_COUNTDOWN_MS, CAKE_END, CAKE_MAX_MS, floorsOf, replayCake, type CakeEnd } from "@/lib/cake";
import { SNAKE_COUNTDOWN_MS, SNAKE_END, SNAKE_MAX_MS, replaySnake, snakeSeed, type SnakeEnd } from "@/lib/snake";
import {
    COUNTDOWN_MS,
    SWIPE_GRACE_MS,
    ANSWER_GRACE_MS,
    RESULT_BUFFER_MS,
    GAME_MAX_PLAYERS,
    GUESS_ANSWER_MS,
    TEN_MAX_MS,
    TEN_TARGET_MS,
    WORDS_POINTS,
    WORDS_WRITE_MS,
    WORD_CATEGORIES,
    WORD_MAX,
    NAME_MAX,
    NAME_MIN,
    GUESS_POINTS,
    QUIZ_ANSWER_MS,
    byStanding,
    stepCloses,
    stepOpens,
    type Match,
    type MatchStep,
    type Standing,
    RACE_AFTER_FIRST_MS,
    RACE_GOAL,
    RACE_MAX_MS,
    ROUND_RESULT_MS,
    SONG_COUNT,
    WHEEL_DELAY_MS,
    WHEEL_SPIN_MS,
    cleanName,
    randomName,
    rankRace,
    tapCap,
    type GameKind,
    type GamePlayer,
    type GameRound,
    type GameState,
    type GuessResult,
    type MyPlayer,
    type SnakeResult,
    type CakeResult,
    type SongResult,
    type SongRound,
    isSoloGame,
    type WordCategory,
    type WordReview,
    type Words,
    type WordsRound,
} from "@/lib/game-types";

// Bar oyunları (supabase/oyunlar.sql). Akış: dashboard "Oyunu aç" → ziyaretçiler bir
// isimle katılır → dashboard challenge başlatır (yarış / çark / soru / kim daha yakın, en fazla 30 sn) → kazanan
// herkesin ekranında ve dashboard'da. Yarışta dokunuşlar saniyede bir toplu gelir.

// Ziyaretçiye ya da dashboard'a gösterilen hata (ziyaretçi metinleri lib/i18n-dict.ts'te çevrilir)
export class GameError extends Error {}

// Koyu zeminde ayrışan renkler. Yeşil yok: ekranda yeşil, telefonun sahibi demek (game/shared.tsx)
const COLORS = [
    "#f27a64", "#f5c542", "#6aa8ff", "#c38cff", "#ff8fc7", "#ffa94d", "#7fd3ff", "#ff5d73",
    "#c9a27a", "#e6e6e6",
];

type SessionRow = { id: string; status: string; created_at: string };
type PlayerRow = { device_id: string; player_id: string; name: string; color: string };
// Maçın bir sorusu: q listedeki sırası; soru: şıklar ve doğru şık, kim daha yakın: sayı ve birim
// q: listedeki sıra (Instagram sorularında -1, matematikte -2: her seferinde yeniden üretilir); notes: cevapla görünen not
type StepData = {
    q: number;
    question: string;
    options?: string[];
    answer?: number;
    value?: number;
    unit?: string;
    notes?: string[];
};
/** Şarkıyı Bil'de sorulan şarkı. rivals: listede adı benzeyenler (lib/song-guess.ts) */
export type SongPick = { id: string; name: string; artists: string; cover: string | null; rivals: string[] };
type SongData = SongPick & { startsAt: string; endedAt: string | null };
type RoundData = {
    /** Şarkıyı Bil: başlatılan şarkılar ve kazananın istediği */
    songs?: SongData[];
    pick?: number;
    majority?: boolean;
    math?: boolean;
    goal?: number;
    /** Soru ve kim daha yakın maçı */
    steps?: StepData[];
    answerMs?: number;
    /** Tam 10 saniye: hedef (ms) */
    value?: number;
    order?: string[];
    winnerIndex?: number;
    turns?: number;
    /** İsim Şehir: harf ve tur bitince kesinleşen kararlar ("isim:ayse" → kabul mü) */
    letter?: string;
    verdicts?: Record<string, boolean>;
};
type RoundRow = {
    prize?: PrizeRecord | null;
    id: string;
    session_id: string;
    kind: GameKind;
    status: "running" | "finished" | "cancelled";
    data: RoundData;
    starts_at: string;
    ends_at: string;
    finished_at: string | null;
    winner_player_id: string | null;
};
type EntryRow = {
    player_id: string;
    score: number;
    choice: number | null;
    guess?: number | null;
    /** Maçta kaçıncı soru */
    step?: number | null;
    answered_at: string | null;
    finished_at: string | null;
    /** İsim Şehir: yazılanlar */
    words?: Words | null;
};

const ms = (iso: string) => Date.parse(iso);
const shortId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 10);
const db = supabaseAdmin;

// Oyun saati: bütün zamanlar veritabanının saatine göre. Turu açan ve bitiren sunucu farklı
// olabilir (canlı site + bilgisayarda çalışan yerel sunucu); saati birkaç dakika kaymış bir
// makine kendi saatine bakarsa turu başlar başlamaz "süresi doldu" diye bitirirdi. Fark her
// sunucuda 5 dk'da bir ölçülür (supabase/oyunlar.sql → game_now). Fonksiyon henüz yoksa
// Supabase cevabının Date başlığından (saniye hassasiyetinde) ölçülür.
const CLOCK_TTL_MS = 5 * 60_000;
let clock = { offset: 0, at: 0 };
let syncing: Promise<void> | null = null;

// Veritabanı saati (ms) ve ölçümün ortası; okunamazsa null
async function readDbClock(): Promise<{ dbNow: number; mid: number } | null> {
    const t0 = Date.now();
    const { data, error } = await db.rpc("game_now");
    const t1 = Date.now();
    const dbNow = typeof data === "string" ? Date.parse(data) : NaN;
    if (!error && Number.isFinite(dbNow)) return { dbNow, mid: (t0 + t1) / 2 };

    const t2 = Date.now();
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/`, {
        method: "HEAD",
        signal: AbortSignal.timeout(2_000),
        headers: { apikey: process.env.SUPABASE_SECRET_KEY ?? "" },
        cache: "no-store",
    });
    const t3 = Date.now();
    const header = Date.parse(res.headers.get("date") ?? "");
    // Başlık saniyeyi aşağı yuvarlar: ortalama yarım saniye geride
    return Number.isFinite(header) ? { dbNow: header + 500, mid: (t2 + t3) / 2 } : null;
}

async function syncClock() {
    const read = await readDbClock().catch(() => null);
    if (!read) {
        if (clock.at === 0) console.warn("Veritabanı saati okunamadı, sunucu saati kullanılıyor.");
        // Bilinen farkı koru (oyunun ortasında saat zıplamasın), 30 sn sonra yeniden dene
        clock = { offset: clock.offset, at: Date.now() - CLOCK_TTL_MS + 30_000 };
        return;
    }
    const offset = read.dbNow - read.mid;
    if (Math.abs(offset) > 2000) console.warn(`Sunucu saati veritabanından ${Math.round(offset / 1000)} sn farklı, düzeltiliyor.`);
    clock = { offset, at: Date.now() };
}

/** Veritabanı saatiyle şimdiki an (ms) */
export async function gameNow(): Promise<number> {
    if (Date.now() - clock.at > CLOCK_TTL_MS) {
        syncing ??= syncClock()
            .catch((e) => console.error(e))
            .finally(() => {
                syncing = null;
            });
        await syncing;
    }
    return Date.now() + clock.offset;
}

export const isGameTableMissing = (e: unknown) => {
    const code = (e as { code?: string } | null)?.code;
    return code === "PGRST205" || code === "42P01";
};

// Açık oturum ve son challenge, bellekte 1 sn: yarışta saniyede onlarca paket gelir.
// Aynı anda soran herkes tek okumayı paylaşır (lib/shared-read).
const rowsRead = sharedRead(readRows, { ttl: 1000, staleMs: 20_000 });
// Herkese giden oyun hâli: oturum, tur, oyuncular, cevaplar
const gameRead = sharedRead(readGame, { ttl: 1000, staleMs: 20_000 });

// Ödül çarkı anahtarı nadiren değişir: her okumada ayrı istek harcanmaz
const prizeRead = sharedRead(readPrizeOn, { ttl: 5_000, staleMs: 60_000 });

export function clearGameCache(prizeSwitch = false) {
    rowsRead.clear();
    gameRead.clear();
    if (prizeSwitch) prizeRead.clear();
}

async function readPrizeOn(): Promise<boolean> {
    const { data, error } = await db.from("app_state").select("prize_on").eq("id", 1).maybeSingle();
    // 42703: oduller.sql çalıştırılmadıysa sütun yok, çark eskisi gibi açık sayılır
    if (error && error.code !== "42703") throw error;
    return (data as { prize_on?: boolean } | null)?.prize_on !== false;
}

async function rows(fresh = false) {
    return (await rowsRead.get(fresh ? { since: Date.now(), strict: true } : {})).value;
}

const SONG_RESULT_MS = 10 * 60_000;

async function readRows() {
    // Oturum ve son turu tek istekte gelir
    const s = await db
        .from("game_sessions")
        .select("id, status, created_at, game_rounds(*)")
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(1)
        .order("created_at", { referencedTable: "game_rounds", ascending: false })
        .limit(1, { referencedTable: "game_rounds" })
        .maybeSingle();
    if (s.error && !isGameTableMissing(s.error)) throw s.error;
    const row = s.data as (SessionRow & { game_rounds: RoundRow[] }) | null;
    const session: SessionRow | null = row && { id: row.id, status: row.status, created_at: row.created_at };

    let round: RoundRow | null = null;
    let prizeOn = true;
    if (row) {
        prizeOn = await prizeRead.get().then((p) => p.value, () => true);
        // Son tur kaldırıldığında daha eski kazananı ve ödülü yeniden gösterme.
        const last = row.game_rounds[0] ?? null;
        round = last?.status === "cancelled" ? null : last;
        // Çoktan biten challenge'ın sonucu artık gösterilmez. Kazananın istediği şarkı dashboard'da
        // daha uzun durur: grup onu çalana kadar kaybolmasın
        if (
            round?.status === "finished" &&
            round.finished_at &&
            (await gameNow()) - Math.max(ms(round.finished_at), round.prize?.start ?? 0) >
                (round.kind === "song" ? SONG_RESULT_MS : ROUND_RESULT_MS)
        ) {
            round = null;
        }
    }
    return { session, round, prizeOn };
}

// Yalnız aynı anda bekleyen sorguları paylaş. Bir yazma sonrası eski listeyi kullanma.
const pendingRosters = new Map<string, Promise<PlayerRow[]>>();
function roster(sessionId: string) {
    const pending = pendingRosters.get(sessionId);
    if (pending) return pending;
    const read = playersOf(sessionId).finally(() => {
        if (pendingRosters.get(sessionId) === read) pendingRosters.delete(sessionId);
    });
    pendingRosters.set(sessionId, read);
    return read;
}

// Oyuncu kimliği oturum boyunca sabit. Yanıt başına tüm listeyi indirmemek
// için yalnız son oturumun doğrulanmış üyelerini kısa süre hatırla.
let members: { sessionId: string; at: number; ids: Map<string, string> } | undefined;

async function playersOf(sessionId: string): Promise<PlayerRow[]> {
    const { data, error } = await db
        .from("game_players")
        .select("device_id, player_id, name, color")
        .eq("session_id", sessionId)
        .order("joined_at", { ascending: true })
        .limit(GAME_MAX_PLAYERS + 10);
    if (error) throw error;
    const players = (data ?? []) as PlayerRow[];
    members = { sessionId, at: Date.now(), ids: new Map(players.map(p => [p.device_id, p.player_id])) };
    return players;
}

// guess ve step sütunları sadece gereken oyunda okunur: SQL yeniden çalıştırılmadıysa diğer
// oyunlar bozulmasın. Maçta oyuncu başına soru sayısı kadar satır olur.
async function entriesOf(roundId: string, kind?: GameKind): Promise<EntryRow[]> {
    const cols = "player_id, score, choice, answered_at, finished_at";
    const extra = kind === "quiz" ? ", step" : kind === "closest" || kind === "song" ? ", guess, step" : kind === "ten" || isSoloGame(kind) ? ", guess" : kind === "words" ? ", words" : "";
    // Uzun maçları sunucunun sayfa sınırına takılmadan oku.
    const entries: EntryRow[] = [];
    const stepped = isMatch(kind) || kind === "song";
    const page = stepped ? 900 : GAME_MAX_PLAYERS + 10;
    for (;;) {
        let query = db.from("game_entries").select(cols + extra).eq("round_id", roundId);
        if (stepped) query = query.order("step");
        const { data, error } = await query.order("player_id").range(entries.length, entries.length + page - 1);
        if (error) throw error;
        entries.push(...((data ?? []) as unknown as EntryRow[]));
        if (!data || data.length < page) return entries;
    }
}

const isMatch = (kind?: GameKind): kind is "quiz" | "closest" => kind === "quiz" || kind === "closest";
const answerMsOf = (row: RoundRow) => row.data.answerMs ?? (row.kind === "quiz" ? QUIZ_ANSWER_MS : GUESS_ANSWER_MS);

// Kim daha yakın ve tam 10 saniye: hedefe uzaklığa göre sıralı tahminler (eşitlikte önce gönderen).
// start: ms'nin ölçüldüğü an (maçta sorunun açılışı)
function rankGuesses(value: number, start: number, entries: EntryRow[]): GuessResult[] {
    return entries
        .filter((e) => typeof e.guess === "number" && e.answered_at)
        .map((e) => ({
            id: e.player_id,
            guess: e.guess!,
            diff: Math.abs(e.guess! - value),
            ms: Math.max(0, ms(e.answered_at!) - start),
        }))
        .sort((a, b) => a.diff - b.diff || a.ms - b.ms);
}

// Yılan: score puan, guess yandığı an (ms), choice neden bittiği. Önce puan, eşitlikte daha uzun
// hayatta kalan. Hiç tuşa basmayan sıralamaya girmez.
function snakeBoard(entries: EntryRow[]): SnakeResult[] {
    return entries
        .filter((e) => e.answered_at && e.choice !== SNAKE_END.dokunmadi)
        .sort(
            (a, b) =>
                b.score - a.score || (b.guess ?? 0) - (a.guess ?? 0) || ms(a.answered_at!) - ms(b.answered_at!)
        )
        .map((e) => ({ id: e.player_id, points: e.score, ms: e.guess ?? 0, end: (e.choice ?? 0) as SnakeEnd }));
}

// Pasta Kulesi: score kat sayısı, guess toplam kayma (mm), choice neden bittiği. Önce kat, eşitlikte
// daha düzgün dizen. Hiç bırakmayan sıralamaya girmez.
function cakeBoard(entries: EntryRow[]): CakeResult[] {
    return entries
        .filter((e) => e.answered_at && e.choice !== CAKE_END.dokunmadi)
        .sort(
            (a, b) =>
                b.score - a.score || (a.guess ?? 0) - (b.guess ?? 0) || ms(a.answered_at!) - ms(b.answered_at!)
        )
        .map((e) => ({ id: e.player_id, floors: e.score, slip: e.guess ?? 0, end: (e.choice ?? 0) as CakeEnd }));
}

// Şarkıyı Bil: sadece bilenlerin satırı var (step şarkının sırası, guess kaç ms'de bildiği).
// Önce bilinen şarkı sayısı, eşitlikte bildiklerinde geçen toplam süre.
function songBoard(entries: EntryRow[]): SongResult[] {
    const board = new Map<string, SongResult>();
    for (const e of entries) {
        const s = board.get(e.player_id) ?? { id: e.player_id, points: 0, ms: 0 };
        s.points += 1;
        s.ms += e.guess ?? 0;
        board.set(e.player_id, s);
    }
    return [...board.values()].sort((a, b) => b.points - a.points || a.ms - b.ms);
}

// Beraberlikte en çok oy alan tüm şıklar puan getirir. Boş turda kazanan yok.
function majorityResult(entries: EntryRow[]) {
    const counts = [0, 0, 0, 0];
    for (const e of entries) if (e.choice != null) counts[e.choice]++;
    const max = Math.max(...counts);
    return { counts, winners: counts.flatMap((n, i) => n && n === max ? [i] : []) };
}

// Maç sıralaması: süresi biten sorulardaki cevaplar. Soru: doğru cevap 1 puan; kim daha yakın:
// en yakın üç tahmin 3, 2, 1 puan. Eşitlikte averaj: puan getiren cevaplarda kalan sürelerin toplamı.
// closed: kaç soru kapandı (baştan itibaren)
function matchBoard(row: RoundRow, entries: EntryRow[], closed: number): Standing[] {
    const steps = row.data.steps ?? [];
    const start = ms(row.starts_at);
    const answerMs = answerMsOf(row);
    const board = new Map<string, Standing>();
    const add = (id: string, points: number, spare: number) => {
        const s = board.get(id) ?? { id, points: 0, spare: 0, answered: 0 };
        s.points += points;
        if (points > 0) s.spare += spare;
        s.answered += 1;
        board.set(id, s);
    };
    for (let i = 0; i < Math.min(closed, steps.length); i++) {
        const closes = stepCloses(start, i, answerMs);
        const mine = entries.filter((e) => e.step === i && e.answered_at);
        const spare = (e: EntryRow) => Math.max(0, closes - ms(e.answered_at!));
        if (row.kind === "quiz") {
            const winners = row.data.majority ? majorityResult(mine).winners : [steps[i].answer];
            for (const e of mine) add(e.player_id, winners.includes(e.choice ?? -1) ? 1 : 0, spare(e));
        } else {
            const ranked = rankGuesses(steps[i].value ?? 0, stepOpens(start, i, answerMs), mine);
            const points = new Map(ranked.map((g, r) => [g.id, GUESS_POINTS[r] ?? 0]));
            for (const e of mine) add(e.player_id, points.get(e.player_id) ?? 0, spare(e));
        }
    }
    return [...board.values()].sort(byStanding);
}

// Kazanan: yarışta ilk bitiren (kimse bitiremediyse en çok koşan), maçta en çok puan (eşitlikte
// averaj), tam 10 saniyede 10'a en yakın, yılanda en çok puan, pastada en çok kat, çarkta baştan çekilen
function pickWinner(round: RoundRow, entries: EntryRow[]): string | null {
    const d = round.data;
    if (round.kind === "wheel") return d.order?.[d.winnerIndex ?? -1] ?? null;
    if (round.kind === "race") {
        const best = rankRace(
            entries.map((e) => ({ id: e.player_id, taps: e.score, finishedAt: e.finished_at }))
        )[0];
        return best && best.taps > 0 ? best.id : null;
    }
    if (round.kind === "ten") return rankGuesses(d.value ?? 0, ms(round.starts_at), entries)[0]?.id ?? null;
    if (round.kind === "song") return songBoard(entries)[0]?.id ?? null;
    if (round.kind === "cake") {
        const top = cakeBoard(entries)[0];
        return top && top.floors > 0 ? top.id : null;
    }
    const best = round.kind === "snake" ? snakeBoard(entries)[0] : matchBoard(round, entries, d.steps?.length ?? 0)[0];
    return best && best.points > 0 ? best.id : null;
}

// Süresi dolan challenge'ı bitirir; durumu çeviren tek istek canlı sinyali gönderir.
// announce: süreyi bekleme (İsim Şehir'in sonucu açıklandı, Şarkıyı Bil'in son şarkısı bitti; yılanda,
// pastada herkes bitirdi)
async function settle(round: RoundRow, announce = false): Promise<RoundRow | null> {
    if (round.status !== "running") return round;
    // İsim Şehir ve Şarkıyı Bil kendiliğinden bitmez, grubun düğmesini bekler
    if ((round.kind === "words" || round.kind === "song") && !announce) return round;
    const now = await gameNow();
    const grace = round.kind === "race" || isSoloGame(round.kind) ? SWIPE_GRACE_MS
        : round.kind === "wheel" ? 0 : ANSWER_GRACE_MS;
    if (!announce && now <= ms(round.ends_at) + grace + (grace ? RESULT_BUFFER_MS : 0)) return round;
    const entries = round.kind === "wheel" ? [] : await entriesOf(round.id, round.kind);
    let winner: string | null;
    let data: RoundData | undefined;
    if (round.kind === "words") {
        // Kararlar burada donar: sonradan gelen sözlük cevabı kazananı değiştirmesin
        const judged = judgeAll(round, entries, await wordRows(entries));
        data = { ...round.data, verdicts: Object.fromEntries([...judged].map(([k, v]) => [k, v.ok])) };
        const best = wordsBoard({ ...round, data }, entries).board[0];
        winner = best && best.points > 0 ? best.id : null;
    } else winner = pickWinner(round, entries);
    const finishedAt = new Date(now).toISOString();
    const { data: saved, error } = await db
        .from("game_rounds")
        .update({ status: "finished", finished_at: finishedAt, winner_player_id: winner, ...(data ? { data } : {}) })
        .eq("id", round.id)
        .eq("status", "running")
        .select("*")
        .maybeSingle();
    if (error) throw error;
    clearGameCache();
    if (saved) {
        notifyLive("game");
        return saved as RoundRow;
    }
    // Başka bir sunucu önce bitirdiyse aynı sonucu göster.
    const latest = await db.from("game_rounds").select("*").eq("id", round.id).maybeSingle();
    if (latest.error) throw latest.error;
    if (!latest.data || latest.data.status === "cancelled") return null;
    return latest.data as RoundRow;
}

// Maçın sorunun açılmasından en fazla bu kadar önce telefona gider (telefon açılış anına kadar
// gizler): soru herkeste tam zamanında belirsin
const STEP_LEAD_MS = 4_000;

// Maç: açılan sorular (gelecekteki sorular gitmez), süresi biten sorunun cevabı ve sıralama.
// reveal: dashboard açık sorunun cevabını da görür.
function toMatch(row: RoundRow, entries: EntryRow[], now: number, reveal: boolean): Match {
    const steps = row.data.steps ?? [];
    const start = ms(row.starts_at);
    const answerMs = answerMsOf(row);
    const finished = row.status === "finished";
    const closed = finished
        ? steps.length
        : steps.filter((_, i) => now > stepCloses(start, i, answerMs) + ANSWER_GRACE_MS + RESULT_BUFFER_MS).length;
    const out: MatchStep[] = [];
    for (let i = 0; i < steps.length; i++) {
        if (!finished && !reveal && now < stepOpens(start, i, answerMs) - STEP_LEAD_MS) break;
        const sd = steps[i];
        const mine = entries.filter((e) => e.step === i && e.answered_at);
        const step: MatchStep = { question: sd.question, answered: mine.length };
        if (row.kind === "quiz") step.options = sd.options ?? [];
        else step.unit = sd.unit ?? "";
        if (row.data.majority) {
            if (i < closed) Object.assign(step, majorityResult(mine));
        } else if (i < closed || reveal) {
            step.answer = row.kind === "quiz" ? sd.answer : sd.value;
            if (sd.notes) step.notes = sd.notes;
            const opens = stepOpens(start, i, answerMs);
            if (row.kind === "quiz") {
                step.counts = (sd.options ?? []).map((_, k) => mine.filter((e) => e.choice === k).length);
                step.top = mine
                    .filter((e) => e.choice === sd.answer)
                    .map((e) => ({ id: e.player_id, guess: 0, diff: 0, ms: Math.max(0, ms(e.answered_at!) - opens) }))
                    .sort((a, b) => a.ms - b.ms)
                    .slice(0, 3);
            } else {
                step.top = rankGuesses(sd.value ?? 0, opens, mine).slice(0, GUESS_POINTS.length);
            }
        }
        out.push(step);
    }
    return {
        majority: row.data.majority, math: row.data.math, total: steps.length, answerMs, steps: out,
        board: matchBoard(row, entries, reveal && !row.data.majority ? steps.length : closed),
    };
}

// ---- İsim Şehir ----
// ends_at yazmanın sonu. Tur o anda bitmez: grup cevaplara bakar,
// sonuç sadece dashboard'daki "Sonucu açıkla" ile çıkar.
const closesOf = (row: RoundRow) => ms(row.ends_at);
// Süre bitince telefonlar yazılanı kendiliğinden gönderir: hepsi aynı anda gelir, yavaş internete pay
const WORDS_GRACE_MS = 4_000;
const verdictKey = (c: WordCategory, text: string) => `${c}:${wordKey(text)}`;

async function wordRows(entries: EntryRow[]): Promise<WordRow[]> {
    const keys = [
        ...new Set(entries.flatMap((e) => WORD_CATEGORIES.map((c) => wordKey(e.words?.[c] ?? "")).filter(Boolean))),
    ];
    // Adres çok uzamasın diye parça parça
    const parts: string[][] = [];
    for (let i = 0; i < keys.length; i += 100) parts.push(keys.slice(i, i + 100));
    const found = await Promise.all(
        parts.map(async (part) => {
            const { data, error } = await db
                .from("game_words")
                .select("category, word, ok, source, found")
                .in("word", part);
            if (error) throw error;
            return (data ?? []) as WordRow[];
        })
    );
    return found.flat();
}

// Turdaki bütün farklı cevapların kararı
function judgeAll(row: RoundRow, entries: EntryRow[], known: WordRow[]): Map<string, Verdict> {
    const byKey = new Map(known.map((w) => [`${w.category}:${w.word}`, w]));
    const out = new Map<string, Verdict>();
    for (const e of entries) {
        for (const c of WORD_CATEGORIES) {
            const text = e.words?.[c];
            if (!text) continue;
            const key = verdictKey(c, text);
            if (!out.has(key)) out.set(key, judge(c, text, row.data.letter ?? "", byKey.get(key)));
        }
    }
    return out;
}

// Puanlar (kesinleşmiş kararlarla): kabul edilen cevap tekse 10, başkası da yazdıysa 5.
// Eşitlikte önce gönderen.
function wordsBoard(row: RoundRow, entries: EntryRow[]): Required<Pick<WordsRound, "board" | "answers" | "rejected">> {
    const ok = row.data.verdicts ?? {};
    const count = new Map<string, number>();
    const each = (e: EntryRow) =>
        WORD_CATEGORIES.flatMap((c) => {
            const text = e.words?.[c];
            return text ? [{ c, text, key: verdictKey(c, text) }] : [];
        });
    for (const e of entries) for (const x of each(e)) count.set(x.key, (count.get(x.key) ?? 0) + 1);

    const board: Standing[] = [];
    const answers: NonNullable<WordsRound["answers"]> = {};
    const rejected = new Map<string, string>();
    for (const e of entries) {
        if (!e.answered_at) continue;
        const mine: (typeof answers)[string] = {};
        let points = 0;
        for (const { c, text, key } of each(e)) {
            const p = !ok[key] ? 0 : count.get(key) === 1 ? WORDS_POINTS.unique : WORDS_POINTS.shared;
            const rude = isBlockedComment(text) || hasLink(text);
            mine[c] = { text: rude ? "" : text, points: p };
            points += p;
            if (!ok[key] && !rude && wordKey(text)) rejected.set(wordKey(text), text);
        }
        answers[e.player_id] = mine;
        const spare = Math.max(0, ms(row.starts_at) + WORDS_WRITE_MS - ms(e.answered_at));
        board.push({ id: e.player_id, points, spare, answered: Object.keys(mine).length });
    }
    return { board: board.sort(byStanding), answers, rejected: [...rejected.values()].slice(0, 12) };
}

function wordsReview(row: RoundRow, entries: EntryRow[], known: WordRow[]): WordReview[] {
    const verdicts = judgeAll(row, entries, known);
    const list = new Map<string, WordReview>();
    for (const e of entries) {
        for (const c of WORD_CATEGORIES) {
            const text = e.words?.[c];
            if (!text) continue;
            const key = verdictKey(c, text);
            const seen = list.get(key);
            if (seen) seen.count += 1;
            else list.set(key, { category: c, word: wordKey(text), text, count: 1, ...verdicts.get(key)! });
        }
    }
    return [...list.values()].sort((a, b) => Number(b.ask) - Number(a.ask));
}

function toWords(row: RoundRow, entries: EntryRow[], known: WordRow[], reveal: boolean): WordsRound {
    const finished = row.status === "finished";
    return {
        letter: row.data.letter ?? "",
        closesAt: new Date(closesOf(row)).toISOString(),
        answered: entries.filter((e) => e.answered_at).length,
        ...(finished ? wordsBoard(row, entries) : {}),
        ...(reveal && !finished ? { review: wordsReview(row, entries, known) } : {}),
    };
}

// Yazılanları alır (ilk gönderilen geçerli). Dönen kelimeler henüz bilinmiyor: istek cevaplandıktan
// sonra lookupWords ile sözlüğe sorulur.
export async function submitWords(deviceId: string, roundId: string, raw: Words): Promise<Words> {
    const { session, round } = await rows();
    if (!session || !round || round.id !== roundId || round.kind !== "words" || round.status !== "running") {
        throw new GameError("Bu soru bitti.");
    }
    const now = await gameNow();
    if (now < ms(round.starts_at)) throw new GameError("Soru daha başlamadı.");
    if (now > closesOf(round) + WORDS_GRACE_MS) throw new GameError("Bu soru bitti.");

    const words: Words = {};
    for (const c of WORD_CATEGORIES) {
        const text = cleanName(raw[c] ?? "").slice(0, WORD_MAX);
        if (text) words[c] = text;
    }
    const playerId = await joinedPlayer(session.id, deviceId);
    const { error } = await db.from("game_entries").insert({
        round_id: roundId,
        device_id: deviceId,
        player_id: playerId,
        words,
        answered_at: new Date(now).toISOString(),
    });
    if (error?.code === "23505") return {}; // zaten gönderdi
    if (error) throw error;

    const letter = round.data.letter ?? "";
    return Object.fromEntries(Object.entries(words).filter(([c, t]) => needsLookup(c as WordCategory, t, letter)));
}

// Listede olmayan kelimeleri TDK'ya sorar, sonucu saklar. Aynı kelimeyi aynı anda birkaç kişi
// yazdıysa satırı ilk açan sorar. Sözlük cevap vermezse kelime gruba sorulur.
export async function lookupWords(words: Words): Promise<void> {
    await Promise.all(
        Object.entries(words).map(async ([c, text]) => {
            const category = c as WordCategory;
            const word = wordKey(text);
            const claim = await db.from("game_words").insert({ category, word, source: "bekliyor" });
            if (claim.error) {
                if (claim.error.code !== "23505") throw claim.error;
                // Daha önce sorulmuş; sadece yarım kalan ya da hata alan yeniden denenir
                const { data, error } = await db
                    .from("game_words")
                    .update({ source: "bekliyor", updated_at: new Date().toISOString() })
                    .eq("category", category)
                    .eq("word", word)
                    .in("source", ["hata", "bekliyor"])
                    .lt("updated_at", new Date(Date.now() - 20_000).toISOString())
                    .select("word");
                if (error) throw error;
                if (!data?.length) return;
            }
            const r = await lookupTdk(text);
            const right = category === "hayvan" ? r?.animal : r?.plant;
            const other = category === "hayvan" ? r?.plant : r?.animal;
            const { error } = await db
                .from("game_words")
                .update({
                    source: r ? "tdk" : "hata",
                    found: r?.found ?? null,
                    ok: category === "isim" ? null : right ? true : other ? false : null,
                    updated_at: new Date().toISOString(),
                })
                .eq("category", category)
                .eq("word", word)
                // Bu arada grup karar verdiyse onunki kalır
                .eq("source", "bekliyor");
            if (error) throw error;
        })
    );
}

// Dashboard: bir kelimeye olur / olmaz. Karar saklanır, sonraki turlarda da geçerli.
export async function decideWord(category: WordCategory, word: string, ok: boolean): Promise<void> {
    const r = await rows(true);
    if (r.round?.kind !== "words" || r.round.status !== "running") throw new GameError("Tur bitti, karar değişmez.");
    const { error } = await db
        .from("game_words")
        .upsert({ category, word: wordKey(word), ok, source: "grup", updated_at: new Date().toISOString() });
    if (error) throw error;
}

// Dashboard: sonucu açıkla (tur sadece böyle biter)
export async function announceWords(): Promise<void> {
    const r = await rows(true);
    const now = await gameNow();
    if (r.round?.kind !== "words" || r.round.status !== "running") return;
    if (now < closesOf(r.round) + WORDS_GRACE_MS) throw new GameError("Son cevaplar geliyor, birkaç saniye bekle.");
    await settle(r.round, true);
}

// ---- Şarkıyı Bil ----
// Süreyi grup tutar: şarkıyı dashboard'dan seçip başlatır, biri bilince bitirir, sonrakini seçer.
// Üçüncü şarkı bitince kazanan çıkar. ends_at bu oyunda kullanılmaz.
function toSongs(row: RoundRow, entries: EntryRow[], reveal: boolean): SongRound {
    return {
        total: SONG_COUNT,
        steps: (row.data.songs ?? []).map((s, i) => ({
            startsAt: s.startsAt,
            endedAt: s.endedAt,
            // Cevap şarkı bitmeden telefonlara gitmez
            ...(s.endedAt || reveal ? { name: songTitle(s.name), artists: s.artists, cover: s.cover } : {}),
            known: entries
                .filter((e) => e.step === i)
                .map((e) => ({ id: e.player_id, ms: e.guess ?? 0 }))
                .sort((a, b) => a.ms - b.ms),
        })),
        board: songBoard(entries),
        pick: row.data.pick,
    };
}

async function runningSongs(): Promise<{ round: RoundRow; songs: SongData[] }> {
    const { round } = await rows(true);
    if (!round || round.kind !== "song" || round.status !== "running") throw new GameError("Bu oyun bitti.");
    return { round, songs: round.data.songs ?? [] };
}

async function saveSongs(round: RoundRow, data: RoundData): Promise<RoundRow> {
    const { data: saved, error } = await db
        .from("game_rounds")
        .update({ data })
        .eq("id", round.id)
        .eq("status", "running")
        .select("*")
        .maybeSingle();
    if (error) throw error;
    if (!saved) throw new GameError("Bu oyun bitti.");
    clearGameCache();
    notifyLive("game");
    return saved as RoundRow;
}

// Dashboard: sıradaki şarkıyı başlat
export async function nextSong(song: SongPick): Promise<void> {
    const { round, songs } = await runningSongs();
    if (songs.some((s) => !s.endedAt)) throw new GameError("Önce çalan şarkıyı bitir.");
    if (songs.length >= SONG_COUNT) throw new GameError("Şarkılar bitti.");
    if (songs.some((s) => s.id === song.id)) throw new GameError("Bu şarkı bu oyunda soruldu, başka şarkı seç.");
    const startsAt = new Date((await gameNow()) + COUNTDOWN_MS).toISOString();
    await saveSongs(round, { ...round.data, songs: [...songs, { ...song, startsAt, endedAt: null }] });
}

// Dashboard: çalan şarkıyı bitir (cevap herkese görünür). Son şarkıysa kazanan çıkar.
// step: iki kişi aynı anda basarsa sonraki şarkı bitmesin
export async function endSong(step: number): Promise<void> {
    const { round, songs } = await runningSongs();
    if (step !== songs.length - 1) return;
    let current = round;
    if (!songs[step].endedAt) {
        const now = await gameNow();
        if (now < ms(songs[step].startsAt)) throw new GameError("Şarkı daha başlamadı.");
        const endedAt = new Date(now).toISOString();
        current = await saveSongs(round, {
            ...round.data,
            songs: songs.map((s, i) => (i === step ? { ...s, endedAt } : s)),
        });
    }
    if (songs.length < SONG_COUNT) return;
    // Son anda gelen cevapların yazılması bitsin
    await new Promise((r) => setTimeout(r, ANSWER_GRACE_MS + RESULT_BUFFER_MS));
    await settle(current, true);
}

/** Yazılan ad doğruysa kaç ms'de bildiği, yanlışsa null. Yanlış tahmin kaydedilmez, yeniden denenir. */
export async function answerSong(deviceId: string, roundId: string, step: number, text: string): Promise<number | null> {
    const { session, round } = await rows();
    const song = round?.data.songs?.[step];
    if (!session || !round || round.id !== roundId || round.kind !== "song" || round.status !== "running" || !song) {
        throw new GameError("Bu şarkı bitti.");
    }
    const now = await gameNow();
    if (now < ms(song.startsAt)) throw new GameError("Şarkı daha başlamadı.");
    if (song.endedAt && now > ms(song.endedAt) + ANSWER_GRACE_MS) throw new GameError("Bu şarkı bitti.");
    const playerId = await joinedPlayer(session.id, deviceId);
    if (!isSongGuess(text, song)) return null;

    const took = Math.round(now - ms(song.startsAt));
    const { error } = await db.from("game_entries").insert({
        round_id: roundId,
        device_id: deviceId,
        player_id: playerId,
        step,
        score: 1,
        guess: took,
        answered_at: new Date(now).toISOString(),
    });
    // 23505: zaten bilmişti, ilk süresi geçerli
    if (error && error.code !== "23505") throw error;
    return took;
}

// Kazanan: sorulan şarkılardan hangisi çalınsın (sonuç ekrandayken değiştirebilir)
export async function pickSong(deviceId: string, roundId: string, pick: number): Promise<void> {
    const { session, round } = await rows(true);
    if (!session || !round || round.id !== roundId || round.kind !== "song" || round.status !== "finished") {
        throw new GameError("Bu oyun bitti.");
    }
    if ((await joinedPlayer(session.id, deviceId)) !== round.winner_player_id) {
        throw new GameError("Şarkıyı sadece kazanan seçebilir.");
    }
    if (pick < 0 || pick >= (round.data.songs?.length ?? 0)) throw new GameError("Geçersiz istek.");
    const { error } = await db
        .from("game_rounds")
        .update({ data: { ...round.data, pick } })
        .eq("id", round.id)
        .eq("status", "finished");
    if (error) throw error;
    clearGameCache();
    notifyLive("game");
}

function toRound(
    row: RoundRow,
    entries: EntryRow[],
    players: GamePlayer[],
    now: number,
    reveal: boolean,
    known: WordRow[]
): GameRound {
    const byId = new Map(players.map((p) => [p.id, p]));
    const d = row.data;
    const finished = row.status === "finished";
    const round: GameRound = {
        id: row.id,
        kind: row.kind,
        status: finished ? "finished" : "running",
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        finishedAt: row.finished_at,
        winner: row.winner_player_id ? byId.get(row.winner_player_id) ?? null : null,
    };
    if (finished && row.prize?.items) {
        const { index, start } = row.prize;
        const items = recordItems(row.prize);
        round.prize = { index, start, weights: weights(items), items: items.map(({ label, icon }) => ({ label, icon })) };
    }
    if (row.kind === "race") {
        round.race = {
            goal: d.goal ?? RACE_GOAL,
            progress: rankRace(
                entries.map((e) => ({ id: e.player_id, taps: e.score, finishedAt: e.finished_at }))
            ),
        };
    }
    if (isMatch(row.kind)) round[row.kind] = toMatch(row, entries, now, reveal);
    if (row.kind === "words") round.words = toWords(row, entries, known, reveal);
    if (row.kind === "ten") {
        round.ten = { answered: entries.filter((e) => typeof e.guess === "number").length };
        // Kimin kaçta bastığı bitince görünür (dashboard hemen görür)
        if (finished || reveal) {
            const ranked = rankGuesses(d.value ?? 0, ms(row.starts_at), entries);
            round.ten.top = ranked;
            if (ranked.length > 3) round.ten.worst = ranked[ranked.length - 1];
        }
    }
    if (row.kind === "song") round.song = toSongs(row, entries, reveal);
    if (row.kind === "snake") round.snake = { board: snakeBoard(entries) };
    if (row.kind === "cake") round.cake = { board: cakeBoard(entries) };
    if (row.kind === "wheel") {
        round.wheel = { order: d.order ?? [], winnerIndex: d.winnerIndex ?? 0, turns: d.turns ?? 5 };
    }
    return round;
}

// Herkese açık durum (reveal: dashboard için sorunun cevabı da)
async function readGame() {
    const r = await rows(true);
    if (!r.session) return { session: null, round: null, prizeOn: r.prizeOn, players: [], entries: [], now: 0 };
    let round = r.round ? await settle(r.round) : null;
    // Cevaplar okunmadan önceki an: kapanan soruların sonucu bu ana göre hesaplanır, geç gelen
    // cevaplar eksik kalmış bir sıralama gösterilmez
    const now = await gameNow();
    const [players, entries] = await Promise.all([
        playersOf(r.session.id),
        round && round.kind !== "wheel" ? entriesOf(round.id, round.kind) : Promise.resolve([] as EntryRow[]),
    ]);
    // Yılan ve pasta: herkes bitirdiyse 30 saniye beklenmez
    if (round && isSoloGame(round.kind) && round.status === "running" && players.length > 0) {
        const sent = new Set(entries.map((e) => e.player_id));
        if (players.every((p) => sent.has(p.player_id))) round = await settle(round, true);
    }
    return { session: r.session, round, prizeOn: r.prizeOn, players, entries, now };
}

// Aynı okumayı paylaşan oyuncular için puan tablosunu bir kere hesapla.
// Anahtar okumanın kendisi. Yeni cevap geldiğinde eski tablo yeniden kullanılmaz.
// Cihaz kimliği, selfId ve dashboard'a özel doğru cevaplar burada tutulmaz.
const playerViews = new WeakMap<Awaited<ReturnType<typeof readGame>>, {
    pub: GamePlayer[];
    visibleRound: GameRound | null;
}>();

// since: canlı sinyalin sürümü (lib/shared-read). reveal: dashboard, her zaman taze okunur.
export async function getGameState(
    opts: { since?: number; reveal?: boolean; deviceId?: string } = {}
): Promise<GameState & { stale: boolean }> {
    const { value: r, stale } = await gameRead.get(
        opts.reveal ? { since: Date.now(), strict: true } : { since: opts.since }
    );
    if (!r.session) return { now: await gameNow(), session: null, round: null, prizeOn: r.prizeOn, stale };
    const { round, players, entries } = r;
    // Ortak okumadan sonra kişiselleştir. Lobiye isim, soru, sonuç ve ödül gönderme.
    const self = opts.deviceId ? players.find(p => p.device_id === opts.deviceId) : undefined;
    if (!opts.reveal && !self) {
        return {
            now: await gameNow(), stale, prizeOn: false, round: null,
            session: { id: r.session.id, count: players.length, players: [] },
        };
    }
    let view = opts.reveal ? undefined : playerViews.get(r);
    if (!view) {
        const known = opts.reveal && round?.kind === "words" && round.status === "running"
            ? await wordRows(entries) : [];
        const pub = players.map((p) => ({ id: p.player_id, name: p.name, color: p.color }));
        const visibleRound = round ? toRound(round, entries, pub, r.now, !!opts.reveal, known) : null;
        view = { pub, visibleRound };
        if (!opts.reveal) playerViews.set(r, view);
    }
    return {
        now: await gameNow(),
        prizeOn: r.prizeOn,
        stale,
        session: { id: r.session.id, players: view.pub, selfId: self?.player_id },
        round: view.visibleRound,
    };
}

// Dashboard: bu oturumda sorulmuş sorular (soru ya da kim daha yakın)
export async function usedQuestions(kind: "quiz" | "closest" = "quiz", majority = false): Promise<number[]> {
    const r = await rows(true);
    if (!r.session) return [];
    const { data, error } = await db
        .from("game_rounds")
        .select("data")
        .eq("session_id", r.session.id)
        .eq("kind", kind)
        .neq("status", "cancelled");
    if (error) throw error;
    // Eski tek soruluk kayıtlarda soru numarası data.q'da
    return (data ?? []).flatMap((x) => {
        const d = x.data as RoundData & { q?: number };
        if (!!d.majority !== majority) return [];
        return d.steps ? d.steps.map((st) => st.q).filter((q) => q >= 0) : typeof d.q === "number" ? [d.q] : [];
    });
}

// Dashboard: yeni oturum (açık kalan kapanır). Ziyaretçilerin ekranına "Katıl" penceresi düşer.
export async function openSession(): Promise<void> {
    const { error: e1 } = await db
        .from("game_sessions")
        .update({ status: "closed", closed_at: new Date(await gameNow()).toISOString() })
        .eq("status", "open");
    if (e1) throw e1;
    const { error } = await db.from("game_sessions").insert({ status: "open" });
    if (error) throw error;
    clearGameCache();
    notifyLive("game");
}

// Dashboard: oyunu kapat (süren challenge iptal)
export async function closeSession(): Promise<void> {
    const r = await rows(true);
    if (!r.session) return;
    await cancelRound();
    const { error } = await db
        .from("game_sessions")
        .update({ status: "closed", closed_at: new Date(await gameNow()).toISOString() })
        .eq("id", r.session.id);
    if (error) throw error;
    clearGameCache();
    notifyLive("game");
}

// Dashboard: süren challenge'ı iptal et ya da biten challenge'ın sonucunu kaldır
export async function cancelRound(): Promise<void> {
    const r = await rows(true);
    if (!r.round) return;
    if (r.round.prize && (await gameNow()) < r.round.prize.start + SPIN_MS + 3000)
        throw new GameError("Ödül çarkının bitmesini bekle.");
    const { error } = await db.from("game_rounds").update({ status: "cancelled" }).eq("id", r.round.id);
    if (error) throw error;
    clearGameCache();
    notifyLive("game");
}

// Dashboard: challenge başlat. count: soru ve kim daha yakında soru sayısı (1, 3, 5, 10); sorular
// bu oturumda sorulmamışlardan rastgele. insta: soru yerine Instagram takipçi soruları (kategori)
export async function startRound(
    kind: GameKind,
    // Soru maçının çeşitleri: Instagram, çoğunluk, matematik; hiçbiri yoksa soru listesi
    { count = 1, insta, majority = false, math = false, song }:
        { count?: number; insta?: InstaCategory; majority?: boolean; math?: boolean; song?: SongPick } = {}
): Promise<void> {
    const r = await rows(true);
    if (!r.session) throw new GameError("Önce oyunu aç.");
    if (r.round) {
        if (r.round.prize && (await gameNow()) < r.round.prize.start + SPIN_MS + 3000)
            throw new GameError("Ödül çarkının bitmesini bekle.");
        const current = await settle(r.round);
        const now0 = await gameNow();
        if (current?.status === "running") {
            throw new GameError(
                current.kind === "words" && now0 >= closesOf(current)
                    ? "Önce İsim Şehir'in sonucunu açıkla."
                    : "Bir oyun zaten sürüyor."
            );
        }
    }
    const players = await playersOf(r.session.id);
    if (players.length === 0) throw new GameError("Henüz kimse katılmadı.");

    const now = await gameNow();
    let data: RoundData;
    let startsAt: number;
    let endsAt: number;

    if ((math && (kind !== "quiz" || insta)) || (insta && kind !== "quiz")) {
        throw new GameError("Geçersiz oyun.");
    }
    if (majority && (kind !== "quiz" || insta || math || players.length < 2)) {
        throw new GameError("Çoğunluk Ne Dedi? için en az 2 kişi gerekli.");
    }
    if (kind === "song") {
        if (!song) throw new GameError("Önce bir şarkı seç.");
        startsAt = now + COUNTDOWN_MS;
        endsAt = startsAt + 60 * 60_000;
        data = { songs: [{ ...song, startsAt: new Date(startsAt).toISOString(), endedAt: null }] };
    } else if (kind === "race") {
        data = { goal: RACE_GOAL };
        startsAt = now + COUNTDOWN_MS;
        endsAt = startsAt + RACE_MAX_MS;
    } else if (kind === "quiz" || kind === "closest") {
        // Maçta her cevap ayrı satır (step sütunu): SQL güncel değilse baştan söyle
        const probe = await db.from("game_entries").select("step").limit(1);
        if (probe.error) throw probe.error.code === "42703" ? new GameError(NEED_NEW_SQL) : probe.error;
        const answerMs = kind === "quiz" ? QUIZ_ANSWER_MS : GUESS_ANSWER_MS;
        const total = majority ? MAJORITY.length : kind === "quiz" ? QUESTIONS.length : GUESSES.length;
        const made: StepData[] = kind !== "quiz" ? []
            : insta ? instaQuestions(insta, count).map((x) => ({ q: -1, ...x }))
            : math ? mathQuestions(count).map((x) => ({ q: -2, ...x })) : [];
        const qs = made.length ? [] : await pickQuestions(kind, total, count, majority);
        const slots = answerSlots(qs.length, 4);
        const steps: StepData[] = made.length ? made : qs.map((q, i) => {
            if (majority) {
                const [question, ...options] = MAJORITY[q];
                return { q, question, options: shuffle(options) };
            }
            if (kind === "closest") {
                const item = GUESSES[q];
                return { q, question: item.q, value: item.a, unit: item.unit ?? "" };
            }
            const item = QUESTIONS[q];
            return { q, question: item.q, options: placeAnswer(item.a, item.wrong, slots[i]), answer: slots[i] };
        });
        data = { steps, answerMs, majority, ...(math ? { math } : {}) };
        startsAt = now + COUNTDOWN_MS;
        endsAt = stepCloses(startsAt, steps.length - 1, answerMs);
    } else if (kind === "words") {
        // Yazılanların sütunu yoksa SQL çalıştırılmamış
        const probe = await db.from("game_entries").select("words").limit(1);
        const probe2 = await db.from("game_words").select("word").limit(1);
        if (probe.error || probe2.error) {
            const e = probe.error ?? probe2.error;
            throw e?.code === "42703" || isGameTableMissing(e) ? new GameError(NEED_WORDS_SQL) : e;
        }
        data = { letter: await pickLetter(r.session.id) };
        startsAt = now + COUNTDOWN_MS;
        endsAt = startsAt + WORDS_WRITE_MS;
    } else if (kind === "ten") {
        data = { value: TEN_TARGET_MS };
        startsAt = now + COUNTDOWN_MS;
        endsAt = startsAt + TEN_MAX_MS;
    } else if (kind === "snake") {
        // Yemler ve bombalar turun kimliğinden üretilir (lib/snake.ts): saklanacak bir şey yok
        data = {};
        startsAt = now + SNAKE_COUNTDOWN_MS;
        endsAt = startsAt + SNAKE_MAX_MS;
    } else if (kind === "cake") {
        // Dilimin yeri sadece zamana bağlı (lib/cake.ts)
        data = {};
        startsAt = now + CAKE_COUNTDOWN_MS;
        endsAt = startsAt + CAKE_MAX_MS;
    } else {
        const order = shuffle(players.map((p) => p.player_id));
        data = {
            order,
            winnerIndex: Math.floor(Math.random() * order.length),
            turns: 5 + Math.floor(Math.random() * 3),
        };
        startsAt = now + WHEEL_DELAY_MS;
        endsAt = startsAt + WHEEL_SPIN_MS;
    }

    const { data: round, error } = await db
        .from("game_rounds")
        .insert({
            session_id: r.session.id,
            kind,
            data,
            starts_at: new Date(startsAt).toISOString(),
            ends_at: new Date(endsAt).toISOString(),
        })
        .select("id")
        .single();
    // 23514: tablo eski sürümle kurulmuş, yeni oyun türünü tanımıyor
    if (error?.code === "23514") throw new GameError(NEED_NEW_SQL);
    if (error) throw error;

    // Yarışta herkesin satırı baştan açılır: dokunuşlar sadece güncellenir
    if (kind === "race") {
        const { error: e2 } = await db.from("game_entries").insert(
            players.map((p) => ({ round_id: round.id, device_id: p.device_id, player_id: p.player_id }))
        );
        if (e2) throw e2;
    }
    clearGameCache();
    notifyLive("game");
}

export const NEED_NEW_SQL = "Bu oyun için supabase/oyunlar.sql'i Supabase'de bir kez daha çalıştır.";

const NEED_WORDS_SQL = "İsim Şehir için supabase/isim-sehir.sql'i Supabase'de bir kez çalıştır.";

// Bu oturumda gelmemiş rastgele harf (hepsi geldiyse baştan)
async function pickLetter(sessionId: string): Promise<string> {
    const { data, error } = await db
        .from("game_rounds")
        .select("data")
        .eq("session_id", sessionId)
        .eq("kind", "words")
        .neq("status", "cancelled");
    if (error) throw error;
    const used = new Set((data ?? []).map((x) => (x.data as RoundData).letter));
    const fresh = WORD_LETTERS.filter((l) => !used.has(l));
    return shuffle(fresh.length ? fresh : WORD_LETTERS)[0];
}

// Bu oturumda sorulmamışlardan rastgele n soru (yetmezse sorulmuşlardan tamamlanır).
// "always" işaretli bilgi sorusu bu oturumda sorulmadıysa maçın sonuna kesin girer.
async function pickQuestions(kind: "quiz" | "closest", total: number, n: number, majority: boolean): Promise<number[]> {
    const used = new Set(await usedQuestions(kind, majority));
    // Grubun adı gizliyken adının geçtiği sorular sorulmaz
    const hidden = (i: number) =>
        !SHOW_BAND && kind === "quiz" && !majority && hasBandName(QUESTIONS[i].q + QUESTIONS[i].a);
    const all = Array.from({ length: total }, (_, i) => i).filter((i) => !hidden(i));
    const fresh = shuffle(all.filter((i) => !used.has(i)));
    const old = shuffle(all.filter((i) => used.has(i)));
    const size = Math.max(1, Math.min(n, total));
    const always = kind === "quiz" && !majority
        ? fresh.filter((i) => QUESTIONS[i].always).slice(0, size)
        : [];
    const rest = [...fresh, ...old].filter((i) => !always.includes(i));
    return [...rest.slice(0, size - always.length), ...always];
}

function checkName(name: string) {
    if (name.length < NAME_MIN || name.length > NAME_MAX) {
        throw new GameError("İsim 2 ile 20 karakter arasında olmalı.");
    }
    if (isBlockedComment(name)) throw new GameError("İsminde uygunsuz bir kelime var.");
    if (hasLink(name)) throw new GameError("İsme link eklenemez.");
}

// Ziyaretçi oyuna katılır ya da ismini değiştirir. İsim boşsa rastgele komik bir isim verilir.
export async function joinGame(deviceId: string, rawName?: string): Promise<MyPlayer> {
    const r = await rows(true);
    if (!r.session) throw new GameError("Şu an açık oyun yok.");
    const sessionId = r.session.id;
    const wanted = rawName ? cleanName(rawName) : "";
    if (wanted) checkName(wanted);

    for (let attempt = 0; attempt < 6; attempt++) {
        const players = await roster(sessionId);
        const mine = players.find((p) => p.device_id === deviceId);
        const taken = (name: string) =>
            players.some(
                (p) => p.device_id !== deviceId && p.name.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr")
            );

        if (mine) {
            if (wanted && wanted !== mine.name) {
                if (taken(wanted)) throw new GameError("Bu isim alınmış, başka bir isim yaz.");
                const { error } = await db
                    .from("game_players")
                    .update({ name: wanted })
                    .eq("session_id", sessionId)
                    .eq("device_id", deviceId);
                if (error?.code === "23505") throw new GameError("Bu isim alınmış, başka bir isim yaz.");
                if (error) throw error;
                clearGameCache();
                return { session: sessionId, id: mine.player_id, name: wanted, color: mine.color };
            }
            return { session: sessionId, id: mine.player_id, name: mine.name, color: mine.color };
        }

        if (players.length >= GAME_MAX_PLAYERS) throw new GameError("Oyun doldu.");
        if (wanted && taken(wanted)) throw new GameError("Bu isim alınmış, başka bir isim yaz.");
        let name = wanted;
        for (let i = 0; !name && i < 20; i++) {
            const n = randomName();
            if (!taken(n)) name = n;
        }
        if (!name) name = `Oyuncu ${players.length + 1}`;

        const player = {
            session_id: sessionId,
            device_id: deviceId,
            player_id: shortId(),
            name,
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
        };
        const { error } = await db.from("game_players").insert(player);
        pendingRosters.delete(sessionId);
        if (error?.code === "P0040") throw new GameError("Oyun doldu.");
        if (error?.code === "P0041") throw new GameError("Şu an açık oyun yok.");
        if (error?.code === "23505") {
            // Aynı anda aynı isim ya da aynı telefondan iki dokunuş: baştan bak
            if (wanted && attempt > 0) throw new GameError("Bu isim alınmış, başka bir isim yaz.");
            continue;
        }
        if (error) throw error;

        // Geri sayımdaki yarışa da girsin
        const round = r.round;
        if (round?.kind === "race" && round.status === "running" && (await gameNow()) < ms(round.starts_at)) {
            await db
                .from("game_entries")
                .insert({ round_id: round.id, device_id: deviceId, player_id: player.player_id })
                .then(({ error: e }) => {
                    if (e && e.code !== "23505") console.error(e);
                });
        }
        clearGameCache();
        return { session: sessionId, id: player.player_id, name, color: player.color };
    }
    throw new GameError("Katılınamadı, tekrar dene.");
}

// Yarış dokunuşları: aynı anda gelenler tek istekte yazılır (supabase/yaris-toplu.sql). Supabase'i
// yoran SQL değil istek sayısı (her istekte anahtarı baştan doğruluyor): 55 telefon saniyede 55
// istek yerine birkaç istek olur. Süren yazma bitmeden yenisi başlamaz: veritabanı yavaşlarsa
// dokunuşlar sıradaki pakette birikir, istekler üst üste binmez.
const TAP_BATCH_MS = 300;
const tapBatches = new Map<string, { scores: Map<string, number>; saved: Promise<void> }>();
let tapWrite: Promise<unknown> = Promise.resolve();
let tapSqlMissingUntil = 0;

function saveTaps(roundId: string, deviceId: string, score: number): Promise<void> {
    let batch = tapBatches.get(roundId);
    if (!batch) {
        const scores = new Map<string, number>();
        const previous = tapWrite.catch(() => {});
        const saved = Promise.all([previous, new Promise((r) => setTimeout(r, TAP_BATCH_MS))]).then(() => {
            tapBatches.delete(roundId);
            return writeTaps(roundId, scores);
        });
        batch = { scores, saved };
        tapBatches.set(roundId, batch);
        tapWrite = saved;
    }
    batch.scores.set(deviceId, Math.max(score, batch.scores.get(deviceId) ?? 0));
    return batch.saved;
}

async function writeTaps(roundId: string, scores: Map<string, number>): Promise<void> {
    if (Date.now() >= tapSqlMissingUntil) {
        const { error } = await db.rpc("game_tap_many", {
            p_round: roundId,
            p_rows: [...scores].map(([device_id, score]) => ({ device_id, score })),
        });
        if (!error) return;
        // yaris-toplu.sql çalıştırılmadıysa her telefon ayrı istekle yazılır, 1 dk sonra yeniden bakılır
        if (error.code !== "PGRST202") throw error;
        tapSqlMissingUntil = Date.now() + 60_000;
    }
    const results = await Promise.all(
        [...scores].map(([deviceId, score]) =>
            db
                .from("game_entries")
                .update({ score })
                .eq("round_id", roundId)
                .eq("device_id", deviceId)
                .lt("score", score)
        )
    );
    for (const { error } of results) if (error) throw error;
}

// Yarış: telefon şimdiye kadarki toplam dokunuşunu yollar. Saniyede RACE_MAX_TPS'den fazlası sayılmaz,
// sayı sadece ileri gider. İlk varan olursa yarışın kalanı RACE_AFTER_FIRST_MS.
export async function tapRace(deviceId: string, roundId: string, taps: number) {
    const { session, round } = await rows();
    if (!session || !round || round.id !== roundId || round.kind !== "race" || round.status !== "running") return null;
    const now = await gameNow();
    const start = ms(round.starts_at);
    if (now < start || now > ms(round.ends_at) + SWIPE_GRACE_MS) return null;

    try {
        await joinedPlayer(session.id, deviceId);
    } catch (e) {
        if (e instanceof GameError) return null;
        throw e;
    }
    const goal = round.data.goal ?? RACE_GOAL;
    const cap = tapCap(Math.min(now, ms(round.ends_at)) - start, goal);
    const credited = Math.min(Math.floor(Math.max(0, taps)), cap);
    if (credited < goal) {
        if (credited > 0) await saveTaps(roundId, deviceId, credited);
        return { taps: credited };
    }

    // Bitiren paketi beklemez: sayısı ve bitiş anı hemen, tek istekte yazılır
    const { data: done, error } = await db
        .from("game_entries")
        .update({ score: credited, finished_at: new Date(now).toISOString() })
        .eq("round_id", roundId)
        .eq("device_id", deviceId)
        .is("finished_at", null)
        .select("player_id")
        .maybeSingle();
    if (error) throw error;
    // Bitiş zaten bu kadar yakına çekildiyse yeniden denenmez
    if (done && ms(round.ends_at) > now + RACE_AFTER_FIRST_MS) {
        const endSoon = new Date(now + RACE_AFTER_FIRST_MS).toISOString();
        const { data: shortened, error: e2 } = await db
            .from("game_rounds")
            .update({ ends_at: endSoon })
            .eq("id", roundId)
            .eq("status", "running")
            .gt("ends_at", endSoon)
            .select("id")
            .maybeSingle();
        if (e2) throw e2;
        if (shortened) {
            clearGameCache();
            notifyLive("game");
        }
    }
    return { taps: credited };
}

// Soru, kim daha yakın, tam 10 saniye, yılan ve pasta: ilk cevap geçerli. Maçta her soruya bir cevap; cevap o
// sorunun süresi içinde gelmeli. Süre sabit: cevap başına iki ayrı sayım sorgusu yapılmaz.
async function submitAnswer(
    deviceId: string,
    roundId: string,
    kind: "quiz" | "closest" | "ten" | "snake" | "cake",
    answer: { choice: number } | { guess: number } | { score: number; guess: number; choice: SnakeEnd | CakeEnd },
    step = 0,
    /** Telefonun kendi ölçtüğü an (ms): henüz geçmemiş bir an iddia edilemez */
    playedMs?: number
) {
    const { session, round } = await rows();
    if (!session || !round || round.id !== roundId || round.kind !== kind || round.status !== "running") {
        throw new GameError("Bu soru bitti.");
    }
    const now = await gameNow();
    const start = ms(round.starts_at);
    const steps = round.data.steps?.length ?? 0;
    let opens = start;
    let closes = ms(round.ends_at);
    if (isMatch(kind)) {
        if (!Number.isInteger(step) || step < 0 || step >= steps) throw new GameError("Geçersiz istek.");
        if ("choice" in answer && answer.choice >= (round.data.steps?.[step].options?.length ?? 0)) {
            throw new GameError("Geçersiz istek.");
        }
        opens = stepOpens(start, step, answerMsOf(round));
        closes = stepCloses(start, step, answerMsOf(round));
    }
    if (now < opens) throw new GameError("Soru daha başlamadı.");
    // Yılanda ve pastada sona kalanların hepsi aynı anda gönderir: yarış gibi daha geniş pay
    if (now > closes + (isSoloGame(kind) ? SWIPE_GRACE_MS : ANSWER_GRACE_MS)) throw new GameError("Bu soru bitti.");
    // Tam 10 saniye: telefon basılan anı kendi ölçer (internet gecikmesi sonucu bozmasın).
    // Saat farkı için 1,5 sn pay.
    if (playedMs !== undefined && (playedMs < 0 || playedMs > Math.min(now - start + 1500, closes - start))) {
        throw new GameError("Geçersiz istek.");
    }

    const playerId = await joinedPlayer(session.id, deviceId);

    const { error } = await db.from("game_entries").insert({
        round_id: roundId,
        device_id: deviceId,
        player_id: playerId,
        ...answer,
        ...(isMatch(kind) ? { step } : {}),
        answered_at: new Date(now).toISOString(),
    });
    if (error?.code === "23505") return; // zaten cevapladı: ilk cevap geçerli
    if (error) throw error;
}

async function joinedPlayer(sessionId: string, deviceId: string): Promise<string> {
    const known = members?.sessionId === sessionId && Date.now() - members.at < 30_000
        ? members.ids.get(deviceId) : null;
    if (known) return known;
    const data = (await roster(sessionId)).find(p => p.device_id === deviceId);
    if (!data) throw new GameError("Önce oyuna katıl.");
    return data.player_id;
}

export const answerQuiz = (deviceId: string, roundId: string, step: number, choice: number) =>
    submitAnswer(deviceId, roundId, "quiz", { choice }, step);

export const answerGuess = (deviceId: string, roundId: string, step: number, guess: number) =>
    submitAnswer(deviceId, roundId, "closest", { guess }, step);

export const answerTen = (deviceId: string, roundId: string, elapsedMs: number) =>
    submitAnswer(deviceId, roundId, "ten", { guess: Math.round(elapsedMs) }, 0, Math.round(elapsedMs));

// Yılan: telefon sadece bastığı tuşları yollar, oyun burada baştan oynatılır. Puanı sunucu bulur.
export async function submitSnake(deviceId: string, roundId: string, moves: number[]): Promise<void> {
    const s = replaySnake(snakeSeed(roundId), moves);
    const choice = moves.length ? (s.end ?? SNAKE_END.sure) : SNAKE_END.dokunmadi;
    await submitAnswer(deviceId, roundId, "snake", { score: s.score, guess: s.ms, choice }, 0, s.ms);
}

// Pasta Kulesi: telefon sadece dilimleri bıraktığı anları yollar. Katı ve kaymayı sunucu bulur.
export async function submitCake(deviceId: string, roundId: string, drops: number[]): Promise<void> {
    const s = replayCake(drops);
    const choice = drops.length ? (s.end ?? CAKE_END.sure) : CAKE_END.dokunmadi;
    const answer = { score: floorsOf(s), guess: s.slip / 100, choice };
    await submitAnswer(deviceId, roundId, "cake", answer, 0, drops.at(-1) ?? 0);
}
