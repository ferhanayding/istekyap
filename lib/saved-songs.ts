"use client";

import { useMemo, useSyncExternalStore } from "react";

// "Sonraki sahneye kaydet": seçilen şarkılar sadece bu telefonda durur, sunucuya gitmez.
const KEY = "istekyap:kaydettiklerim";
const EVENT = "istekyap:kaydettiklerim-degisti";
let memory = ""; // tarayıcı depolamayı engelliyorsa

function read(): string {
    try {
        return localStorage.getItem(KEY) ?? "";
    } catch {
        return memory;
    }
}

function subscribe(cb: () => void) {
    window.addEventListener(EVENT, cb);
    window.addEventListener("storage", cb);
    return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
    };
}

const parse = (raw: string) => new Set(raw.split(",").filter(Boolean));

export function useSavedSongs(): Set<string> {
    const raw = useSyncExternalStore(subscribe, read, () => "");
    return useMemo(() => parse(raw), [raw]);
}

export function toggleSaved(id: string) {
    const ids = parse(read());
    if (!ids.delete(id)) ids.add(id);
    memory = [...ids].join(",");
    try {
        localStorage.setItem(KEY, memory);
    } catch {
        // Sessiz geç: sayfa açık kaldıkça bellekten okunur
    }
    window.dispatchEvent(new Event(EVENT));
}
