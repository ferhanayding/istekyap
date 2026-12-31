// Grubun adı ve Instagram'ı ziyaretçiye görünsün mü? Başka mekânda isimsiz çalarken false.
// true yapınca hepsi geri gelir: başlık, Instagram kartları, link önizlemesi, oyun soruları.
// Dashboard bundan etkilenmez.
export const SHOW_BAND: boolean = false;

/** Bu akşamki mekân: üst başlıkta, sayfa adında, link önizlemesinde ve gecenin Instagram kartında yazar */
export const VENUE = "Maison";
/** Aynı ad cümle içinde ("Maison'da şarkı iste") */
export const AT_VENUE = "Maison'da";

/** Metinde grubun adı geçiyor mu ("leysan" kelimesi dahil) */
export const hasBandName = (text: string) => /l[əe]ysan/iu.test(text);
