"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Plus, Search, ThumbsUp, Timer, X } from "lucide-react";
import type { Track } from "@/lib/spotify";
import { BLOCKED_MESSAGE, isBlocked } from "@/lib/blocklist";
import { useT } from "@/lib/i18n";
import { MAX_SEARCH_LENGTH } from "@/lib/visitor-types";
import { useSystem } from "@/lib/system-context";
import { formatWait, useMine, useSecondsLeft } from "@/lib/my-requests";
import { songTitle } from "@/lib/song-title";
import { scrollToListStart } from "@/lib/scroll";
import { useToast } from "./Toast";
import RequestSheet, { type SentResult } from "./RequestSheet";

type Result = Track & { inPlaylist?: boolean };
// Öneri: bugüne kadar en çok beğenilenler (app/api/suggestions)
type Suggestion = Pick<Track, "id" | "name" | "artists" | "cover"> & {
    likes: number;
    inPlaylist?: boolean;
};
type Row = Pick<Track, "id" | "name" | "artists" | "cover"> & {
    likes?: number;
    inPlaylist?: boolean;
};
const SUGGESTION_COUNT = 8;

export default function RequestButton() {
    const { loaded, requestsOpen } = useSystem();
    // Durum gelmeden butonu gösterme: önce açık görünüp sonra "kapalı"ya dönmesin
    if (!loaded) {
        return (
            <section className="px-5 py-2" aria-busy="true">
                <div className="h-12 animate-pulse rounded-md bg-raised" />
            </section>
        );
    }

    return requestsOpen ? <OpenRequestButton /> : null;
}

