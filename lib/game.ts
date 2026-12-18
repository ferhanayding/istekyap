import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { notifyLive } from "@/lib/live-server";
import { isBlockedComment } from "@/lib/blocklist";
import { hasLink } from "@/lib/visitor-types";
import { QUESTIONS } from "@/lib/game-questions";
import { GUESSES } from "@/lib/game-guesses";
import {
    COUNTDOWN_MS,
    GAME_MAX_PLAYERS,
    GUESS_ANSWER_MS,
    NAME_MAX,
    NAME_MIN,
    QUIZ_ANSWER_MS,
    RACE_AFTER_FIRST_MS,
    RACE_GOAL,
    RACE_MAX_MS,
    ROUND_RESULT_MS,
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
} from "@/lib/game-types";

// "Kim Sarhoş Olmak İster?" (supabase/oyunlar.sql). Akış: dashboard "Oyunu aç" → ziyaretçiler bir
// isimle katılır → dashboard challenge başlatır (yarış / çark / soru / kim daha yakın, en fazla 30 sn) → kazanan
// herkesin ekranında ve dashboard'da. Yarışta dokunuşlar saniyede bir toplu gelir.

// Ziyaretçiye ya da dashboard'a gösterilen hata (ziyaretçi metinleri lib/i18n-dict.ts'te çevrilir)
export class GameError extends Error {}

// Koyu zeminde ayrışan renkler
const COLORS = [
    "#f27a64", "#6edba6", "#f5c542", "#6aa8ff", "#c38cff", "#ff8fc7", "#4dd4d4", "#ffa94d",
    "#a3e05c", "#e6e6e6",
];

type SessionRow = { id: string; status: string; created_at: string };
type PlayerRow = { device_id: string; player_id: string; name: string; color: string };
type RoundData = {
    goal?: number;
    q?: number;
    question?: string;
    options?: string[];
    answer?: number;
    /** Kim daha yakın: doğru sayı ve birimi */
    value?: number;
    unit?: string;
    order?: string[];
    winnerIndex?: number;
    turns?: number;
};
type RoundRow = {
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
    device_id: string;
    player_id: string;
    score: number;
    choice: number | null;
    guess?: number | null;
    answered_at: string | null;
    finished_at: string | null;
};

const ms = (iso: string) => Date.parse(iso);
const shortId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 10);
const db = supabaseAdmin;

export const isGameTableMissing = (e: unknown) => {
    const code = (e as { code?: string } | null)?.code;
    return code === "PGRST205" || code === "42P01";
};

