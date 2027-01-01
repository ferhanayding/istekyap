import "server-only";
import { allRows } from "@/lib/all-rows";
import { isGameTableMissing } from "@/lib/game";
import { recordItems, type PrizeRecord } from "@/lib/prizes";
import { CAKE_END } from "@/lib/cake";
import { SNAKE_END } from "@/lib/snake";
import type { GameStat, GameStats } from "@/lib/stats-types";

// Oyunların istatistiği: ayrı bir kayıt tutulmaz, oyun tablolarından (supabase/oyunlar.sql) hesaplanır.
// Yarım kalan ve kimsenin oynamadığı turlar sayılmaz. Dashboard'dan kaldırılan sonuç ("cancelled")
// kazananı belliyse oynanmış sayılır.

type SessionRow = { id: string; created_at: string };
type PlayerRow = { session_id: string; device_id: string; player_id: string; name: string; joined_at: string };
type RoundRow = {
    id: string;
    session_id: string;
    kind: string;
    status: string;
    starts_at: string;
    winner_player_id: string | null;
    prize?: PrizeRecord | null;
    majority: boolean | null;
    firstQuestion: number | null;
    order: string[] | null;
};
type EntryRow = {
    round_id: string;
    device_id: string;
    player_id: string;
    score: number;
    choice: number | null;
    guess: number | null;
    finished_at: string | null;
};

export type GameRows = { sessions: SessionRow[]; players: PlayerRow[]; rounds: RoundRow[]; entries: EntryRow[] };

const ROUND_COLUMNS =
    "id, session_id, kind, status, starts_at, winner_player_id, majority:data->majority, firstQuestion:data->steps->0->q, order:data->order";

// oduller.sql çalıştırılmadıysa prize sütunu yok (42703): ödülsüz okunur
const readRounds = () =>
    allRows<RoundRow>("game_rounds", `${ROUND_COLUMNS}, prize`, ["id"]).catch((e) => {
        if ((e as { code?: string }).code !== "42703") throw e;
        return allRows<RoundRow>("game_rounds", ROUND_COLUMNS, ["id"]);
    });

export async function readGameRows(): Promise<GameRows | null> {
    try {
        const [sessions, players, rounds, entries] = await Promise.all([
            allRows<SessionRow>("game_sessions", "id, created_at", ["id"]),
            allRows<PlayerRow>("game_players", "session_id, device_id, player_id, name, joined_at", ["session_id", "device_id"]),
            readRounds(),
            allRows<EntryRow>("game_entries", "round_id, device_id, player_id, score, choice, guess, finished_at", ["round_id", "device_id", "step"]),
        ]);
        return { sessions, players, rounds, entries };
    } catch (e) {
        if (isGameTableMissing(e)) return null;
        throw e;
    }
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(2).replace(".", ",")} sn`;

function kindOf(r: RoundRow) {
    if (r.kind !== "quiz") return r.kind;
    if (r.firstQuestion === -1) return "insta";
    if (r.firstQuestion === -2) return "math";
    return r.majority ? "majority" : "quiz";
}

/** Açılışı verilen aralığa düşen oturumların istatistiği (oyun hangi gecede açıldıysa o gecenin) */
export function gameStats(rows: GameRows, inRange: (iso: string) => boolean): GameStats {
    const sessions = new Set(rows.sessions.filter((s) => inRange(s.created_at)).map((s) => s.id));
    const players = rows.players.filter((p) => sessions.has(p.session_id));

    const person = new Map<string, PlayerRow>();
    const perSession = new Map<string, number>();
    for (const p of players) {
        person.set(`${p.session_id}|${p.player_id}`, p);
        perSession.set(p.session_id, (perSession.get(p.session_id) ?? 0) + 1);
    }
    const entriesOf = new Map<string, EntryRow[]>();
    for (const e of rows.entries) {
        const list = entriesOf.get(e.round_id);
        if (list) list.push(e);
        else entriesOf.set(e.round_id, [e]);
    }

    const games: GameStat[] = [];
    const wins = new Map<string, number>();
    const played = new Map<string, number>();
    for (const r of rows.rounds) {
        if (!sessions.has(r.session_id)) continue;
        const entries = entriesOf.get(r.id) ?? [];
        // Yarışta herkesin satırı baştan açılır: hiç kaydırmayan oynamamış sayılır, yılanda da hiç
        // tuşa basmayan, pastada hiç bırakmayan. Çarkta satır yok, dönen isimler sayılır.
        const movement = r.kind === "race" || r.kind === "tug";
        const tookPart = (e: EntryRow) =>
            r.kind === "snake"
                ? e.choice !== SNAKE_END.dokunmadi
                : r.kind === "cake"
                  ? e.choice !== CAKE_END.dokunmadi
                  : !movement || e.score > 0;
        const devices =
            r.kind === "wheel"
                ? (r.order ?? []).flatMap((id) => person.get(`${r.session_id}|${id}`)?.device_id ?? [])
                : entries.filter(tookPart).map((e) => e.device_id);
        const who = new Set(devices);
        if (!r.winner_player_id && (r.status !== "finished" || who.size === 0)) continue;

        for (const d of who) played.set(d, (played.get(d) ?? 0) + 1);
        const winner = r.winner_player_id ? person.get(`${r.session_id}|${r.winner_player_id}`) : undefined;
        if (winner) wins.set(winner.device_id, (wins.get(winner.device_id) ?? 0) + 1);

        const best = winner && entries.find((e) => e.player_id === winner.player_id);
        let result: string | null = null;
        if (r.kind === "race" && best?.finished_at) result = seconds(Date.parse(best.finished_at) - Date.parse(r.starts_at));
        if (r.kind === "ten" && typeof best?.guess === "number") result = seconds(best.guess);
        if (r.kind === "snake" && best) result = `${best.score} puan`;
        if (r.kind === "cake" && best) result = `${best.score} kat`;
        if (r.kind === "song" && winner) {
            result = `${entries.filter((e) => e.player_id === winner.player_id).length} şarkı bildi`;
        }

        games.push({
            id: r.id,
            kind: kindOf(r),
            at: r.starts_at,
            players: who.size,
            winner: winner?.name ?? null,
            prize: r.prize ? recordItems(r.prize)[r.prize.index]?.label ?? null : null,
            result,
        });
    }
    games.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

    const kinds = new Map<string, number[]>();
    for (const g of games) kinds.set(g.kind, [...(kinds.get(g.kind) ?? []), g.players]);
    const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

    // Aynı telefon farklı gecelerde farklı isim yazabilir: son yazdığı görünür
    const lastName = new Map<string, PlayerRow>();
    for (const p of players) {
        const cur = lastName.get(p.device_id);
        if (!cur || Date.parse(p.joined_at) > Date.parse(cur.joined_at)) lastName.set(p.device_id, p);
    }

    return {
        people: lastName.size,
        peak: Math.max(0, ...perSession.values()),
        average: games.length ? mean(games.map((g) => g.players)) : null,
        winners: wins.size,
        prizes: games.filter((g) => g.prize).length,
        byKind: [...kinds]
            .map(([kind, list]) => ({ kind, games: list.length, average: mean(list), max: Math.max(...list) }))
            .sort((a, b) => b.games - a.games || b.average - a.average),
        champions: [...wins]
            .map(([device, n]) => ({ name: lastName.get(device)?.name ?? "?", wins: n, games: Math.max(n, played.get(device) ?? 0) }))
            .sort((a, b) => b.wins - a.wins || a.games - b.games)
            .slice(0, 5),
        games,
    };
}
