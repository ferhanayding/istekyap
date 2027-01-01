"use client";

import { useEffect, useState } from "react";
import type { LastNightResponse } from "@/lib/visitor-types";
import { formatDay, useT } from "@/lib/i18n";
import { useSystem } from "@/lib/system-context";
import { useSharedVotes } from "@/lib/votes-context";
import { LyricsButton } from "./LyricsSheet";
import SongRow from "./SongRow";
import VoteButtons from "./VoteButtons";


// Gece kapalıyken: son gecede çaldığımız şarkılar (çalınma sırasıyla)
export default function LastNight() {
    const [data, setData] = useState<LastNightResponse | null>(null);
    const t = useT();
    const { votes, vote } = useSharedVotes();
    const system = useSystem();

    useEffect(() => {
        const ctrl = new AbortController();
        fetch("/api/last-night", { signal: ctrl.signal })
            .then((res) => (res.ok ? res.json() : null))
            .then((d: LastNightResponse | null) => {
                if (d && Array.isArray(d.songs)) setData(d);
            })
            .catch(() => {});
        return () => ctrl.abort();
    }, []);

    // Alınamadıysa ya da hiç çalma kaydı yoksa bölüm hiç görünmez
    if (!data || !data.date || data.songs.length === 0) return null;

    return (
        <section className="mt-8">
            <h2 className="font-display text-[28px] font-extrabold leading-none">{t("Son gecede çaldıklarımız")}</h2>
            <p className="flex justify-between gap-3 border-b-2 border-line pb-2.5 pt-2 font-mono text-[13px] font-medium text-muted">
                <span>{formatDay(t, data.date)}</span>
                <span>{t("{n} şarkı", { n: data.songs.length })}</span>
            </p>
            <ol>
                {data.songs.map((s, idx) => (
                    <SongRow
                        key={s.id}
                        as="li"
                        order={idx + 1}
                        cover={s.cover}
                        name={s.name}
                        artists={s.artists}
                        eager={idx < 6}
                        votes={
                            <VoteButtons
                                id={s.id}
                                name={s.name}
                                likes={votes[s.id]?.likes ?? 0}
                                dislikes={votes[s.id]?.dislikes ?? 0}
                                mine={votes[s.id]?.mine ?? 0}
                                played={system.played.has(s.id)}
                                votingOpen={system.votingOpen}
                                onVote={vote}
                            />
                        }
                        actions={<LyricsButton name={s.name} artists={s.artists} />}
                    />
                ))}
            </ol>
        </section>
    );
}
