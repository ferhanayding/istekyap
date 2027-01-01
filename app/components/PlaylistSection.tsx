import { Suspense } from "react";
import { getPlaylist } from "@/lib/playlist";
import PlaylistPanel from "./PlaylistPanel";
import LoadingTracks from "./LoadingTracks";
import T from "./T";

async function PlaylistData() {
    // Spotify geçici olarak cevap vermezse sayfa çökmesin, kısa bir mesaj görünsün
    const playlist = await getPlaylist().catch((e) => {
        console.error(e);
        return null;
    });
    if (!playlist) {
        return (
            <p className="py-6 text-base text-muted">
                <T k="Playlist şu an yüklenemedi. Birazdan sayfayı yenile; istek listesi çalışmaya devam ediyor." />
            </p>
        );
    }
    return <PlaylistPanel tracks={playlist.tracks} fetchedAt={playlist.fetchedAt} />;
}

export default function PlaylistSection() {
    return (
        <section>
            <Suspense fallback={<LoadingTracks />}>
                <PlaylistData />
            </Suspense>
        </section>
    );
}
