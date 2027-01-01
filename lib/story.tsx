import "server-only";
import { getStats } from "@/lib/stats";
import type { SongStat } from "@/lib/stats-types";
import { FONT, Logo, OG, loadFonts } from "@/lib/og";
import { INSTAGRAM_HANDLE } from "@/app/components/Instagram";

// Gecenin özeti, Instagram hikâyesi boyutunda (app/api/dashboard/story). Sayılar İstatistik
// sekmesindeki "Bu gece" / "Son gece" ile aynı.
export const STORY_SIZE = { width: 1080, height: 1920 };

const dayFmt = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
});
// Dosya adı için 2026-11-20
const fileDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" });
const num = new Intl.NumberFormat("tr-TR");

const THANKS = "Teşekkürler, yine görüşmek üzere!";
const SITE = `istekyap.live · ${INSTAGRAM_HANDLE}`;
const EMPTY = "Bu gece henüz istek yok.";

// Uzun şarkı adları kartı taşırmasın
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

// En yüksek değerli şarkı (eşitlikte ikinci ölçüte göre)
function top(songs: SongStat[], by: (s: SongStat) => number, tie: (s: SongStat) => number) {
    return (
        songs
            .filter((s) => by(s) > 0)
            .sort((a, b) => by(b) - by(a) || tie(b) - tie(a))[0] ?? null
    );
}

// Kapaklar önceden indirilir: biri gelmezse görsel yine çıkar (gri kutu)
async function coverData(url: string | null): Promise<string | null> {
    if (!url) return null;
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) return null;
        const type = res.headers.get("content-type") ?? "image/jpeg";
        return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
    } catch {
        return null;
    }
}

// Listede bir şarkı: sıra, ad, sanatçı, kapak, rozet ("5 istek")
type SongRow = {
    rank: number;
    badge: string;
    name: string;
    artists: string;
    cover: string | null;
};
export type StoryView = {
    label: string;
    date: string;
    /** Gecede çalınan bütün şarkıların sayısı (en büyük sayı) */
    played: string;
    tiles: { value: string; text: string }[];
    /** Gecenin oyunları; oyun oynanmadıysa boş */
    games: { value: string; text: string }[];
    /** En çok istenen şarkılar (en fazla 5, oyun da varsa 3) */
    requested: SongRow[];
    /** En çok beğenilen şarkı */
    liked: SongRow | null;
};

const TOP_REQUESTED = 5;
// Oyun kutusu da varsa kart taşmasın
const TOP_WITH_GAMES = 3;

// Gecenin sayıları, en çok istenenler ve en çok beğenilen (kapaklarıyla), yazı tipi
export async function prepareStory() {
    const stats = await getStats();
    const night = stats.night;
    const at = new Date(stats.since ?? stats.until ?? Date.now());

    const played = night.games?.games.length ? night.games : null;

    const requested = night.songs
        .filter((s) => s.requests > 0)
        .sort((a, b) => b.requests - a.requests || b.likes - a.likes)
        .slice(0, played ? TOP_WITH_GAMES : TOP_REQUESTED);
    const liked = top(night.songs, (s) => s.likes, (s) => -s.dislikes);
    const covers = await Promise.all([...requested, ...(liked ? [liked] : [])].map((s) => coverData(s.cover)));

    const row = (s: SongStat, rank: number, badge: string, cover: string | null, nameMax: number): SongRow => ({
        rank,
        badge,
        name: cut(s.name, nameMax),
        artists: cut(s.artists, 34),
        cover,
    });

    const view: StoryView = {
        label: stats.nightOpen ? "BU GECE" : "GECENİN ÖZETİ",
        date: dayFmt.format(at),
        played: num.format(night.plays),
        tiles: [
            { value: night.totalRequests, text: "istek" },
            { value: night.people, text: "kişi istedi" },
            { value: night.likes, text: "beğeni" },
        ].map((t) => ({ value: num.format(t.value), text: t.text })),
        games: played
            ? [
                { value: num.format(played.people), text: "kişi oynadı" },
                { value: num.format(played.games.length), text: "oyun" },
                { value: num.format(played.peak), text: "en kalabalık oyun" },
            ]
            : [],
        requested: requested.map((s, i) => row(s, i + 1, `${num.format(s.requests)} istek`, covers[i], 30)),
        liked: liked ? row(liked, 1, `${num.format(liked.likes)} beğeni`, covers[requested.length], 30) : null,
    };

    // Görselde geçen bütün yazılar: yazı tipi sadece bu harflerle indirilir
    const songs = [...view.requested, ...(view.liked ? [view.liked] : [])];
    const fonts = await loadFonts(
        [
            "İstekYap.",
            "LƏYSAN",
            THANKS,
            SITE,
            EMPTY,
            PLAYED,
            REQUESTED,
            LIKED,
            GAMES,
            "0123456789",
            view.label,
            view.date,
            view.played,
            ...[...view.tiles, ...view.games].flatMap((t) => [t.value, t.text]),
            ...songs.flatMap((r) => [r.badge, r.name, r.artists]),
        ].join(""),
        [500, 800]
    );

    return { view, fonts, fileName: `leysan-${fileDay.format(at)}.png` };
}

const PLAYED = "şarkı çaldık";
const REQUESTED = "EN ÇOK İSTENENLER";
const LIKED = "EN ÇOK BEĞENİLEN";
const GAMES = "OYUNLAR";

const card = {
    display: "flex",
    borderRadius: 36,
    background: OG.surface,
    border: `2px solid ${OG.line}`,
} as const;

