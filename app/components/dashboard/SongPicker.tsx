"use client";

import { useEffect, useState } from "react";
import { fetchTimed } from "@/lib/use-poll";
import { songTitle } from "@/lib/song-title";

type Song = { id: string; name: string; artists: string };

// Şarkıyı Bil: çalınacak şarkı repertuvardan seçilir, ayrı düğmeyle başlatılır (yanlış dokunuş
// oyunu başlatmasın). used: bu oyunda sorulanlar, yeniden seçilmez.
export default function SongPicker({
    used = [],
    disabled,
    label,
    onStart,
}: {
    used?: string[];
    disabled: boolean;
    label: string;
    onStart: (id: string) => Promise<void>;
}) {
    const [songs, setSongs] = useState<Song[] | null>(null);
    const [failed, setFailed] = useState(0);
    const [picked, setPicked] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;
        let retry: ReturnType<typeof setTimeout> | undefined;
        fetchTimed("/api/playlist")
            .then(async (res) => {
                if (!res.ok) throw new Error();
                const data = (await res.json()) as { tracks: Song[] };
                if (alive) setSongs(data.tracks);
            })
            .catch(() => {
                if (alive) retry = setTimeout(() => setFailed((n) => n + 1), 3_000);
            });
        return () => {
            alive = false;
            clearTimeout(retry);
        };
    }, [failed]);

    const song = songs?.find((s) => s.id === picked && !used.includes(songTitle(s.name)));

    return (
        <div className="mt-3">
            {!songs ? (
                <p className="rounded-lg bg-page px-3 py-4 text-center text-xs text-muted">
                    {failed ? "Liste alınamadı, yeniden deneniyor…" : "Liste yükleniyor…"}
                </p>
            ) : (
                <div role="radiogroup" aria-label="Çalınacak şarkı" className="max-h-72 space-y-0.5 overflow-y-auto rounded-lg bg-page p-1.5">
                    {songs.map((s, i) => {
                        const on = s.id === song?.id;
                        const asked = used.includes(songTitle(s.name));
                        return (
                            <button
                                key={s.id}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                disabled={asked}
                                onClick={() => setPicked(s.id)}
                                className={`flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition disabled:opacity-40 ${
                                    on ? "bg-accent text-on-accent" : "text-ink enabled:hover:bg-raised"
                                }`}
                            >
                                <span className="w-6 shrink-0 text-right text-xs font-bold tabular-nums opacity-60">{i + 1}</span>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-extrabold">{songTitle(s.name)}</span>
                                    <span className="block truncate text-[11px] opacity-70">{asked ? "Bu oyunda soruldu" : s.artists}</span>
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
            <button
                type="button"
                disabled={disabled || !song}
                onClick={() => song && void onStart(song.id).then(() => setPicked(null))}
                className="mt-3 flex h-12 w-full items-center justify-center rounded-full bg-accent px-3 text-base font-extrabold text-on-accent transition active:scale-[0.98] disabled:opacity-50"
            >
                <span className="truncate">{song ? `${label}: ${songTitle(song.name)}` : "Önce şarkıyı seç"}</span>
            </button>
        </div>
    );
}