function shuffle<T>(list: T[]): T[] {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// Açık oturum ve son challenge, bellekte 1 sn: yarışta saniyede onlarca paket gelir
let cached: { at: number; session: SessionRow | null; round: RoundRow | null } | null = null;

export function clearGameCache() {
    cached = null;
}

async function rows(fresh = false) {
    if (!fresh && cached && Date.now() - cached.at < 1000) return cached;

    const s = await db
        .from("game_sessions")
        .select("id, status, created_at")
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (s.error && !isGameTableMissing(s.error)) throw s.error;
    const session = (s.data as SessionRow | null) ?? null;

    let round: RoundRow | null = null;
    if (session) {
        const r = await db
            .from("game_rounds")
            .select("*")
            .eq("session_id", session.id)
            .neq("status", "cancelled")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        if (r.error) throw r.error;
        round = r.data as RoundRow | null;
        // Çoktan biten challenge'ın sonucu artık gösterilmez
        if (round?.status === "finished" && round.finished_at && Date.now() - ms(round.finished_at) > ROUND_RESULT_MS) {
            round = null;
        }
    }
    cached = { at: Date.now(), session, round };
    return cached;
}

async function playersOf(sessionId: string): Promise<PlayerRow[]> {
    const { data, error } = await db
        .from("game_players")
        .select("device_id, player_id, name, color")
        .eq("session_id", sessionId)
        .order("joined_at", { ascending: true })
        .limit(GAME_MAX_PLAYERS + 10);
    if (error) throw error;
    return (data ?? []) as PlayerRow[];
}

// guess sütunu sadece "kim daha yakın"da okunur: SQL yeniden çalıştırılmadıysa diğer oyunlar bozulmasın
async function entriesOf(roundId: string, kind?: GameKind): Promise<EntryRow[]> {
    const cols = "device_id, player_id, score, choice, answered_at, finished_at";
    const { data, error } = await db
        .from("game_entries")
        .select(kind === "closest" ? `${cols}, guess` : cols)
        .eq("round_id", roundId)
        .limit(GAME_MAX_PLAYERS + 10);
    if (error) throw error;
    return (data ?? []) as unknown as EntryRow[];
}

// Kim daha yakın: doğru sayıya uzaklığa göre sıralı tahminler (eşitlikte önce gönderen)
function rankGuesses(round: RoundRow, entries: EntryRow[]): GuessResult[] {
    const value = round.data.value ?? 0;
    const start = ms(round.starts_at);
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

// Kazanan: yarışta ilk bitiren (kimse bitiremediyse en çok koşan), soruda en hızlı doğru bilen,
// kim daha yakında doğru sayıya en yakın tahmin (eşitlikte önce gönderen), çarkta baştan çekilen
function pickWinner(round: RoundRow, entries: EntryRow[]): string | null {
    const d = round.data;
    if (round.kind === "wheel") return d.order?.[d.winnerIndex ?? -1] ?? null;
    if (round.kind === "race") {
        const best = rankRace(
            entries.map((e) => ({ id: e.player_id, taps: e.score, finishedAt: e.finished_at }))
        )[0];
        return best && best.taps > 0 ? best.id : null;
    }
    if (round.kind === "closest") return rankGuesses(round, entries)[0]?.id ?? null;
    const correct = entries
        .filter((e) => e.choice === d.answer && e.answered_at)
        .sort((a, b) => ms(a.answered_at!) - ms(b.answered_at!));
    return correct[0]?.player_id ?? null;
}

// Süresi dolan challenge'ı bitirir; durumu çeviren tek istek canlı sinyali gönderir
async function settle(round: RoundRow): Promise<RoundRow> {
    if (round.status !== "running" || Date.now() <= ms(round.ends_at)) return round;
    const winner = pickWinner(round, round.kind === "wheel" ? [] : await entriesOf(round.id, round.kind));
    const finishedAt = new Date().toISOString();
    const { data, error } = await db
        .from("game_rounds")
        .update({ status: "finished", finished_at: finishedAt, winner_player_id: winner })
        .eq("id", round.id)
        .eq("status", "running")
        .select("*")
        .maybeSingle();
    if (error) throw error;
    clearGameCache();
    if (data) notifyLive("game");
    return (data as RoundRow | null) ?? {
        ...round,
        status: "finished",
        finished_at: finishedAt,
        winner_player_id: winner,
    };
}

function toRound(row: RoundRow, entries: EntryRow[], players: GamePlayer[], reveal: boolean): GameRound {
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
    if (row.kind === "race") {
        round.race = {
            goal: d.goal ?? RACE_GOAL,
            progress: rankRace(
                entries.map((e) => ({ id: e.player_id, taps: e.score, finishedAt: e.finished_at }))
            ),
        };
    }
    if (row.kind === "quiz") {
        const options = d.options ?? [];
        round.quiz = {
            question: d.question ?? "",
            options,
            answered: entries.filter((e) => e.choice !== null).length,
        };
        // Doğru cevap bitmeden ziyaretçiye gitmez (dashboard görür)
        if (finished || reveal) {
            const start = ms(row.starts_at);
            round.quiz.answer = d.answer;
            round.quiz.counts = options.map((_, i) => entries.filter((e) => e.choice === i).length);
            round.quiz.top = entries
                .filter((e) => e.choice === d.answer && e.answered_at)
                .sort((a, b) => ms(a.answered_at!) - ms(b.answered_at!))
                .slice(0, 3)
                .map((e) => ({ id: e.player_id, ms: Math.max(0, ms(e.answered_at!) - start) }));
        }
    }
    if (row.kind === "closest") {
        round.closest = {
            question: d.question ?? "",
            unit: d.unit ?? "",
            answered: entries.filter((e) => typeof e.guess === "number").length,
        };
        // Doğru sayı ve tahminler bitmeden ziyaretçiye gitmez (dashboard görür)
        if (finished || reveal) {
            const ranked = rankGuesses(row, entries);
            round.closest.answer = d.value;
            round.closest.top = ranked.slice(0, 3);
            if (ranked.length > 3) round.closest.worst = ranked[ranked.length - 1];
        }
    }
    if (row.kind === "wheel") {
        round.wheel = { order: d.order ?? [], winnerIndex: d.winnerIndex ?? 0, turns: d.turns ?? 5 };
    }
    return round;
}

// Herkese açık durum (reveal: dashboard için sorunun cevabı da)
export async function getGameState(
    opts: { fresh?: boolean; reveal?: boolean } = {}
): Promise<Omit<GameState, "now">> {
    const r = await rows(opts.fresh);
    if (!r.session) return { session: null, round: null };
    const round = r.round ? await settle(r.round) : null;
    const [players, entries] = await Promise.all([
        playersOf(r.session.id),
        round && round.kind !== "wheel" ? entriesOf(round.id, round.kind) : Promise.resolve([] as EntryRow[]),
    ]);
    const pub = players.map((p) => ({ id: p.player_id, name: p.name, color: p.color }));
    return {
        session: { id: r.session.id, players: pub },
        round: round ? toRound(round, entries, pub, !!opts.reveal) : null,
    };
}

// Dashboard: bu oturumda sorulmuş sorular (soru ya da kim daha yakın)
export async function usedQuestions(kind: "quiz" | "closest" = "quiz"): Promise<number[]> {
    const r = await rows(true);
    if (!r.session) return [];
    const { data, error } = await db
        .from("game_rounds")
        .select("data")
        .eq("session_id", r.session.id)
        .eq("kind", kind)
        .neq("status", "cancelled");
    if (error) throw error;
    return (data ?? [])
        .map((x) => (x.data as RoundData).q)
        .filter((q): q is number => typeof q === "number");
}

// Dashboard: yeni oturum (açık kalan kapanır). Ziyaretçilerin ekranına "Katıl" penceresi düşer.
export async function openSession(): Promise<void> {
    const { error: e1 } = await db
        .from("game_sessions")
        .update({ status: "closed", closed_at: new Date().toISOString() })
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
        .update({ status: "closed", closed_at: new Date().toISOString() })
        .eq("id", r.session.id);
    if (error) throw error;
    clearGameCache();
    notifyLive("game");
}

// Dashboard: süren challenge'ı iptal et ya da biten challenge'ın sonucunu kaldır
export async function cancelRound(): Promise<void> {
    const r = await rows(true);
    if (!r.round) return;
    const { error } = await db.from("game_rounds").update({ status: "cancelled" }).eq("id", r.round.id);
    if (error) throw error;
    clearGameCache();
    notifyLive("game");
}

// Dashboard: challenge başlat. question: soru numarası (yoksa sorulmamışlardan rastgele)
export async function startRound(kind: GameKind, question?: number): Promise<void> {
    const r = await rows(true);
    if (!r.session) throw new GameError("Önce oyunu aç.");
    if (r.round) {
        const current = await settle(r.round);
        if (current.status === "running") throw new GameError("Bir oyun zaten sürüyor.");
    }
    const players = await playersOf(r.session.id);
    if (players.length === 0) throw new GameError("Henüz kimse katılmadı.");

    const now = Date.now();
    let data: RoundData;
    let startsAt: number;
    let endsAt: number;

    if (kind === "race") {
        data = { goal: RACE_GOAL };
        startsAt = now + COUNTDOWN_MS;
        endsAt = startsAt + RACE_MAX_MS;
    } else if (kind === "quiz") {
        const q = await pickQuestion("quiz", QUESTIONS.length, question);
        const item = QUESTIONS[q];
        const options = shuffle([item.a, ...item.wrong]);
        data = { q, question: item.q, options, answer: options.indexOf(item.a) };
        startsAt = now + COUNTDOWN_MS;
        endsAt = startsAt + QUIZ_ANSWER_MS;
    } else if (kind === "closest") {
        const q = await pickQuestion("closest", GUESSES.length, question);
        const item = GUESSES[q];
        data = { q, question: item.q, value: item.a, unit: item.unit ?? "" };
        startsAt = now + COUNTDOWN_MS;
        endsAt = startsAt + GUESS_ANSWER_MS;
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
    // 23514: tablo eski sürümle kurulmuş, "closest" türünü tanımıyor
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

export const NEED_NEW_SQL = "Kim daha yakın için supabase/oyunlar.sql'i Supabase'de bir kez daha çalıştır.";

// Seçilen soru numarası geçersizse bu oturumda sorulmamışlardan rastgele biri
async function pickQuestion(kind: "quiz" | "closest", count: number, wanted?: number): Promise<number> {
    if (wanted !== undefined && Number.isInteger(wanted) && wanted >= 0 && wanted < count) return wanted;
    const used = new Set(await usedQuestions(kind));
    const all = Array.from({ length: count }, (_, i) => i);
    const fresh = all.filter((i) => !used.has(i));
    const pool = fresh.length ? fresh : all;
    return pool[Math.floor(Math.random() * pool.length)];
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
        const players = await playersOf(sessionId);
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
            color: COLORS[players.length % COLORS.length],
        };
        const { error } = await db.from("game_players").insert(player);
        if (error?.code === "23505") {
            // Aynı anda aynı isim ya da aynı telefondan iki dokunuş: baştan bak
            if (wanted && attempt > 0) throw new GameError("Bu isim alınmış, başka bir isim yaz.");
            continue;
        }
        if (error) throw error;

        // Geri sayımdaki yarışa da girsin
        const round = r.round;
        if (round?.kind === "race" && round.status === "running" && Date.now() < ms(round.starts_at)) {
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

// Yarış: telefon şimdiye kadarki toplam dokunuşunu yollar. Saniyede RACE_MAX_TPS'den fazlası
// sayılmaz, sayı sadece ileri gider. İlk varan olursa yarışın kalanı RACE_AFTER_FIRST_MS.
export async function tapRace(deviceId: string, roundId: string, taps: number) {
    const { round } = await rows();
    if (!round || round.id !== roundId || round.kind !== "race" || round.status !== "running") return null;
    const now = Date.now();
    const start = ms(round.starts_at);
    if (now < start || now > ms(round.ends_at) + 1500) return null;

    const goal = round.data.goal ?? RACE_GOAL;
    const credited = Math.min(Math.floor(Math.max(0, taps)), tapCap(now - start, goal));
    const { error } = await db
        .from("game_entries")
        .update({ score: credited })
        .eq("round_id", roundId)
        .eq("device_id", deviceId)
        .lt("score", credited);
    if (error) throw error;

    if (credited >= goal) {
        const { data: done, error: e2 } = await db
            .from("game_entries")
            .update({ finished_at: new Date(now).toISOString() })
            .eq("round_id", roundId)
            .eq("device_id", deviceId)
            .is("finished_at", null)
            .select("player_id")
            .maybeSingle();
        if (e2) throw e2;
        if (done) {
            const endSoon = new Date(now + RACE_AFTER_FIRST_MS).toISOString();
            const { error: e3 } = await db
                .from("game_rounds")
                .update({ ends_at: endSoon })
                .eq("id", roundId)
                .gt("ends_at", endSoon);
            if (e3) throw e3;
            clearGameCache();
            notifyLive("game");
        }
    }
    return { taps: credited };
}

// Soru ve kim daha yakın: ilk cevap geçerli. Herkes cevapladıysa erken biter.
async function submitAnswer(
    deviceId: string,
    roundId: string,
    kind: "quiz" | "closest",
    answer: { choice: number } | { guess: number }
) {
    const { session, round } = await rows();
    if (!session || !round || round.id !== roundId || round.kind !== kind || round.status !== "running") {
        throw new GameError("Bu soru bitti.");
    }
    const now = Date.now();
    if (now < ms(round.starts_at)) throw new GameError("Soru daha başlamadı.");
    if (now > ms(round.ends_at) + 500) throw new GameError("Bu soru bitti.");

    const { data: player, error: e1 } = await db
        .from("game_players")
        .select("player_id")
        .eq("session_id", session.id)
        .eq("device_id", deviceId)
        .maybeSingle();
    if (e1) throw e1;
    if (!player) throw new GameError("Önce oyuna katıl.");

    const { error } = await db.from("game_entries").insert({
        round_id: roundId,
        device_id: deviceId,
        player_id: player.player_id,
        ...answer,
        answered_at: new Date(now).toISOString(),
    });
    if (error?.code === "23505") return; // zaten cevapladı: ilk cevap geçerli
    if (error) throw error;

    const [answered, joined] = await Promise.all([
        db.from("game_entries").select("device_id", { count: "exact", head: true }).eq("round_id", roundId),
        db.from("game_players").select("device_id", { count: "exact", head: true }).eq("session_id", session.id),
    ]);
    if ((answered.count ?? 0) >= (joined.count ?? Infinity)) {
        const endSoon = new Date(Date.now() + 800).toISOString();
        await db.from("game_rounds").update({ ends_at: endSoon }).eq("id", roundId).gt("ends_at", endSoon);
        clearGameCache();
    }
}

export const answerQuiz = (deviceId: string, roundId: string, choice: number) =>
    submitAnswer(deviceId, roundId, "quiz", { choice });

export const answerGuess = (deviceId: string, roundId: string, guess: number) =>
    submitAnswer(deviceId, roundId, "closest", { guess });
