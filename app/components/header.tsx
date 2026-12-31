"use client";

import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useSystem } from "@/lib/system-context";
import CommentButton from "./CommentButton";
import LangSwitch from "./LangSwitch";
import { SHOW_BAND, VENUE } from "@/lib/brand";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, InstagramIcon } from "./Instagram";

export default function Header() {
    const t = useT();
    // Gece kapalıyken Instagram aşağıda görünür (FollowUs), burada tekrar etmesin
    const { loaded, nightOpen } = useSystem();
    const showFollowCard = loaded && !nightOpen;
    return (
        <header className="relative shrink-0 px-5 pb-2 pt-3">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h1 className="text-[23px] font-extrabold leading-none tracking-[-1px]">
                        İstekYap<span className="text-accent">.</span>
                    </h1>
                    {/* Mekân. "uppercase" yok: sayfa Türkçe olduğu için "MAİSON" yazardı */}
                    <p className="mt-1 text-xs font-bold leading-none tracking-[2px] text-muted">{VENUE}</p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    <CommentButton />
                    <LangSwitch />
                    <Link
                        href="/dashboard"
                        aria-label={t("Dashboard girişi")}
                        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent transition hover:bg-accent/25 active:scale-95"
                    >
                        <LayoutDashboard size={16} />
                    </Link>
                </div>
            </div>

            {/* Grubun Instagram'ı: başlığın altında, telefonda da tam görünür */}
            {SHOW_BAND && !showFollowCard && (
                <a
                    href={INSTAGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`LƏYSAN Instagram: ${INSTAGRAM_HANDLE}`}
                    className="group mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[linear-gradient(90deg,#833AB4,#C13584_70%,#D6306F)] py-1 pl-2 pr-3 text-white transition hover:brightness-110 active:scale-95"
                >
                    <span>
                        <InstagramIcon size={14} />
                    </span>
                    <span className="text-xs font-bold uppercase tracking-[2px]">
                        LƏYSAN
                    </span>
                    <span className="text-xs font-semibold">
                        {INSTAGRAM_HANDLE}
                    </span>
                </a>
            )}
        </header>
    );
}
