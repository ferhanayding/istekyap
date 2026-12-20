"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

// Her tur ayrı bir key ile açılır. Tekrar giren oyuncu kayıtlı skorundan devam eder.
export function useSwipeScore(round: string, active: boolean, server: number, cap: number,
    ended: boolean, onClock: (offset: number) => void, goal = Infinity) {
    const [local, setLocal] = useState(0);
    const ack = useRef(0);
    const score = active ? Math.max(server, Math.min(cap, local)) : server;
    const flush = ended || score >= goal;
    const increment = () => setLocal(n => Math.max(n, server) + 1);

    const send = useEffectEvent(async () => {
        if (!active || score <= Math.max(server, ack.current)) return;
        const start = Date.now();
        try {
            const res = await fetch("/api/game/tap", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ round, taps: score }),
                keepalive: true,
            });
            if (!res.ok) return;
            const data = await res.json();
            if (!data.ok || typeof data.taps !== "number") return;
            // Geciken eski yanıtlar sayacı geri alamaz. Eksik kısım yeniden gönderilir.
            ack.current = Math.max(ack.current, data.taps);
            const end = Date.now();
            if (typeof data.now === "number" && end - start < 800) onClock(data.now - (start + end) / 2);
        } catch {
            // Sonraki gönderimde tüm toplam tekrar gider.
        }
    });

    useEffect(() => {
        if (!active) return;
        if (flush) void send();
        const timer = setInterval(() => void send(), flush ? 400 : 800);
        return () => clearInterval(timer);
    }, [active, flush]);
    return { score, increment };
}
