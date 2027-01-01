"use client";

import { useEffect, useMemo, useState } from "react";
import type { Track } from "@/lib/spotify";
import { useSystem } from "@/lib/system-context";
import { useSharedVotes } from "@/lib/votes-context";
import { CLEAR_SEARCH_EVENT } from "@/lib/scroll";
import { addedInfo } from "@/lib/added";
import { useT } from "@/lib/i18n";
import { useSavedSongs } from "@/lib/saved-songs";
import TrackItem from "./TrackItem";

export default function PlaylistPanel({
    tracks,
    fetchedAt,
}: {
    tracks: Track[];
    fetchedAt: number;
}) {
    const [onlySaved, setOnlySaved] = useState(false);
    // "Yeni" yazısı: sunucudaki hazır HTML playlistin çekildiği ana göre, sayfa açılınca
    // telefonun saatine göre hesaplanır (ikisi aynı çıkar, hydration bozulmaz)
    const [now, setNow] = useState(fetchedAt);
    useEffect(() => {
        const t = setTimeout(() => setNow(Date.now()), 0);
        return () => clearTimeout(t);
    }, []);
    const { votes, vote } = useSharedVotes();
    const system = useSystem();
    const saved = useSavedSongs();
    const tr = useT();

    // Mini oynatıcıya basınca bütün liste açılsın ki çalan şarkı görünsün
    useEffect(() => {
        const clear = () => setOnlySaved(false);
        window.addEventListener(CLEAR_SEARCH_EVENT, clear);
        return () => window.removeEventListener(CLEAR_SEARCH_EVENT, clear);
    }, []);

    const savedCount = useMemo(() => tracks.filter((t) => saved.has(t.id)).length, [tracks, saved]);
    const filterSaved = onlySaved && savedCount > 0;

    const visible = useMemo(
        () => tracks.map((t, i) => ({ t, i })).filter((x) => !filterSaved || saved.has(x.t.id)),
        [tracks, filterSaved, saved]
    );

    // Liste yeni kurulduysa neredeyse her şarkı "Yeni" olur: bir şey anlatmaz, gösterilmez
    const showNew = useMemo(
        () => tracks.filter((t) => addedInfo(t.addedAt, fetchedAt)?.isNew).length <= tracks.length / 2,
        [tracks, fetchedAt]
    );

    return (
        <>
            <div className="flex items-center justify-between gap-3">
                <h2 className={`font-display font-extrabold leading-none ${system.nightOpen ? "text-[24px]" : "text-[32px]"}`}>{tr("Repertuvar")}</h2>
                {savedCount > 0 ? (
                    <button
                        type="button"
                        onClick={() => setOnlySaved(!filterSaved)}
                        aria-pressed={filterSaved}
                        className="-mr-2 flex h-11 items-center px-2 font-display text-[17px] font-semibold text-accent underline decoration-1 underline-offset-4"
                    >
                        {filterSaved ? tr("Hepsini göster") : tr("Kaydettiklerim ({n})", { n: savedCount })}
                    </button>
                ) : (
                    <span className="flex h-11 items-center font-mono text-[13px] font-medium text-muted">
                        {tr("{n} şarkı", { n: tracks.length })}
                    </span>
                )}
            </div>

            <ol className="mt-1 border-t-2 border-line">
                {visible.map(({ t, i }, pos) => (
                    <TrackItem
                        key={`${t.id}-${i}`}
                        track={t}
                        order={i + 1}
                        likes={votes[t.id]?.likes ?? 0}
                        dislikes={votes[t.id]?.dislikes ?? 0}
                        mine={votes[t.id]?.mine ?? 0}
                        onVote={vote}
                        played={system.played.has(t.id)}
                        votingOpen={system.votingOpen}
                        requestsOpen={system.requestsOpen}
                        playing={system.nowPlaying === t.id}
                        now={now}
                        showNew={showNew}
                        eager={pos < 6}
                    />
                ))}
            </ol>
        </>
    );
}
