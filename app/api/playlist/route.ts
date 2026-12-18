import { getPlaylist } from "@/lib/playlist";

// Playlist sabit bir adresten, ziyaretçi sayfasıyla aynı yöntemle: derlemede bir kez üretilir,
// en geç 2 dakikada bir arka planda tazelenir ve herkese Vercel CDN'den gider. Tazeleme sırasında
// Spotify cevap vermezse son başarılı liste gitmeye devam eder; kimse Spotify'ı beklemez.
// Dashboard'ın Playlist sekmesi buradan okur (liste zaten herkese açık, ana sayfada da var).
export async function GET() {
    const { tracks, fetchedAt } = await getPlaylist();
    return Response.json({ tracks, fetchedAt });
}
