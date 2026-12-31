"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/lib/i18n";
import { DISPLAY_MS, SPIN_MS, prizeColor, slices, type PrizeSpin } from "@/lib/prizes";
import { useServerNow } from "./shared";

export default function PrizeWheel({ spin, winner, offset }: {
    spin: PrizeSpin; winner: string; offset: number;
}) {
    const [closed, setClosed] = useState(false);
    if (closed) return null;
    return <Spin spin={spin} winner={winner} offset={offset} close={() => setClosed(true)} />;
}

function Spin({ spin, winner, offset, close }: {
    spin: PrizeSpin; winner: string; offset: number; close: () => void;
}) {
    const t = useT();
    const now = useServerNow(offset, 33);
    const dialog = useRef<HTMLDialogElement>(null);
    const expired = now >= spin.start + DISPLAY_MS;
    useEffect(() => {
        if (expired) close();
    }, [expired, close]);
    useEffect(() => {
        const node = dialog.current;
        node?.showModal();
        return () => node?.close();
    }, []);
    const parts = slices(spin.weights);
    const target = parts.find(p => p.i === spin.index);
    if (!target) return null;
    const progress = Math.min(1, Math.max(0, (now - spin.start) / SPIN_MS));
    const done = progress === 1;
    const angle = (6 * 360 - target.mid) * (1 - (1 - progress) ** 3);
    const gradient = parts.map(s => prizeColor(s.i) + " " + s.from + "deg " + s.to + "deg").join(",");
    // Ödül adları dashboard'dan yazılır: sözlükte varsa çevrilir, yoksa olduğu gibi
    const item = (i: number) => spin.items[i] ?? { label: "?", icon: "🎁" };
    return createPortal(
        <dialog ref={dialog} aria-label={t("Ödül çarkı")} onCancel={close}
            className="fixed inset-0 m-auto max-h-[94dvh] w-[min(92vw,390px)] overflow-x-hidden rounded-3xl border border-line bg-surface p-5 text-center text-ink shadow-2xl backdrop:bg-black/85">
            <button type="button" aria-label={t("Kapat")} onClick={close}
                className="absolute top-2 right-2 size-10 rounded-full text-2xl text-muted">×</button>
            <p className="text-xs font-bold tracking-widest text-accent uppercase">{t("Ödül çarkı")}</p>
            <p className="mt-1 truncate px-4 text-2xl font-extrabold">🏆 {winner}</p>
            <div className="relative mx-auto my-5 aspect-square w-[min(70vw,40dvh,290px)]">
                <div className="absolute -top-2 left-1/2 z-10 -translate-x-1/2 border-x-[12px] border-t-[22px] border-x-transparent border-t-ink drop-shadow-lg" />
                <div className="absolute inset-0 rounded-full border-4 border-ink shadow-xl motion-reduce:rotate-(--still-angle)!"
                    style={{ background: "conic-gradient(" + gradient + ")", rotate: angle + "deg", "--still-angle": done ? -target.mid + "deg" : "0deg" } as React.CSSProperties}>
                    {parts.map(({ i, mid, from, to }) => (
                        <div key={i} className="absolute inset-0 flex justify-center pt-[7%]"
                            style={{ transform: "rotate(" + mid + "deg)" }}>
                            {to - from >= 12 && <span className={to - from < 25 ? "text-base" : "text-3xl"}>{item(i).icon}</span>}
                        </div>
                    ))}
                </div>
                <div className="absolute inset-[39%] grid place-items-center rounded-full border-2 border-ink bg-page text-2xl">🎁</div>
            </div>
            <div role="status" className="mb-3 text-lg font-extrabold text-accent">
                {done ? <>{item(spin.index).icon} {t.server(item(spin.index).label)}</>
                    : now < spin.start ? t("Çark hazırlanıyor…") : t("Çark dönüyor…")}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
                {parts.map(({ i }) => (
                    <span key={i} className="rounded-xl bg-page px-2 py-1 text-xs font-semibold" style={{color: prizeColor(i)}}>
                        {item(i).icon} {t.server(item(i).label)}
                    </span>
                ))}
            </div>
        </dialog>, document.body
    );
}
