import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { getPlaylistTracks, type Track } from "@/lib/spotify";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const PLAYLIST_TAG = "playlist";

export type Playlist = { tracks: Track[]; fetchedAt: number };

// Playlist haftada bir gibi değişir, sahne içinde hiç değişmez. Bu yüzden Spotify'a nadiren gidilir:
//  - Son alınan liste veritabanında durur (supabase/onbellek.sql → playlist_snapshot). Ana sayfa,
//    arama, istek ve dashboard hep bunu okur: kalabalıkta açılan yeni sunucu örnekleri de
//    Spotify'ı beklemez.
//  - Spotify'dan tazelenir: "Geceyi başlat"ta, dashboard'daki "Spotify'dan yenile" ile ve kayıt
//    1 günden eskiyse (sahne olmayan günlerde eklenen şarkılar için).
//  - Spotify o an cevap vermezse kayıttaki liste kullanılmaya devam eder.
const MAX_AGE_MS = 24 * 60 * 60_000;

// onbellek.sql çalıştırılmadıysa tablo yoktur: eskisi gibi doğrudan Spotify
const isMissing = (code?: string) => code === "PGRST205" || code === "42P01";
let warned = false;
function logDbError(error: { code?: string }) {
    if (!isMissing(error.code)) console.error(error);
    else if (!warned) {
        warned = true;
        console.warn("playlist_snapshot yok (supabase/onbellek.sql): playlist doğrudan Spotify'dan alınıyor");
    }
}

async function readSnapshot(): Promise<Playlist | null> {
    try {
        const { data, error } = await supabaseAdmin
            .from("playlist_snapshot")
            .select("tracks, fetched_at")
            .eq("id", 1)
            .maybeSingle();
        if (error) {
            logDbError(error);
            return null;
        }
        if (!data || !Array.isArray(data.tracks)) return null;
        return { tracks: data.tracks as Track[], fetchedAt: new Date(data.fetched_at).getTime() };
    } catch (e) {
        console.error(e);
        return null;
    }
}

async function saveSnapshot(p: Playlist) {
    try {
        const { error } = await supabaseAdmin.from("playlist_snapshot").upsert({
            id: 1,
            tracks: p.tracks,
            fetched_at: new Date(p.fetchedAt).toISOString(),
        });
        if (error) logDbError(error);
    } catch (e) {
        console.error(e);
    }
}

async function fromSpotify(): Promise<Playlist> {
    const playlist = { tracks: await getPlaylistTracks(), fetchedAt: Date.now() };
    await saveSnapshot(playlist);
    return playlist;
}

export async function getPlaylist(): Promise<Playlist> {
    "use cache";
    // Veritabanından okumak ucuz ve güvenilir: 10 dakikada bir bakılır (Spotify'a değil)
    cacheLife({ stale: 300, revalidate: 600, expire: 30 * 24 * 60 * 60 });
    cacheTag(PLAYLIST_TAG);

    const saved = await readSnapshot();
    if (saved && Date.now() - saved.fetchedAt < MAX_AGE_MS) return saved;
    try {
        return await fromSpotify();
    } catch (e) {
        if (!saved) throw e;
        // Spotify cevap vermedi: kayıttaki liste (1 günden eski de olsa) kullanılır
        console.error(e);
        return saved;
    }
}

// Dashboard'daki "Spotify'dan yenile" ve "Geceyi başlat": liste hemen Spotify'dan alınıp kaydedilir,
// ana sayfa ve önbellekteki kopyalar sonraki ziyarette yenisini getirir. Spotify cevap vermezse
// hata fırlatır, kayıttaki liste olduğu gibi kalır.
export async function refreshPlaylist(): Promise<Playlist> {
    const playlist = await fromSpotify();
    revalidateTag(PLAYLIST_TAG, "max");
    return playlist;
}
