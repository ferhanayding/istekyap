"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { DEFAULT_ICON, LABEL_MAX, MAX_PRIZES, SPIN_MS, checkItems, weights, type PrizeItem } from "@/lib/prizes";
import type { GameRound } from "@/lib/game-types";
import { useToast } from "../Toast";

// Düzenlenen satır: adet yazılırken boş kalabilsin diye metin, key: React için kalıcı kimlik
type Row = { key: number; icon: string; label: string; count: string; rare: boolean };

const pct = (w: number) => "%" + (w * 100).toLocaleString("tr-TR", { maximumSignificantDigits: 3 });

// Dashboard → Sistem → Kim Hediye Kazanmak İster? → Ödül çarkı. Gece kapalıyken sıradaki gecenin
// ödülleri eklenir, silinir, adedi girilir; gece açıkken stok kilitli, kazanana çark buradan çevrilir.
export default function PrizePanel({ open, round, reload, now, onDirty }: {
    onDirty: (dirty: boolean) => void; open: boolean; round: GameRound | null; reload: () => Promise<void>; now: number;
}) {
    const toast = useToast();
    const [rows, setRows] = useState<Row[] | null>(null);
    const [problem, setProblem] = useState("");
    const [busy, setBusy] = useState(false);
    const [revision, setRevision] = useState(0);
    const [dirty, setDirty] = useState(false);
    // Çark kapalıyken kazanana ödülü grup sahneden söyler
    const [on, setOn] = useState(true);
    const nextKey = useRef(0);
    const spin = round?.prize;
    useEffect(() => onDirty(dirty), [dirty, onDirty]);
    useEffect(() => {
        const controller = new AbortController();
        let retry: ReturnType<typeof setTimeout> | undefined;
        async function read(attempt = 0) {
            try {
                const res = await fetch("/api/dashboard/prizes", { cache: "no-store", signal: controller.signal });
                const data = await res.json();
                if (controller.signal.aborted) return;
                const checked = checkItems(data.items);
                // Gece az önce açıldı ya da kapandı, panel henüz öğrenmedi: hata gösterme, yeniden bak
                if (res.ok && open !== data.open && attempt < 5) {
                    retry = setTimeout(() => void read(attempt + 1), 1_500);
                    return;
                }
                if (!res.ok || "error" in checked || open !== data.open) {
                    setProblem(data.error || "Ödüller güncellenemedi.");
                    return;
                }
                setProblem("");
                setOn(data.on !== false);
                setRows(checked.items.map((p) => ({ ...p, key: nextKey.current++, count: String(p.count) })));
            } catch {
                if (!controller.signal.aborted) setProblem("Ödüller alınamadı.");
            }
        }
        void read();
        return () => {
            clearTimeout(retry);
            controller.abort();
        };
    }, [open, revision, spin?.start]);

    const items: PrizeItem[] = (rows ?? []).map((r) => ({ ...r, count: Number(r.count) || 0 }));
    const chances = weights(items);
    const total = items.reduce((a, p) => a + p.count, 0);
    const checked = checkItems(items);
    const emptyCount = rows?.some((r) => r.count === "");
    const error = emptyCount ? "Adeti boş kalan ödüle 0 gir." : "error" in checked ? checked.error : "";

    function change(key: number, patch: Partial<Row>) {
        setRows((old) => old?.map((r) => (r.key === key ? { ...r, ...patch } : r)) ?? old);
        setDirty(true);
    }
    function remove(key: number) {
        setRows((old) => old?.filter((r) => r.key !== key) ?? old);
        setDirty(true);
    }
    function add() {
        setRows((old) => [...(old ?? []), { key: nextKey.current++, icon: DEFAULT_ICON, label: "", count: "1", rare: false }]);
        setDirty(true);
    }

    async function toggle() {
        if (busy) return;
        const next = !on;
        setBusy(true);
        try {
            const res = await fetch("/api/dashboard/prizes", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "toggle", on: next }),
            });
            const data = await res.json();
            if (!res.ok) return toast.error(data.error || "İşlem yapılamadı.");
            setOn(next);
            toast.success(next ? "Ödül çarkı açıldı." : "Ödül çarkı kapandı, ödülü sahneden söylersiniz.");
            await reload();
        } catch {
            toast.error("Bağlantı kesildi. Tekrar dene.");
        } finally {
            setBusy(false);
        }
    }

    async function submit() {
        if (busy || (!open && error)) return;
        setBusy(true);
        try {
            const res = await fetch("/api/dashboard/prizes", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify(open ? { action: "spin", round: round?.id } : { action: "save", items }),
            });
            const data = await res.json();
            if (!res.ok) return toast.error(data.error || "İşlem yapılamadı.");
            if (open) await reload();
            else {
                setDirty(false);
                setRevision((n) => n + 1);
                toast.success("Sıradaki gece için ödüller kaydedildi.");
            }
        } catch {
            toast.error("Bağlantı kesildi. Sonucu kontrol et.");
            if (open) await reload();
        } finally {
            setBusy(false);
        }
    }

    const field = "h-10 rounded-lg bg-raised px-2 text-base font-bold focus:outline-accent disabled:opacity-60";
    return (
        <div className="mt-3 rounded-xl border border-line bg-page p-3">
            <div className="flex items-center gap-2 text-sm font-extrabold">
                <span className="flex-1">🎁 Ödül çarkı</span>
                {rows && on && <span className="text-accent">{total} {open ? "kaldı" : "adet"}</span>}
                {rows && (
                    <button
                        type="button"
                        role="switch"
                        aria-checked={on}
                        aria-label="Ödül çarkı"
                        disabled={busy}
                        onClick={() => void toggle()}
                        className={`flex h-8 items-center gap-1.5 rounded-full px-1 pr-3 text-xs font-extrabold transition disabled:opacity-50 ${
                            on ? "bg-accent text-on-accent" : "bg-raised text-muted"
                        }`}
                    >
                        <span className={`size-6 rounded-full ${on ? "bg-on-accent/20" : "bg-line"}`} aria-hidden />
                        {on ? "Açık" : "Kapalı"}
                    </button>
                )}
            </div>
            {problem ? (
                <button onClick={() => setRevision((n) => n + 1)} className="mt-2 text-left text-xs text-danger">
                    {problem} Tekrar dene
                </button>
            ) : !rows ? (
                <p className="text-xs text-muted">Ödüller yükleniyor…</p>
            ) : !on ? (
                <p className="mt-2 text-xs text-muted">
                    Çark kapalı: oyunu kazananın adı yine çıkar, ödülü sahneden siz söylersiniz. Ödül listesi saklı
                    kalır, açınca geri gelir.
                </p>
            ) : open ? (
                <>
                    {/* Gece açık: stok kilitli */}
                    {rows.length === 0 && <p className="mt-2 text-xs text-muted">Bu gece için ödül eklenmemiş.</p>}
                    {items.map((p, i) => (
                        <p key={rows[i].key} className="flex items-center gap-2 border-b border-line/50 py-1.5 text-sm">
                            <span className="min-w-0 flex-1 truncate">
                                {p.icon} {p.label}
                            </span>
                            <span className="text-xs tabular-nums text-muted">{chances[i] ? pct(chances[i]) : "—"}</span>
                            <strong className="w-10 text-right tabular-nums">{p.count}</strong>
                        </p>
                    ))}
                    {spin && round?.winner && (
                        <p className="mt-3 text-center font-bold text-accent">
                            {round.winner.name} ·{" "}
                            {now >= spin.start + SPIN_MS ? spin.items[spin.index]?.label : "Çark dönüyor…"}
                        </p>
                    )}
                    {!total ? (
                        <p className="mt-2 text-xs text-muted">Bu gece için ödül kalmadı.</p>
                    ) : !spin && round?.winner && round.status === "finished" ? (
                        <button
                            disabled={busy}
                            onClick={submit}
                            className="mt-3 min-h-12 w-full rounded-2xl bg-accent p-2 text-sm font-extrabold text-on-accent disabled:opacity-50"
                        >
                            {busy ? "Hazırlanıyor…" : round.winner.name + " için ödül çarkını çevir"}
                        </button>
                    ) : (
                        !spin && <p className="mt-2 text-xs text-muted">Kazanan belli olunca çarkı buradan çevirebilirsin.</p>
                    )}
                </>
            ) : (
                <>
                    {/* Gece kapalı: sıradaki gecenin ödülleri */}
                    <p className="my-2 text-xs text-muted">
                        Sıradaki gece için ödülleri yaz, olmayanı sil. 0 adetli ödül çarka girmez. Gece başlayınca liste
                        kilitlenir.
                    </p>
                    <ul>
                        {rows.map((r, i) => (
                            <li key={r.key} className="border-b border-line/50 py-2">
                                <div className="flex items-center gap-2">
                                    <input
                                        value={r.icon}
                                        disabled={busy}
                                        maxLength={8}
                                        onChange={(e) => change(r.key, { icon: e.target.value })}
                                        onFocus={(e) => e.target.select()}
                                        aria-label="Simge (emoji)"
                                        className={`${field} w-12 shrink-0 text-center`}
                                    />
                                    <input
                                        value={r.label}
                                        disabled={busy}
                                        maxLength={LABEL_MAX}
                                        placeholder="Ödülün adı (örn. Çikolata)"
                                        onChange={(e) => change(r.key, { label: e.target.value })}
                                        aria-label="Ödülün adı"
                                        className={`${field} min-w-0 flex-1 placeholder:text-sm placeholder:font-medium placeholder:text-faint`}
                                    />
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => remove(r.key)}
                                        aria-label={`${r.label || "Ödülü"} sil`}
                                        className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-raised text-danger transition hover:bg-line disabled:opacity-50"
                                    >
                                        <Trash2 size={17} />
                                    </button>
                                </div>
                                <div className="mt-1.5 flex items-center gap-2 pl-14">
                                    <span className="text-xs font-bold text-muted">Adet</span>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        disabled={busy}
                                        value={r.count}
                                        maxLength={4}
                                        onFocus={(e) => e.target.select()}
                                        aria-label={`${r.label || "Ödül"} adedi`}
                                        onChange={(e) => {
                                            if (/^\d{0,4}$/.test(e.target.value)) change(r.key, { count: e.target.value });
                                        }}
                                        className={`${field} w-16 text-center`}
                                    />
                                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-ink">
                                        <input
                                            type="checkbox"
                                            disabled={busy}
                                            checked={r.rare}
                                            onChange={(e) => change(r.key, { rare: e.target.checked })}
                                            className="size-4 accent-[var(--color-accent)]"
                                        />
                                        Nadir (%5)
                                    </label>
                                    <span className="ml-auto text-xs tabular-nums text-muted">
                                        {chances[i] ? pct(chances[i]) : "—"}
                                    </span>
                                </div>
                            </li>
                        ))}
                    </ul>
                    {rows.length < MAX_PRIZES && (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={add}
                            className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-dashed border-line text-sm font-bold text-ink transition hover:bg-raised disabled:opacity-50"
                        >
                            <Plus size={16} /> Ödül ekle
                        </button>
                    )}
                    <p className="mt-2 text-xs text-muted">
                        &quot;Nadir&quot; işaretli her ödülün şansı %5 (ücretsiz giriş gibi). Kalan pay diğer ödüllere
                        adetlerine göre bölünür.
                    </p>
                    {dirty && error && <p className="mt-2 text-xs font-bold text-danger">{error}</p>}
                    <button
                        disabled={!dirty || !!error || busy}
                        onClick={submit}
                        className="mt-3 h-11 w-full rounded-full bg-accent text-sm font-bold text-on-accent disabled:opacity-50"
                    >
                        {busy ? "Kaydediliyor…" : dirty ? "Ödülleri kaydet" : "Kayıtlı ödüller"}
                    </button>
                </>
            )}
        </div>
    );
}
