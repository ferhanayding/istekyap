"use client";

import { Music2 } from "lucide-react";
import { LyricsButton } from "./LyricsSheet";
import EqBars from "./EqBars";
import { useT } from "@/lib/i18n";
import { songTitle } from "@/lib/song-title";

// Alt menünün hemen üstünde: şu an çalan şarkı
export default function MiniPlayer({
    title,
    cover,
    onClick,
}: {
    title: string | null;
    cover: string | null;
    onClick: () => void;
}) {
    const t = useT();
    // Başlık "Şarkı · Sanatçı" biçiminde gelir
    const cut = title ? title.lastIndexOf(" · ") : -1;
    const name = title ? (cut > 0 ? title.slice(0, cut) : title) : t("Şarkı");
    const artists = title && cut > 0 ? title.slice(cut + 3) : "";

    return (
        <div className="flex shrink-0 animate-[mini-in_0.3s_ease-out] items-center gap-2 border-t border-line bg-raised px-5 py-2 motion-reduce:animate-none">
            <button
                type="button"
                onClick={onClick}
                aria-label={t("Çalan şarkı: {name}. Listede göster", { name: songTitle(name) })}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left font-mono font-medium"
            >
                {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={cover}
                        alt=""
                        width={40}
                        height={40}
                        className="size-10 shrink-0 object-cover"
                    />
                ) : (
                    <span className="flex size-10 shrink-0 items-center justify-center bg-line">
                        <Music2 size={18} />
                    </span>
                )}
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] leading-snug text-ink">{songTitle(name)}</span>
                    <span className="flex items-center gap-2 text-xs text-muted">
                        <EqBars className="shrink-0" />
                        <span className="shrink-0 text-accent">{t("Çalıyor")}</span>
                        <span className="truncate">{artists}</span>
                    </span>
                </span>
            </button>

            <LyricsButton name={name} artists={artists} />
        </div>
    );
}
