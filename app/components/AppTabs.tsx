"use client";

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from "react";
import { Bell, ChevronRight } from "lucide-react";
import { useRequestFeed, type RequestItem } from "@/lib/use-request-feed";
import { useSystem } from "@/lib/system-context";
import { useMine, useMyRequestAlerts } from "@/lib/my-requests";
import { CLEAR_SEARCH_EVENT, scrollToTrack } from "@/lib/scroll";
import { songTitle } from "@/lib/song-title";
import BottomNav, { type Tab } from "./BottomNav";
import MiniPlayer from "./MiniPlayer";
import RequestsPanel from "./RequestsPanel";
import CommentsTab from "./CommentsTab";
import { useToast } from "./Toast";
import { useT } from "@/lib/i18n";
import LoadingTracks from "./LoadingTracks";

// Yenileyince kaldığın sekmede kal
const TAB_KEY = "istekyap:tab";
const TAB_EVENT = "istekyap:tab-degisti";
let memoryTab: Tab = "playlist";

function readTab(): Tab {
    try {
        const v = sessionStorage.getItem(TAB_KEY);
        if (v === "requests" || v === "playlist" || v === "comments") return v;
    } catch {
        // Tarayıcı depolamayı engelliyorsa bellekteki değeri kullan
    }
    return memoryTab;
}

function writeTab(t: Tab) {
    memoryTab = t;
    try {
        sessionStorage.setItem(TAB_KEY, t);
    } catch {
        // Sessiz geç
    }
    window.dispatchEvent(new Event(TAB_EVENT));
}

function subscribeTab(cb: () => void) {
    window.addEventListener(TAB_EVENT, cb);
    return () => window.removeEventListener(TAB_EVENT, cb);
}

const serverTab = (): Tab => "playlist";

