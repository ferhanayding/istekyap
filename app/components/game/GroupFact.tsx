"use client";

import { useEffect, useState } from "react";
import { SHOW_BAND } from "@/lib/brand";
import { GROUP_FACTS } from "@/lib/group-facts";
import { useT } from "@/lib/i18n";

// Rastgele ama az önce bu telefonda çıkan cümle hemen tekrarlanmaz
let last = -1;
function nextFact() {
    const others = GROUP_FACTS.map((_, i) => i).filter((i) => i !== last);
    last = others[Math.floor(Math.random() * others.length)] ?? 0;
    return GROUP_FACTS[last];
}

// Beklerken okunan küçük bilgi. everyMs verilirse o aralıkla değişir, verilmezse hep aynı kalır.
export default function GroupFact({
    everyMs,
    plain = false,
    className = "",
}: {
    everyMs?: number;
    /** Sadece cümle: başlıksız, rengi bulunduğu yerden alır (yılanın telefon ekranı) */
    plain?: boolean;
    className?: string;
}) {
    const t = useT();
    const [fact, setFact] = useState(nextFact);
    useEffect(() => {
        if (!everyMs || !SHOW_BAND) return;
        const timer = setInterval(() => {
            if (!document.hidden) setFact(nextFact());
        }, everyMs);
        return () => clearInterval(timer);
    }, [everyMs]);

    if (!SHOW_BAND) return null;
    if (plain) return <p className={className}>{fact[t.lang]}</p>;
    return (
        <div className={className}>
            <p className="font-display text-[15px] font-semibold leading-tight text-accent">{t("Biliyor muydun?")}</p>
            <p
                key={fact.tr}
                className="animate-[mini-in_0.3s_ease-out] text-balance text-[15px] font-bold leading-snug text-ink motion-reduce:animate-none"
            >
                {fact[t.lang]}
            </p>
        </div>
    );
}
