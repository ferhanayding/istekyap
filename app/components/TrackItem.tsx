"use client";

import { memo } from "react";
import type { Track } from "@/lib/spotify";
import type { MyVote } from "@/lib/use-votes";
import { addedInfo } from "@/lib/added";
import { useT } from "@/lib/i18n";
import { LyricsButton } from "./LyricsSheet";
import AskButton from "./AskButton";
import SongRow from "./SongRow";
import VoteButtons from "./VoteButtons";

// memo: oylar ya da çalan şarkı değişince sadece etkilenen satırlar yeniden çizilir
export default memo(function TrackItem({
    track: t,
    order,
    likes,
    dislikes,
    mine,
    onVote,
    played,
    votingOpen,
    requestsOpen,
    playing,
    now,
    showNew,
    eager = false,
}: {
    track: Track;
    order: number;
    likes: number;
    dislikes: number;
    mine: MyVote;
    onVote: (id: string, value: 1 | -1) => void;
    played: boolean;
    votingOpen: boolean;
    requestsOpen: boolean;
    playing: boolean;
    now: number;
    /** "Yeni" yazısı gösterilsin mi */
    showNew: boolean;
    /** İlk ekranda görünenler hemen, gerisi kaydırdıkça yüklenir */
    eager?: boolean;
}) {
    const tr = useT();

    return (
        <SongRow
            as="li"
            id={`track-${t.id}`}
            order={order}
            cover={t.cover}
            coverAlt={tr("{album} kapağı", { album: t.album })}
            name={t.name}
            artists={t.artists}
            playing={playing}
            eager={eager}
            // Tek kelime, en önemlisi: Çalıyor > Çalındı > Yeni
            badge={
                playing
                    ? tr("Çalıyor")
                    : played
                      ? tr("Çalındı")
                      : showNew && addedInfo(t.addedAt, now)?.isNew
                        ? tr("Yeni")
                        : null
            }
            votes={
                <VoteButtons
                    id={t.id}
                    name={t.name}
                    likes={likes}
                    dislikes={dislikes}
                    mine={mine}
                    played={played}
                    votingOpen={votingOpen}
                    onVote={onVote}
                />
            }
            actions={
                <>
                    {requestsOpen && !played && (
                        <AskButton id={t.id} name={t.name} artists={t.artists} cover={t.cover} />
                    )}
                    <LyricsButton id={t.id} name={t.name} artists={t.artists} />
                </>
            }
        />
    );
});
