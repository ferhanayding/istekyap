"use client";

import { useEffect, useMemo, useState } from "react";
import { type RequestFeed, type RequestStatus } from "@/lib/use-request-feed";
import { useSystem } from "@/lib/system-context";
import { useSharedVotes } from "@/lib/votes-context";
import { useMine } from "@/lib/my-requests";
import { CLEAR_SEARCH_EVENT } from "@/lib/scroll";
import { timeAgo, useT } from "@/lib/i18n";
import type { MsgKey } from "@/lib/i18n-dict";
import { LyricsButton } from "./LyricsSheet";
import LoadingTracks from "./LoadingTracks";
import RequestHistory from "./RequestHistory";
import AskButton from "./AskButton";
import LastNight from "./LastNight";
import { useToast } from "./Toast";
import SongRow from "./SongRow";
import VoteButtons from "./VoteButtons";

type View = "night" | "history";

const BADGE: Record<RequestStatus, { text: MsgKey; className: string }> = {
    pending: { text: "Bekliyor", className: "text-ink" },
    approved: {
        text: "Çalınacak",
        className: "text-accent",
    },
    played: { text: "Çalındı", className: "text-muted" },
    // Küçük ve sakin: kişi kırılmasın, sebebi anlasın
    rejected: { text: "Repertuvarımızda yok", className: "text-muted" },
};

