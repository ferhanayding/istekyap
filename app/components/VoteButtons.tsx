"use client";

import { ThumbsDown, ThumbsUp } from "lucide-react";
import type { MyVote } from "@/lib/use-votes";
import { useT } from "@/lib/i18n";

// Her şarkı kartında durur. Sayılar bugüne kadarki toplamdır, her zaman görünür;
// oy sadece bu gece çalınmış şarkıya ve oylama açıkken verilebilir.
export default function VoteButtons({
    id,
    name,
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
    if (!played || !votingOpen) {
        return (
            <span
                role="img"
                aria-label={t("{likes} beğeni, {dislikes} beğenmeme", { likes, dislikes })}
                className="mr-1 inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-muted"
            >
                <ThumbsUp size={14} aria-hidden /> {likes}
                <ThumbsDown size={14} className="ml-1" aria-hidden /> {dislikes}
            </span>
        );
    }

    const base = "flex h-9 min-w-11 items-center justify-center gap-1 rounded-full px-2 text-xs font-bold tabular-nums transition active:scale-95";

    return (
        <div className="flex shrink-0 items-center gap-1">
            <button
                type="button"
                onClick={() => onVote(id, 1)}
                aria-pressed={mine === 1}
                aria-label={`${t("{name} şarkısını beğen", { name })} (${likes})`}
                className={`${base} ${mine === 1 ? "bg-accent/20 text-accent" : "bg-raised text-muted"}`}
            >
                <ThumbsUp size={13} fill={mine === 1 ? "currentColor" : "none"} />
                {likes}
            </button>

            <button
                type="button"
                onClick={() => onVote(id, -1)}
                aria-pressed={mine === -1}
                aria-label={`${t("{name} şarkısını beğenme", { name })} (${dislikes})`}
                className={`${base} ${mine === -1 ? "bg-danger/20 text-danger" : "bg-raised text-muted"}`}
            >
                <ThumbsDown size={13} fill={mine === -1 ? "currentColor" : "none"} />
                {dislikes}
            </button>
        </div>
    );
}
