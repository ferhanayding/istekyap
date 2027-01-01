"use client";

import { fetchTimed } from "@/lib/use-poll";

import GroupFact from "./GroupFact";
import { useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n";
import {
    GUESS_POINTS,
    formatGuess,
    matchPhase,
    parseGuess,
    stepCloses,
    stepOpens,
    type GamePlayer,
    type GameRound,
    type GuessResult,
    type MatchStep,
    type MyPlayer,
} from "@/lib/game-types";
import { useToast } from "../Toast";
import Ranking from "./Ranking";
import { PlayerRow, RoundShell, Standings, useServerNow } from "./shared";

const LETTERS = ["A", "B", "C", "D"];
const answerKey = (round: string, step: number) => `istekyap:mac:${round}:${step}`;

// Bu telefondan verilen cevaplar (kapatıp açınca da görünsün)
function readAnswers(round: string, total: number): Record<number, number> {
    const out: Record<number, number> = {};
    try {
        for (let i = 0; i < total; i++) {
            const v = sessionStorage.getItem(answerKey(round, i));
            if (v !== null) out[i] = Number(v);
        }
    } catch {
        // Okunamazsa boş başlar
    }
    return out;
}

// Cevabı gönderir; sunucu saatine göre telefonun saat farkını da döner
async function postAnswer(
    kind: "quiz" | "closest",
    round: string,
    step: number,
    value: number
): Promise<{ offset: number | null }> {
    const t0 = Date.now();
    const res = await fetchTimed(kind === "quiz" ? "/api/game/answer" : "/api/game/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kind === "quiz" ? { round, step, choice: value } : { round, step, guess: value }),
    });
    const data = (await res.json().catch(() => null)) as { now?: number; error?: string } | null;
    if (!res.ok) throw new Error(data?.error ?? "");
    return { offset: typeof data?.now === "number" && Date.now() - t0 < 800 ? data.now - (t0 + Date.now()) / 2 : null };
}

