"use client";

import { useState, type ReactNode } from "react";
import { useT, type T } from "@/lib/i18n";
import { rankRace, type GamePlayer, type GameRound } from "@/lib/game-types";
import { PlayerRow, millimetres, standingText } from "./shared";

type Row = { id: string; value: ReactNode; note?: ReactNode };

const secs = (ms: number) => `${(ms / 1000).toFixed(2).replace(".", ",")} sn`;

// Biten oyunun baştan sona sıralaması, her oyunda sağda kendi sonucu. Çarkta sıralama yok.
function rankingOf(round: GameRound, t: T): Row[] {
    const board = round.quiz?.board ?? round.closest?.board ?? round.words?.board;
    if (board) return board.map((s) => ({ id: s.id, ...standingText(t, s) }));
    if (round.race) {
        const { goal, progress } = round.race;
        return rankRace(progress).map((p) => ({
            id: p.id,
            value: p.finishedAt
                ? secs(Math.max(0, Date.parse(p.finishedAt) - Date.parse(round.startsAt)))
                : `${p.taps} / ${goal}`,
        }));
    }
    if (round.snake) {
        return round.snake.board.map((x) => ({
            id: x.id,
            value: t("{n} puan", { n: x.points }),
            note: secs(x.ms),
        }));
    }
    if (round.cake) {
        return round.cake.board.map((x) => ({
            id: x.id,
            value: t("{n} kat", { n: x.floors }),
            note: t("kayma {mm} mm", { mm: millimetres(x.slip) }),
        }));
    }
    if (round.song) {
        return round.song.board.map((x) => ({
            id: x.id,
            value: t("{n} puan", { n: x.points }),
            note: secs(x.ms),
        }));
    }
    if (round.ten) {
        return (round.ten.top ?? []).map((x) => ({
            id: x.id,
            value: secs(x.guess),
            note: t("fark {diff}", { diff: secs(x.diff) }),
        }));
    }
    return [];
}

// Oyun bitince: telefonda ilk 3 ve altında kendi sıram, düğmeyle herkes. Dashboard'da (full) hep herkes.
export default function Ranking({
    round,
    players,
    me = null,
    full = false,
}: {
    round: GameRound;
    players: GamePlayer[];
    me?: { id: string } | null;
    full?: boolean;
}) {
    const t = useT();
    const [open, setOpen] = useState(false);
    const rows = rankingOf(round, t);
    if (rows.length === 0) return null;

    const byId = new Map(players.map((p) => [p.id, p]));
    const mine = me ? rows.findIndex((r) => r.id === me.id) : -1;
    const all = full || open;
    const shown = all ? rows.length : 3;
    const row = (r: Row, i: number) => (
        <PlayerRow
            key={r.id}
            lead={`${i + 1}.`}
            player={byId.get(r.id)}
            mine={i === mine}
            value={r.value}
            note={r.note}
        />
    );

    return (
        <section className={`mt-3 shrink-0 rounded-2xl p-2.5 ${full ? "bg-page" : "bg-surface"}`}>
            <h3 className="flex justify-between px-1.5 pb-1 text-xs font-bold uppercase tracking-widest text-faint">
                {t("Sıralama")}
                <span className="normal-case tracking-normal">{t("{n} kişi", { n: rows.length })}</span>
            </h3>
            <ol className={`space-y-0.5 ${full ? "max-h-96 overflow-y-auto" : ""}`}>
                {rows.slice(0, shown).map(row)}
                {mine > shown && (
                    <li className="text-center text-xs leading-none text-faint" aria-hidden>
                        ⋯
                    </li>
                )}
                {mine >= shown && row(rows[mine], mine)}
            </ol>
            {me && mine < 0 && (
                <p className="px-1.5 pt-1.5 text-center text-xs text-muted">{t("Bu oyunda sıralamaya girmedin.")}</p>
            )}
            {!full && rows.length > 3 && !(rows.length === 4 && mine === 3) && (
                <button
                    type="button"
                    onClick={() => setOpen(!open)}
                    aria-expanded={open}
                    className="mt-1.5 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-raised text-xs font-extrabold text-ink transition hover:bg-line active:scale-[0.98]"
                >
                    {open ? t("Kısalt") : t("Tüm sıralamayı gör")}
                </button>
            )}
        </section>
    );
}
