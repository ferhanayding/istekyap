"use client";

import { useEffect, useState } from "react";
import { PRIZES, validStock, weights, SPIN_MS } from "@/lib/prizes";
import type { GameRound } from "@/lib/game-types";
import { useToast } from "../Toast";

export default function PrizePanel({ open, round, reload, now, onDirty }: {
    onDirty: (dirty: boolean) => void; open: boolean; round: GameRound | null; reload: () => Promise<void>; now: number;
}) {
    const toast = useToast();
    const [values, setValues] = useState<string[]>([]);
    const [problem, setProblem] = useState("");
    const [busy, setBusy] = useState(false);
    const [revision, setRevision] = useState(0);
    const [dirty, setDirty] = useState(false);
    const spin = round?.prize;
    useEffect(() => onDirty(dirty), [dirty, onDirty]);
    useEffect(() => {
        const controller = new AbortController();
        async function read() {
            try {
                const res = await fetch("/api/dashboard/prizes", { cache: "no-store", signal: controller.signal });
                const data = await res.json();
                if (controller.signal.aborted) return;
                if (!res.ok || !validStock(data.stock) || open !== data.open) {
                    setProblem(data.error || "Stok güncellenemedi.");
                    return;
                }
                setProblem("");
                setValues(data.stock.map(String));
            } catch {
                if (!controller.signal.aborted) setProblem("Stok alınamadı.");
            }
        }
        void read();
        return () => controller.abort();
    }, [open, revision, spin?.start]);

    const stock = values.map(Number);
    const chances = weights(stock);
    const total = stock.reduce((a,b) => a + b, 0);
    const valid = validStock(stock) && values.every(v => v.length > 0);
    async function submit() {
        if (busy || !valid) return;
        setBusy(true);
        try {
            const res = await fetch("/api/dashboard/prizes", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify(open ? { action: "spin", round: round?.id } : { action: "save", stock }),
            });
            const data = await res.json();
            if (!res.ok) return toast.error(data.error || "İşlem yapılamadı.");
            if (open) await reload();
            else {
                setDirty(false);
                toast.success("Sıradaki gece için ödüller kaydedildi.");
            }
        } catch {
            toast.error("Bağlantı kesildi. Sonucu kontrol et.");
            if (open) await reload();
        } finally {
            setBusy(false);
        }
    }
    return (
        <div className="mt-3 rounded-xl border border-line bg-page p-3">
            <p className="flex justify-between gap-2 text-sm font-extrabold">
                🎁 Ödül çarkı
                {values.length > 0 && <span className="text-accent">{total} {open ? "kaldı" : "adet"}</span>}
            </p>
            {problem ? <button onClick={() => setRevision(n => n+1)} className="mt-2 text-left text-xs text-danger">
                {problem} Tekrar dene
            </button> : values.length === 0 ? <p className="text-xs text-muted">Stok yükleniyor…</p> : <>
                {!open && <p className="my-2 text-xs text-muted">Sıradaki gece için adet gir. 0 olanlar çarka girmez. Gece başlayınca stok kilitlenir.</p>}
                {PRIZES.map(({label, icon}, i) => (
                    <label key={label} className="flex items-center gap-2 border-b border-line/50 py-1.5 text-sm">
                        <span className="min-w-0 flex-1">{icon} {label}</span>
                        <span className="text-xs tabular-nums text-muted">
                            {chances[i] ? "%" + (chances[i]*100).toLocaleString("tr-TR", {maximumSignificantDigits: 3}) : "—"}
                        </span>
                        {open ? <strong className="w-12 text-right tabular-nums">{stock[i]}</strong> :
                            <input type="text" inputMode="numeric" disabled={busy} value={values[i]} maxLength={4}
                                onFocus={e => e.target.select()} aria-label={label + " adedi"}
                                onChange={e => {
                                    const value = e.target.value;
                                    if (!/^\d{0,4}$/.test(value)) return;
                                    setValues(old => old.map((v,k) => k === i ? value : v));
                                    setDirty(true);
                                }}
                                className="h-10 w-16 rounded-lg bg-raised px-2 text-center text-base font-bold focus:outline-accent" />}
                    </label>
                ))}
                {!open ? <>
                    <p className="mt-2 text-xs text-muted">Ücretsiz giriş %5, tek ödülse %100. Kalan pay diğer ödüllerin adetlerine göre bölünür.</p>
                    {dirty && !valid && <p className="mt-2 text-xs text-danger">Boş kalan alanlara 0 gir.</p>}
                    <button disabled={!dirty || !valid || busy} onClick={submit}
                        className="mt-3 h-11 w-full rounded-full bg-accent text-sm font-bold text-on-accent disabled:opacity-50">
                        {busy ? "Kaydediliyor…" : dirty ? "Ödülleri kaydet" : "Kayıtlı stok"}
                    </button>
                </> : <>
                    {spin && round?.winner && <p className="mt-3 text-center font-bold text-accent">
                        {round.winner.name} · {now >= spin.start + SPIN_MS ? PRIZES[spin.index].label : "Çark dönüyor…"}
                    </p>}
                    {!total ? <p className="mt-2 text-xs text-muted">Bu gece için ödül kalmadı.</p>
                        : !spin && round?.winner && round.status === "finished" ?
                            <button disabled={busy} onClick={submit}
                                className="mt-3 min-h-12 w-full rounded-2xl bg-accent p-2 text-sm font-extrabold text-on-accent disabled:opacity-50">
                                {busy ? "Hazırlanıyor…" : round.winner.name + " için ödül çarkını çevir"}
                            </button>
                        : !spin && <p className="mt-2 text-xs text-muted">Kazanan belli olunca çarkı buradan çevirebilirsin.</p>}
                </>}
            </>}
        </div>
    );
}
