"use client";

import { fetchTimed } from "@/lib/use-poll";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Dices, X } from "lucide-react";
import { isBlockedComment } from "@/lib/blocklist";
import { useT } from "@/lib/i18n";
import type { MsgKey } from "@/lib/i18n-dict";
import { hasLink } from "@/lib/visitor-types";
import { GAME_TITLE, NAME_MAX, NAME_MIN, cleanName, randomName, type MyPlayer } from "@/lib/game-types";

function nameProblem(name: string): MsgKey | null {
    if (name.length < NAME_MIN || name.length > NAME_MAX) return "İsim 2 ile 20 karakter arasında olmalı.";
    if (isBlockedComment(name)) return "İsminde uygunsuz bir kelime var.";
    if (hasLink(name)) return "İsme link eklenemez.";
    return null;
}

// Oyun açılınca herkesin ekranına düşen "Katıl" penceresi; sonra isim değiştirmek için de açılır.
// İsim yazmayana rastgele komik bir isim hazır gelir (zar ile başkası seçilir).
// Siteye ilk girişte de (oyun yokken) isim sormak için açılır: o zaman isim sadece telefonda saklanır,
// oyun açılınca hazır gelir. Pencere açıkken oyun başlarsa yazılan silinmeden "Katıl"a döner.
export default function JoinSheet({
    intro,
    current,
    saved,
    players,
    onClose,
    onFull,
    onSave,
    onDone,
}: {
    /** Açık oyun yok: sadece ismi sor ve hatırla */
    intro: boolean;
    /** Katıldıysa şimdiki ismi (isim değiştirme) */
    current: string | null;
    /** Telefonda hatırlanan isim */
    saved: string | null;
    players: number;
    onClose: () => void;
    onFull?: () => void;
    onSave: (name: string) => void;
    onDone: (player: MyPlayer, serverNow: number | null, sentAt: number) => void;
}) {
    const t = useT();
    const [name, setName] = useState(() => current ?? saved ?? (intro ? "" : randomName()));
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const sheetRef = useRef<HTMLDivElement>(null);

    const close = () => {
        if (!sending) onClose();
    };
    const onEscape = useEffectEvent(() => close());
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onEscape();
        };
        window.addEventListener("keydown", onKey);
        sheetRef.current?.focus();
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    async function submit(e: FormEvent) {
        e.preventDefault();
        if (sending) return;
        // Oyuna katılırken boş bırakana komik isim verilir
        const clean = cleanName(name) || (intro || current ? "" : randomName());
        const bad = nameProblem(clean);
        if (bad) {
            setError(t(bad));
            return;
        }
        setError(null);
        if (intro) {
            onSave(clean);
            return;
        }
        setSending(true);
        const sentAt = Date.now();
        try {
            const res = await fetchTimed("/api/game/join", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: clean }),
            });
            const data = (await res.json().catch(() => null)) as {
                player?: MyPlayer;
                now?: number;
                error?: string;
            } | null;
            if (data?.error === "Oyun doldu." && onFull) return onFull();
            if (!res.ok || !data?.player) throw new Error(data?.error ?? "");
            onDone(data.player, typeof data.now === "number" ? data.now : null, sentAt);
        } catch (err) {
            setError(t.server((err as Error).message) || t("Katılınamadı, tekrar dene."));
        } finally {
            setSending(false);
        }
    }

    return createPortal(
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
            <div className="absolute inset-0 bg-black/70" onClick={close} aria-hidden />
            <div
                ref={sheetRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="oyun-baslik"
                tabIndex={-1}
                className="relative w-full max-w-md animate-[mini-in_0.25s_ease-out] rounded-t-3xl border border-line bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink shadow-2xl outline-none motion-reduce:animate-none sm:rounded-3xl"
            >
                <button
                    type="button"
                    onClick={close}
                    aria-label={t("Kapat")}
                    className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-raised text-muted transition hover:bg-line"
                >
                    <X size={17} />
                </button>

                <p className="text-3xl" aria-hidden>{intro ? "👋" : "🍻"}</p>
                <h2 id="oyun-baslik" className="mt-1 pr-10 text-xl font-extrabold tracking-tight">
                    {intro ? t("Hoş geldin! Adın ne?") : GAME_TITLE}
                </h2>
                <p className="mt-1 text-sm text-muted">
                    {intro
                        ? t("Bir kere yaz, hatırlayalım. Oyun açılınca ismin hazır olsun.")
                        : current
                          ? t("İsmini değiştir, herkes bu isimle görecek.")
                          : t("Oyun başlıyor! Hemen katıl 🎉")}
                </p>
                {!intro && !current && players > 0 && (
                    <p className="mt-1 text-xs font-bold text-accent">{t("{n} kişi oyunda", { n: players })}</p>
                )}

                <form onSubmit={submit} noValidate className="mt-4">
                    <label htmlFor="oyun-isim" className="block text-xs font-bold text-muted">
                        {t("İsmin")}
                    </label>
                    <div className="mt-1.5 flex gap-2">
                        <input
                            id="oyun-isim"
                            value={name}
                            onChange={(e) => {
                                setName(e.target.value);
                                setError(null);
                            }}
                            maxLength={NAME_MAX}
                            autoComplete="off"
                            enterKeyHint="go"
                            className="h-12 min-w-0 flex-1 rounded-xl bg-raised px-3.5 text-base font-bold text-ink outline-none placeholder:text-faint focus:bg-line"
                        />
                        <button
                            type="button"
                            onClick={() => {
                                setName(randomName());
                                setError(null);
                            }}
                            aria-label={t("Rastgele isim")}
                            className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-raised text-ink transition hover:bg-line active:scale-95"
                        >
                            <Dices size={20} />
                        </button>
                    </div>
                    {!intro && !current && !saved && (
                        <p className="mt-1 text-xs text-faint">{t("Yazmazsan bu komik isimle oynarsın.")}</p>
                    )}

                    {error && (
                        <p role="alert" className="mt-3 rounded-lg bg-danger/15 px-3 py-2 text-sm font-medium text-danger">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={sending}
                        className="mt-4 h-12 w-full rounded-md font-display bg-accent text-[20px] font-extrabold text-on-accent transition active:scale-[0.98] disabled:opacity-60"
                    >
                        {sending ? t("Gönderiliyor…") : intro || current ? t("Kaydet") : t("Katıl")}
                    </button>
                    {!current && (
                        <button
                            type="button"
                            onClick={close}
                            className="mt-2 h-11 w-full rounded-md font-display text-[17px] font-semibold text-muted transition hover:text-ink"
                        >
                            {t("Şimdi değil")}
                        </button>
                    )}
                </form>
            </div>
        </div>,
        document.body
    );
}
