// Sunucu ve tarayıcı aynı kanalı, aynı olay adını kullanır
export const LIVE_CHANNEL = "istek-yap";
export const LIVE_EVENT = "changed";

// requests: istek listesi değişti · state: istek/oylama açık-kapalı, çalan şarkı
// poll: "sıradaki şarkıyı siz seçin" anketi başladı, bitti ya da oy geldi
// comments: yeni yorum geldi ya da dashboard'dan silindi
// game: "Kim Hediye Kazanmak İster?" açıldı, challenge başladı, biri bitirdi ya da bitti (dokunuşlar sinyal göndermez)
export type LiveTopic = "requests" | "state" | "poll" | "comments" | "game";
export const LIVE_TOPICS: readonly LiveTopic[] = ["requests", "state", "poll", "comments", "game"];
