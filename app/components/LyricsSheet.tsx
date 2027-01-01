"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ComponentType,
    type ReactNode,
} from "react";
import { Bookmark, X } from "lucide-react";
import { lyricsUrl } from "@/lib/lyrics";
import { fold } from "@/lib/fold";
import { useT } from "@/lib/i18n";
import { toggleSaved, useSavedSongs } from "@/lib/saved-songs";
import { songTitle } from "@/lib/song-title";
import { useSystem } from "@/lib/system-context";

/** id: repertuvardaki şarkı, "Sonraki sahneye kaydet" çıkar */
type Song = { id?: string; name: string; artists: string };
type State =
    | { status: "loading" }
    | { status: "ok"; title: string; artist: string; lyrics: string }
    | { status: "missing"; instrumental: boolean }
    | { status: "error" };

// Dashboard'un eklediği parçalar (ziyaretçi sayfasına hiç yüklenmez):
//   Extra: "Sözler" butonunun yanında (not butonu) · Top: sözlerin üstünde sabit (not)
type Slot = ComponentType<Pick<Song, "name" | "artists">>;
type Ctx = { open: (song: Song) => void; Extra?: Slot };

const LyricsContext = createContext<Ctx>({ open: () => {} });

// Sayfanın herhangi bir yerinden sözleri açar
export const useLyrics = () => useContext(LyricsContext).open;

// Her yerde aynı: koyu zeminli "Sözler" butonu
export function LyricsButton({
    id,
    name,
    artists,
    onOpen,
    className = "",
}: Song & { onOpen?: () => void; className?: string }) {
    const { open, Extra } = useContext(LyricsContext);
    const t = useT();
    const button = (
        <button
            type="button"
            onClick={() => {
                onOpen?.();
                open({ id, name, artists });
            }}
            aria-label={t("{name} şarkısının sözlerini aç", { name: songTitle(name) })}
            className={`relative h-9 shrink-0 rounded-md bg-line px-3 font-display text-[17px] font-semibold leading-none text-ink transition after:absolute after:-inset-y-1 after:inset-x-0 hover:bg-raised active:scale-95 ${className}`}
        >
            {t("Sözler")}
        </button>
    );
    if (!Extra) return button;
    return (
        <span className="flex shrink-0 items-center gap-1.5">
            {button}
            <Extra name={name} artists={artists} />
        </span>
    );
}

export function LyricsProvider({
    children,
    extra,
    top,
}: {
    children: ReactNode;
    /** "Sözler" butonunun yanına (dashboard: not ekle) */
    extra?: Slot;
    /** Sözlerin üstünde sabit (dashboard: şarkı notu) */
    top?: Slot;
}) {
    const [song, setSong] = useState<Song | null>(null);
    const open = useCallback((s: Song) => setSong(s), []);
    const value = useMemo<Ctx>(() => ({ open, Extra: extra }), [open, extra]);

    return (
        <LyricsContext.Provider value={value}>
            {children}
            {song && (
                <LyricsSheet
                    key={`${song.artists}|${song.name}`}
                    song={song}
                    Top={top}
                    onClose={() => setSong(null)}
                />
            )}
        </LyricsContext.Provider>
    );
}

