import { fetchTimed } from "@/lib/use-poll";

// Telefonun içinde dönen oyunların (yılan, pasta kulesi) ortak parçaları: hamleler telefonda saklanır
// (sayfa yenilense de aynı oyun kaldığı yerden sürer), oyun bitince bir kere sunucuya gider.

/** Tur başladıktan bu kadar sonra ilk kez açan seyreder */
export const LATE_MS = 1_000;

export function readSaved<T>(key: string, ok: (v: unknown) => v is T): T | null {
    try {
        const v: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
        return ok(v) ? v : null;
    } catch {
        return null;
    }
}

export function writeSaved(key: string, value: unknown) {
    try {
        sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Saklanamazsa sadece yenileyince hatırlanmaz
    }
}

/** Hamleleri gönderir (bir kere yeter; internet takılırsa tekrar dener) */
export async function sendOnce(path: string, body: unknown, stopped: () => boolean): Promise<void> {
    for (let i = 0; i < 8 && !stopped(); i++) {
        try {
            const res = await fetchTimed(
                path,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                    keepalive: true,
                },
                5_000
            );
            // 4xx: tur bitti ya da zaten alındı, tekrar denemek boşuna
            if (res.ok || (res.status < 500 && res.status !== 429)) return;
        } catch {
            // Aşağıda bekleyip tekrar dener
        }
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
}
