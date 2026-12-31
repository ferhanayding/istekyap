"use client";

import { useSystem } from "@/lib/system-context";
import { useT } from "@/lib/i18n";
import { SHOW_BAND } from "@/lib/brand";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, InstagramIcon } from "./Instagram";

export default function FollowUs() {
    const { loaded, nightOpen } = useSystem();
    const t = useT();
    if (!SHOW_BAND || !loaded || nightOpen) return null;

    return (
        <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="relative mx-5 mb-1 flex shrink-0 items-center gap-3 rounded-2xl bg-[linear-gradient(110deg,#742aa2,#ad2460_75%,#d65239)] px-4 py-3 text-white transition hover:brightness-110 active:scale-[0.99]"
        >
            <InstagramIcon size={26} />
            <span className="min-w-0 flex-1 truncate text-base font-extrabold">
                {INSTAGRAM_HANDLE}
            </span>
            <span className="rounded-full bg-white px-3 py-1.5 text-sm font-bold text-[#992056]">
                {t("Takip et")}
            </span>
        </a>
    );
}
