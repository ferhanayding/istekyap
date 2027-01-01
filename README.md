# İstekYap

Canlı müzik gecelerinde dinleyicilerin telefondan şarkı isteyip çalınanları oylayabildiği web sitesi. Ekip, şifreli bir dashboard'dan istekleri canlı görür, onaylar, çalar ve gecenin istatistiklerini takip eder.

Uygulamanın kullanıcı gözünden anlatımı (nasıl anlatılır, SSS, gece akışı): [İstekYap — Uygulama Dokümanı](https://claude.ai/artifact/KMDDbuxjG6fDT9aHLzCFbV)

## Neler var

**Ziyaretçi sayfası (`/`)**
- Spotify'da şarkı arama ve istek gönderme; playlistteki ve eski isteklerdeki şarkılar da "İste"ye dokunarak istenir; aynı şarkıyı isteyenler sayılır (×3)
- **İsteğe not**: istek gitmeden önce küçük bir kutu açılır, isteyen en fazla 50 karakterlik bir not yazabilir ("Kime ya da neden?", örn. "Ayşe'nin doğum günü 🎂"). Not küfür ve link filtresinden geçer, sadece dashboard'da isteğin altında görünür. Kutu, yanlışlıkla dokununca istek hakkının boşa gitmesini de önler
- İstek listesi iki sekme: **Bu gece** (canlı) ve **Eski istekler** (bugüne kadar istenen her şarkı: kaç kez istendi, çalındı, beğenildi; buradan da istenebilir)
- Şarkı sözleri (LRCLIB) ve her şarkı kartında 👍 / 👎. Sayılar bugüne kadarki toplamdır, gece bitince kaybolmaz; oy sadece bu gece çalınan şarkıya verilebilir (çalınmamışta dokununca neden yazar)
- **Yorumlar** sekmesi: herkesin yorumu ve ortalama puan. Küfür/hakaret (Türkçe, Azerbaycanca, İngilizce; `lib/blocklist.ts`) ve link içeren yorumlar gönderilemez; listeye takılan eski yorumlar da gösterilmez. Dashboard'dan silinen yorum herkesten anında kalkar. Yorum filtresi (`isBlockedComment`) şarkı filtresinden (`isBlocked`) biraz daha sıkıdır: şarkı adlarında masum geçen kelimeler ("Moby Dick", "Cock Robin") sadece yorumlarda engellenir
- Dil seçeneği: Türkçe (varsayılan), English, Azərbaycanca. "Yorum yap"ın yanındaki düğmeden seçilir, telefonda hatırlanır. Çeviriler `lib/i18n-dict.ts`'te (anahtar metnin Türkçesi); dashboard hep Türkçe
- Gece kapalıyken en üstte "Canlı müzik başlayınca istek yapma ve oy verme açılacak" uyarısı ve başlığın altında grubun Instagram'ı büyük bir kutuda ("Bizi Instagram'da takip edebilirsiniz 😃"). Gece açılınca kutu kalkar, başlıktaki küçük Instagram düğmesi geri gelir
- Link paylaşılınca (WhatsApp, Instagram, X) önizleme görseli çıkar: `app/opengraph-image.tsx`, derlemede bir kez üretilir

**Oyunlar: "Kim Sarhoş Olmak İster?"**
- Dashboard → Oyunlar → **Oyunu aç**: sitedeki herkesin ekranına "Katıl" penceresi düşer. Herkes bir isim yazar; yazmayana "HızlıKaplumbağa 61" gibi komik, rastgele bir isim gelir (100 isim, `lib/game-types.ts`). İsim siteye ilk girişte de bir kere sorulur ("Hoş geldin! Adın ne?"), telefonda saklanır ve oyun açılınca hazır gelir. İsim sonradan değiştirilebilir; küfür/link içeremez, oyunda tekildir (en fazla 60 cihaz, yerler oyun oturumu kapatılınca sıfırlanır).
- Sonra grup oyun başlatır, katılanların ekranında oyun açılır; kazananın adı herkesin ekranında ve dashboard'da çıkar:
  - **At yarışı**: 4 sn geri sayım, soldan sağa kaydırdıkça at koşar (her kaydırma bir adım; ileri geri hızlı kaydırmak da sayılır), bitiş 50 kaydırma. İlk bitirenin adı dashboard'da hemen görünür; ondan sonra 3 sn daha sürer, kimse bitiremezse 25 sn'de biter (en çok koşan kazanır). Kaydırmalar telefonda anında sayılır, sunucuya saniyede bir toplu gider; sunucu saniyede en fazla 8 kaydırma sayar.
  - **Ödül çarkı** ayrı bir çekiliş. Geceyi başlatmadan önce Oyunlar sekmesinde ödülleri ve adetlerini kaydet. Yeni gece hazırlanan stokla başlar, geceyi geri alma kalan stoğu korur. Tur bittikten sonra sonuç ekrandayken (3 dakika) yönetici kazanan için bir kez çevirebilir. Sonuç kaldırılınca ya da yeni oyun başlayınca eski tur için çekiliş yapılamaz. Ücretsiz giriş stokta varsa %5, tek başına kalırsa %100 olasılıkla çıkar. Diğer hediyeler kalan payı adetlerine göre alır. Çekiliş anında stok azalır. Ekranı kapatmak stok iadesi yapmaz.
  - **Şans çarkı**: kazanan sunucuda çekilir, herkesin telefonunda çark aynı anda döner ve aynı isimde durur (7 sn).
  - **Tam 10 saniye**: sayaç herkeste aynı anda başlar, 5 sn sonra gizlenir; tam 10,00'da "DUR"a basmaya çalışılır, 10 saniyeye en yakın basan kazanır. Basılan anı telefon kendi ölçer (internet gecikmesi sonucu bozmasın); sunucu henüz geçmemiş bir anı kabul etmez. `/api/game/stop`.
  - **Yılan**: herkesin ekranına eski tuşlu bir telefon gelir, 2-4-6-8 tuşlarıyla (bilgisayarda ok tuşları) kendi yılanını oynar. 6 sn geri sayım, en fazla 30 sn; ilk 5 sn rahat, sonra hızlanır. Yemler 1, 2, 3, 5 ve 10 puan, fitili yanıp sönen bombalar tuzak. Duvara, kendine ya da bombaya çarpan yanar ve grubun Instagram'ını eski telefon ekranında görür. En çok puan kazanır, eşitlikte daha uzun dayanan; katılan herkes yanarsa tur erken biter. Oyun telefonda döner, yemler herkeste aynı sıradadır (tohum: turun kimliği). Telefon yanınca bir kere, sadece bastığı tuşları yollar (`/api/game/snake`); sunucu aynı oyunu baştan oynatıp puanı kendisi bulur. Hız, puan ve bomba ayarları: `lib/snake.ts`.
  - **Pasta Kulesi**: sağa sola kayan pasta dilimi "BIRAK"a (ya da ekrana, bilgisayarda boşluğa) basınca düşer. Taşan kısım kesilir, kule daralır; altındakine denk gelmeyen dilim kuleyi devirir. 6 sn geri sayım, en fazla 30 sn, her katta hızlanır. En çok kat kazanır, eşitlikte katların toplam kayması (mm) az olan; herkes bitirirse tur erken biter. Telefon sonunda bir kere, sadece bıraktığı anları yollar (`/api/game/cake`); sunucu aynı oyunu baştan oynatıp katı ve kaymayı kendisi bulur. Hız ve zorluk ayarları: `lib/cake.ts`, çizim: `app/components/game/cake-painter.ts`.
  - **Soru** ve **Kim daha yakın?** maçları: dashboard'da oyun seçilir (Instagram'ın kendi düğmesi var), altında 1, 3, 5 ya da 10 soru seçilip başlatılır, sorular rastgele (o oturumda sorulmamışlardan). Sorular herkese aynı anda gelir, aralarda 5 sn doğru cevap ve sıralama görünür. Soru: 4 şık, 8 sn, doğru cevap 1 puan. Doğru bilince (ve oyunu kazanınca) ekran bir an yeşile döner. Kim daha yakın: sayı yazılır (Türkçe yazım: "1.500", "8,2"), 20 sn, en yakın üç tahmin 3, 2, 1 puan. En çok puan alan kazanır; eşit puanda **averaj** (puan getiren cevaplarda kalan saniyelerin toplamı) yüksek olan. Doğru cevap, sorunun süresi ve 0,5 sn ağ payı ile 1 sn kayıt bekleme süresi bitince açıklanır; sıralama her sorunun altında görünür.
  - **Matematik**: "3 + 5 − 1" ya da "10 × 3 − 27" gibi kısa işlemler, 4 şık; kuralları Soru ile aynı. Liste yok, her maçta yeniden üretilir, cevaplar eksi çıkmaz (`lib/game-math.ts`).
  - Doğru şıkların yeri rastgele ama dengeli (`lib/answer-slots.ts`): bir maçta aynı şıkka en fazla belli sayıda doğru cevap düşer (Instagram'da 3 soruda 2, 5 soruda 3; dört şıklıda 5 soruda 2), "hepsine A" diyen bütün soruları tutturamaz.
  - **İsim Şehir**: herkese aynı harf düşer (23 harf; C/Ç, I/İ, O/Ö, S/Ş, U/Ü aynı sayılır, cevaplar Türkçe), 40 sn'de isim, şehir, hayvan ve bitki yazılır; süre bitince yazılanlar kendiliğinden gider. Bilinen kelimeler listeden (`lib/game-words.ts`), gerisi TDK'dan (`lib/tdk.ts`, ücretsiz) kontrol edilir; belli olmayanlar dashboard'da "olur / olmaz" diye sorulur (süre yok, sonuç "Sonucu açıkla" düğmesiyle çıkar; kararlar `game_words` tablosunda kalır). Tek olan cevap 10, aynı olan 5 puan. Önce `supabase/isim-sehir.sql` çalıştırılmalı.
  - Soru kaynakları: **Genel kültür** 202 soru (`lib/game-questions.ts`: 80 kolay ve komik soru (`always: true` yazılan, oyun her açıldığında ilk bilgi maçının son sorusu olur), 34 şaşırtıcı genel kültür, 88 Azerbaycanca; çoğu Türkçeyle karışan komik kelimeler), **Instagram** "Kimin takipçisi daha çok?" (2 şık) (`lib/game-insta.ts`, 3 kategori: futbolcular, ünlü kadınlar, karışık; Türk ve yabancı; takipçi sayıları Kasım 2026, cevapla birlikte görünür; aralarında en az %25, en fazla 5 kat fark olan ikililer sorulur). Kim daha yakın: 100 sayısal soru (`lib/game-guesses.ts`).
- Telefonlar oyunun başladığını ve bittiğini canlı sinyalle öğrenir, sorunun açılış ve kapanış anında kendileri sorar; canlı bağlantı varken arada sadece yedek olarak yoklar (tur yokken 30 sn, sürerken 3 sn). Yarışta diğerlerinin yeri saniyede bir `/api/game`'den gelir (sunucuda ortak okuma, kişiye özel yanıt; katılmayanlar sadece doluluğu görür). Canlı bağlantı yoksa oyuncu 3, katılmamış ziyaretçi 15 sn'de bir yoklar.
- Sorular, Tam 10 Saniye ve İsim Şehir sabit sürelidir. Herkes gönderse bile süre kısalmaz. Sunucu her cevapta katılımcıları ve cevapları tekrar saymaz.
- Bütün zamanlar veritabanının saatine göre (`game_now`): saati kaymış bir bilgisayarda çalışan yerel sunucu turları erken bitiremez.

**Dashboard (`/dashboard`, giriş gerekli)**
- İstekler: onayla, reddet, sil, çal. İsteyenlerin notları kartın altında; "Ben de" diyen biri not yazınca istek yeni gelmiş gibi vurgulanır ve ses çalar
- **Oyun istatistikleri** (İstatistik): oynayan kişi, oynanan oyun, en kalabalık oyun, oyun türleri, en çok kazananlar ve oyun oyun liste. Ayrı kayıt tutulmaz, oyun tablolarından hesaplanır (`lib/game-stats.ts`).
- **Gecenin Instagram kartı**: Sistem'de gece bitince, İstatistik'te "Bu gece / Son gece" altında. Hikâye boyutunda (1080×1920) görsel: tarih, en büyük sayı olarak gecede çalınan bütün şarkıların sayısı, yanında istek, kişi ve beğeni sayısı, oyun oynandıysa kaç kişinin kaç oyun oynadığı ve en kalabalık oyun (o zaman istenenlerden ilk 3), kapaklarıyla en çok istenen 5 şarkı ve en çok beğenilen şarkı. Telefonda "Paylaş" ile doğrudan Instagram'a, bilgisayarda "İndir"
- Playlist: şarkı başına bugüne kadarki beğeni/beğenmeme (sitede görünenle aynı; gecelik döküm İstatistik'te), filtre ve sıralama. Şarkılar `/api/playlist`'ten (CDN'deki hazır kopya, Spotify beklenmez) sekme açılınca bir kez gelir; beğeni sayıları `/api/dashboard/vote-totals`'tan (sadece veritabanı) 30 saniyede bir. Listenin Spotify'dan ne zaman alındığı yazar; playlist Spotify'da değiştiyse **Spotify'dan yenile** ile hemen alınır. Son alınan liste cihazda da saklanır: sayfa açılınca hemen görünür
- Oyunlar: oyunu aç, oyun başlat, kazanan, ödül çarkı
- İstatistik: bu gece / tüm zamanlar, saat saat istekler, en çok istenen / beğenilen / çalınan, geçmiş geceler
- Yorumlar
- Sistem: tek buton **Geceyi başlat / Geceyi bitir**, altında elle değiştirilebilen anahtarlar (istek alma, oylama, playlist), "Gelişmiş" altında kalıcı silme butonları

**Gece akışı**
- *Geceyi başlat*: istek ve oylama açılır. Önceki geceden kalanlar (liste, "çalındı" işaretleri) ziyaretçinin ekranından kalkar, istatistikte kalır. Oylar oy geçmişine taşınır: beğeni toplamları görünmeye devam eder, herkes yeni gecede yeniden oy verebilir. "Bu gece" istatistiği bu andan sayılır.
- *Geceyi bitir*: istek ve oylama kapanır, çalan şarkı durur, bu gecenin istekleri arşive gider (Eski istekler'de ve istatistikte "Son gece" olarak kalır), playlistteki "Çalındı" işaretleri kalkar. 10 dakika içinde geri alınabilir: sadece o bitişte arşivlenen istekler ve o gecenin "çalındı" işaretleri geri gelir; istek alma ve oylama bitirmeden önceki hâline döner (`supabase/gece-geri-alma.sql` gerekir, yoksa ikisi de açılır).

## Teknik yapı

| Parça | Görevi |
| --- | --- |
| Next.js 16 (App Router) | Sayfalar ve API route'ları |
| Vercel (Hobby) | Yayın. Sunucu fonksiyonları Frankfurt'ta (`vercel.json` → `fra1`), Supabase ile aynı bölgede |
| Supabase Postgres | İstekler, oylar, yorumlar, çalma ve oy geçmişi |
| Supabase Auth | Dashboard girişi (e-posta + şifre) |
| Supabase Realtime (Broadcast) | "Liste değişti" sinyali, `istek-yap` kanalı |
| Spotify Web API | Şarkı arama ve playlist |
| LRCLIB | Şarkı sözleri (anahtar istemez). Bulunan söz veritabanında kalıcı saklanır (`lyrics_cache`), aynı şarkı için aynı anda gelen istekler tek sorguda birleşir; şarkı istenince, çalınınca ve gece başlarken (playlist) sözler önceden alınır. Telefonda geçici hata olursa pencere iki kez daha dener, sonra "Tekrar dene" gösterir |
| Google Fonts | Paylaşım görsellerinin yazı tipi (`lib/og.tsx`: sadece görseldeki harfler indirilir, alınamazsa görsel varsayılan yazı tipiyle çıkar) |

Akış: Telefon `/api/requests`'e istek atar → sunucu veritabanına yazar → Realtime kanalına `changed` sinyali (`v` sürüm numarasıyla) gönderir → açık sayfalar ve dashboard listeyi `?v=` ile yeniden çeker; aynı `v`'yi isteyen herkese Vercel CDN tek cevap verir. Canlı bağlantı varken sayfalar sadece dakikada bir yedek kontrol yapar, bağlantı koparsa 5–10 saniyelik yoklamaya döner. Arka plandaki sekme hiç istek atmaz (dashboard hariç: yeni istek sesi için).

Hız için:
- Ana sayfa tamamen hazır (statik) HTML'dir. Spotify playlist'i (`lib/playlist.ts`) ve istek/oylama/playlist anahtarları (`lib/app-flags.ts`) bu HTML'e gömülür: playlist en geç 2 dakikada bir, anahtarlar dashboard'dan değişince hemen yenilenir.
- Playlist sahne içinde değişmez (haftada bir gibi güncellenir), bu yüzden Spotify'a nadiren gidilir (`lib/playlist.ts`): son alınan liste veritabanında durur (`playlist_snapshot`) ve ana sayfa, arama, istek, dashboard hep onu okur. Spotify'dan tazelenme: "Geceyi başlat"ta, dashboard'daki "Spotify'dan yenile" ile ve kayıt 1 günden eskiyse. Spotify o an cevap vermezse kayıttaki liste kullanılır.
- Playlist ayrıca `/api/playlist` adresinde aynı yöntemle hazır durur (dashboard buradan okur). Tazeleme sırasında Spotify cevap vermezse son başarılı liste verilmeye devam eder. Dashboard'ın listeyi her açılışta sunucu üzerinden Spotify'dan istemesi kalabalık gecelerde boş kalmasına yol açıyordu: Vercel yeni sunucu örnekleri açınca her birinin belleği boş başlar ve o an Spotify'a gider.
- İstek gelince şarkı playlistteyse bilgisi playlistten alınır, Spotify'a sorulmaz; sadece playlist dışı şarkılar Spotify'dan doğrulanır.
- İlk veriler (`/api/state`, `/api/requests`, `/api/votes`) JS yüklenir yüklenmez istenir (`lib/early-fetch.ts`), Realtime kütüphanesi sayfa açıldıktan sonra ayrı yüklenir.
- Dashboard API'leri girişi `getClaims` ile sunucuda doğrular (Supabase'e ayrıca gitmez).

## Kurulum

```bash
npm install
```

`.env.local` dosyasını oluştur (değerleri asla commit'leme):

| Değişken | Nereden |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase > API Keys (publishable) |
| `SUPABASE_SECRET_KEY` | Supabase > API Keys (secret) — sadece sunucuda kullanılır |
| `SPOTIFY_CLIENT_ID` | Spotify Developer Dashboard |
| `SPOTIFY_CLIENT_SECRET` | Spotify Developer Dashboard |
| `SPOTIFY_REDIRECT_URI` | Spotify uygulamasına eklenen callback, örn. `http://127.0.0.1:3000/api/auth/callback` |
| `SPOTIFY_REFRESH_TOKEN` | Aşağıdaki "Spotify token" adımı |

**Spotify token:** Geliştirme sunucusu açıkken `/api/auth/login` adresine git, Spotify'da izin ver; callback sayfası `refresh_token`'ı gösterir. Onu `SPOTIFY_REFRESH_TOKEN` olarak kaydet.

**Dashboard kullanıcısı:** Supabase > Authentication > Users'tan e-posta ve şifreyle eklenir. Sitede kayıt ekranı yoktur.

```bash
npm run dev
```

http://localhost:3000 ziyaretçi sayfası, http://localhost:3000/dashboard yönetim paneli.

## Veritabanı

Temel tablolar Supabase panelinden oluşturuldu ve repoda SQL dosyası olarak yok:

| Tablo | Sütunlar |
| --- | --- |
| `requests` | id, spotify_id, name, artists, cover, status (`pending` / `approved` / `played` / `rejected`), created_at |
| `app_state` | id (tek satır, 1), night_open, night_started_at, night_ended_at, requests_open, voting_open, playlist_visible, now_playing, now_playing_title, now_playing_cover, now_playing_since, updated_at |
| `song_votes` | spotify_id, device_id, value (1 / -1), updated_at |
| `song_vote_counts` | view: spotify_id, likes, dislikes |
| `played_songs` | spotify_id, played_at |
| `comments` | id, rating, message, name, created_at |

Sonradan eklenenler yerel `supabase/` klasöründe durur. Klasör `.gitignore`'da olduğu için repoda yoktur; dosyaları proje sahibinden al. SQL Editor'de **bu sırayla** çalıştırılır (hepsi tekrar çalıştırılabilir):

1. `supabase/istek-sayaci.sql` — istek sayacı, arşiv, `request_devices`, `make_request()` fonksiyonu
2. `supabase/istek-sayaci-2.sql` — `last_requested_at` (1. dosyanın yeni hali bunu zaten içerir; eski kurulumlar için)
3. `supabase/istatistik.sql` — `play_history`, `vote_history`, `archive_votes()` fonksiyonu
4. `supabase/gece.sql` — `night_open`, `night_started_at`, `night_ended_at` (Geceyi başlat/bitir)
5. `supabase/istek-siniri.sql` — `request_limit`, `request_window_min` (dashboard'dan ayarlanan istek sınırı)
6. `supabase/istek-kilidi.sql` — `make_request_limited()`: sınır veritabanında, cihaza özel kilit altında sayılır (aynı anda giden iki istek ikisi birden geçemez). Çalıştırılmadıysa eski `make_request()` kullanılır
7. `supabase/yeni-ozellikler.sql` — `next_show` ("Sonraki sahne" yazısı) ve `polls`, `poll_votes` ("Sıradaki şarkıyı siz seçin" anketi). Çalıştırılmadıysa bu iki özellik kapalı kalır, gerisi çalışır
8. `supabase/notlar.sql` — `song_notes` (dashboard'da sözlerin üstündeki şarkı notları)
9. `supabase/oy-toplamlari.sql` — `song_vote_totals` görünümü: şarkı başına bugüne kadarki beğeni/beğenmeme tek sorguda. Çalıştırılmadıysa toplam `vote_history` + `song_vote_counts`'tan uygulamada hesaplanır
10. `supabase/gece-geri-alma.sql` — `end_requests_open`, `end_voting_open`: "Geceyi bitir" geri alınınca istek alma ve oylama bitirmeden önceki hâline döner. Çalıştırılmadıysa geri alınca ikisi de açılır
11. `supabase/istek-notu.sql` — `request_devices.note`: isteğe eklenen not (en fazla 50 karakter, isteyen her cihazın notu ayrı). Çalıştırılmadıysa istekler yine gider, sadece notlar kaydedilmez
12. `supabase/onbellek.sql` — `playlist_snapshot` ve `lyrics_cache`: playlist ve şarkı sözleri veritabanında saklanır, kalabalık gecede Spotify'a ve LRCLIB'e tekrar tekrar gidilmez. Çalıştırılmadıysa her şey eskisi gibi doğrudan Spotify ve LRCLIB'den gelir
13. `supabase/oyunlar.sql` — `game_sessions`, `game_players`, `game_rounds`, `game_entries`, `game_now()`: "Kim Sarhoş Olmak İster?". Çalıştırılmadıysa oyunlar kapalı kalır (dashboard uyarır). Daha önce çalıştırıldıysa yeni oyunlar için bir kez daha çalıştır (tekrar çalıştırmak zararsız): soru maçları için `step` sütunu ve birincil anahtar, tahmin sütunu, oyun türü kısıtının kaldırılması (türü uygulama denetler, yeni oyunlar için SQL gerekmez), oyun saati.
    - `supabase/oyun-kontenjan.sql` dosyasını da bir kez çalıştır. Aynı anda farklı sunuculara gelen katılımlarda 60 kişi sınırını veritabanı uygular.
    - `supabase/yaris-toplu.sql` — `game_tap_many()`: at yarışında aynı anda gelen dokunuşlar tek istekte yazılır. Çalıştırılmadıysa her telefon ayrı istekle yazılır; yarış yine oynanır ama kalabalıkta ekranlar geç güncellenir.
14. `supabase/oduller.sql` — Ödül çarkı için gece ve oyun tablolarından sonra bir kez çalıştırılır. Stok alanlarını, yeni gece tetikleyicisini ve `spin_prize` işlemini ekler.

### Ziyaretçi tarafındaki küçük özellikler

- **Ben de**: bu geceki listede bekleyen/çalınacak isteğe katılma (istek hakkından düşer). Açılan kutuda katılan da not yazabilir.
- **Senin isteğin**: kişinin kendi istekleri listede işaretlenir; onaylanınca, çalmaya başlayınca ya da reddedilince bildirim gelir. Kaynak `/api/requests/mine` (çerezdeki cihaz kimliği).
- **Geri sayım**: istek hakkı dolunca ana buton kilitlenir ve "Sonraki istek hakkın 4:32 sonra" yazar.
- **Repertuvarımızda yok**: reddedilen istek ziyaretçiye böyle görünür (dashboard'da "Reddedildi" kalır).
- **Anket**: dashboard'da playlist ve istek satırlarındaki oy kutusu simgesiyle 2-4 şarkı seçilir, "Anketi başlat"a basılır; salon telefonundan oylar, sonuç canlı görünür. Cihaz başına tek oy.
- **Gece kapalıyken**: üstteki şeritte "Sonraki sahne" (dashboard → Sistem), istek listesinde "Son gecede çaldıklarımız".

Tarayıcı veritabanına doğrudan yazmaz; tüm okuma ve yazmalar sunucu (`SUPABASE_SECRET_KEY`) üzerinden geçer. Tarayıcı publishable key'i sadece Realtime kanalını dinlemek için kullanır.

## Klasörler

```text
app/
  page.tsx                 ziyaretçi sayfası
  dashboard/               yönetim paneli
  login/                   dashboard girişi
  api/
    requests/  search/  votes/  comments/  lyrics/  state/  playlist/  game/   herkese açık API
    requests/history/      Eski istekler
    dashboard/ (requests, vote-totals, playlist, stats, system, comments, story, game)  giriş gerektiren API
    auth/                  Spotify refresh token alma (sadece npm run dev ile çalışır)
  components/              arayüz bileşenleri (dashboard/ altında panel bileşenleri)
lib/
  rate-limit.ts            cihaz + IP başına hız sınırı
  device.ts                ziyaretçiyi tanıyan çerez
  live-server.ts / live-client.ts   Realtime sinyali
  lrclib.ts                şarkı sözleri
  stats.ts                 istatistik hesabı
  spotify.ts / search.ts   Spotify erişimi (token önbelleği, zaman aşımı, tekrar deneme)
  playlist.ts              önbellekli playlist ("use cache")
  app-flags.ts             sayfaya gömülen açma/kapama anahtarları
  early-fetch.ts           ilk verileri erken isteme
  og.tsx                   paylaşım görselleri: renkler, logo, yazı tipi (link önizlemesi, gece kartı, iPhone ikonu)
proxy.ts                   /dashboard ve /api/dashboard için giriş kontrolü
scripts/load-test.mjs      yük testi
supabase/                  veritabanı ek SQL dosyaları (yerelde, git'e girmez)
```

## Kurallar ve limitler

| Kural | Sınır |
| --- | --- |
| İstek | Cihaz başına varsayılan 5 dakikada 1 gerçekleşen istek. Dashboard → Sistem → "İstek sınırı"ndan değişir (sadece gece, istek alma ve oylama kapalıyken; `supabase/istek-siniri.sql` gerekir). Ayrıca kötüye kullanıma karşı 10 dakikada en az 30 deneme (aynı IP'ye 10 katı) |
| Tekrar istek | Bu gece çalınan ya da reddedilen şarkı tekrar istenemez (sayaç artmaz, istek hakkı harcanmaz); yeni gecede sıfırlanır |
| Arama | Cihaz başına dakikada 30 (aynı IP'ye 300; çerezi olmayan ziyaretçiye sadece IP sınırı) |
| Yorum | Cihaz başına 10 dakikada 3 (aynı IP'ye 60) |
| İstek notu | En fazla 50 karakter, tek satır; küfür/hakaret ve link içeremez (yorumla aynı filtre). Uygunsuz notla istek gönderilmez, istek hakkı da harcanmaz |
| Aynı şarkı | Bir cihaz sayacı bir kez artırır |
| Şarkı sözü | Cihaz başına dakikada 20 (aynı IP'ye 200; çerezi olmayan ziyaretçiye sadece IP sınırı) |
| Oy | Cihaz başına dakikada 30; sadece bu gece çalınmış şarkılara |
| Şarkı uzunluğu | 1–12 dakika arası istenebilir (playlistimizdeki şarkılar muaf) |
| Müstehcen | Spotify'ın "explicit" etiketi ve küfür listesi (playlistimizdeki şarkılar muaf) |

İstek sınırı veritabanından (`request_devices`) sayılır, Vercel'in birden çok sunucu örneğinde de doğru çalışır. Diğer hız sınırları sunucu belleğinde tutulur; her sunucu örneği kendi sayacını tutar.

Dashboard'da elle "Çalındı" denen istek de "Çal" gibi çalma geçmişine yazılır ve o gece oylanabilir olur. Çalındı'dan "Bekleyene al" ile geri alınan şarkı yeniden istenebilir.

Arama ve şarkı sözü cevapları herkese ortak önbellekten gittiği için bu iki API ziyaretçiye çerez yazmaz; cihaz çerezi ilk istek, oy ya da yorumda verilir.

Bütün sayfalara temel güvenlik başlıkları eklenir (`next.config.ts`): başka sitelere gömülemez, kamera/mikrofon/konum kapalı.

Ücretsiz planlar: Supabase Realtime 200 eşzamanlı bağlantı, 500 MB veritabanı, 7 gün kullanılmazsa proje durur. Vercel Hobby ayda 1 milyon istek. 30 kişiyle yapılan yük testinde dakikada ~110 sunucu isteği ölçüldü.

## Yük testi

```bash
node scripts/load-test.mjs --url http://localhost:3000 --users 30 --seconds 120
```

`--write` gerçek istek gönderir (veritabanına yazar), `--spread-ip` farklı IP'leri taklit eder, `--no-live` Realtime yokmuş gibi sık yoklama yapar.
