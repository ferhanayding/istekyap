"use client";

import { useState } from "react";
import type { GameStats } from "@/lib/stats-types";

// Dashboard → İstatistik: seçili aralıkta (bu gece / tüm zamanlar) oynanan oyunlar (lib/game-stats.ts)

const KINDS: Record<string, string> = {
    race: "At yarışı",
    ten: "Tam 10 saniye",
    wheel: "Şans çarkı",
    quiz: "Soru",
    insta: "Instagram",
    majority: "Çoğunluk Ne Dedi?",
    closest: "Kim daha yakın",
    words: "İsim Şehir",
    snake: "Yılan",
    cake: "Pasta Kulesi",
    math: "Matematik",
    song: "Şarkıyı Bil",
    tug: "Halat çekme",
};
const kindName = (kind: string) => KINDS[kind] ?? kind;

const SHOWN = 10;
const timeFmt = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short" });

const title = "text-xs font-bold text-muted";

export default function GameStatsCard({ stats: s, showDay }: { stats: GameStats; showDay: boolean }) {
    const [all, setAll] = useState(false);
    const games = all ? s.games : s.games.slice(0, SHOWN);
    const tiles: [string, number][] = [
        ["Oynayan kişi", s.people],
        ["Oynanan oyun", s.games.length],
        ["En kalabalık oyun", s.peak],
        ["Oyun başına ortalama", Math.round(s.average ?? 0)],
        ["Farklı kazanan", s.winners],
        ["Çarktan ödül", s.prizes],
    ];

    return (
        <section className="rounded-lg bg-surface p-4" aria-label="Oyun istatistikleri">
            <p className="text-base font-bold text-ink">Oyunlar</p>
            {s.games.length === 0 && s.people === 0 ? (
                <p className="mt-1 text-xs text-muted">Henüz oyun oynanmadı.</p>
            ) : (
                <>
                    <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-4">
                        {tiles.map(([label, value]) => (
                            <div key={label} className="flex flex-col-reverse justify-end">
                                <dt className="text-xs text-muted">{label}</dt>
                                <dd className="text-2xl font-extrabold tabular-nums text-ink">{value}</dd>
                            </div>
                        ))}
                    </dl>

                    {s.byKind.length > 0 && (
                        <>
                            <p className={`mt-5 ${title}`}>Hangi oyun ne kadar tuttu</p>
                            <ul className="mt-1 divide-y divide-line">
                                {s.byKind.map((k) => (
                                    <li key={k.kind} className="flex items-center gap-3 py-2 text-sm">
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate font-semibold text-ink">{kindName(k.kind)}</span>
                                            <span className="block text-xs text-muted">Ortalama {Math.round(k.average)}, en çok {k.max} kişi</span>
                                        </span>
                                        <span className="shrink-0 font-extrabold tabular-nums text-ink">{k.games} kez</span>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}

                    {s.champions.length > 0 && (
                        <>
                            <p className={`mt-5 ${title}`}>En çok kazananlar</p>
                            <ol className="mt-1 divide-y divide-line">
                                {s.champions.map((c, i) => (
                                    <li key={i} className="flex items-baseline gap-3 py-2 text-sm">
                                        <span className="w-4 shrink-0 text-xs font-extrabold tabular-nums text-faint">{i + 1}</span>
                                        <span className="min-w-0 flex-1 truncate font-semibold text-ink">{c.name}</span>
                                        <span className="shrink-0 text-xs text-muted">{c.games} oyunda</span>
                                        <span className="w-24 shrink-0 whitespace-nowrap text-right font-extrabold tabular-nums text-ink">{c.wins} galibiyet</span>
                                    </li>
                                ))}
                            </ol>
                        </>
                    )}

                    {games.length > 0 && (
                        <>
                            <p className={`mt-5 ${title}`}>Oynanan oyunlar</p>
                            <ul className="mt-1 divide-y divide-line">
                                {games.map((g) => (
                                    <li key={g.id} className="flex items-start gap-3 py-2 text-sm">
                                        <span className="w-11 shrink-0 text-xs leading-5 tabular-nums text-faint">
                                            {showDay && <span className="block">{dayFmt.format(new Date(g.at))}</span>}
                                            {timeFmt.format(new Date(g.at))}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate font-semibold text-ink">{kindName(g.kind)}</span>
                                            <span className="block truncate text-xs text-muted">
                                                {g.winner ? `Kazanan: ${g.winner}` : "Kazanan yok"}
                                                {g.result && ` · ${g.result}`}
                                                {g.prize && ` · ${g.prize}`}
                                            </span>
                                        </span>
                                        <span className="shrink-0 font-extrabold tabular-nums text-ink">{g.players} kişi</span>
                                    </li>
                                ))}
                            </ul>
                            {s.games.length > SHOWN && (
                                <button
                                    type="button"
                                    onClick={() => setAll(!all)}
                                    className="mt-2 h-9 w-full rounded-full bg-raised text-xs font-bold text-ink transition hover:bg-line"
                                >
                                    {all ? "Daha az göster" : `Hepsini göster (${s.games.length})`}
                                </button>
                            )}
                        </>
                    )}
                </>
            )}
        </section>
    );
}
