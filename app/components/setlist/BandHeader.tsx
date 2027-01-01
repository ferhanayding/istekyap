"use client";

import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { SHOW_BAND } from "@/lib/brand";
import { useT } from "@/lib/i18n";
import { useSystem } from "@/lib/system-context";
import CommentButton from "../CommentButton";
import LangSwitch from "../LangSwitch";

// Başparmak için en az 44 px yüksek; çerçevesiz, sade
const TOOL =
    "flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-[4px] px-2 font-display text-[17px] font-semibold text-ink transition-colors hover:bg-raised active:bg-raised";

// Afiş başlığı: üstte uygulamanın adı ve araçlar, altında sütunu dolduran grup adı.
// Gece açıkken tek satır: göz aramaya ve listeye gitsin
export default function BandHeader() {
    const t = useT();
    const { nightOpen } = useSystem();
    return (
        <header className={`px-5 ${nightOpen ? "pt-1" : "pb-3 pt-2"}`}>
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

            {SHOW_BAND && !nightOpen && (
                // Dev yazının görünmeyen payı üstteki butonlara taşar: dokunmayı yutmasın
                <div className="@container pointer-events-none mt-2 select-none">
                    <p className="whitespace-nowrap font-display text-[34.6cqw] font-extrabold leading-[0.72] tracking-[-0.005em]">
                        LƏYSAN
                    </p>
                </div>
            )}
        </header>
    );
}
