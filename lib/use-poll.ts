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
    const polling = useRef(false);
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
            // Aralık değiştiğinde önceki efektin isteği hâlâ yolda olabilir.
            if (!polling.current && (whenHidden || !document.hidden)) {
                polling.current = true;
                let ok = false;
                try {
                    ok = await ref.current();
                } catch {
                    // Sonraki denemeyi geciktir.
                } finally {
                    polling.current = false;
                    if (!stopped) fails.current = ok ? 0 : Math.min(fails.current + 1, 6);
                }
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
    const cancel = () => ctrl.abort();
    if (init.signal?.aborted) cancel();
    init.signal?.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(cancel, ms);
    try {
        const res = await fetch(url, { ...init, signal: ctrl.signal });
        // Yalnız JSON uçları. Başlıklar gelince süreyi durdurma, gövdeyi de bekle.
        if (!res.body) return res;
        return new Response(await res.arrayBuffer(), {
            status: res.status, statusText: res.statusText, headers: res.headers,
        });
    } catch (error) {
        if (ctrl.signal.aborted && !init.signal?.aborted) throw new Error("Sunucu yanıt vermedi.");
        throw error;
    } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", cancel);
    }
}