// Sayfanın iskeleti. Tek parça kayar: top (bilet, grup adı) yukarı kayıp gider, pinned (istek butonu,
// oylama, oyun) ekranın üstünde kalır, altında seçili sekme. Mini oynatıcı ve menü hep altta.
export default function AppTabs({
    top,
    pinned,
    playlist,
}: {
    top: ReactNode;
    pinned: ReactNode;
    playlist: ReactNode;
}) {
    const tab = useSyncExternalStore(subscribeTab, readTab, serverTab);
    const [unread, setUnread] = useState(0);
    const toast = useToast();
    const system = useSystem();
    const t = useT();

    // Playlist kapalıysa istek listesi ve yorumlar kalır
    const showPlaylist = system.playlistVisible;
    const activeTab: Tab = !showPlaylist && tab === "playlist" ? "requests" : tab;
    const tabs: Tab[] = showPlaylist
        ? ["playlist", "requests", "comments"]
        : ["requests", "comments"];
    const tabRef = useRef(activeTab);
    const boxRef = useRef<HTMLDivElement>(null);
    const topRef = useRef<HTMLDivElement>(null);
    const pinnedRef = useRef<HTMLDivElement>(null);
    // Her sekme kaldığı yeri hatırlar
    const places = useRef<Partial<Record<Tab, number>>>({});
    const leftAt = useRef(0);

    const goTo = useCallback((next: Tab) => {
        leftAt.current = boxRef.current?.scrollTop ?? 0;
        places.current[tabRef.current] = leftAt.current;
        writeTab(next);
    }, []);

    // Sekme değişince bilet görünüyorsa yerinde kalır, geçildiyse yeni sekme kaldığı yerden açılır
    useLayoutEffect(() => {
        if (tabRef.current === activeTab) return;
        tabRef.current = activeTab;
        const box = boxRef.current;
        const head = topRef.current?.offsetHeight ?? 0;
        if (box) {
            box.scrollTop =
                leftAt.current < head ? leftAt.current : Math.max(head, places.current[activeTab] ?? 0);
        }
    }, [activeTab]);

    // Sabit kutunun yüksekliği (oyun ya da oylama açılınca değişir): arama onun altında durur
    useEffect(() => {
        const el = pinnedRef.current;
        if (!el) return;
        const watch = new ResizeObserver(() =>
            boxRef.current?.style.setProperty("--sabit", `${el.offsetHeight}px`)
        );
        watch.observe(el);
        return () => watch.disconnect();
    }, []);

    const openRequests = useCallback(() => {
        goTo("requests");
        setUnread(0);
    }, [goTo]);

    const handleNew = useCallback(
        (fresh: RequestItem[]) => {
            const text =
                fresh.length === 1
                    ? t("Yeni istek: {name}", { name: songTitle(fresh[0].name) })
                    : t("{n} yeni istek geldi", { n: fresh.length });

            toast.show(text, {
                tone: "info",
                duration: 5000,
                icon: <Bell size={17} className="shrink-0 text-ink" />,
                onClick: openRequests,
            });

            if (tabRef.current !== "requests") setUnread((u) => u + fresh.length);
        },
        [toast, openRequests, t]
    );

    const feed = useRequestFeed(handleNew);
    // "İsteğin onaylandı / şimdi çalıyor / repertuvarımızda yok"
    useMyRequestAlerts(feed.items, system.nowPlaying);

    function openTab(t: Tab) {
        goTo(t);
        if (t === "requests") setUnread(0);
    }

    function jumpToRequest(id: string) {
        openRequests();
        window.dispatchEvent(new Event(CLEAR_SEARCH_EVENT));
        setTimeout(() => scrollToTrack(id), 150);
    }

    // Mini oynatıcıya basınca çalan şarkının olduğu listeye geç ve ona kay
    function jumpToNowPlaying() {
        const id = system.nowPlaying;
        if (!id) return;
        const inRequests = feed.items?.some((r) => r.spotify_id === id) ?? false;
        if (!showPlaylist || inRequests) return jumpToRequest(id);
        openTab("playlist");
        window.dispatchEvent(new Event(CLEAR_SEARCH_EVENT));
        setTimeout(() => scrollToTrack(id), 150);
    }

    const panel = (key: Tab, content: ReactNode) => (
        // Sekmeler açık kalır: aramanı kaybetmezsin ve liste güncellenmeye devam eder
        <div className={activeTab === key ? "" : "hidden"}>{content}</div>
    );

    return (
        <>
            <div
                ref={boxRef}
                data-scroll-list
                className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]"
            >
                <div ref={topRef} data-scroll-top>
                    {top}
                </div>
                <div ref={pinnedRef} className="sticky top-0 z-20 bg-page">
                    {pinned}
                </div>
                {/* Kısa listede de bilet kayıp gidebilsin: sekme en az ekran boyu */}
                <div className="min-h-[calc(100%-var(--sabit,0px))] px-5 pb-8 pt-3">
                    {!system.loaded ? (
                        // Hangi sekmenin görüneceği belli değil: önce playlist görünüp sonra kaybolmasın
                        <LoadingTracks />
                    ) : (
                        <>
                            {system.nightOpen && activeTab !== "comments" && (
                                <LatestRequest items={feed.items} onSelect={jumpToRequest} />
                            )}
                            {showPlaylist && panel("playlist", playlist)}
                            {panel("requests", <RequestsPanel feed={feed} />)}
                            {panel("comments", <CommentsTab active={activeTab === "comments"} />)}
                        </>
                    )}
                </div>
            </div>

            {system.nowPlaying && (
                <MiniPlayer
                    key={system.nowPlaying}
                    title={system.nowPlayingTitle}
                    cover={system.nowPlayingCover}
                    onClick={jumpToNowPlaying}
                />
            )}

            <BottomNav tab={activeTab} tabs={tabs} unread={unread} onTab={openTab} />
        </>
    );
}

function LatestRequest({
    items,
    onSelect,
}: {
    items: RequestItem[] | null;
    onSelect: (id: string) => void;
}) {
    const { ids } = useMine();
    const { nowPlaying } = useSystem();
    const t = useT();
    // Sunucu cihazın isteklerini en yeniden eskiye döndürür.
    const latest = ids.values().next().value;
    const song = latest && items?.find((item) => item.spotify_id === latest);
    if (!song) return null;

    const status = song.spotify_id === nowPlaying ? t("Çalıyor") : {
        pending: t("Bekliyor"),
        approved: t("Çalınacak"),
        played: t("Çalındı"),
        rejected: t("Repertuvarımızda yok"),
    }[song.status];

    return (
        <button
            type="button"
            onClick={() => onSelect(song.spotify_id)}
            className="mb-3 flex w-full items-center gap-3 border-y border-line py-2.5 text-left hover:bg-surface"
        >
            <span className="min-w-0 flex-1">
                <span className="block font-display text-[17px] font-semibold leading-tight text-accent">{t("Senin isteğin")}</span>
                <span className="block truncate font-mono text-[15px] font-medium">{songTitle(song.name)}</span>
            </span>
            <span className="max-w-[44%] text-right font-mono text-[13px] font-medium text-muted">{status}</span>
            <ChevronRight size={16} aria-hidden className="shrink-0 text-muted" />
        </button>
    );
}
