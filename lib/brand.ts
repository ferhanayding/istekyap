// Grubun adı ve Instagram'ı ziyaretçiye görünsün mü? Başka mekânda isimsiz çalarken false yap:
// başlık, Instagram kartları, link önizlemesi, oyun soruları ve çarktaki ödül adı gizlenir.
// Dashboard bundan etkilenmez. Mekân adı sadece biletteki "Her Çarşamba Sahnebar"da geçer (TicketStrip).
export const SHOW_BAND: boolean = true;

/** Metinde grubun adı geçiyor mu ("leysan" kelimesi dahil) */
export const hasBandName = (text: string) => /l[əe]ysan/iu.test(text);
