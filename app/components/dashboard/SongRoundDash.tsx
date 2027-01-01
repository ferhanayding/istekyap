"use client";

import type { ReactNode } from "react";
import { type GamePlayer, type GameRound } from "@/lib/game-types";
import SongPicker from "./SongPicker";

const secs = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} sn`;

// Şarkıyı Bil, grubun tarafı: çalan şarkı ve bilenler, "Şarkıyı bitir", sonra sıradaki şarkı
export default function SongRoundDash({
    round,
    players,
    now,
    busy,
    name,
    act,
}: {
    round: GameRound;
    players: Map<string, GamePlayer>;
    now: number;
    busy: boolean;
    name: (p: GamePlayer | undefined | null) => ReactNode;
    act: (body: Record<string, unknown>) => Promise<void>;
}) {
    const game = round.song;
    const index = (game?.steps.length ?? 0) - 1;
    const step = game?.steps[index];
    if (!game || !step) return null;
    const running = round.status === "running";
    const last = game.steps.length >= game.total;
    const waiting = now > 0 && now < Date.parse(step.startsAt);

    if (!running) {
        const wish = game.pick === undefined ? undefined : game.steps[game.pick];
        return (
            <div className="mt-2 text-sm">
                <p className="text-xs text-muted">{game.steps.map((s) => s.name).join(" · ")}</p>
                {round.winner && (
                    <p className="mt-2 rounded-lg bg-page p-3 text-center">
                        {wish ? (
                            <>
                                {name(round.winner)} bunu istiyor:
                                <span className="mt-0.5 block font-display text-2xl font-extrabold text-accent">{wish.name}</span>
                                <span className="block text-xs text-muted">{wish.artists}</span>
                            </>
                        ) : (
                            <span className="text-muted">Kazanan telefonundan şarkısını seçiyor…</span>
                        )}
                    </p>
                )}
            </div>
        );
    }

    return (
        <div className="mt-2 text-sm">
            <p className="rounded-lg bg-page p-3 text-center">
                <span className="block text-xs text-muted">
                    {step.endedAt ? "Cevap" : waiting ? "Hazırlanın, sayaç bitince çalın" : "Şimdi çalın"}
                </span>
                <span className="mt-0.5 block font-display text-2xl font-extrabold text-accent">{step.name}</span>
                <span className="block text-xs text-muted">{step.artists}</span>
            </p>

            <p className="mt-2 text-xs font-bold text-muted">
                {step.known.length ? `${step.known.length} kişi bildi` : step.endedAt ? "Kimse bilemedi" : "Henüz bilen yok"}
            </p>
            <ol className="mt-1 space-y-0.5 text-sm">
                {step.known.slice(0, 5).map((k, i) => (
                    <li key={k.id} className="flex items-center gap-2">
                        <span className="w-5 text-right text-xs font-extrabold text-faint">{i + 1}.</span>
                        {name(players.get(k.id))}
                        <span className="ml-auto text-xs tabular-nums text-muted">{secs(k.ms)}</span>
                    </li>
                ))}
            </ol>

            {(!step.endedAt || last) && (
                <button
                    type="button"
                    disabled={busy || waiting}
                    onClick={() => void act({ action: "song-end", step: index })}
                    className="mt-3 flex h-12 w-full items-center justify-center rounded-full bg-accent px-3 text-base font-extrabold text-on-accent transition active:scale-[0.98] disabled:opacity-50"
                >
                    {step.endedAt ? "Kazananı göster" : last ? "Bitir ve kazananı göster" : "Şarkıyı bitir"}
                </button>
            )}

            {step.endedAt && !last && (
                <>
                    {game.board.length > 0 && (
                        <div className="mt-3 rounded-lg bg-page p-2 text-xs">
                            {game.board.slice(0, 3).map((s, i) => (
                                <p key={s.id} className="flex items-center gap-2 py-0.5">
                                    <span className="w-5 text-right font-extrabold text-faint">{i + 1}.</span>
                                    {name(players.get(s.id))}
                                    <span className="ml-auto tabular-nums text-muted">
                                        {s.points} puan · {secs(s.ms)}
                                    </span>
                                </p>
                            ))}
                        </div>
                    )}
                    <p className="mt-3 font-extrabold text-ink">
                        Sıradaki şarkı ({index + 2}/{game.total})
                    </p>
                    <SongPicker
                        used={game.steps.map((s) => s.name ?? "")}
                        disabled={busy}
                        label="Başlat"
                        onStart={(song) => act({ action: "song-next", song })}
                    />
                </>
            )}
        </div>
    );
}
