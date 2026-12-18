"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { useLive } from "@/lib/live-client";
import {
    GAME_TITLE,
    MATCH_SIZES,
    TUG_COLORS,
    formatGuess,
    matchPhase,
    tugScore,
    type GameKind,
    type GamePlayer,
    type GameState,
    type Match,
} from "@/lib/game-types";
import { INSTA_AS_OF, type InstaCategory } from "@/lib/game-insta";
import { useToast } from "../Toast";

type DashState = GameState & { left: { quiz: number; closest: number } };

const KIND_LABEL: Record<GameKind, string> = {
    race: "🏇 At yarışı",
    wheel: "🎡 Şans çarkı",
    quiz: "❓ Soru",
    closest: "📏 Kim daha yakın",
    ten: "⏱️ Tam 10 saniye",
    tug: "💪 Halat çekme",
};

// Soru kaynağı: genel kültür ya da Instagram takipçi soruları (kategori)
type QuizSource = "genel" | InstaCategory;
const INSTA_LABEL: Record<InstaCategory, string> = {
    erkek: "📸 Instagram · Futbolcular",
    kadin: "📸 Instagram · Ünlü kadınlar",
    karisik: "📸 Instagram · Karışık",
};

const secs = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} sn`;

// Dashboard → Sistem → Kim Sarhoş Olmak İster?: oyunu aç (herkese "Katıl" penceresi), oyun
// başlat, kazananın adı burada büyük görünür. Ziyaretçi tarafı: app/components/game/GameHub.tsx
export default function GameDash() {
    const [state, setState] = useState<DashState | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const [offset, setOffset] = useState(0);
    const [now, setNow] = useState(0);
    const [busy, setBusy] = useState(false);
    // Soru ve kim daha yakın: kaç soru, soru kaynağı
    const [count, setCount] = useState<number>(5);
    const [source, setSource] = useState<QuizSource>("genel");
    const toast = useToast();

    const load = useCallback(async () => {
        try {
            const res = await fetch("/api/dashboard/game", { cache: "no-store" });
            const data = (await res.json().catch(() => null)) as (DashState & { error?: string }) | null;
            if (!res.ok || !data) {
                setProblem(data?.error ?? "Oyun alınamadı.");
                return;
            }
            setProblem(null);
            setOffset(data.now - Date.now());
            setState(data);
        } catch {
            // Sessiz geç
        }
    }, []);

    useLive("game", () => void load(), { whenHidden: true });

    const running = state?.round?.status === "running";
    const hasSession = !!state?.session;
    useEffect(() => {
        const first = setTimeout(() => void load(), 0);
        const timer = setInterval(() => void load(), running ? 1000 : hasSession ? 2000 : 15000);
        return () => {
            clearTimeout(first);
            clearInterval(timer);
        };
    }, [load, running, hasSession]);

    useEffect(() => {
        const tick = () => setNow(Date.now() + offset);
        const first = setTimeout(tick, 0);
        const timer = setInterval(tick, 250);
        return () => {
            clearTimeout(first);
            clearInterval(timer);
        };
    }, [offset]);

    async function act(body: Record<string, unknown>, confirmText?: string) {
        if (confirmText && !window.confirm(confirmText)) return;
        setBusy(true);
        try {
            const res = await fetch("/api/dashboard/game", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            if (!res.ok) {
                const data = (await res.json().catch(() => null)) as { error?: string } | null;
                toast.error(data?.error ?? "İşlem yapılamadı.");
            }
            await load();
        } finally {
            setBusy(false);
        }
    }

    const btn =
        "flex h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-extrabold transition active:scale-[0.98] disabled:opacity-50";
    const session = state?.session ?? null;
    const round = state?.round ?? null;
    const players = session?.players ?? [];
    const byId = new Map(players.map((p) => [p.id, p]));
    const name = (p: GamePlayer | undefined | null) =>
        p ? (
            <span className="font-extrabold" style={{ color: p.color }}>
                {p.name}
            </span>
        ) : (
            "—"
        );

    const startsAt = round ? Date.parse(round.startsAt) : 0;
    const endsAt = round ? Date.parse(round.endsAt) : 0;
    const counting = running && now > 0 && now < startsAt;
    const firstHome = round?.race?.progress.find((p) => p.finishedAt);
    const match: Match | undefined = round?.quiz ?? round?.closest;
    const stepIndex =
        match && round
            ? round.status === "finished"
                ? match.total - 1
                : matchPhase(Math.max(now, 1), startsAt, match.answerMs, match.total).index
            : 0;
    const step = match?.steps[stepIndex];
    const tug = round?.tug ? tugScore(round.tug) : null;
    const none = busy || players.length === 0;

    return (
        <div className="rounded-lg bg-surface p-4">
            <p className="flex items-center gap-2 text-base font-bold text-ink">
                <span aria-hidden>🍻</span>
                {GAME_TITLE}
                {session && <span className="ml-auto text-xs font-bold text-muted">{players.length} kişi</span>}
            </p>

            {problem && <p className="mt-2 rounded-md bg-danger/15 px-3 py-2 text-xs font-bold text-danger">{problem}</p>}

            {!session && !problem && (
                <>
                    <p className="mt-1 text-xs text-muted">
                        Açınca sitedeki herkesin ekranına &quot;Katıl&quot; penceresi düşer, herkes bir isimle
                        katılır (yazmayana komik bir isim verilir). Sonra buradan oyun başlatırsın; kazananın
                        adı burada çıkar.
                    </p>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => void act({ action: "open" })}
                        className={`${btn} mt-3 w-full bg-accent text-on-accent`}
                    >
                        🍻 Oyunu aç
                    </button>
                </>
            )}

            {session && (
                <>
                    {players.length > 0 ? (
                        <div className="mt-2 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                            {players.map((p) => (
                                <span key={p.id} className="rounded-full bg-raised px-2 py-0.5 text-xs font-bold" style={{ color: p.color }}>
                                    {p.name}
                                </span>
                            ))}
                        </div>
                    ) : (
                        <p className="mt-1 text-xs text-muted">Katılanlar bekleniyor…</p>
                    )}

                    {/* Süren ya da biten oyun */}
                    {round && (
                        <div className="mt-3 rounded-lg bg-raised p-3">
                            <p className="flex items-center gap-2 text-sm font-extrabold">
                                {KIND_LABEL[round.kind]}
                                {match && (
                                    <span className="text-xs font-bold text-muted">
                                        · Soru {stepIndex + 1}/{match.total}
                                    </span>
                                )}
                                <span className="ml-auto text-xs font-bold text-muted">
                                    {round.status === "finished"
                                        ? "Bitti"
                                        : counting
                                          ? `Başlıyor: ${Math.max(1, Math.ceil((startsAt - now) / 1000))}`
                                          : `Kalan ${Math.max(0, Math.ceil((endsAt - now) / 1000))} sn`}
                                </span>
                            </p>

                            {/* Soru / kim daha yakın maçı: şu anki soru, cevabı, sıralama */}
                            {match && step && (
                                <div className="mt-2 text-sm">
                                    <p className="font-bold [overflow-wrap:anywhere]">{step.question}</p>
                                    <p className="mt-1 text-xs text-muted">
                                        Cevap:{" "}
                                        <span className="font-extrabold text-accent">
                                            {step.answer === undefined
                                                ? "—"
                                                : round.kind === "quiz"
                                                  ? step.options?.[step.answer]
                                                  : `${formatGuess(step.answer)}${step.unit ? ` ${step.unit}` : ""}`}
                                        </span>{" "}
                                        · {step.answered} kişi cevapladı
                                    </p>
                                </div>
                            )}
                            {match && match.board.length > 0 && (
                                <ol className="mt-2 space-y-0.5 text-xs">
                                    {match.board.slice(0, 5).map((s, i) => (
                                        <li key={s.id} className="flex items-center gap-2">
                                            <span className="w-5 text-right font-extrabold text-faint">{i + 1}.</span>
                                            {name(byId.get(s.id))}
                                            <span className="ml-auto tabular-nums text-muted">
                                                {s.points} puan · averaj {secs(s.spare)}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            )}

                            {round.race && !round.winner && (
                                <p className="mt-2 text-sm">
                                    İlk bitiren: {firstHome ? name(byId.get(firstHome.id)) : "henüz yok"}
                                </p>
                            )}

                            {round.ten && (
                                <div className="mt-2 text-xs">
                                    <p className="text-muted">{round.ten.answered} kişi bastı</p>
                                    {round.ten.top?.map((x, i) => (
                                        <p key={x.id} className="mt-0.5 flex items-center gap-2">
                                            <span>{["🥇", "🥈", "🥉"][i]}</span>
                                            {name(byId.get(x.id))}
                                            <span className="ml-auto tabular-nums text-muted">
                                                {(x.guess / 1000).toFixed(2).replace(".", ",")} sn
                                            </span>
                                        </p>
                                    ))}
                                </div>
                            )}

                            {round.tug && tug && (
                                <div className="mt-2 flex justify-between text-xs font-extrabold tabular-nums">
                                    <span style={{ color: TUG_COLORS.red }}>
                                        Kırmızı ({round.tug.red.length}) · kişi başı {tug.red.toFixed(1)}
                                    </span>
                                    <span style={{ color: TUG_COLORS.blue }}>
                                        Mavi ({round.tug.blue.length}) · kişi başı {tug.blue.toFixed(1)}
                                    </span>
                                </div>
                            )}

                            {round.kind === "wheel" && round.status === "running" && (
                                <p className="mt-2 text-xs text-muted">Çark herkesin ekranında dönüyor…</p>
                            )}

                            {round.winner && (
                                <p className="mt-3 rounded-lg bg-accent/15 p-3 text-center text-lg">
                                    🥃 Kazanan: {name(round.winner)}
                                </p>
                            )}
                            {round.status === "finished" && !round.winner && (
                                <p className="mt-3 text-center text-sm text-muted">Bu sefer kazanan çıkmadı.</p>
                            )}

                            {round.status === "running" && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void act({ action: "cancel" }, "Bu oyun iptal edilsin mi?")}
                                    className={`${btn} mt-3 w-full bg-page text-danger`}
                                >
                                    <X size={16} />
                                    İptal
                                </button>
                            )}
                        </div>
                    )}

                    {/* Oyun başlat */}
                    {!running && (
                        <>
                            <div className="mt-3 grid grid-cols-2 gap-2">
                                {(["race", "wheel", "ten", "tug"] as const).map((k) => (
                                    <button
                                        key={k}
                                        type="button"
                                        disabled={none || (k === "tug" && players.length < 2)}
                                        onClick={() => void act({ action: "start", kind: k })}
                                        className={`${btn} bg-accent text-on-accent`}
                                    >
                                        {KIND_LABEL[k]}
                                    </button>
                                ))}
                            </div>

                            {/* Soru maçları: kaç soru, hangi sorular */}
                            <div className="mt-3 rounded-lg bg-raised p-3">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-muted">Soru sayısı</span>
                                    <div className="ml-auto flex gap-1" role="radiogroup" aria-label="Soru sayısı">
                                        {MATCH_SIZES.map((n) => (
                                            <button
                                                key={n}
                                                type="button"
                                                role="radio"
                                                aria-checked={count === n}
                                                onClick={() => setCount(n)}
                                                className={`h-8 min-w-10 rounded-full px-3 text-xs font-extrabold ${
                                                    count === n ? "bg-accent text-on-accent" : "bg-page text-ink"
                                                }`}
                                            >
                                                {n}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <p className="mt-1 text-[11px] text-muted">
                                    En çok puan alan kazanır; eşitlikte averaj (cevaplarda kalan saniyelerin toplamı).
                                </p>

                                <div className="mt-2 flex gap-2">
                                    <label htmlFor="oyun-kaynak" className="sr-only">
                                        Soru türü
                                    </label>
                                    <select
                                        id="oyun-kaynak"
                                        value={source}
                                        onChange={(e) => setSource(e.target.value as QuizSource)}
                                        className="h-11 min-w-0 flex-1 rounded-full bg-page px-3 text-xs font-bold text-ink focus:outline-none"
                                    >
                                        <option value="genel" className="bg-surface">
                                            Genel kültür ({state?.left.quiz ?? 0} sorulmadı)
                                        </option>
                                        {(Object.keys(INSTA_LABEL) as InstaCategory[]).map((c) => (
                                            <option key={c} value={c} className="bg-surface">
                                                {INSTA_LABEL[c]}
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        disabled={none}
                                        onClick={() =>
                                            void act({
                                                action: "start",
                                                kind: "quiz",
                                                count,
                                                ...(source === "genel" ? {} : { insta: source }),
                                            })
                                        }
                                        className={`${btn} shrink-0 bg-accent text-on-accent`}
                                    >
                                        {KIND_LABEL.quiz}
                                    </button>
                                </div>
                                {source !== "genel" && (
                                    <p className="mt-1 text-[11px] text-muted">
                                        &quot;En çok takipçisi kimin?&quot; Takipçi sayıları {INSTA_AS_OF} verisi.
                                    </p>
                                )}

                                <button
                                    type="button"
                                    disabled={none}
                                    onClick={() => void act({ action: "start", kind: "closest", count })}
                                    className={`${btn} mt-2 w-full bg-accent text-on-accent`}
                                >
                                    {KIND_LABEL.closest} ({state?.left.closest ?? 0} sorulmadı)
                                </button>
                            </div>

                            {round?.status === "finished" && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void act({ action: "cancel" })}
                                    className={`${btn} mt-2 w-full bg-raised text-ink`}
                                >
                                    Sonucu ekranlardan kaldır
                                </button>
                            )}
                        </>
                    )}

                    <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                            void act({ action: "close" }, "Oyun kapatılsın mı? Kart herkesin ekranından kalkar.")
                        }
                        className={`${btn} mt-3 w-full bg-raised text-danger`}
                    >
                        Oyunu kapat
                    </button>
                </>
            )}
        </div>
    );
}
