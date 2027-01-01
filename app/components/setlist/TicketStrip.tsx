"use client";

import { SHOW_BAND } from "@/lib/brand";
import { useT } from "@/lib/i18n";
import { useSystem } from "@/lib/system-context";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "../Instagram";

// Sayfanın en üstü. Gece kapalıyken bilet: ne zaman nerede olduğumuz ve rezervasyon için Instagram.
// Özel bir gece için dashboard'daki "Sonraki sahne" kutusu doldurulursa başlıkta o yazı çıkar.
// İstekler açıkken hiç çıkmaz (yer aramaya ve listeye kalsın); arada ince bir satır nedenini söyler.
export default function TicketStrip() {
    const { loaded, nightOpen, requestsOpen, votingOpen, nextShow } = useSystem();
    const t = useT();
    if (!loaded) return <div className="mx-3 mt-3 h-[168px] rounded-[4px] bg-accent" aria-hidden />;
    if (requestsOpen) return null;

    if (nightOpen || votingOpen) {
        return (
            <p className="mx-3 mt-2 rounded-[4px] bg-accent px-3 py-1.5 font-display text-[17px] font-semibold leading-tight text-on-accent">
                <span className="font-extrabold">{votingOpen ? t("İstekler kapalı") : t("Kısa bir mola")}.</span>{" "}
                {votingOpen
                    ? t("Çalınan şarkılara oy verebilirsin.")
                    : t("Birazdan buradayız, istekler yeniden açılacak.")}
            </p>
        );
    }

    return (
        <section className="@container mx-3 mt-3 rounded-[4px] bg-accent px-4 pb-2 pt-3.5 font-display text-on-accent">
            <p className="text-balance text-[clamp(1.9rem,12cqw,2.9rem)] font-extrabold uppercase leading-[0.95]">
                {(nextShow ?? t("Her Çarşamba Sahnebar")).toLocaleUpperCase(t.locale)}
            </p>
            {SHOW_BAND && (
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="mt-2.5 block">
                    <span className="block text-[18px] font-semibold leading-tight">{t("Rezervasyon için DM yaz")}</span>
                    <span className="block pb-1.5 text-[clamp(1.75rem,10.5cqw,2.5rem)] font-extrabold leading-tight underline decoration-2 underline-offset-4">
                        {INSTAGRAM_HANDLE}
                    </span>
                </a>
            )}
        </section>
    );
}
