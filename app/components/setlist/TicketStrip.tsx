"use client";

import { useEffect, useState, type ReactNode } from "react";
import { SHOW_BAND } from "@/lib/brand";
import { formatWeekday, useT, type T } from "@/lib/i18n";
import { countdown, parseShow } from "@/lib/show-time";
import { useSystem } from "@/lib/system-context";
import EqBars from "../EqBars";

/** Saat telefonda okunur: sunucudaki hazır sayfada 0, açılınca gerçek an */
function useNow(everyMs: number): number {
    const [now, setNow] = useState(0);
    useEffect(() => {
        const tick = () => setNow(Date.now());
        const first = setTimeout(tick, 0);
        const timer = setInterval(tick, everyMs);
        return () => {
            clearTimeout(first);
            clearInterval(timer);
        };
    }, [everyMs]);
    return now;
}

type Ticket = { title: string; call: string; stub?: ReactNode };

function Left({ big, small }: { big: string; small: string }) {
    return (
        <>
            <span className="text-[26px] font-extrabold leading-none">{big}</span>
            <span className="mt-1 text-sm font-semibold leading-none">{small}</span>
        </>
    );
}

// Gece kapalıyken: dashboard'daki "sonraki sahne" yazısı. Gün ve saat okunabiliyorsa geri sayım da çıkar
function nextShowTicket(t: T, text: string | null, now: number): Ticket {
    const call = t("Şarkını şimdiden seç, sahne başlayınca iste.");
    if (!text) {
        return {
            title: t("Sahne tarihi yakında"),
            call: SHOW_BAND ? t("Yeni tarihi Instagram'da duyuruyoruz.") : call,
        };
    }
    const show = now > 0 ? parseShow(text, now) : null;
    if (!show) return { title: text, call };

    const time = new Intl.DateTimeFormat("tr-TR", {
        timeZone: "Europe/Istanbul",
        hour: "2-digit",
        minute: "2-digit",
    }).format(show.at);
    const title = `${formatWeekday(t, show.at)} ${time}`;
    const left = countdown(show.at, now);
    if (left.over) return { title: t("Birazdan başlıyoruz"), call };

    const parts = [
        left.days > 0 && t("{n} gün", { n: left.days }),
        left.hours > 0 && t("{n} saat", { n: left.hours }),
        left.days === 0 && left.minutes > 0 && t("{n} dakika", { n: left.minutes }),
    ].filter((p) => p !== false);
    return {
        title,
        // Yer yazıldıysa çağrının önünde durur
        call: show.extra ? `${show.extra}. ${call}` : call,
        stub: <Left big={parts[0]} small={parts[1] ? `${parts[1]} ${t("kaldı")}` : t("kaldı")} />,
    };
}

// Sayfanın en üstü: sahne bileti. Solda gün ve çağrı, koparılan uçta geri sayım.
export default function TicketStrip() {
    const { loaded, nightOpen, requestsOpen, votingOpen, nextShow } = useSystem();
    const t = useT();
    const now = useNow(15_000);
    if (!loaded) return <div className="mx-3 mt-3 h-24 rounded-[4px] bg-accent" aria-hidden />;

    const ticket: Ticket = requestsOpen
        ? { title: t("Şimdi sahnedeyiz"), call: t("İstekler açık") }
        : votingOpen
          ? { title: t("İstekler kapalı"), call: t("Çalınan şarkılara oy verebilirsin.") }
          : nightOpen
            ? { title: t("Kısa bir mola"), call: t("Birazdan buradayız, istekler yeniden açılacak.") }
            : nextShowTicket(t, nextShow, now);

    // Gece açıkken tek satırlık ince şerit
    if (nightOpen) {
        return (
            <section className="mx-3 mt-3 flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-[4px] bg-accent px-3 py-2 font-display text-on-accent">
                <p className="flex items-center gap-2.5 text-[20px] font-extrabold uppercase leading-none">
                    {requestsOpen && <EqBars className="h-4 [&>span]:bg-on-accent" />}
                    {ticket.title.toLocaleUpperCase(t.locale)}
                </p>
                <p className="ml-auto text-[16px] font-semibold leading-tight">{ticket.call}</p>
            </section>
        );
    }

    return (
        <section
            className={`@container mx-3 mt-3 flex shrink-0 rounded-[4px] bg-accent text-on-accent ${ticket.stub ? "ticket-notch" : ""}`}
        >
            <div className="min-w-0 flex-1 px-4 py-3.5">
                <p className="text-balance font-display text-[clamp(1.9rem,10cqw,2.6rem)] font-extrabold uppercase leading-[0.92]">
                    {ticket.title.toLocaleUpperCase(t.locale)}
                </p>
                <p className="mt-1.5 font-display text-[17px] font-semibold leading-tight">{ticket.call}</p>
            </div>
            {ticket.stub && (
                <div className="flex w-24 shrink-0 flex-col items-center justify-center border-l-2 border-dashed border-on-accent/45 px-1 text-center font-display uppercase">
                    {ticket.stub}
                </div>
            )}
        </section>
    );
}