function OpenRequestButton() {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [result, setResult] = useState<{ q: string; items: Result[] } | null>(
        null
    );
    const [failedQ, setFailedQ] = useState<string | null>(null);
    // Seçilen şarkı: not yazılabilen kutu açık, istek oradan gider
    const [picked, setPicked] = useState<Row | null>(null);
    const [sent, setSent] = useState<Row | null>(null);
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [sentCount, setSentCount] = useState<number | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const { played, nowPlaying, requestLimit, requestWindowMin } =
        useSystem();
    const t = useT();
    // Sınır dashboard'dan ayarlanır, not da ona göre yazılır
    const note = t("Her cihazdan {min} dakikada en fazla {n} istek atılabilir.", {
        n: requestLimit,
        min: requestWindowMin,
    });
    const toast = useToast();
    // İstek hakkı dolduysa buton kilitlenir ve kalan süreyi sayar
    const { waitUntil } = useMine();
    const waitLeft = useSecondsLeft(waitUntil);
    const waiting = waitLeft > 0;

    const q = query.trim();
    // Küfürlü/müstehcen kelimeler aranmaz, sunucuya da gitmez
    const blocked = q.length >= 2 && isBlocked(q);
    // Arama başarısız olunca kutu boş kalmasın, hata toast olarak gelir
    const active =
        open && !sent && q.length >= 2 && (blocked || failedQ !== q);
    const fresh = result?.q === q;
    const hasItems = !!result && result.items.length > 0;
    // Bu gece çalınanlar ve şu an çalan önerilmez
    const suggested = suggestions
        .filter((t) => !played.has(t.id) && t.id !== nowPlaying)
        .slice(0, SUGGESTION_COUNT);

    function openPanel() {
        setQuery("");
        setResult(null);
        setFailedQ(null);
        setSent(null);
        setOpen(true);
        // Klavye açılınca sonuçlar arkasında kalmasın: kutu ekranın en üstüne gelir
        scrollToListStart(inputRef.current, true);
    }

    useEffect(() => {
        if (open) inputRef.current?.focus();
    }, [open]);

    // Kutu her açıldığında öneriler tazelenir (cevap CDN'den gelir, veritabanı yorulmaz).
    // Alınamazsa sessiz geçilir: kutu önerisiz de çalışır.
    useEffect(() => {
        if (!open) return;
        const ctrl = new AbortController();
        fetch("/api/suggestions", { signal: ctrl.signal })
            .then((res) => (res.ok ? res.json() : []))
            .then((data: unknown) => {
                if (Array.isArray(data)) setSuggestions(data as Suggestion[]);
            })
            .catch(() => {});
        return () => ctrl.abort();
    }, [open]);

    // Yazmayı bırakınca 300 ms sonra ara
    useEffect(() => {
        if (!open || sent || q.length < 2 || blocked) return;

        const ctrl = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
                    signal: ctrl.signal,
                });
                const data: unknown = await res.json();
                if (!res.ok || !Array.isArray(data)) {
                    throw new Error((data as { error?: string } | null)?.error);
                }
                setResult({ q, items: data as Result[] });
            } catch (e) {
                if ((e as Error).name !== "AbortError") {
                    setFailedQ(q);
                    toast.error(
                        (e as Error).message ||
                        t("Arama yapılamadı. Biraz sonra tekrar dene.")
                    );
                }
            }
        }, 300);

        return () => {
            clearTimeout(timer);
            ctrl.abort();
        };
    }, [q, open, sent, blocked, toast, t]);

    // İstek gitti: kutu kapanır, arama çubuğunda kısa bir onay görünür
    function onSent(song: Row, r: SentResult) {
        setPicked(null);
        setSentCount(r.count);
        setSent(song);
        setTimeout(() => setOpen(false), 2200);
    }

    // Arama sonucunda da öneride de aynı satır
    function row(s: Row) {
        return (
                <li key={s.id}>
                    <button
                        type="button"
                        onClick={() => setPicked(s)}
                        disabled={played.has(s.id)}
                        aria-haspopup="dialog"
                        className="flex w-full items-center gap-3 p-2 text-left transition enabled:hover:bg-raised disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {s.cover ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={s.cover}
                                alt=""
                                width={40}
                                height={40}
                                className="size-10 shrink-0 object-cover"
                            />
                        ) : (
                            <div className="size-10 shrink-0 bg-line" />
                        )}
                        <span className="min-w-0 flex-1 font-mono font-medium">
                            <span className="block truncate text-[15px]">
                                {songTitle(s.name)}
                            </span>
                            <span className="block truncate text-xs text-muted">
                                {s.artists}
                            </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                            {s.likes ? (
                                <span className="flex items-center gap-1 font-mono text-xs font-medium text-muted">
                                    <ThumbsUp size={12} aria-hidden />
                                    {s.likes}
                                </span>
                            ) : null}
                            {s.inPlaylist && !s.likes && (
                                <span className="font-mono text-xs font-medium text-muted">
                                    {t("Listemizde")}
                                </span>
                            )}
                            <span
                                className={`font-display text-[16px] font-extrabold leading-none ${played.has(s.id)
                                    ? "text-muted"
                                    : "rounded-md bg-accent px-3 py-1.5 text-on-accent"
                                    }`}
                            >
                                {played.has(s.id) ? t("Çalındı") : t("İste")}
                            </span>
                        </span>
                    </button>
                </li>
        );
    }

    return (
        <section className="relative z-20 px-5 py-2">
            <div className="relative h-12">
                {/* Buton */}
                <button
                    type="button"
                    onClick={openPanel}
                    inert={open}
                    disabled={waiting}
                    className={`absolute inset-0 flex w-full items-center justify-between rounded-md px-4 font-display text-[21px] font-extrabold transition duration-300 ease-out motion-reduce:transition-none ${waiting
                        ? "cursor-not-allowed bg-raised text-muted"
                        : "bg-accent text-on-accent disabled:opacity-70"
                        } ${open ? "scale-95 opacity-0" : "opacity-100 enabled:active:scale-[0.98]"
                        }`}
                >
                    <span className="flex items-center gap-2">
                        {waiting ? (
                            <Timer size={19} />
                        ) : (
                            <Plus size={21} strokeWidth={3} />
                        )}
                        {waiting ? (
                            <span>
                                {t.rich("Sonraki istek hakkın {time} sonra", {
                                    time: (
                                        <span className="tabular-nums text-ink">
                                            {formatWait(waitLeft)}
                                        </span>
                                    ),
                                })}
                            </span>
                        ) : (
                            t("Repertuvar dışından iste")
                        )}
                    </span>
                    {!waiting && (
                        <ChevronRight size={20} />
                    )}
                </button>

                {/* Arama kutusu */}
                <div
                    inert={!open}
                    className={`absolute inset-0 flex items-center gap-2.5 rounded-md bg-line pl-4 pr-1 transition duration-300 ease-out motion-reduce:transition-none ${open ? "scale-x-100 opacity-100" : "scale-x-90 opacity-0"
                        }`}
                >
                    {sent ? (
                        <>
                            <Check size={18} className="shrink-0 text-accent" />
                            <p className="min-w-0 flex-1 truncate text-sm font-semibold">
                                {sentCount
                                    ? t("İsteğe katıldın · {n} kişi istedi: {name}", {
                                          n: sentCount,
                                          name: songTitle(sent.name),
                                      })
                                    : t("İstek gönderildi: {name}", { name: songTitle(sent.name) })}
                            </p>
                        </>
                    ) : (
                        <>
                            <Search size={18} className="shrink-0 text-muted" />
                            <input
                                ref={inputRef}
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
                                placeholder={t("Repertuvar dışı şarkı ara")}
                                aria-label={t("Şarkı ara")}
                                maxLength={MAX_SEARCH_LENGTH}
                                className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-faint"
                            />
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => setOpen(false)}
                        aria-label={t("Kapat")}
                        className="flex size-11 shrink-0 items-center justify-center text-muted transition hover:text-ink"
                    >
                        <X size={19} />
                    </button>
                </div>

                {/* Kutu açık ama henüz yazılmadı: kuralı göster */}
                {open && !sent && !active && suggested.length === 0 && (
                    <p className="absolute inset-x-0 top-12 rounded-2xl border border-line bg-surface px-4 py-3 text-xs text-muted shadow-2xl">
                        {note}
                    </p>
                )}

                {/* Henüz yazılmadı: en çok beğenilenler önerilir */}
                {open && !sent && !active && suggested.length > 0 && (
                    <div className="absolute inset-x-0 top-12 max-h-[min(24rem,55dvh)] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-1.5 shadow-2xl">
                        <p className="px-2 pb-1 pt-1.5 font-display text-[18px] font-extrabold text-ink">
                            {t("En çok beğenilenler")}
                        </p>
                        <ul>{suggested.map(row)}</ul>
                        <p className="border-t border-line px-3 pb-1.5 pt-2.5 text-xs text-faint">
                            {note}
                        </p>
                    </div>
                )}

                {/* Öneriler */}
                {active && (
                    <div className="absolute inset-x-0 top-12 max-h-[min(24rem,55dvh)] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-1.5 shadow-2xl">
                        {blocked ? (
                            <p role="alert" className="p-3 text-sm text-danger">
                                {t(BLOCKED_MESSAGE)}
                            </p>
                        ) : (
                            <>
                                {hasItems && (
                                    <ul className={fresh ? "" : "opacity-60"}>
                                        {result.items.map(row)}
                                    </ul>
                                )}

                                {!hasItems && fresh && (
                                    <p className="p-3 text-sm text-muted">
                                        {t("Sonuç yok. Şarkı adını farklı yazmayı dene.")}
                                    </p>
                                )}
                                {!hasItems && !fresh && (
                                    <p className="p-3 text-sm text-muted">{t("Aranıyor…")}</p>
                                )}
                                <p className="border-t border-line px-3 pb-1.5 pt-2.5 text-xs text-faint">
                                    {note}
                                </p>
                            </>
                        )}
                    </div>
                )}
            </div>

            {picked && (
                <RequestSheet
                    song={picked}
                    onClose={() => setPicked(null)}
                    onSent={(r) => onSent(picked, r)}
                />
            )}
        </section>
    );
}
