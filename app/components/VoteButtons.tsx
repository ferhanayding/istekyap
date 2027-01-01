"use client";

import { ThumbsDown, ThumbsUp } from "lucide-react";
import type { MyVote } from "@/lib/use-votes";
import { useT } from "@/lib/i18n";
import { songTitle } from "@/lib/song-title";
import { useToast } from "./Toast";

// Her şarkı satırında durur. Sayılar bugüne kadarki toplamdır, her zaman görünür;
// oy sadece bu gece çalınmış şarkıya ve oylama açıkken verilebilir, o zaman ikisi de düğme olur.
export default function VoteButtons({
    id,
    name: rawName,
    likes,
    dislikes,
    mine,
    played,
    votingOpen,
    onVote,
}: {
    id: string;
    name: string;
    likes: number;
    dislikes: number;
    mine: MyVote;
    played: boolean;
    votingOpen: boolean;
    onVote: (id: string, value: 1 | -1) => void;
}) {
    const t = useT();
    const toast = useToast();
    const name = songTitle(rawName);
    if (!played || !votingOpen) {
        // Şimdi oy verilemez: dokunan nedenini görsün, bozuk sanmasın
        const why = () =>
            toast.info(
                votingOpen ? t("Bu şarkı henüz çalınmadı. Çalınca oy verebilirsin.") : t("Oylama şu an kapalı.")
            );
        const quiet =
            "relative inline-flex items-center gap-1.5 text-[13px] tabular-nums text-muted after:absolute after:-inset-x-1.5 after:-inset-y-3";
        return (
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={why}
                    aria-label={`${t("{name} şarkısını beğen", { name })} (${likes})`}
                    className={quiet}
                >
                    <ThumbsUp size={14} aria-hidden /> {likes}
                </button>
                <button
                    type="button"
                    onClick={why}
                    aria-label={`${t("{name} şarkısını beğenme", { name })} (${dislikes})`}
                    className={quiet}
                >
                    <ThumbsDown size={14} aria-hidden /> {dislikes}
                </button>
            </div>
        );
    }

    const base =
        "relative flex h-9 min-w-11 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] tabular-nums transition after:absolute after:-inset-y-1 after:inset-x-0 active:scale-95";

    return (
        <div className="flex items-center gap-1.5">
            <button
                type="button"
                onClick={() => onVote(id, 1)}
                aria-pressed={mine === 1}
                aria-label={`${t("{name} şarkısını beğen", { name })} (${likes})`}
                className={`${base} ${mine === 1 ? "bg-accent text-on-accent" : "bg-line text-ink"}`}
            >
                <ThumbsUp size={15} fill={mine === 1 ? "currentColor" : "none"} aria-hidden />
                {likes}
            </button>

            <button
                type="button"
                onClick={() => onVote(id, -1)}
                aria-pressed={mine === -1}
                aria-label={`${t("{name} şarkısını beğenme", { name })} (${dislikes})`}
                className={`${base} ${mine === -1 ? "bg-danger text-on-accent" : "bg-line text-muted"}`}
            >
                <ThumbsDown size={15} fill={mine === -1 ? "currentColor" : "none"} aria-hidden />
                {dislikes}
            </button>
        </div>
    );
}
