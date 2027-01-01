"use client";

import { fetchTimed } from "@/lib/use-poll";

import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from "react";
import { useT } from "@/lib/i18n";
import type { MsgKey } from "@/lib/i18n-dict";
import {
    WORD_CATEGORIES,
    WORD_MAX,
    type GamePlayer,
    type GameRound,
    type MyPlayer,
    type WordCategory,
    type Words,
} from "@/lib/game-types";
import { useToast } from "../Toast";
import Ranking from "./Ranking";
import { RoundShell, useServerNow } from "./shared";

const LABEL: Record<WordCategory, MsgKey> = { isim: "İsim", sehir: "Şehir", hayvan: "Hayvan", bitki: "Bitki" };
// Aynı sayılan harfler birlikte görünür: O çıkınca Ö ile başlayan da geçer
const PAIR: Record<string, string> = { C: "C/Ç", İ: "I/İ", O: "O/Ö", S: "S/Ş", U: "U/Ü" };
const EMOJI: Record<WordCategory, string> = { isim: "🙋", sehir: "🏙️", hayvan: "🐾", bitki: "🌿" };

type Draft = { words: Words; sent: boolean };
const draftKey = (round: string) => `istekyap:isim-sehir:${round}`;

function readDraft(round: string): Draft {
    try {
        const v = JSON.parse(sessionStorage.getItem(draftKey(round)) ?? "null") as Draft | null;
        if (v && typeof v.words === "object" && v.words) return { words: v.words, sent: v.sent === true };
    } catch {
        // Okunamazsa boş başlar
    }
    return { words: {}, sent: false };
}
function saveDraft(round: string, d: Draft) {
    try {
        sessionStorage.setItem(draftKey(round), JSON.stringify(d));
    } catch {
        // Saklanamazsa sadece kapatıp açınca kaybolur
    }
}