// Soru ve kim daha yakın maçı: 1, 3, 5 ya da 10 soru herkese aynı anda gelir. Soru: doğru cevap
// 1 puan; kim daha yakın: en yakın üç tahmin 3, 2, 1 puan. Eşit puanda averaj (puan getiren cevaplarda kalan
// saniyelerin toplamı) kazanır. Her sorudan sonra doğru cevap ve sıralama görünür.
export default function MatchView({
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
    const now = useServerNow(offset);
    const kind = round.kind === "closest" ? "closest" : "quiz";
    const match = round[kind] ?? { total: 1, answerMs: 15_000, steps: [], board: [] };
    const [answers, setAnswers] = useState<Record<number, number>>(() => readAnswers(round.id, match.total));
    const [sending, setSending] = useState(false);
    const [text, setText] = useState({ step: -1, value: "" });

    const startsAt = Date.parse(round.startsAt);
    const finished = round.status === "finished";
    const live = matchPhase(Math.max(now, 1), startsAt, match.answerMs, match.total);
    const index = finished ? match.total - 1 : live.index;
    const phase = finished ? "reveal" : now === 0 ? "countdown" : live.phase;
    const step: MatchStep | undefined = match.steps[index];
    const opens = stepOpens(startsAt, index, match.answerMs);
    const closes = stepCloses(startsAt, index, match.answerMs);
    const open = phase === "open" && !!step;
    const left = Math.max(0, closes - now);
    const mine = answers[index];
    const answered = mine !== undefined;
    const majority = !!match.majority;
    const revealed = phase === "reveal" && (majority ? !!step?.winners : step?.answer !== undefined);
    const wins = (i: number) => majority ? step?.winners?.includes(i) : step?.answer === i;
    const byId = new Map(players.map((p) => [p.id, p]));
    const unit = step?.unit ? ` ${step.unit}` : "";
    const show = (n: number) => `${formatGuess(n)}${unit}`;
    const typedRaw = text.step === index ? text.value : "";
    const typed = parseGuess(typedRaw);

    async function answer(value: number) {
        if (!me || answered || sending || !open) return;
        const at = index;
        setSending(true);
        setAnswers((a) => ({ ...a, [at]: value }));
        try {
            const { offset: o } = await postAnswer(kind, round.id, at, value);
            if (o !== null) onClock(o);
            try {
                sessionStorage.setItem(answerKey(round.id, at), String(value));
            } catch {
                // Saklanamazsa sadece kapatıp açınca işaret görünmez
            }
        } catch (e) {
            setAnswers((a) => {
                const next = { ...a };
                delete next[at];
                return next;
            });
            toast.error(t.server((e as Error).message) || t("Cevap gönderilemedi, tekrar dene."));
        } finally {
            setSending(false);
        }
    }

    function submitGuess(e: FormEvent) {
        e.preventDefault();
        if (typed === null) {
            toast.error(t("Bir sayı yaz."));
            return;
        }
        void answer(typed);
    }

    // Bu sorudan aldığım puan (cevap açıklanınca)
    const myTop = me && step?.top ? step.top.findIndex((x) => x.id === me.id) : -1;
    const myPoints = !revealed
        ? null
        : kind === "quiz"
          ? answered && wins(mine)
              ? 1
              : 0
          : myTop >= 0
            ? (GUESS_POINTS[myTop] ?? 0)
            : 0;

    const topRow = (x: GuessResult, i: number) => (
        <PlayerRow
            key={x.id}
            lead={`${i + 1}.`}
            player={byId.get(x.id)}
            mine={me?.id === x.id}
            value={kind === "closest" ? show(x.guess) : undefined}
            note={
                kind === "closest"
                    ? `+${GUESS_POINTS[i] ?? 0} · ${t("fark {diff}", { diff: formatGuess(x.diff) })}`
                    : `${(x.ms / 1000).toFixed(2).replace(".", ",")} sn`
            }
        />
    );

    const title = majority ? t("Çoğunluk Ne Dedi?") : match.math ? t("Matematik") : kind === "quiz" ? t("Soru") : t("Kim daha yakın?");
    const nextIn = Math.max(0, Math.ceil((stepOpens(startsAt, index + 1, match.answerMs) - now) / 1000));

    return (
        <RoundShell
            title={title}
            badge={
                <span className="rounded-full bg-raised px-2.5 py-1 text-xs font-bold tabular-nums text-muted">
                    {open
                        ? t("Kalan {s} sn", { s: Math.ceil(left / 1000) })
                        : t("Soru {i}/{n}", { i: index + 1, n: match.total })}
                </span>
            }
            winner={finished ? round.winner : undefined}
            meWon={finished && !!me && round.winner?.id === me.id}
            flash={myPoints || (finished && me && round.winner?.id === me.id) ? `soru-${index}` : null}
            onClose={onClose}
        >
            <div className="mt-3 min-h-0 flex-1 overflow-y-auto pb-2">
                {finished && <div className="mb-5"><Ranking round={round} players={players} me={me} /></div>}
                {phase === "countdown" || !step || now < opens ? (
                    <div className="flex flex-col items-center justify-center py-10 text-center">
                        <p className="text-sm font-bold text-muted">
                            {t("Soru {i}/{n}", { i: index + 1, n: match.total })} · {t("Soru geliyor…")}
                        </p>
                        {now > 0 && (
                            <p className="mt-2 text-7xl font-extrabold tabular-nums">
                                {Math.max(1, Math.ceil((opens - now) / 1000))}
                            </p>
                        )}
                        <GroupFact key={index} className="mt-6 max-w-[300px]" />
                        {index === 0 && match.total > 1 && (
                            <p className="mt-6 max-w-[300px] text-xs text-muted">
                                {majority ? t("En çok oy alan şıklar 1 puan. Eşit puanda hız belirler.") : kind === "quiz"
                                    ? t("Her doğru 1 puan. Eşitlikte sadece doğru cevaplarda kalan süreler toplanır.")
                                    : t("Her soruda en yakın 3 tahmin 3, 2, 1 puan alır. Eşitlikte puan getiren tahminlerde kalan süreler toplanır.")}
                            </p>
                        )}
                    </div>
                ) : (
                    <>
                        <p className="font-display text-[18px] font-semibold text-accent">
                            {t("Soru {i}/{n}", { i: index + 1, n: match.total })}
                        </p>
                        {open && (
                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden>
                                <div
                                    className="h-full rounded-full bg-accent transition-[width] duration-100 ease-linear"
                                    style={{ width: `${(left / match.answerMs) * 100}%` }}
                                />
                            </div>
                        )}
                        <p
                            className={`font-extrabold [overflow-wrap:anywhere] ${
                                match.math ? "my-5 text-center text-4xl tabular-nums" : "mt-3 text-xl leading-snug"
                            }`}
                        >
                            {step.question}
                        </p>

                        {/* Soru: şıklar */}
                        {kind === "quiz" && (
                            <ul className="mt-4 space-y-2">
                                {(step.options ?? []).map((o, i) => {
                                    const correct = revealed && wins(i);
                                    const wrongPick = revealed && mine === i && !correct && !majority;
                                    const picked = mine === i;
                                    return (
                                        <li key={i}>
                                            <button
                                                type="button"
                                                onClick={() => void answer(i)}
                                                disabled={!me || answered || !open}
                                                aria-pressed={picked}
                                                className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition enabled:active:scale-[0.98] ${
                                                    correct
                                                        ? "bg-ok text-on-accent"
                                                        : wrongPick
                                                          ? "bg-danger/25 text-ink"
                                                          : picked
                                                            ? "bg-accent/20 text-ink ring-2 ring-accent"
                                                            : "bg-raised text-ink"
                                                }`}
                                            >
                                                <span
                                                    className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                                                        correct ? "bg-on-accent/15" : "bg-page/60"
                                                    }`}
                                                >
                                                    {LETTERS[i]}
                                                </span>
                                                <span className={`min-w-0 flex-1 ${match.math ? "text-2xl font-extrabold leading-8 tabular-nums" : "text-base font-bold"}`}>
                                                    {o}
                                                    {revealed && step.notes?.[i] && (
                                                        <span className="block text-xs font-bold opacity-75">{step.notes[i]}</span>
                                                    )}
                                                </span>
                                                {revealed && step.counts && (
                                                    <span className="shrink-0 text-xs font-bold tabular-nums opacity-80">
                                                        {step.counts[i]}
                                                    </span>
                                                )}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}

                        {/* Kim daha yakın: sayı kutusu ya da doğru cevap */}
                        {kind === "closest" && revealed && (
                            <div className="mt-4 rounded-2xl bg-ok p-4 text-center text-on-accent">
                                <p className="text-xs font-bold uppercase tracking-widest opacity-80">{t("Doğru cevap")}</p>
                                <p className="mt-1 text-3xl font-extrabold tabular-nums [overflow-wrap:anywhere]">
                                    {show(step.answer!)}
                                </p>
                            </div>
                        )}
                        {kind === "closest" && open && me && !answered && (
                            <form onSubmit={submitGuess} className="mt-4">
                                <div className="flex items-center gap-2 rounded-2xl bg-raised p-2 pl-4 ring-accent focus-within:ring-2">
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        autoComplete="off"
                                        enterKeyHint="send"
                                        aria-label={t("Tahminini yaz")}
                                        placeholder={t("Tahminini yaz")}
                                        value={typedRaw}
                                        onChange={(e) => setText({ step: index, value: e.target.value.slice(0, 24) })}
                                        className="h-11 min-w-0 flex-1 bg-transparent text-2xl font-extrabold tabular-nums text-ink placeholder:text-base placeholder:font-bold placeholder:text-faint focus:outline-none"
                                    />
                                    {step.unit && <span className="shrink-0 text-sm font-bold text-muted">{step.unit}</span>}
                                </div>
                                {typedRaw && (
                                    <p className="mt-1.5 px-1 text-xs text-muted" aria-live="polite">
                                        {typed === null ? t("Bir sayı yaz.") : `= ${show(typed)}`}
                                    </p>
                                )}
                                <button
                                    type="submit"
                                    disabled={sending || typed === null}
                                    className="mt-3 h-12 w-full rounded-md font-display bg-accent text-[20px] font-extrabold text-on-accent transition active:scale-[0.98] disabled:opacity-50"
                                >
                                    {t("Gönder")}
                                </button>
                            </form>
                        )}
                        {kind === "closest" && answered && (
                            <div className="mt-3 rounded-2xl bg-raised p-3 text-center">
                                <p className="text-xs font-bold text-muted">{t("Tahminin: {guess}", { guess: show(mine) })}</p>
                                {revealed && (
                                    <p className="mt-0.5 text-sm font-extrabold">
                                        {t("fark {diff}", { diff: formatGuess(Math.abs(mine - step.answer!)) })}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Sonuç: bildi mi, kaç puan aldı */}
                        {revealed && me && (
                            <p
                                className={`mt-4 text-center text-xl font-extrabold ${myPoints ? "text-ok" : "text-muted"}`}
                                role="status"
                            >
                                {!answered
                                    ? t("Cevap vermedin.")
                                    : myPoints
                                      ? `${majority ? t("Çoğunlukla aynı seçim!") + " " : kind === "quiz" ? `${t("Doğru bildin!")} ` : ""}${t("+{n} puan!", { n: myPoints })}`
                                      : kind === "quiz" && !majority
                                        ? t("Bilemedin.")
                                        : t("Puan alamadın.")}
                            </p>
                        )}

                        {/* Durum */}
                        <p className={`${revealed ? "mt-1" : "mt-3"} text-center text-xs text-muted`} role="status">
                            {revealed
                                ? ""
                                : !me
                                  ? t("Cevaplamak için oyuna katıl.")
                                  : answered
                                    ? t("Cevabın alındı, sonucu bekle.")
                                    : open
                                      ? majority ? t("En çok oy alan şıklar 1 puan. Eşit puanda hız belirler.") : kind === "quiz"
                                          ? t("Doğru cevap 1 puan, hızlı olan averajda öne geçer!")
                                          : t("En yakın 3 tahmin puan alır!")
                                      : ""}
                            {revealed ? "" : " · "}
                            {t("{n} kişi cevapladı", { n: step.answered })}
                        </p>
                        {!finished && phase === "reveal" && index < match.total - 1 && (
                            <p className="mt-1 text-center text-xs font-bold text-accent">
                                {t("Sıradaki soru {s} sn sonra", { s: nextIn })}
                            </p>
                        )}

                        {revealed && step.top && step.top.length > 0 && (
                            <ol className="mt-3 space-y-0.5 rounded-2xl bg-surface p-2.5">
                                <li className="px-1.5 pb-1 text-xs font-bold uppercase tracking-widest text-faint">
                                    {kind === "quiz" ? t("En hızlı doğrular") : t("En yakın tahminler")}
                                </li>
                                {step.top.map(topRow)}
                            </ol>
                        )}
                    </>
                )}

                {!finished && <Standings board={match.board} players={players} me={me} title={t("Sıralama")} />}
            </div>
        </RoundShell>
    );
}
