"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Star } from "lucide-react";
import { useLive } from "@/lib/live-client";
import { timeAgo, useT } from "@/lib/i18n";
import {
    COMMENT_SENT_EVENT,
    type CommentsResponse,
    type PublicComment,
} from "@/lib/visitor-types";
import CommentButton from "./CommentButton";

// Herkese açık yorumlar: ortalama puan ve en yeni yazılı yorumlar.
// Sekme ilk açıldığında yüklenir; açıkken yeni yorum gelince ya da silinince tazelenir.
export default function CommentsTab({ active }: { active: boolean }) {
    const [data, setData] = useState<CommentsResponse | null>(null);
    const [failed, setFailed] = useState(false);
    const [now, setNow] = useState(0);
    const t = useT();

    // v: canlı sinyalin sürümü (herkes aynı adresi ister, CDN tek cevap verir)
    const load = useCallback(async (v?: number) => {
        try {
            const res = await fetch(v ? `/api/comments?v=${v}` : "/api/comments");
            const d = (await res.json()) as CommentsResponse | null;
            if (!res.ok || !d || !Array.isArray(d.items)) throw new Error();
            setData(d);
            setFailed(false);
            setNow(Date.now());
        } catch {
            setFailed(true);
        }
    }, []);

    // Sekmeye her geçişte tazele
    useEffect(() => {
        if (!active) return;
        const timer = setTimeout(() => void load(), 0);
        return () => clearTimeout(timer);
    }, [active, load]);

    const activeRef = useRef(active);
    useEffect(() => {
        activeRef.current = active;
    }, [active]);
    useLive("comments", (v) => {
        if (activeRef.current) void load(v);
    });

    // Kendi yorumum hemen görünsün (canlı sinyali beklemeden, önbelleği atlayarak)
    useEffect(() => {
        const onSent = () => void load(Date.now());
        window.addEventListener(COMMENT_SENT_EVENT, onSent);
        return () => window.removeEventListener(COMMENT_SENT_EVENT, onSent);
    }, [load]);

    return (
        <section>
            {/* Ortalama ve "Yorum yap" */}
            <div className="flex items-center gap-4 border-b-2 border-line pb-4 pt-1">
                <span className="font-display text-[56px] font-extrabold leading-[0.8] tabular-nums">
                    {data && data.count > 0 ? data.average.toFixed(1) : "–"}
                </span>
                <span className="min-w-0 flex-1">
                    <Stars value={data?.average ?? 0} size={16} />
                    <span className="mt-1 block truncate font-mono text-[13px] font-medium text-muted">
                        {t("{n} değerlendirme", { n: data?.count ?? 0 })}
                    </span>
                </span>
                <CommentButton className="flex h-11 shrink-0 items-center gap-2 rounded-md bg-accent px-3.5 font-display text-[18px] font-extrabold text-on-accent transition active:scale-95" />
            </div>

            <div>
                {failed && !data ? (
                    <p className="py-5 text-base text-muted">
                        {t("Yorumlar alınamadı.")}{" "}
                        <button
                            type="button"
                            onClick={() => void load()}
                            className="font-bold text-ink"
                        >
                            {t("Tekrar dene")}
                        </button>
                    </p>
                ) : !data ? (
                    <CommentsLoading />
                ) : data.items.length === 0 ? (
                    <p className="py-5 text-base text-muted">
                        {t("Henüz yorum yok. İlk yorumu sen yaz!")}
                    </p>
                ) : (
                    <ul>
                        {data.items.map((c) => (
                            <CommentItem key={c.id} c={c} now={now} />
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}

function CommentItem({ c, now }: { c: PublicComment; now: number }) {
    const t = useT();
    const name = c.name || t("Anonim");
    return (
        <li className="border-b border-line py-4">
            <p className="whitespace-pre-line break-words text-base leading-normal text-ink">{c.message}</p>
            <div className="mt-2 flex items-center gap-3 text-muted">
                <Stars value={c.rating} size={12} />
                <span className="min-w-0 truncate font-display text-[17px] font-semibold leading-tight">{name}</span>
                {now > 0 && (
                    <span className="ml-auto shrink-0 font-mono text-xs font-medium">{timeAgo(t, c.createdAt, now)}</span>
                )}
            </div>
        </li>
    );
}

// 4.6 → dört dolu, biri yarıdan fazla dolu
function Stars({ value, size }: { value: number; size: number }) {
    const t = useT();
    const rounded = Math.round(value * 2) / 2;
    return (
        <span
            className="flex items-center gap-0.5"
            role="img"
            aria-label={t("5 üzerinden {n}", { n: rounded })}
        >
            {[1, 2, 3, 4, 5].map((n) => {
                const fill = rounded >= n ? 1 : rounded >= n - 0.5 ? 0.5 : 0;
                return (
                    <span key={n} className="relative inline-flex" aria-hidden>
                        <Star size={size} strokeWidth={2} className="text-faint" />
                        {fill > 0 && (
                            <span
                                className="absolute inset-y-0 left-0 overflow-hidden"
                                style={{ width: `${fill * 100}%` }}
                            >
                                <Star
                                    size={size}
                                    strokeWidth={2}
                                    className="text-accent"
                                    fill="currentColor"
                                />
                            </span>
                        )}
                    </span>
                );
            })}
        </span>
    );
}

function CommentsLoading() {
    return (
        <div aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="animate-pulse space-y-2.5 border-b border-line py-4 motion-reduce:animate-none">
                    <div className="h-4 w-5/6 bg-line" />
                    <div className="h-3 w-1/3 bg-line" />
                </div>
            ))}
        </div>
    );
}