// İsim Şehir: herkese aynı harf düşer, dört kutu 40 saniyede doldurulur. Süre bitince yazılanlar
// kendiliğinden gider. Sonra grup cevaplara bakar; puanlar bitince görünür.
export default function WordsView({
    round,
    players,
    me,
    offset,
    onClock,
    onClose,
}: {
    round: GameRound;
    players: GamePlayer[];
    me: MyPlayer | null;
    offset: number;
    onClock: (offset: number) => void;
    onClose: () => void;
}) {
    const t = useT();
    const toast = useToast();
    const now = useServerNow(offset, 200);
    const [draft, setDraft] = useState<Draft>(() => readDraft(round.id));
    const [sending, setSending] = useState(false);
    const busy = useRef(false);
    const inputs = useRef<(HTMLInputElement | null)[]>([]);

    const game = round.words;
    const startsAt = Date.parse(round.startsAt);
    const closesAt = Date.parse(game?.closesAt ?? round.endsAt);
    const finished = round.status === "finished";
    const counting = !finished && now > 0 && now < startsAt;
    const open = !finished && now >= startsAt && now < closesAt;
    const reviewing = !finished && now >= closesAt;
    const letter = game?.letter ?? "";
    const filled = WORD_CATEGORIES.filter((c) => draft.words[c]?.trim()).length;

    function type(c: WordCategory, value: string) {
        const next = { words: { ...draft.words, [c]: value }, sent: false };
        setDraft(next);
        saveDraft(round.id, next);
    }

    async function send(auto = false) {
        if (!me || draft.sent || busy.current || filled === 0) return;
        busy.current = true;
        setSending(true);
        try {
            // Süre bitince herkes aynı anda göndermesin; olmazsa bir kez daha dene
            for (let attempt = 0; ; attempt++) {
                if (auto) await new Promise((r) => setTimeout(r, Math.random() * 700));
                const t0 = Date.now();
                try {
                    const res = await fetchTimed("/api/game/words", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ round: round.id, words: draft.words }),
                    });
                    const data = (await res.json().catch(() => null)) as { now?: number; error?: string } | null;
                    if (!res.ok) throw new Error(data?.error ?? "");
                    if (typeof data?.now === "number" && Date.now() - t0 < 800) onClock(data.now - (t0 + Date.now()) / 2);
                    break;
                } catch (err) {
                    if (!auto || attempt >= 1 || Date.now() + offset > closesAt + 3000) throw err;
                }
            }
            const next = { ...draft, sent: true };
            setDraft(next);
            saveDraft(round.id, next);
        } catch (err) {
            toast.error(t.server((err as Error).message) || t("Cevap gönderilemedi, tekrar dene."));
        } finally {
            busy.current = false;
            setSending(false);
        }
    }

    // Süre bitince yazılan neyse gider
    const onTimeUp = useEffectEvent(() => void send(true));
    useEffect(() => {
        if (finished) return;
        const wait = closesAt - (Date.now() + offset);
        // Çoktan kapandıysa sunucu kabul etmez
        if (wait < -3_000) return;
        const timer = setTimeout(() => onTimeUp(), Math.max(0, wait));
        return () => clearTimeout(timer);
    }, [closesAt, offset, finished]);

    // Klavyedeki "ileri": sıradaki boş kutuya geç, hepsi doluysa gönder
    function onEnter(e: KeyboardEvent, index: number) {
        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        const order = WORD_CATEGORIES.map((_, k) => (index + 1 + k) % WORD_CATEGORIES.length);
        const next = order.find((k) => !draft.words[WORD_CATEGORIES[k]]?.trim());
        if (next === undefined) void send();
        else inputs.current[next]?.focus();
    }

    const mine = me ? game?.answers?.[me.id] : undefined;
    const won = finished && !!me && round.winner?.id === me.id;

    return (
        <RoundShell
            title={t("İsim Şehir")}
            badge={
                open ? (
                    <span className="shrink-0 rounded-full bg-raised px-3 py-1.5 text-sm font-extrabold tabular-nums">
                        {t("Kalan {s} sn", { s: Math.ceil((closesAt - now) / 1000) })}
                    </span>
                ) : undefined
            }
            winner={finished ? round.winner : undefined}
            meWon={won}
            flash={won ? "kazandın" : null}
            onClose={onClose}
        >
            <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto">
                {finished && <div className="mb-4 shrink-0"><Ranking round={round} players={players} me={me} /></div>}
                {counting && (
                    <div className="mt-8 text-center">
                        <p className="text-7xl font-extrabold tabular-nums">
                            {Math.max(1, Math.ceil((startsAt - now) / 1000))}
                        </p>
                        <p className="mt-1 text-sm font-bold text-muted">{t("Hazır ol!")}</p>
                        <p className="mt-4 text-sm text-muted">
                            {t("Çıkan harfle başlayan bir isim, şehir, hayvan ve bitki yaz.")}
                        </p>
                        <p className="mt-2 text-sm font-bold text-ink">
                            {t("Cevaplar Türkçe olmalı. I ile İ, O ile Ö gibi harfler aynı sayılır.")}
                        </p>
                    </div>
                )}

                {(open || reviewing || finished) && (
                    <div className="flex shrink-0 items-center justify-center gap-3">
                        <p className="flex h-16 min-w-16 shrink-0 items-center justify-center rounded-2xl bg-accent px-3 text-4xl font-extrabold text-on-accent">
                            {PAIR[letter] ?? letter}
                        </p>
                        {open && (
                            <p className="max-w-52 text-xs text-muted">
                                {t("Kimsenin yazmadığı cevap 10, başkasıyla aynı olan 5 puan.")}{" "}
                                <b className="text-ink">{t("Türkçe yaz.")}</b>
                            </p>
                        )}
                    </div>
                )}

                {open && me && !draft.sent && (
                    <div className="mt-3 shrink-0 space-y-2">
                        {WORD_CATEGORIES.map((c, i) => (
                            <label key={c} className="flex h-12 items-center gap-2 rounded-xl bg-raised px-3 focus-within:bg-line">
                                <span className="w-20 shrink-0 text-xs font-bold text-muted">
                                    <span aria-hidden>{EMOJI[c]}</span> {t(LABEL[c])}
                                </span>
                                <input
                                    ref={(el) => {
                                        inputs.current[i] = el;
                                    }}
                                    value={draft.words[c] ?? ""}
                                    onChange={(e) => type(c, e.target.value)}
                                    onKeyDown={(e) => onEnter(e, i)}
                                    maxLength={WORD_MAX}
                                    autoComplete="off"
                                    autoCorrect="off"
                                    spellCheck={false}
                                    enterKeyHint={filled === WORD_CATEGORIES.length ? "send" : "next"}
                                    placeholder={`${letter}…`}
                                    className="h-full min-w-0 flex-1 bg-transparent text-base font-bold text-ink outline-none placeholder:text-faint"
                                />
                            </label>
                        ))}
                        <button
                            type="button"
                            onClick={() => void send()}
                            disabled={sending || filled === 0}
                            className="h-12 w-full rounded-md font-display bg-accent text-[20px] font-extrabold text-on-accent transition active:scale-[0.98] disabled:opacity-50"
                        >
                            {sending ? t("Gönderiliyor…") : t("Bitirdim, gönder")}
                        </button>
                        <p className="text-center text-xs text-faint">{t("Süre bitince yazdıkların kendiliğinden gider.")}</p>
                    </div>
                )}

                {open && !me && (
                    <p className="mt-4 rounded-2xl bg-raised p-4 text-center text-sm text-muted">
                        {t("İzliyorsun. Bir sonraki oyuna katılabilirsin.")}
                    </p>
                )}

                {!finished && !counting && (draft.sent || reviewing) && (
                    <p className="mt-4 shrink-0 rounded-2xl bg-raised p-4 text-center text-sm font-bold" role="status">
                        {reviewing ? t("Grup cevaplara bakıyor… 👀") : t("Gönderdin! 🤞 Diğerleri bekleniyor.")}
                    </p>
                )}

                {/* Benim cevaplarım: gönderince yazdığım, bitince puanlarıyla */}
                {me && !counting && (finished ? !!mine : draft.sent || (reviewing && filled > 0)) && (
                    <ul className="mt-3 shrink-0 space-y-1.5">
                        {WORD_CATEGORIES.map((c) => {
                            const points = mine?.[c]?.points ?? 0;
                            return (
                                <li key={c} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-sm">
                                    <span className="w-20 shrink-0 text-xs font-bold text-muted">
                                        <span aria-hidden>{EMOJI[c]}</span> {t(LABEL[c])}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate font-bold">
                                        {(finished ? mine?.[c]?.text : draft.words[c]?.trim()) || "—"}
                                    </span>
                                    {finished && (
                                        <span className={`shrink-0 font-extrabold tabular-nums ${points ? "text-ok" : "text-danger"}`}>
                                            {points ? `+${points}` : "0"}
                                        </span>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}

                {game && !finished && !counting && (
                    <p className="mt-3 shrink-0 text-center text-xs text-muted">
                        {t("{n} kişi gönderdi", { n: game.answered })}
                    </p>
                )}

                {finished && !!game?.rejected?.length && (
                    <div className="mt-3 shrink-0 rounded-2xl bg-surface p-3">
                        <p className="text-xs font-bold uppercase tracking-widest text-faint">{t("Bunlar olmadı 😂")}</p>
                        <p className="mt-1.5 text-sm font-bold [overflow-wrap:anywhere]">{game.rejected.join(" · ")}</p>
                    </div>
                )}
            </div>
        </RoundShell>
    );
}
