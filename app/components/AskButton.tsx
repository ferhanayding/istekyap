"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useSystem } from "@/lib/system-context";
import { formatWait, useMine } from "@/lib/my-requests";
import { useT } from "@/lib/i18n";
import { songTitle } from "@/lib/song-title";
import { useToast } from "./Toast";
import RequestSheet, { type SentResult } from "./RequestSheet";

// Listedeki bir şarkıyı isteme (playlist, eski istekler) ya da bu geceki listede başkasının
// isteğine katılma ("Ben de"). Dokununca not yazılabilen küçük kutu açılır, istek oradan gider.
export default function AskButton({
    id,
    name: rawName,
    artists,
    cover,
    join = false,
}: {
    id: string;
    name: string;
    /** Açılan kutuda şarkının altında */
    artists?: string;
    cover?: string | null;
    /** Bu geceki listede: başkasının isteğine katıl */
    join?: boolean;
}) {
    const { requestsOpen, played: playedTonight } = useSystem();
    const mine = useMine();
    const name = songTitle(rawName);
    // Bu gece çalındı: tekrar istenemez
    const played = playedTonight.has(id);
    const toast = useToast();
    const t = useT();
    const [sheet, setSheet] = useState(false);
    const [sent, setSent] = useState(false);

    if (!requestsOpen && !played) return null;

    function ask() {
        // Hakkı dolmuşsa kutuyu açmadan söyle
        const left = Math.ceil((mine.waitUntil - Date.now()) / 1000);
        if (mine.waiting && left > 0) {
            toast.info(t("Sonraki istek hakkın {time} sonra açılacak.", { time: formatWait(left) }));
            return;
        }
        setSheet(true);
    }

    function onSent(r: SentResult) {
        setSheet(false);
        setSent(true);
        toast.success(
            r.count
                ? t("İsteğe katıldın · {n} kişi istedi: {name}", { n: r.count, name })
                : t("İstek gönderildi: {name}", { name }),
        );
    }

    const done = sent || mine.ids.has(id);
    const dim = played || mine.waiting;
    return (
        <>
            <button
                type="button"
                onClick={ask}
                disabled={done || played}
                aria-haspopup="dialog"
                aria-label={
                    join
                        ? t("{name} şarkısını ben de istiyorum", { name })
                        : t("{name} şarkısını iste", { name })
                }
                className={`relative flex h-9 min-w-12 shrink-0 items-center justify-center gap-1 rounded-md px-3 font-display text-[17px] font-extrabold leading-none transition after:absolute after:-inset-y-1 after:inset-x-0 enabled:active:scale-95 ${
                    done
                        ? "bg-transparent px-1! text-accent"
                        : dim
                          ? "bg-raised text-faint"
                          : "bg-accent text-on-accent disabled:opacity-60"
                }`}
            >
                {done ? (
                    t("İstedin")
                ) : played ? (
                    t("Çalındı")
                ) : join ? (
                    <>
                        <Plus size={13} strokeWidth={3} />
                        {t("Ben de")}
                    </>
                ) : (
                    t("İste")
                )}
            </button>

            {sheet && (
                <RequestSheet
                    song={{ id, name, artists, cover }}
                    join={join}
                    onClose={() => setSheet(false)}
                    onSent={onSent}
                />
            )}
        </>
    );
}
