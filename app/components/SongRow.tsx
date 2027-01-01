import type { ReactNode } from "react";
import { songTitle } from "@/lib/song-title";
import EqBars from "./EqBars";

// Bütün listelerde (repertuvar, bu gece, eski istekler, son gece) aynı setlist satırı:
//   01 [kapak]  Şarkı
//               sanatçı Yeni
//               👍 6 👎 0                [İste] [Sözler]
//               alt bilgi (durum, kaç kez istendi)
// Satıra dokunmak bir şey açmaz, sözler sadece butondan. Dar ekranda sığmayan butonlar alta iner.
export default function SongRow({
    as: Tag = "div",
    id,
    order,
    cover,
    coverAlt = "",
    name,
    artists,
    playing = false,
    dim = false,
    eager = false,
    badge,
    votes,
    meta,
    actions,
}: {
    as?: "div" | "li";
    id?: string;
    /** Sıra numarası: 1 → "01" */
    order: number;
    cover: string | null;
    coverAlt?: string;
    name: string;
    artists: string;
    /** Şu an çalıyor: numaranın yerinde çubuklar, ad vurgu renginde */
    playing?: boolean;
    /** Reddedilen: soluk ve kapak gri */
    dim?: boolean;
    /** İlk ekranda görünenler hemen, gerisi kaydırdıkça yüklenir */
    eager?: boolean;
    /** Sanatçının yanında tek kelime: Çalıyor, Çalındı, Yeni */
    badge?: string | null;
    /** Beğeni ve beğenmeme (VoteButtons) */
    votes?: ReactNode;
    /** En alt satır: durum, kaç kez istendi */
    meta?: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <Tag
            id={id}
            className={`flex gap-3 border-b border-line py-3 font-mono font-medium ${dim ? "opacity-60" : ""}`}
        >
            <span className="flex h-10 w-6 shrink-0 items-center text-[13px] tabular-nums text-muted">
                {playing ? <EqBars /> : String(order).padStart(2, "0")}
            </span>

            {cover ? (
                // Spotify'ın küçük kapakları doğrudan yüklenir (Vercel görsel kotası harcanmaz)
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={cover}
                    alt={coverAlt}
                    width={40}
                    height={40}
                    loading={eager ? "eager" : "lazy"}
                    decoding="async"
                    className={`size-10 shrink-0 object-cover ${dim ? "grayscale" : ""}`}
                />
            ) : (
                <span className="size-10 shrink-0 bg-line" />
            )}

            <div className="min-w-0 flex-1">
                <p className={`text-[15px] leading-snug ${playing ? "text-accent" : "text-ink"}`}>{songTitle(name)}</p>

                <div className="mt-0.5 flex flex-wrap items-end justify-end gap-x-2 gap-y-1.5">
                    <div className="min-w-24 flex-1">
                        <p className="truncate text-xs leading-snug text-muted">
                            {badge && <span className="text-accent">{badge} </span>}
                            {artists}
                        </p>
                        {votes && <div className="mt-1.5 flex">{votes}</div>}
                    </div>
                    {actions && (
                        <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
                    )}
                </div>

                {meta && (
                    <div className="mt-1 flex min-w-0 items-center gap-2.5 overflow-hidden whitespace-nowrap text-xs text-muted">
                        {meta}
                    </div>
                )}
            </div>
        </Tag>
    );
}