function Cover({ src, size }: { src: string | null; size: number }) {
    return src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" width={size} height={size} style={{ borderRadius: 14, objectFit: "cover" }} />
    ) : (
        <div style={{ display: "flex", width: size, height: size, borderRadius: 14, background: OG.line }} />
    );
}

// Uzun ad tek satırda kalır, sonu "…" olur (satır kartı taşırmasın)
const oneLine = { display: "flex", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } as const;

// Şarkı satırı: sıra, kapak, ad / sanatçı, rozet
function Song({ row, showRank }: { row: SongRow; showRank: boolean }) {
    return (
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            {showRank && (
                <div style={{ display: "flex", width: 44, fontSize: 40, fontWeight: 800, color: OG.accent }}>
                    {row.rank}
                </div>
            )}
            <Cover src={row.cover} size={92} />
            <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
                <div style={{ ...oneLine, fontSize: 36, fontWeight: 800, lineHeight: 1.15 }}>{row.name}</div>
                <div style={{ ...oneLine, fontSize: 26, fontWeight: 500, color: OG.muted, marginTop: 4 }}>
                    {row.artists}
                </div>
            </div>
            <div
                style={{
                    display: "flex",
                    padding: "6px 18px",
                    borderRadius: 999,
                    background: OG.raised,
                    fontSize: 26,
                    fontWeight: 800,
                }}
            >
                {row.badge}
            </div>
        </div>
    );
}

export function StoryImage({ label, date, played, tiles, games, requested, liked }: StoryView) {
    const sectionTitle = { fontSize: 26, fontWeight: 800, letterSpacing: 4, color: OG.accent } as const;
    return (
        <div
            style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                // Instagram üstte profil satırı, altta yanıt kutusu gösterir: oralar boş kalır
                padding: "170px 80px 250px",
                background: OG.page,
                color: OG.ink,
                fontFamily: FONT,
                position: "relative",
            }}
        >
            {/* Köşelerde hafif ışık: sağ üst nane, sol alt Instagram pembesi */}
            <div
                style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    backgroundImage:
                        "linear-gradient(210deg, rgba(110,219,166,0.18) 0%, rgba(110,219,166,0) 40%)",
                }}
            />
            <div
                style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    backgroundImage:
                        "linear-gradient(30deg, rgba(193,53,132,0.16) 0%, rgba(193,53,132,0) 38%)",
                }}
            />

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <Logo size={56} />
                    <div style={{ display: "flex", fontSize: 40, fontWeight: 800, letterSpacing: -1 }}>
                        İstekYap<span style={{ color: OG.accent }}>.</span>
                    </div>
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 5, color: OG.accent }}>{label}</div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", marginTop: 34 }}>
                <div style={{ fontSize: 120, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>LƏYSAN</div>
                <div style={{ fontSize: 40, fontWeight: 500, color: OG.muted, marginTop: 10 }}>{date}</div>
            </div>

            {/* Gecenin en büyük sayısı: çalınan bütün şarkılar; yanında istek, kişi, beğeni */}
            <div style={{ display: "flex", gap: 20, marginTop: 34 }}>
                <div
                    style={{
                        ...card,
                        flexDirection: "column",
                        justifyContent: "center",
                        width: 420,
                        padding: "24px 34px",
                        background: OG.accent,
                        border: "none",
                        color: OG.page,
                    }}
                >
                    <div style={{ fontSize: 150, fontWeight: 800, lineHeight: 1, letterSpacing: -6 }}>{played}</div>
                    <div style={{ fontSize: 38, fontWeight: 800, marginTop: 6 }}>{PLAYED}</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
                    {tiles.map((t) => (
                        <div
                            key={t.text}
                            style={{ ...card, alignItems: "baseline", gap: 16, padding: "14px 28px", borderRadius: 26 }}
                        >
                            <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1, letterSpacing: -2 }}>{t.value}</div>
                            <div style={{ fontSize: 30, fontWeight: 500, color: OG.muted }}>{t.text}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Oyunlar: kaç kişi oynadı, kaç oyun oynandı, en kalabalık oyun */}
            {games.length > 0 && (
                <div style={{ ...card, flexDirection: "column", gap: 10, padding: "20px 30px", marginTop: 20 }}>
                    <div style={sectionTitle}>{GAMES}</div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                        {games.map((g) => (
                            <div key={g.text} style={{ display: "flex", flexDirection: "column" }}>
                                <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1, letterSpacing: -3 }}>{g.value}</div>
                                <div style={{ fontSize: 30, fontWeight: 500, color: OG.muted, marginTop: 6 }}>{g.text}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* En çok istenenler */}
            <div style={{ ...card, flexDirection: "column", gap: 18, padding: "26px 30px", marginTop: 20 }}>
                <div style={sectionTitle}>{REQUESTED}</div>
                {requested.length === 0 ? (
                    <div style={{ display: "flex", fontSize: 34, fontWeight: 500, color: OG.muted }}>{EMPTY}</div>
                ) : (
                    requested.map((r) => <Song key={r.rank} row={r} showRank />)
                )}
            </div>

            {/* En çok beğenilen */}
            {liked && (
                <div style={{ ...card, flexDirection: "column", gap: 16, padding: "24px 30px", marginTop: 20 }}>
                    <div style={sectionTitle}>{LIKED}</div>
                    <Song row={liked} showRank={false} />
                </div>
            )}

            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    marginTop: "auto",
                    paddingTop: 32,
                }}
            >
                <div style={{ fontSize: 40, fontWeight: 800 }}>{THANKS}</div>
                <div style={{ fontSize: 32, fontWeight: 800, color: OG.accent, marginTop: 10 }}>{SITE}</div>
            </div>
        </div>
    );
}
