"use client";

import { ListMusic, MessageSquareText, Music2 } from "lucide-react";
import { useT } from "@/lib/i18n";
import type { MsgKey } from "@/lib/i18n-dict";

export type Tab = "playlist" | "requests" | "comments";

const ITEMS: { key: Tab; label: MsgKey; Icon: typeof Music2 }[] = [
    { key: "playlist", label: "Repertuvar", Icon: Music2 },
    { key: "requests", label: "İstekler", Icon: ListMusic },
    { key: "comments", label: "Yorumlar", Icon: MessageSquareText },
];

// Başparmağın altında: seçili sekme kehribar çizgi ve parlak yazı, gerisi soluk
export default function BottomNav({
    tab,
    tabs,
    unread,
    onTab,
}: {
    tab: Tab;
    /** Görünen sekmeler (playlist kapalıysa o yok) */
    tabs: Tab[];
    unread: number;
    onTab: (t: Tab) => void;
}) {
    const t = useT();
    const items = ITEMS.filter((i) => tabs.includes(i.key));
    return (
        <nav
            aria-label={t("Ana menü")}
            className="relative z-30 shrink-0 border-t border-line bg-page pb-[env(safe-area-inset-bottom)]"
        >
            <ul
                className="grid"
                style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
            >
                {items.map(({ key, label, Icon }) => {
                    const active = tab === key;
                    return (
                        <li key={key}>
                            <button
                                type="button"
                                onClick={() => onTab(key)}
                                aria-current={active ? "page" : undefined}
                                className={`-mt-px flex h-[60px] w-full flex-col items-center justify-center gap-1 border-t-[3px] transition-colors ${
                                    active ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
                                }`}
                            >
                                <span className="relative">
                                    <Icon size={20} />
                                    {key === "requests" && unread > 0 && (
                                        <span className="absolute -top-1.5 left-full -ml-1 min-w-[18px] rounded-md bg-accent px-1 text-center font-mono text-xs font-medium leading-[18px] text-on-accent">
                                            {unread > 9 ? "9+" : unread}
                                        </span>
                                    )}
                                </span>
                                <span className="max-w-full truncate px-1 font-display text-[17px] font-semibold leading-none">
                                    {t(label)}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
