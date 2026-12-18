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
import { Mic, X } from "lucide-react";
import { lyricsUrl } from "@/lib/lyrics";
import { useT } from "@/lib/i18n";

type Song = { name: string; artists: string };
type State =
    | { status: "loading" }
    | { status: "ok"; title: string; artist: string; lyrics: string }
    | { status: "missing"; instrumental: boolean }
    | { status: "error" };

// Dashboard'un eklediği parçalar (ziyaretçi sayfasına hiç yüklenmez):
//   Extra: "Sözler" butonunun yanında (not butonu) · Top: sözlerin üstünde sabit (not)
type Slot = ComponentType<Song>;
type Ctx = { open: (song: Song) => void; Extra?: Slot };

const LyricsContext = createContext<Ctx>({ open: () => {} });

// Sayfanın herhangi bir yerinden sözleri açar
export const useLyrics = () => useContext(LyricsContext).open;

// Her yerde aynı: ince, küçük, nane zeminli "Sözler" butonu
export function LyricsButton({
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
                open({ name, artists });
            }}
            aria-label={t("{name} şarkısının sözlerini aç", { name })}
            className={`relative h-7 shrink-0 rounded-full bg-accent/15 px-2.5 text-xs font-bold leading-none text-accent transition after:absolute after:-inset-1.5 after:content-[''] hover:bg-accent/25 ${className}`}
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

    const title = state.status === "ok" ? state.title : song.name;
    const artist = state.status === "ok" ? state.artist : song.artists;
    const google = (
        <a
            href={lyricsUrl(song.name, song.artists)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex h-10 items-center rounded-full bg-raised px-4 text-sm font-bold text-ink transition hover:bg-line"
        >
            {t("Google'da ara")}
        </a>
    );

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={t("{name} şarkı sözleri", { name: song.name })}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
            onClick={onClose}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex h-[92dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-3xl border border-line bg-page sm:h-[86dvh] sm:rounded-3xl"
            >
                <div className="flex shrink-0 items-center gap-3 border-b border-line px-5 py-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                        <Mic size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-extrabold text-ink">{title}</p>
                        <p className="truncate text-xs text-muted">{artist}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t("Kapat")}
                        autoFocus
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-raised text-ink transition hover:bg-line"
                    >
                        <X size={18} />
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
                            <p className="mb-5 flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-xl bg-surface px-3 py-2 text-xs text-muted">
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
                                <span aria-hidden>·</span>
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
                                    className="mt-4 inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-extrabold text-on-accent transition active:scale-95"
                                >
                                    {t("Tekrar dene")}
                                </button>
                                {google}
                            </div>
                        </div>
                    )}
                </div>

            </div>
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
