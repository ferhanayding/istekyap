import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { notifyLive } from "@/lib/live-server";
import { finishRequest } from "@/lib/plays";
import { sharedRead } from "@/lib/shared-read";
import {
    DEFAULT_REQUEST_LIMIT,
    DEFAULT_REQUEST_WINDOW_MIN,
    MAX_REQUEST_LIMIT,
    MAX_REQUEST_WINDOW_MIN,
    readLimitValue,
} from "@/lib/request-limit";

// "Çalıyor" işareti bu süre sonra kendiliğinden kapanır
export const NOW_PLAYING_MS = 5 * 60_000;

export type AppState = {
    /** "Geceyi başlat" ile açılır, "Geceyi bitir" ile kapanır */
    nightOpen: boolean;
    nightStartedAt: string | null;
    nightEndedAt: string | null;
    requestsOpen: boolean;
    votingOpen: boolean;
    playlistVisible: boolean;
    /** Bir cihaz requestWindowMin dakikada en fazla requestLimit istek atabilir */
    requestLimit: number;
    requestWindowMin: number;
    /** Gece kapalıyken ziyaretçiye gösterilen "sonraki sahne" yazısı */
    nextShow: string | null;
    nowPlaying: string | null;
    nowPlayingTitle: string | null;
    nowPlayingCover: string | null;
    played: string[];
    /** Veritabanından okunduğu an (ms): eski önbellek kopyası yenisini ezmesin (lib/fresh) */
    readAt: number;
};

// 2 saniye bellekte durur, aynı anda soranlar tek okumayı paylaşır. Veritabanı cevap vermezse
// son bilinen hâl 5 dk daha geçerli: site "kapalı" görünmesin
const stateRead = sharedRead(readState, { ttl: 2_000, staleMs: 5 * 60_000 });

// Süresi dolan şarkıyı kapat. Çalan bir istekse "Çalındı"ya düşer
async function expireNowPlaying(id: string) {
    await finishRequest(id).catch((e) => console.error(e));

    const b = await supabaseAdmin
        .from("app_state")
        .update({
            now_playing: null,
            now_playing_title: null,
            now_playing_cover: null,
            now_playing_since: null,
            updated_at: new Date().toISOString(),
        })
        .eq("id", 1)
        .eq("now_playing", id);
    if (b.error) console.error(b.error);
    notifyLive("state", "requests");
}

// fresh: dashboard, şimdi okunur ve okunamazsa hata verir. since: canlı sinyalin sürümü.
export async function getAppState(
    opts: { fresh?: boolean; since?: number } = {}
): Promise<AppState> {
    return (await stateRead.get(opts.fresh ? { since: Date.now(), strict: true } : { since: opts.since })).value;
}

async function readState(): Promise<AppState> {
    // Sorgudan önceki an: bu andan önce yazılan her şey cevapta vardır
    const readAt = Date.now();
    const [s, p] = await Promise.all([
        supabaseAdmin
            .from("app_state")
            // "*": gece.sql henüz çalıştırılmadıysa yeni sütunlar yoktur, yine de okunabilsin
            .select("*")
            .eq("id", 1)
            .maybeSingle(),
        supabaseAdmin.from("played_songs").select("spotify_id"),
    ]);
    if (s.error) throw s.error;
    if (p.error) throw p.error;

    let nowPlaying: string | null = s.data?.now_playing ?? null;
    let nowPlayingTitle: string | null = s.data?.now_playing_title ?? null;
    let nowPlayingCover: string | null = s.data?.now_playing_cover ?? null;
    const since = s.data?.now_playing_since
        ? new Date(s.data.now_playing_since).getTime()
        : null;

    if (nowPlaying && since !== null && Date.now() - since >= NOW_PLAYING_MS) {
        await expireNowPlaying(nowPlaying);
        nowPlaying = null;
        nowPlayingTitle = null;
        nowPlayingCover = null;
    }

    return {
        ...readFlags(s.data),
        nightStartedAt: s.data?.night_started_at ?? null,
        nightEndedAt: s.data?.night_ended_at ?? null,
        nowPlaying,
        nowPlayingTitle,
        nowPlayingCover,
        played: (p.data ?? []).map((r) => String(r.spotify_id)),
        readAt,
    };
}

type FlagRow = {
    requests_open?: boolean | null;
    voting_open?: boolean | null;
    playlist_visible?: boolean | null;
    night_open?: boolean | null;
    request_limit?: number | null;
    request_window_min?: number | null;
    next_show?: string | null;
} | null;

// Satır yoksa her şey kapalı, playlist açık sayılır. gece.sql çalıştırılmadıysa:
// istek ya da oylama açıksa gece açık sayılır.
export function readFlags(row: FlagRow) {
    const requestsOpen = !!row?.requests_open;
    const votingOpen = !!row?.voting_open;
    const nightOpen =
        typeof row?.night_open === "boolean" ? row.night_open : requestsOpen || votingOpen;
    return {
        nightOpen,
        requestsOpen,
        votingOpen,
        playlistVisible: row?.playlist_visible !== false,
        // istek-siniri.sql çalıştırılmadıysa sütun yoktur: 5 dakikada 1
        requestLimit: readLimitValue(row?.request_limit, MAX_REQUEST_LIMIT, DEFAULT_REQUEST_LIMIT),
        requestWindowMin: readLimitValue(
            row?.request_window_min,
            MAX_REQUEST_WINDOW_MIN,
            DEFAULT_REQUEST_WINDOW_MIN
        ),
        // yeni-ozellikler.sql çalıştırılmadıysa sütun yoktur
        nextShow: typeof row?.next_show === "string" && row.next_show.trim() ? row.next_show.trim() : null,
    };
}

export function clearAppStateCache() {
    stateRead.clear();
}