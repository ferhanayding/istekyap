"use client";

import { useEffect, useRef } from "react";

const MAX_WAIT_MS = 30_000;

// Yedek yoklama. setInterval'dan farkı: cevap gelmeden yenisini sormaz (yavaşlayan sunucuda
// istekler birikmez) ve hata alınca arayı her seferinde ikiye katlar (en çok 30 sn), ilk
// başarılı cevapta normale döner. load: başarılıysa true.
// Aralık ±%10 oynar: bütün telefonlar aynı anda sormasın.
export function usePoll(load: () => Promise<boolean>, everyMs: number, whenHidden = false) {
    const ref = useRef(load);
    const fails = useRef(0);
    useEffect(() => {
        ref.current = load;
    });

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        let stopped = false;
        const plan = () => {
            const wait = Math.max(everyMs, Math.min(MAX_WAIT_MS, everyMs * 2 ** fails.current));
            timer = setTimeout(run, wait * (0.9 + Math.random() * 0.2));
        };
        const run = async () => {
            if (whenHidden || !document.hidden) {
                const ok = await ref.current().catch(() => false);
                fails.current = ok ? 0 : Math.min(fails.current + 1, 6);
            }
            if (!stopped) plan();
        };
        plan();
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [everyMs, whenHidden]);
}

// Cevap gelmezse vazgeçen fetch (AbortSignal.timeout eski telefonlarda yok, o yüzden elle)
export async function fetchTimed(url: string, init: RequestInit = {}, ms = 10_000): Promise<Response> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
        return await fetch(url, { ...init, signal: ctrl.signal });
    } finally {
        clearTimeout(timer);
    }
}
