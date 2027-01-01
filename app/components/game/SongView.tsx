"use client";

import { useRef, useState, type FormEvent } from "react";
import { fetchTimed } from "@/lib/use-poll";
import { useT } from "@/lib/i18n";
import { SONG_GUESS_MAX } from "@/lib/song-guess";
import type { GamePlayer, GameRound, MyPlayer, SongStep } from "@/lib/game-types";
import { useToast } from "../Toast";
import GroupFact from "./GroupFact";
import Ranking from "./Ranking";
import { PlayerRow, RoundShell, useServerNow } from "./shared";

const secs = (ms: number) => (ms / 1000).toFixed(1).replace(".", ",");

async function post(body: Record<string, unknown>) {
    const res = await fetchTimed("/api/game/song", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as
        { correct?: boolean; ms?: number | null; now?: number; error?: string } | null;
    if (!res.ok || !data) throw new Error(data?.error ?? "");
    return data;
}

// Şarkıyı Bil: grup bir şarkının bir yerini çalar, adını yazan bilir (bilene kadar denenir). Süreyi
// grup tutar. Üç şarkı bitince kazanan, çalınmasını istediği şarkıyı seçer.
export default function SongView({
    round,
    players,
    me,
    offset,
    onClock,
    onClose,
    onPicked,
}: {
    round: GameRound;
    players: GamePlayer[];
    me: MyPlayer;
    offset: number;
    onClock: (offset: number) => void;
    onClose: () => void;
    onPicked: () => void;
}) {
    const t = useT();
    const toast = useToast();
    const now = useServerNow(offset, 200);
    // Bu telefonda bilinenler: şarkının sırası → süresi (sunucunun listesi gelene kadar)
    const [solved, setSolved] = useState<Record<number, number>>({});
    const [choice, setChoice] = useState<number | null>(null);
    const [choosing, setChoosing] = useState(false);

    const game = round.song;
    const index = (game?.steps.length ?? 0) - 1;
    const step = game?.steps[index];
    if (!game || !step) return null;

    const finished = round.status === "finished";
    const startsAt = Date.parse(step.startsAt);
    const counting = !finished && !step.endedAt && now > 0 && now < startsAt;
    const open = !finished && !step.endedAt && now >= startsAt;
    const mine = step.known.find((k) => k.id === me.id)?.ms ?? solved[index];
    // Kendi cevabım sunucunun listesi gelmeden de görünsün
    const known =
        mine === undefined || step.known.some((k) => k.id === me.id)
            ? step.known
            : [...step.known, { id: me.id, ms: mine }].sort((a, b) => a.ms - b.ms);
    const won = finished && round.winner?.id === me.id;
    const pick = choice ?? game.pick;
    const wish = game.pick === undefined ? undefined : game.steps[game.pick];

    async function choose(i: number) {
        if (choosing || i === pick) return;
        const before = choice;
        setChoice(i);
        setChoosing(true);
        try {
            await post({ round: round.id, pick: i });
            onPicked();
        } catch (err) {
            setChoice(before);
            toast.error(t.server((err as Error).message) || t("Cevap gönderilemedi, tekrar dene."));
        } finally {
            setChoosing(false);
        }
    }

    return (
        <RoundShell
            title={t("Şarkıyı Bil")}
            badge={
                finished ? undefined : (
                    <span className="shrink-0 rounded-full bg-raised px-3 py-1.5 text-sm font-extrabold tabular-nums">
                        {t("Şarkı {i}/{n}", { i: index + 1, n: game.total })}
                    </span>
                )
            }
            winner={finished ? round.winner : undefined}
            meWon={won}
            flash={won ? "kazandın" : open && mine !== undefined ? `bildin-${index}` : null}
            onClose={onClose}
        >
            <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto">
                {counting && (
                    <div className="mt-8 text-center">
                        <p className="text-7xl font-extrabold tabular-nums">
                            {Math.max(1, Math.ceil((startsAt - now) / 1000))}
                        </p>
                        <p className="mt-1 text-sm font-bold text-muted">{t("Hazır ol!")}</p>
                        <p className="mt-4 text-balance text-sm text-muted">
                            {t("Grup bir şarkının bir yerini çalacak. Adını yaz, ne kadar hızlı bilirsen o kadar iyi.")}
                        </p>
                        <p className="mt-2 text-balance text-sm font-bold text-ink">
                            {t("3 şarkıda en çok bilen kazanır, istediği şarkıyı çaldırır.")}
                        </p>
                        <GroupFact key={index} className="mt-8" />
                    </div>
                )}

                {open && mine === undefined && (
                    <GuessForm
                        key={index}
                        round={round.id}
                        step={index}
                        onClock={onClock}
                        onSolved={(ms) => setSolved((s) => ({ ...s, [index]: ms }))}
                    />
                )}
                {open && mine !== undefined && (
                    <div className="mt-6 shrink-0 text-center" role="status">
                        <p className="font-display text-[44px] font-extrabold leading-none text-ok">{t("Bildin!")}</p>
                        <p className="mt-2 text-balance text-sm text-muted">
                            {t("{s} sn sürdü. Grup şarkıyı bitirince devam ediyoruz.", { s: secs(mine) })}
                        </p>
                    </div>
                )}
                {open && <Known known={known} players={players} me={me} />}

                {!finished && step.endedAt && (
                    <>
                        <div className="mt-2 shrink-0 text-center">
                            <p className="text-sm text-muted">{t("Cevap buydu")}</p>
                            <p className="mt-1 text-balance font-display text-[36px] font-extrabold leading-tight text-accent">{step.name}</p>
                            <p className="text-sm text-muted">{step.artists}</p>
                            <p className="mt-3 text-sm font-bold text-ink" role="status">
                                {index + 1 < game.total
                                    ? t("Sıradaki şarkı birazdan başlıyor.")
                                    : t("Kazanan belirleniyor…")}
                            </p>
                        </div>
                        <Known known={known} ended players={players} me={me} />
                        <Ranking round={round} players={players} me={game.board.some((b) => b.id === me.id) ? me : null} />
                    </>
                )}

                {finished && (
                    <>
                        {won ? (
                            <section className="shrink-0">
                                <h3 className="text-center font-display text-[24px] font-extrabold text-ink">{t("Hangisini çalalım?")}</h3>
                                <div className="mt-2 space-y-2">
                                    {game.steps.map((s, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            aria-pressed={pick === i}
                                            onClick={() => void choose(i)}
                                            className={`w-full rounded-md px-4 py-3 text-left transition active:scale-[0.98] ${
                                                pick === i ? "bg-accent text-on-accent" : "bg-raised text-ink hover:bg-line"
                                            }`}
                                        >
                                            <span className="block truncate font-display text-[20px] font-extrabold leading-tight">{s.name}</span>
                                            <span className="block truncate text-xs opacity-70">{s.artists}</span>
                                        </button>
                                    ))}
                                </div>
                                {pick !== undefined && !choosing && (
                                    <p className="mt-2 text-center text-xs text-muted" role="status">
                                        {t("Seçtin, gruba gitti. Değiştirmek için başkasına dokun.")}
                                    </p>
                                )}
                            </section>
                        ) : (
                            round.winner && (
                                <div className="shrink-0 text-center" role="status">
                                    {wish ? (
                                        <>
                                            <p className="text-sm text-muted">{t("Kazananın istediği şarkı")}</p>
                                            <p className="mt-1 text-balance font-display text-[28px] font-extrabold leading-tight text-accent">{wish.name}</p>
                                            <p className="text-sm text-muted">{wish.artists}</p>
                                        </>
                                    ) : (
                                        <p className="text-sm text-muted">{t("Kazanan şarkısını seçiyor…")}</p>
                                    )}
                                </div>
                            )
                        )}
                        <Ranking round={round} players={players} me={me} />
                    </>
                )}
            </div>
        </RoundShell>
    );
}

function GuessForm({
    round,
    step,
    onClock,
    onSolved,
}: {
    round: string;
    step: number;
    onClock: (offset: number) => void;
    onSolved: (ms: number) => void;
}) {
    const t = useT();
    const toast = useToast();
    const input = useRef<HTMLInputElement>(null);
    const busy = useRef(false);
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [wrong, setWrong] = useState(false);

    async function send(e: FormEvent) {
        e.preventDefault();
        if (busy.current || !text.trim()) return;
        busy.current = true;
        setSending(true);
        const t0 = Date.now();
        try {
            const data = await post({ round, step, text });
            if (typeof data.now === "number" && Date.now() - t0 < 800) onClock(data.now - (t0 + Date.now()) / 2);
            if (data.correct) onSolved(data.ms ?? 0);
            else {
                setWrong(true);
                setText("");
                // Klavye açık kalsın, hemen yenisi yazılsın
                input.current?.focus();
            }
        } catch (err) {
            toast.error(t.server((err as Error).message) || t("Cevap gönderilemedi, tekrar dene."));
        } finally {
            busy.current = false;
            setSending(false);
        }
    }

    return (
        <form onSubmit={(e) => void send(e)} className="mt-2 shrink-0">
            <label htmlFor="sarki-adi" className="block text-center font-display text-[32px] font-extrabold leading-tight text-ink">
                {t("Bu hangi şarkı?")}
            </label>
            <input
                id="sarki-adi"
                ref={input}
                autoFocus
                value={text}
                onChange={(e) => {
                    setText(e.target.value);
                    setWrong(false);
                }}
                maxLength={SONG_GUESS_MAX}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="send"
                placeholder={t("Şarkının adını yaz")}
                className="mt-3 h-14 w-full rounded-md border border-line bg-raised px-4 text-lg font-bold text-ink outline-none placeholder:font-normal placeholder:text-muted focus:border-accent"
            />
            <p className="min-h-6 pt-1 text-center text-sm font-bold text-danger" role="alert">
                {wrong && t("Bu değil, tekrar dene.")}
            </p>
            <button
                type="submit"
                // Basınca kutu odağı kaybetmesin: telefonda klavye kapanıp açılmaz
                onPointerDown={(e) => e.preventDefault()}
                disabled={!text.trim()}
                className="mt-1 h-12 w-full rounded-md bg-accent font-display text-[20px] font-extrabold text-on-accent transition active:scale-[0.98] disabled:opacity-50"
            >
                {sending ? t("Gönderiliyor…") : t("Gönder")}
            </button>
        </form>
    );
}

function Known({
    known,
    ended = false,
    players,
    me,
}: {
    known: SongStep["known"];
    ended?: boolean;
    players: GamePlayer[];
    me: MyPlayer;
}) {
    const t = useT();
    const first = known.slice(0, 3);
    if (first.length === 0) {
        return (
            <p className="mt-4 shrink-0 text-center text-sm text-muted">
                {ended ? t("Kimse bilemedi") : t("Henüz bilen yok")}
            </p>
        );
    }
    return (
        <section className="mt-4 shrink-0 rounded-2xl bg-surface p-2.5">
            <h3 className="flex justify-between px-1.5 pb-1 text-xs font-bold text-muted">
                {t("İlk bilenler")}
                <span>{t("{n} kişi bildi", { n: known.length })}</span>
            </h3>
            <ol className="space-y-0.5">
                {first.map((k, i) => (
                    <PlayerRow
                        key={k.id}
                        lead={`${i + 1}.`}
                        player={players.find((p) => p.id === k.id)}
                        mine={k.id === me.id}
                        value={`${secs(k.ms)} sn`}
                    />
                ))}
            </ol>
        </section>
    );
}
