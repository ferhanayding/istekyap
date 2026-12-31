"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { fetchTimed } from "@/lib/use-poll";

// Her tur ayrı bir key ile açılır. Tekrar giren oyuncu kayıtlı skorundan devam eder.
export function useSwipeScore(round: string, active: boolean, server: number, cap: number,
    ended: boolean, onClock: (offset: number) => void, goal = Infinity) {
    const [local, setLocal] = useState(0);
    const ack = useRef(0);
    // Yoldaki gönderimler ve hatadan sonra beklenecek an: yavaşlayan sunucuya paket yığılmaz
    const flying = useRef(new Set<number>());
    const fails = useRef(0);
    const pausedUntil = useRef(0);
    const score = active ? Math.max(server, Math.min(cap, local)) : server;
    const flush = ended || score >= goal;
    const increment = () => setLocal(n => Math.max(n, server) + 1);

    const send = useEffectEvent(async () => {
        if (!active || score <= Math.max(server, ack.current)) return;
        const start = Date.now();
        // Bitişte son toplam yoldaki paketi beklemez
        if (flying.current.has(score) || flying.current.size >= (flush ? 2 : 1) || start < pausedUntil.current) return;
        flying.current.add(score);
        let sent = false;
        try {
            const res = await fetchTimed("/api/game/tap", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ round, taps: score }),
                keepalive: true,
            }, 5_000);
            if (!res.ok) return;
            const data = await res.json();
            if (!data.ok || typeof data.taps !== "number") return;
            sent = true;
            // Geciken eski yanıtlar sayacı geri alamaz. Eksik kısım yeniden gönderilir.
            ack.current = Math.max(ack.current, data.taps);
            const end = Date.now();
            if (typeof data.now === "number" && end - start < 800) onClock(data.now - (start + end) / 2);
        } catch {
            // Sonraki gönderimde tüm toplam tekrar gider.
        } finally {
            flying.current.delete(score);
            fails.current = sent ? 0 : Math.min(fails.current + 1, 4);
            if (!sent) pausedUntil.current = Date.now() + 250 * 2 ** fails.current;
        }
    });

    useEffect(() => {
        if (!active) return;
        if (flush) void send();
        const timer = setInterval(() => void send(), flush ? 400 : 1_000);
        return () => clearInterval(timer);
    }, [active, flush]);
    return { score, increment };
}