export default function RequestsPanel({ feed }: { feed: RequestFeed }) {
    const { items, failed, live } = feed;
    const [view, setView] = useState<View>("night");
    // Eski istekler ilk açılışta yüklenir, sonra açık kalır (arama ve kaydırma kaybolmasın)
    const [historyOpened, setHistoryOpened] = useState(false);
    const toast = useToast();
    const t = useT();
    const pendingCount = items?.filter((r) => r.status === "pending").length;

    const tonight = useMemo(
        () => new Map((items ?? []).map((r) => [r.spotify_id, r.status] as const)),
        [items]
    );

    useEffect(() => {
        if (failed) toast.error(t("Liste güncellenemedi, tekrar denenecek."));
    }, [failed, toast, t]);

    // Mini oynatıcıya basınca çalan şarkı "Bu gece" listesinde görünsün
    useEffect(() => {
        const toNight = () => setView("night");
        window.addEventListener(CLEAR_SEARCH_EVENT, toNight);
        return () => window.removeEventListener(CLEAR_SEARCH_EVENT, toNight);
    }, []);

    function show(v: View) {
        setView(v);
        if (v === "history") setHistoryOpened(true);
    }

    return (
        <section>
            {/* Başlık yerine sekmeler: alan listeye kalsın */}
            <div
                role="tablist"
                aria-label={t("İstekler")}
                className="sticky top-[var(--sabit,0px)] z-10 -mx-5 flex gap-6 border-b-2 border-line bg-page px-5"
            >
                {(
                    [
                        ["night", t("Bu gece")],
                        ["history", t("Eski istekler")],
                    ] as const
                ).map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={view === key}
                        onClick={() => show(key)}
                        className={`-mb-0.5 flex h-12 items-center gap-2 border-b-2 font-display text-[22px] font-extrabold leading-none transition-colors ${view === key ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
                            }`}
                    >
                        {key === "night" && live && (
                            <span role="img" className="size-2 rounded-full bg-accent" aria-label={t("canlı")} />
                        )}
                        {label}
                        {key === "night" && !!pendingCount && (
                            <span
                                role="img"
                                aria-label={t("{n} bekleyen", { n: pendingCount })}
                                className="font-mono text-[13px] font-medium text-muted"
                            >
                                {pendingCount}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            <div className={view === "night" ? "" : "hidden"}>
                <TonightList feed={feed} onHistory={() => show("history")} />
            </div>
            {historyOpened && (
                <div className={view === "history" ? "" : "hidden"}>
                    <RequestHistory tonight={tonight} active={view === "history"} />
                </div>
            )}
        </section>
    );
}

function TonightList({ feed, onHistory }: { feed: RequestFeed; onHistory: () => void }) {
    const { items, now } = feed;
    const system = useSystem();
    const { votes, vote } = useSharedVotes();
    const mine = useMine();
    const t = useT();
    // Katılınabilecek istek var mı (ipucu satırı için)
    const canJoin =
        system.requestsOpen &&
        !!items?.some(
            (r) => (r.status === "pending" || r.status === "approved") && !mine.ids.has(r.spotify_id)
        );

    return (
        <div>
            {items === null ? (
                <LoadingTracks />
            ) : items.length === 0 ? (
                <div className="py-5 text-base leading-snug text-muted">
                    {system.requestsOpen ? (
                        <p>
                            {t(
                                'Henüz istek yok. Yukarıdaki "Repertuvar dışından iste" butonuna dokun, şarkını ara ve ilk isteği sen yap.'
                            )}
                        </p>
                    ) : (
                        <>
                            <p>
                                {t(
                                    "Canlı müzik başlayınca bu gecenin istekleri burada görünecek. O zamana kadar daha önce istenen şarkılara göz atabilirsin."
                                )}
                            </p>
                            <button
                                type="button"
                                onClick={onHistory}
                                className="mt-4 h-11 rounded-md bg-line px-4 font-display text-[17px] font-semibold text-ink transition hover:bg-raised"
                            >
                                {t("Eski isteklere bak")}
                            </button>
                        </>
                    )}
                </div>
            ) : (
                <>
                {canJoin && (
                    <p className="pt-3 text-[13px] text-muted">
                        {t('Listedeki bir şarkıyı sen de istiyorsan "Ben de"ye dokun.')}
                    </p>
                )}
                <ol>
                    {items.map((r, idx) => {
                        const badge = BADGE[r.status] ?? BADGE.pending;
                        const playing = system.nowPlaying === r.spotify_id;

                        // Oy sadece çalınmış şarkılara (diğerlerinde sadece toplamlar görünür)
                        const wasPlayed =
                            r.status === "played" || system.played.has(r.spotify_id);
                        const isMine = mine.ids.has(r.spotify_id);
                        // Bekleyen ya da çalınacak isteğe katılınabilir (kendi isteğime değil)
                        const joinable =
                            !isMine &&
                            !wasPlayed &&
                            (r.status === "pending" || r.status === "approved");

                        return (
                            <SongRow
                                key={r.id}
                                as="li"
                                id={`req-${r.spotify_id}`}
                                order={idx + 1}
                                cover={r.cover}
                                name={r.name}
                                artists={r.artists}
                                playing={playing}
                                dim={r.status === "rejected"}
                                eager={idx < 8}
                                // Durum, kaç kişi istediği ve zaman alt satırda: butonlara yer kalsın
                                meta={
                                    <>
                                        <span className={playing ? "text-accent" : badge.className}>
                                            {playing ? t("Çalıyor") : t(badge.text)}
                                        </span>
                                        {(r.request_count ?? 1) > 1 && (
                                            <span
                                                title={t("{n} kişi istedi", { n: r.request_count ?? 1 })}
                                                className="text-ink"
                                            >
                                                ×{r.request_count}
                                            </span>
                                        )}
                                        {isMine ? (
                                            <span className="truncate text-accent">
                                                {t("Senin isteğin")}
                                            </span>
                                        ) : (
                                            <span className="truncate">
                                                {timeAgo(t, r.last_requested_at ?? r.created_at, now)}
                                            </span>
                                        )}
                                    </>
                                }
                                votes={
                                    <VoteButtons
                                        id={r.spotify_id}
                                        name={r.name}
                                        likes={votes[r.spotify_id]?.likes ?? 0}
                                        dislikes={votes[r.spotify_id]?.dislikes ?? 0}
                                        mine={votes[r.spotify_id]?.mine ?? 0}
                                        played={wasPlayed}
                                        votingOpen={system.votingOpen}
                                        onVote={vote}
                                    />
                                }
                                actions={
                                    <>
                                        {joinable && (
                                            <AskButton
                                                id={r.spotify_id}
                                                name={r.name}
                                                artists={r.artists}
                                                cover={r.cover}
                                                join
                                            />
                                        )}
                                        <LyricsButton name={r.name} artists={r.artists} />
                                    </>
                                }
                            />
                        );
                    })}
                </ol>
                </>
            )}
            {/* Gece kapalıyken liste boş kalmasın: son gecede çalınanlar */}
            {items !== null && !system.nightOpen && <LastNight />}
        </div>
    );
}
