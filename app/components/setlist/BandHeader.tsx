"use client";

import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { SHOW_BAND } from "@/lib/brand";
import { useT } from "@/lib/i18n";
import { useSystem } from "@/lib/system-context";
import CommentButton from "../CommentButton";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "../Instagram";
import LangSwitch from "../LangSwitch";

// Başparmak için en az 44 px yüksek; çerçevesiz, sade
const TOOL =
    "flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-[4px] px-2 font-display text-[17px] font-semibold text-ink transition-colors hover:bg-raised active:bg-raised";

// Afiş başlığı: üstte uygulamanın adı ve araçlar, altında sütunu dolduran grup adı.
// Gece açıkken küçülür: yer isteğe, oyuna ve şarkılara kalsın
export default function BandHeader() {
    const t = useT();
    const { nightOpen } = useSystem();
    return (
        <header className="px-5 pb-1 pt-2">
            <div className="flex items-center justify-between gap-2">
                <h1 className="font-display text-[26px] font-extrabold leading-none">İstekYap</h1>
                <div className="-mr-2 flex items-center">
                    <CommentButton className={TOOL} />
                    <LangSwitch className={TOOL} />
                    <Link href="/dashboard" aria-label={t("Dashboard girişi")} className={TOOL}>
                        <LayoutDashboard size={17} className="text-muted" />
                    </Link>
                </div>
            </div>

            {SHOW_BAND && (
                <div className={nightOpen ? "flex items-center gap-3" : ""}>
                    {nightOpen ? (
                        <p className="font-display text-[30px] font-extrabold leading-none">LƏYSAN</p>
                    ) : (
                        // Dev yazının görünmeyen payı üstteki butonlara taşar: dokunmayı yutmasın
                        <div className="@container pointer-events-none mt-2 select-none">
                            <p className="whitespace-nowrap font-display text-[34.6cqw] font-extrabold leading-[0.72] tracking-[-0.005em]">
                                LƏYSAN
                            </p>
                        </div>
                    )}
                    <a
                        href={INSTAGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex min-h-11 min-w-0 items-center font-display text-[18px] font-semibold text-muted ${nightOpen ? "" : "mt-1"}`}
                    >
                        <span className="text-accent underline decoration-1 underline-offset-4">{INSTAGRAM_HANDLE}</span>
                        {!nightOpen && <span className="truncate">&nbsp;— {t("sahne duyuruları ve videolar")}</span>}
                    </a>
                </div>
            )}
        </header>
    );
}
