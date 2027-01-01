"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { HistorySong } from "@/lib/history-types";
import type { RequestStatus } from "@/lib/use-request-feed";
import { useLive } from "@/lib/live-client";
import { fold } from "@/lib/fold";
import { scrollToListStart } from "@/lib/scroll";
import { songTitle } from "@/lib/song-title";
import { useT } from "@/lib/i18n";
import { useSharedVotes } from "@/lib/votes-context";
import { useSystem } from "@/lib/system-context";
import { LyricsButton } from "./LyricsSheet";
import LoadingTracks from "./LoadingTracks";
import AskButton from "./AskButton";
import SongRow from "./SongRow";
import VoteButtons from "./VoteButtons";

type Sort = "most" | "recent";


// Bugüne kadar istenen bütün şarkılar: kaç kez istendi, çalındı, beğenildi.
// Buradan da istek atılabilir.
export default function RequestHistory({
    tonight,
    active,
}: {
    /** Bu geceki listedeki şarkılar ve durumları */
    tonight: Map<string, RequestStatus>;
    /** Sekme şu an açık mı (açılınca ve liste değişince yenilenir) */
    active: boolean;
}) {
    const [list, setList] = useState<HistorySong[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [query, setQuery] = useState("");
    const [sort, setSort] = useState<Sort>("most");
    const t = useT();
    // Beğeni/beğenmeme toplamları bütün listelerde aynı kaynaktan (canlı güncellenir)
    const { votes, vote } = useSharedVotes();
    const system = useSystem();

    // v: canlı sinyalin sürümü (herkes aynı adresi ister, CDN tek cevap verir)
    const load = useCallback(async (v?: number) => {
        try {
            const res = await fetch(
                v ? `/api/requests/history?v=${v}` : "/api/requests/history"
            );
            const data: unknown = await res.json();
            if (!res.ok || !Array.isArray(data)) throw new Error();
            setList(data as HistorySong[]);
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }, []);

    // Sekmeye her geçişte tazele
    useEffect(() => {
        if (!active) return;
        const t = setTimeout(() => void load(), 0);
        return () => clearTimeout(t);
    }, [active, load]);

    // Sekme açıkken biri istek atınca ya da gece bitince hemen tazele
    const activeRef = useRef(active);
    useEffect(() => {
        activeRef.current = active;
    }, [active]);
    useLive("requests", (v) => {
        if (activeRef.current) void load(v);
    });

    const visible = useMemo(() => {
        if (!list) return [];
        const words = fold(query).split(/\s+/).filter(Boolean);
        const found = words.length
            ? list.filter((s) => {
                const hay = fold(`${s.name} ${songTitle(s.name)} ${s.artists}`);
                return words.every((w) => hay.includes(w));
            })
            : list;
        // Sunucu en çok istenene göre sıralı gönderir
        return sort === "recent"
            ? [...found].sort((a, b) => (a.lastRequested < b.lastRequested ? 1 : -1))
            : found;
    }, [list, query, sort]);

    if (failed && !list) {
        return (
            <p className="py-5 text-base text-muted">
                {t("Eski istekler alınamadı.")}{" "}
                <button
                    type="button"
                    onClick={() => void load()}
                    className="font-bold text-ink"
                >
                    {t("Tekrar dene")}
                </button>
            </p>
        );
    }

    if (!list) return <LoadingTracks />;

    if (list.length === 0) {
        return (
            <p className="py-5 text-base text-muted">
                {t("Henüz eski istek yok. Geceler geçtikçe istenen şarkılar burada birikir.")}
            </p>
        );
    }

    return (
        <>
            <div className="flex items-center gap-3 border-b border-line">
                <div className="flex h-12 min-w-0 flex-1 items-center gap-2.5">
                    <Search size={17} className="shrink-0 text-muted" />
                    <input
                        value={query}
                        onFocus={(e) => scrollToListStart(e.currentTarget, true)}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            scrollToListStart(e.currentTarget);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Escape") setQuery("");
                            if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        placeholder={t("Eski isteklerde ara")}
                        aria-label={t("Eski isteklerde ara")}
                        enterKeyHint="search"
                        autoComplete="off"
                        maxLength={100}
                        className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-faint"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery("")}
                            aria-label={t("Aramayı temizle")}
                            className="flex size-11 shrink-0 items-center justify-center text-muted transition hover:text-ink"
                        >
                            <X size={17} />
                        </button>
                    )}
                </div>
                <button
                    type="button"
                    onClick={() => setSort(sort === "most" ? "recent" : "most")}
                    aria-label={t("Sıralamayı değiştir")}
                    className="h-11 shrink-0 font-display text-[17px] font-semibold text-accent underline decoration-1 underline-offset-4"
                >
                    {sort === "most" ? t("En çok istenen") : t("En yeni")}
                </button>
            </div>

            <div>
                {visible.length === 0 ? (
                    <p className="py-5 text-base text-muted">
                        {system.requestsOpen ? t(
                            '"{q}" daha önce istenmemiş. Yukarıdaki "Repertuvar dışından iste" butonundan arayabilirsin.',
                            { q: query.trim() }
                        ) : t("Şarkı bulunamadı.")}
                    </p>
                ) : (
                    <ol>
                        {visible.map((s, idx) => {
                            const status = tonight.get(s.spotify_id);
                            const inList = status === "pending" || status === "approved";
                            return (
                                <SongRow
                                    key={s.spotify_id}
                                    as="li"
                                    id={`old-${s.spotify_id}`}
                                    order={idx + 1}
                                    cover={s.cover}
                                    name={s.name}
                                    artists={s.artists}
                                    eager={idx < 8}
                                    meta={
                                        <>
                                            {inList && (
                                                <span className="text-accent">{t("Listede")}</span>
                                            )}
                                            <span>{t("{n} kez istendi", { n: s.requests })}</span>
                                            {s.plays > 0 && (
                                                <span>{t("{n} kez çalındı", { n: s.plays })}</span>
                                            )}
                                            {/* Bu gece reddedildi: tekrar istenemez, buton yerine not */}
                                            {status === "rejected" && (
                                                <span className="truncate">{t("Repertuvarımızda yok")}</span>
                                            )}
                                        </>
                                    }
                                    votes={
                                        <VoteButtons
                                            id={s.spotify_id}
                                            name={s.name}
                                            likes={votes[s.spotify_id]?.likes ?? 0}
                                            dislikes={votes[s.spotify_id]?.dislikes ?? 0}
                                            mine={votes[s.spotify_id]?.mine ?? 0}
                                            played={system.played.has(s.spotify_id)}
                                            votingOpen={system.votingOpen}
                                            onVote={vote}
                                        />
                                    }
                                    actions={
                                        <>
                                            {status !== "rejected" && (
                                                <AskButton
                                                    id={s.spotify_id}
                                                    name={s.name}
                                                    artists={s.artists}
                                                    cover={s.cover}
                                                />
                                            )}
                                            <LyricsButton name={s.name} artists={s.artists} />
                                        </>
                                    }
                                />
                            );
                        })}
                    </ol>
                )}
            </div>
        </>
    );
}