function LyricsSheet({
    song,
    Top,
    onClose,
}: {
    song: Song;
    Top?: Slot;
    onClose: () => void;
}) {
    const [state, setState] = useState<State>({ status: "loading" });
    // "Tekrar dene" ile artar, sözler yeniden istenir
    const [attempt, setAttempt] = useState(0);
    const t = useT();

    // Kalabalıkta söz servisi bir an cevap vermeyebilir: hata gösterilmeden önce kendiliğinden iki
    // kez daha denenir (sunucu bu arada sözü almış olur). Bulunamadı cevabı tekrar denenmez.
    useEffect(() => {
        let closed = false;
        let current: AbortController | null = null;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const params = new URLSearchParams({ name: song.name, artists: song.artists });

        const run = (n: number) => {
            const ctrl = new AbortController();
            current = ctrl;
            // Takılan istek sonsuza kadar beklemesin
            const limit = setTimeout(() => ctrl.abort(), 20_000);
            fetch(`/api/lyrics?${params}`, { signal: ctrl.signal })
                .then(async (res) => {
                    const data = await res.json();
                    if (!res.ok) throw new Error();
                    if (closed) return;
                    if (data.ok) {
                        setState({
                            status: "ok",
                            title: data.song.title,
                            artist: data.song.artist,
                            lyrics: data.song.lyrics,
                        });
                    } else {
                        setState({ status: "missing", instrumental: data.reason === "instrumental" });
                    }
                })
                .catch(() => {
                    if (closed) return; // pencere kapatıldı
                    if (n < 2) timer = setTimeout(() => run(n + 1), n === 0 ? 1500 : 3000);
                    else setState({ status: "error" });
                })
                .finally(() => clearTimeout(limit));
        };
        run(0);
        return () => {
            closed = true;
            current?.abort();
            clearTimeout(timer);
        };
    }, [song, attempt]);

    // Esc ile kapanır, arkadaki sayfa kaymaz
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        document.addEventListener("keydown", onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = prev;
        };
    }, [onClose]);

    const title = songTitle(state.status === "ok" ? state.title : song.name);
    // Söz sitesinin yazımı ("Tnk") yerine bizimki ("TNK"); başka sanatçıysa onunki görünür
    const artist =
        state.status === "ok" && fold(state.artist) !== fold(song.artists) ? state.artist : song.artists;
    const google = (
        <a
            href={lyricsUrl(song.name, song.artists)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex h-11 items-center rounded-md bg-line px-4 font-display text-[17px] font-semibold text-ink transition hover:bg-raised"
        >
            {t("Google'da ara")}
        </a>
    );

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={t("{name} şarkı sözleri", { name: title })}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
            onClick={onClose}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex h-[92dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-3xl border border-line bg-page sm:h-[86dvh] sm:rounded-3xl"
            >
                <div className="flex shrink-0 items-start gap-3 border-b border-line py-4 pl-5 pr-3">
                    <div className="min-w-0 flex-1 pt-1.5">
                        <p className="line-clamp-2 text-balance font-display text-[30px] font-extrabold leading-none text-ink">{title}</p>
                        <p className="mt-1.5 truncate font-mono text-[13px] font-medium text-muted">{artist}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t("Kapat")}
                        autoFocus
                        className="flex size-11 shrink-0 items-center justify-center text-ink transition hover:text-accent"
                    >
                        <X size={22} />
                    </button>
                </div>

                {/* Sözler kayarken yerinde durur */}
                {Top && <Top name={song.name} artists={song.artists} />}

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
                    {state.status === "loading" && (
                        <div className="space-y-3" aria-label={t("Sözler yükleniyor")}>
                            {[80, 65, 72, 50, 0, 76, 60, 70].map((w, i) => (
                                <div
                                    key={i}
                                    className="h-4 animate-pulse rounded bg-raised"
                                    style={{ width: `${w}%`, opacity: w ? 1 : 0 }}
                                />
                            ))}
                        </div>
                    )}

                    {state.status === "ok" && (
                        <>
                            <p className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
                                <span>
                                    {t.rich("Bu sözler {site} adresinden alınmıştır.", {
                                        site: (
                                            <a
                                                href="https://lrclib.net"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="font-bold text-ink hover:underline"
                                            >
                                                lrclib.net
                                            </a>
                                        ),
                                    })}
                                </span>
                                <a
                                    href={lyricsUrl(song.name, song.artists)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-bold text-ink hover:underline"
                                >
                                    {t("Yanlışsa Google'da ara")}
                                </a>
                            </p>
                            <LyricsText text={state.lyrics} />
                        </>
                    )}

                    {state.status === "missing" && (
                        <div className="py-10 text-center">
                            <p className="text-sm text-muted">
                                {state.instrumental
                                    ? t("Bu şarkı enstrümantal, sözü yok.")
                                    : t("Bu şarkının sözleri bulunamadı.")}
                            </p>
                            {!state.instrumental && google}
                        </div>
                    )}

                    {state.status === "error" && (
                        <div className="py-10 text-center">
                            <p className="text-sm text-muted">
                                {t("Sözler şu an alınamadı.")}
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setState({ status: "loading" });
                                        setAttempt((a) => a + 1);
                                    }}
                                    className="mt-4 inline-flex h-11 items-center rounded-md bg-accent px-4 font-display text-[17px] font-extrabold text-on-accent transition active:scale-95"
                                >
                                    {t("Tekrar dene")}
                                </button>
                                {google}
                            </div>
                        </div>
                    )}
                </div>

                {song.id && <SaveBar id={song.id} />}
            </div>
        </div>
    );
}

// Pencerenin altında, başparmağın yetiştiği yerde. İstekler açıkken şarkı zaten hemen
// istenebilir: buton sadece önceden kaydedilmiş şarkıda kalır (listeden çıkarılabilsin).
function SaveBar({ id }: { id: string }) {
    const t = useT();
    const saved = useSavedSongs().has(id);
    const { requestsOpen } = useSystem();
    if (requestsOpen && !saved) return null;
    return (
        <div className="shrink-0 border-t border-line px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            <button
                type="button"
                onClick={() => toggleSaved(id)}
                aria-pressed={saved}
                className={`flex h-12 w-full items-center justify-center gap-2 rounded-md font-display text-[19px] font-extrabold transition active:scale-[0.98] ${
                    saved ? "bg-line text-ink" : "bg-accent text-on-accent"
                }`}
            >
                <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
                {saved ? t("Kaydedildi") : t("Sonraki sahneye kaydet")}
            </button>
        </div>
    );
}

// Boş satırlar kıta arası boşluk olur; tamamı parantez içindeki satırlar
// (arka vokal, örn. "(Hey, hey, hey)") soluk ve italik görünür
function LyricsText({ text }: { text: string }) {
    const stanzas = text.split(/\n\s*\n/);
    return (
        <div className="space-y-6 text-lg leading-relaxed text-ink">
            {stanzas.map((stanza, i) => (
                <p key={i}>
                    {stanza.split("\n").map((line, j) => {
                        const backing = /^\s*\(.*\)\s*$/.test(line);
                        return (
                            <span
                                key={j}
                                className={`block ${backing ? "italic text-muted" : ""}`}
                            >
                                {line}
                            </span>
                        );
                    })}
                </p>
            ))}
        </div>
    );
}
