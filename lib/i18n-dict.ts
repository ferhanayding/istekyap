// Ziyaretçi sayfasının çevirileri. Anahtar metnin Türkçesidir: Türkçe seçiliyken olduğu gibi
// görünür. {ad} yer tutucudur. İngilizcede [tekil, çoğul] verilirse n'ye göre seçilir.
// Yeni metin eklerken buraya da eklenmezse TypeScript hata verir.

type Entry = { en: string | readonly [string, string]; az: string };

export const DICT = {
    "Sunucu yanıt vermedi.": { en: "The server did not respond.", az: "Server cavab vermədi." },
    // Üst kısım
    Yorum: { en: "Comment", az: "Şərh" },
    "Yorum yap": { en: "Add comment", az: "Şərh yaz" },
    "Dashboard girişi": { en: "Dashboard login", az: "Dashboard-a giriş" },
    "Dil seç": { en: "Choose language", az: "Dil seç" },
    // Yeni görünüm: bilet şeridi, grup başlığı, setlist (app/components/setlist)
    "Rezervasyon için DM yaz": { en: "DM us to book a table", az: "Rezervasiya üçün DM yaz" },
    "Her Çarşamba Sahnebar": { en: "Every Wednesday at Sahnebar", az: "Hər çərşənbə Sahnebar" },
    "Kısa bir mola": { en: "Short break", az: "Qısa fasilə" },
    "Birazdan buradayız, istekler yeniden açılacak.": {
        en: "Back shortly, requests will reopen.",
        az: "Bir azdan buradayıq, istəklər yenidən açılacaq.",
    },
    "İstekler kapalı": { en: "Requests closed", az: "İstəklər bağlıdır" },
    "Çalınan şarkılara oy verebilirsin.": {
        en: "You can vote on the songs we played.",
        az: "Çalınan mahnılara səs verə bilərsən.",
    },
    "sahne duyuruları ve videolar": { en: "show dates and videos", az: "çıxış elanları və videolar" },
    "Sonraki sahneye kaydet": { en: "Save for the next show", az: "Növbəti çıxışa saxla" },
    Kaydedildi: { en: "Saved", az: "Saxlanıldı" },
    "Kaydettiklerim ({n})": { en: "Saved ({n})", az: "Saxladıqlarım ({n})" },
    "Hepsini göster": { en: "Show all", az: "Hamısını göstər" },

    // Alt menü
    "Ana menü": { en: "Main menu", az: "Əsas menyu" },
    "Oyuncu sayısı": { en: "Player count", az: "Oyunçu sayı" },
    Repertuvar: { en: "Repertoire", az: "Repertuar" },
    "İstekler": { en: "Requests", az: "İstək siyahısı" },
    Yorumlar: { en: "Comments", az: "Şərhlər" },
    "Yeni istek: {name}": { en: "New request: {name}", az: "Yeni istək: {name}" },
    "{n} yeni istek geldi": { en: "{n} new requests", az: "{n} yeni istək gəldi" },

    // İstek butonu ve arama
    "Repertuvar dışından iste": { en: "Request any other song", az: "Repertuardan kənar istə" },
    "İstekler şu an kapalı": { en: "Requests are closed", az: "İstəklər hazırda bağlıdır" },
    "Sonraki istek hakkın {time} sonra": {
        en: "Next request in {time}",
        az: "Növbəti istək {time} sonra",
    },
    "İsteğe katıldın · {n} kişi istedi: {name}": {
        en: ["You joined · {n} person asked: {name}", "You joined · {n} people asked: {name}"],
        az: "İstəyə qoşuldun · {n} nəfər istədi: {name}",
    },
    "İstek gönderildi: {name}": { en: "Request sent: {name}", az: "İstək göndərildi: {name}" },
    "Repertuvar dışı şarkı ara": { en: "Search any other song", az: "Repertuardan kənar mahnı axtar" },
    "Şarkı ara": { en: "Search songs", az: "Mahnı axtar" },
    Kapat: { en: "Close", az: "Bağla" },
    "En çok beğenilenler": { en: "Most liked", az: "Ən çox bəyənilənlər" },
    "Sonuç yok. Şarkı adını farklı yazmayı dene.": {
        en: "No results. Try spelling the song name differently.",
        az: "Nəticə yoxdur. Mahnının adını başqa cür yazmağa çalış.",
    },
    "Aranıyor…": { en: "Searching…", az: "Axtarılır…" },
    Listemizde: { en: "In our list", az: "Siyahımızda" },
    "Gönderiliyor…": { en: "Sending…", az: "Göndərilir…" },
    İste: { en: "Request", az: "İstə" },
    "Arama yapılamadı. Biraz sonra tekrar dene.": {
        en: "Search failed. Try again in a moment.",
        az: "Axtarış alınmadı. Bir azdan yenidən yoxla.",
    },
    "Her cihazdan {min} dakikada en fazla {n} istek atılabilir.": {
        en: [
            "Each device can send {n} request every {min} min.",
            "Each device can send up to {n} requests every {min} min.",
        ],
        az: "Hər cihazdan {min} dəqiqədə ən çox {n} istək göndərmək olar.",
    },
    "Bu kelimeyle arama yapılamaz.": {
        en: "You can't search with that word.",
        az: "Bu sözlə axtarış etmək olmaz.",
    },

    // İstek kutusu (not)
    "Kime ya da neden?": { en: "Who's it for, or why?", az: "Kimə və ya niyə?" },
    "Örn. Ayşe'nin doğum günü": {
        en: "e.g. Happy birthday Sarah",
        az: "Məs. Aynurun ad günü",
    },
    "Notu sadece grup görür.": {
        en: "Only the band sees your note.",
        az: "Qeydi yalnız qrup görür.",
    },
    "Ben de iste": { en: "Request it too", az: "Mən də istə" },
    "Notunda uygunsuz bir kelime var.": {
        en: "Your note has an inappropriate word.",
        az: "Qeydində uyğunsuz söz var.",
    },
    "Nota link eklenemez.": {
        en: "Links aren't allowed in notes.",
        az: "Qeydə link əlavə etmək olmaz.",
    },

    // Şarkı satırları
    "İstekler şu an kapalı. Canlı müzik başlayınca açılacak.": {
        en: "Requests are closed. They open when the live music starts.",
        az: "İstəklər hazırda bağlıdır. Canlı musiqi başlayanda açılacaq.",
    },
    "Sonraki istek hakkın {time} sonra açılacak.": {
        en: "Your next request opens in {time}.",
        az: "Növbəti istək hüququn {time} sonra açılacaq.",
    },
    "Repertuvarımızda yok": { en: "Not in our repertoire", az: "Repertuarımızda yoxdur" },
    "{name} şarkısını ben de istiyorum": {
        en: "I want {name} too",
        az: "{name} mahnısını mən də istəyirəm",
    },
    "{name} şarkısını iste": { en: "Request {name}", az: "{name} mahnısını istə" },
    İstedin: { en: "Requested", az: "İstədin" },
    Çalındı: { en: "Played", az: "Çalındı" },
    "Ben de": { en: "Me too", az: "Mən də" },
    Çalıyor: { en: "Playing", az: "Çalınır" },
    Yeni: { en: "New", az: "Yeni" },
    "{album} kapağı": { en: "{album} cover", az: "{album} albomunun qapağı" },
    "Bu hafta": { en: "This week", az: "Bu həftə" },
    "Geçen hafta": { en: "Last week", az: "Keçən həftə" },
    "{n} hafta önce": { en: ["{n} week ago", "{n} weeks ago"], az: "{n} həftə əvvəl" },
    "{n} ay önce": { en: ["{n} month ago", "{n} months ago"], az: "{n} ay əvvəl" },
    "{n} yıl önce": { en: ["{n} year ago", "{n} years ago"], az: "{n} il əvvəl" },
    "Oylama şu an kapalı.": { en: "Voting is closed right now.", az: "Səsvermə hazırda bağlıdır." },
    "Bu şarkı henüz çalınmadı. Çalınca oy verebilirsin.": {
        en: "This song hasn't been played yet. You can vote once it's played.",
        az: "Bu mahnı hələ çalınmayıb. Çalınanda səs verə bilərsən.",
    },
    "{name} şarkısını beğen": { en: "Like {name}", az: "{name} mahnısını bəyən" },
    "{name} şarkısını beğenme": { en: "Dislike {name}", az: "{name} mahnısını bəyənmə" },

    // İstek listesi
    "Liste güncellenemedi, tekrar denenecek.": {
        en: "Couldn't update the list, retrying.",
        az: "Siyahı yenilənmədi, yenidən cəhd ediləcək.",
    },
    "Bu gece": { en: "Tonight", az: "Bu gecə" },
    "Eski istekler": { en: "Past requests", az: "Köhnə istəklər" },
    canlı: { en: "live", az: "canlı" },
    "{n} bekleyen": { en: "{n} waiting", az: "{n} gözləyən" },
    Bekliyor: { en: "Waiting", az: "Gözləyir" },
    Çalınacak: { en: "Coming up", az: "Çalınacaq" },
    'Henüz istek yok. Yukarıdaki "Repertuvar dışından iste" butonuna dokun, şarkını ara ve ilk isteği sen yap.':
        {
            en: 'No requests yet. Tap "Request any other song" above, find your song and be the first.',
            az: 'Hələ istək yoxdur. Yuxarıdakı "Repertuardan kənar istə" düyməsinə toxun, mahnını tap və ilk istəyi sən et.',
        },
    "Canlı müzik başlayınca bu gecenin istekleri burada görünecek. O zamana kadar daha önce istenen şarkılara göz atabilirsin.":
        {
            en: "Tonight's requests will show up here once the live music starts. Meanwhile, browse songs requested before.",
            az: "Canlı musiqi başlayanda bu gecənin istəkləri burada görünəcək. O vaxta qədər əvvəllər istənilən mahnılara baxa bilərsən.",
        },
    "Eski isteklere bak": { en: "See past requests", az: "Köhnə istəklərə bax" },
    'Listedeki bir şarkıyı sen de istiyorsan "Ben de"ye dokun.': {
        en: 'Want a song on the list too? Tap "Me too".',
        az: 'Siyahıdakı mahnını sən də istəyirsənsə, "Mən də" düyməsinə toxun.',
    },
    "{n} kişi istedi": {
        en: ["{n} person asked", "{n} people asked"],
        az: "{n} nəfər istədi",
    },
    "Senin isteğin": { en: "Your request", az: "Sənin istəyin" },
    "az önce": { en: "just now", az: "indicə" },
    "{n} dakika önce": { en: ["{n} min ago", "{n} min ago"], az: "{n} dəqiqə əvvəl" },
    "{n} saat önce": { en: ["{n} hour ago", "{n} hours ago"], az: "{n} saat əvvəl" },
    dün: { en: "yesterday", az: "dünən" },
    "{n} gün önce": { en: ["{n} day ago", "{n} days ago"], az: "{n} gün əvvəl" },

    // Eski istekler
    "Eski istekler alınamadı.": {
        en: "Couldn't load past requests.",
        az: "Köhnə istəklər yüklənmədi.",
    },
    "Tekrar dene": { en: "Try again", az: "Yenidən yoxla" },
    "Henüz eski istek yok. Geceler geçtikçe istenen şarkılar burada birikir.": {
        en: "No past requests yet. Requested songs will collect here night by night.",
        az: "Hələ köhnə istək yoxdur. Gecələr keçdikcə istənilən mahnılar burada toplanacaq.",
    },
    "Eski isteklerde ara": { en: "Search past requests", az: "Köhnə istəklərdə axtar" },
    "Aramayı temizle": { en: "Clear search", az: "Axtarışı təmizlə" },
    "Sıralamayı değiştir": { en: "Change sorting", az: "Sıralamanı dəyiş" },
    "En çok istenen": { en: "Most requested", az: "Ən çox istənilən" },
    "En yeni": { en: "Newest", az: "Ən yeni" },
    '"{q}" daha önce istenmemiş. Yukarıdaki "Repertuvar dışından iste" butonundan arayabilirsin.': {
        en: '"{q}" hasn\'t been requested before. You can find it with "Request any other song" above.',
        az: '"{q}" əvvəllər istənilməyib. Yuxarıdakı "Repertuardan kənar istə" düyməsi ilə axtara bilərsən.',
    },
    "{n} kez istendi": { en: "Requested {n}×", az: "{n} dəfə istənilib" },
    "{n} kez çalındı": { en: "Played {n}×", az: "{n} dəfə çalınıb" },
    Listede: { en: "On the list", az: "Siyahıda" },

    // Playlist
    "Playlist şu an yüklenemedi. Birazdan sayfayı yenile; istek listesi çalışmaya devam ediyor.": {
        en: "The playlist couldn't load right now. Refresh in a bit; requests still work.",
        az: "Pleylist hazırda yüklənmədi. Bir azdan səhifəni yenilə; istək siyahısı işləməyə davam edir.",
    },

    // Sözler
    Sözler: { en: "Lyrics", az: "Sözlər" },
    "{name} şarkısının sözlerini aç": {
        en: "Open lyrics for {name}",
        az: "{name} mahnısının sözlərini aç",
    },
    "{name} şarkı sözleri": { en: "{name} lyrics", az: "{name} mahnı sözləri" },
    "Google'da ara": { en: "Search on Google", az: "Google-da axtar" },
    "Sözler yükleniyor": { en: "Loading lyrics", az: "Sözlər yüklənir" },
    "Bu sözler {site} adresinden alınmıştır.": {
        en: "These lyrics are from {site}.",
        az: "Bu sözlər {site} saytından götürülüb.",
    },
    "Yanlışsa Google'da ara": { en: "Wrong? Search on Google", az: "Səhvdirsə, Google-da axtar" },
    "Bu şarkı enstrümantal, sözü yok.": {
        en: "This song is instrumental, no lyrics.",
        az: "Bu mahnı instrumentaldır, sözü yoxdur.",
    },
    "Bu şarkının sözleri bulunamadı.": {
        en: "Couldn't find lyrics for this song.",
        az: "Bu mahnının sözləri tapılmadı.",
    },
    "Sözler şu an alınamadı.": {
        en: "Couldn't load the lyrics right now.",
        az: "Sözlər hazırda yüklənmədi.",
    },

    // Mini oynatıcı ve son gece
    Şarkı: { en: "Song", az: "Mahnı" },
    "Çalan şarkı: {name}. Listede göster": {
        en: "Now playing: {name}. Show in list",
        az: "Çalınan mahnı: {name}. Siyahıda göstər",
    },
    "Son gecede çaldıklarımız": { en: "Played at our last show", az: "Son gecədə çaldıqlarımız" },
    "{n} şarkı": { en: ["{n} song", "{n} songs"], az: "{n} mahnı" },

    // Anket
    "Oy gönderilemedi. Tekrar dokun.": {
        en: "Vote failed. Tap again.",
        az: "Səs göndərilmədi. Yenidən toxun.",
    },
    "Sıradaki şarkı oylaması": { en: "Next song vote", az: "Növbəti mahnı səsverməsi" },
    "Oylama bitti": { en: "Voting ended", az: "Səsvermə bitdi" },
    "Sıradaki şarkıyı siz seçin": { en: "You pick the next song", az: "Növbəti mahnını siz seçin" },
    "{n} oy": { en: ["{n} vote", "{n} votes"], az: "{n} səs" },
    "Kazanan: {name}. Birazdan çalıyoruz.": {
        en: "Winner: {name}. Coming up shortly.",
        az: "Qalib: {name}. Bir azdan çalırıq.",
    },
    "Bu sefer oy çıkmadı.": { en: "No votes this time.", az: "Bu dəfə səs verilmədi." },
    "Oyun alındı. Fikrini değiştirmek için başka şarkıya dokun.": {
        en: "Vote counted. Tap another song to change it.",
        az: "Səsin qəbul olundu. Fikrini dəyişmək üçün başqa mahnıya toxun.",
    },
    "Çalmamızı istediğin şarkıya dokun.": {
        en: "Tap the song you want us to play.",
        az: "Çalmağımızı istədiyin mahnıya toxun.",
    },
    "{name}, {artists}: yüzde {pct}": {
        en: "{name}, {artists}: {pct} percent",
        az: "{name}, {artists}: {pct} faiz",
    },
    ", senin oyun": { en: ", your vote", az: ", sənin səsin" },
    Oyun: { en: "Your vote", az: "Səsin" },

    // Oyunlar (sorular çevrilmez)
    "{n} kişi oyunda": { en: ["{n} player", "{n} players"], az: "{n} nəfər oyunda" },
    "Oyun başlıyor! Hemen katıl": {
        en: "The game is starting! Join in",
        az: "Oyun başlayır! Tez qoşul",
    },
    "{game} sürüyor!": { en: "{game} is on!", az: "{game} davam edir!" },
    "Son kazanan:": { en: "Last winner:", az: "Son qalib:" },
    "Grup bir oyun başlatınca ekranın açılacak.": {
        en: "Your screen opens when the band starts a game.",
        az: "Qrup oyun başladanda ekranın açılacaq.",
    },
    "Oyundasın:": { en: "You're in as:", az: "Oyundasan:" },
    "Biliyor muydun?": { en: "Did you know?", az: "Bilirdinmi?" },
    "Oyuna katıldın": { en: "You're in the game", az: "Oyuna qoşuldun" },
    "İsmi değiştir": { en: "Change name", az: "Adı dəyiş" },
    "Oyuna dön": { en: "Back to the game", az: "Oyuna qayıt" },
    "İsmini değiştir, herkes bu isimle görecek.": {
        en: "Change your name; everyone will see this one.",
        az: "Adını dəyiş, hamı bu adı görəcək.",
    },
    "Hoş geldin! Adın ne?": { en: "Welcome! What's your name?", az: "Xoş gəldin! Adın nədir?" },
    "Bir kere yaz, hatırlayalım. Oyun açılınca ismin hazır olsun.": {
        en: "Type it once and we'll remember it for the games.",
        az: "Bir dəfə yaz, yadda saxlayaq. Oyun açılanda adın hazır olsun.",
    },
    "İsim Şehir": { en: "Name, City, Animal, Plant", az: "Ad, şəhər" },
    İsim: { en: "Name", az: "Ad" },
    Şehir: { en: "City", az: "Şəhər" },
    Hayvan: { en: "Animal", az: "Heyvan" },
    Bitki: { en: "Plant", az: "Bitki" },
    "Çıkan harfle başlayan bir isim, şehir, hayvan ve bitki yaz.": {
        en: "Write a name, city, animal and plant starting with the letter.",
        az: "Çıxan hərflə başlayan ad, şəhər, heyvan və bitki yaz.",
    },
    "Cevaplar Türkçe olmalı. I ile İ, O ile Ö gibi harfler aynı sayılır.": {
        en: "Answers must be in Turkish. Letters like I and İ, O and Ö count as the same.",
        az: "Cavablar türkcə olmalıdır. I ilə İ, O ilə Ö kimi hərflər eyni sayılır.",
    },
    "Türkçe yaz.": { en: "Write in Turkish.", az: "Türkcə yaz." },
    "Kimsenin yazmadığı cevap 10, başkasıyla aynı olan 5 puan.": {
        en: "10 points if nobody else wrote it, 5 if someone did.",
        az: "Heç kimin yazmadığı cavab 10, eyni olan 5 xal.",
    },
    "Bitirdim, gönder": { en: "Done, send", az: "Bitirdim, göndər" },
    "Süre bitince yazdıkların kendiliğinden gider.": {
        en: "When time is up, what you wrote is sent automatically.",
        az: "Vaxt bitəndə yazdıqların özü göndərilir.",
    },
    "Gönderdin! Diğerleri bekleniyor.": {
        en: "Sent! Waiting for the others.",
        az: "Göndərdin! Digərləri gözlənilir.",
    },
    "Grup cevaplara bakıyor…": { en: "The band is checking the answers…", az: "Qrup cavablara baxır…" },
    "{n} kişi gönderdi": { en: ["{n} person sent", "{n} people sent"], az: "{n} nəfər göndərdi" },
    "Bunlar olmadı": { en: "These didn't count", az: "Bunlar olmadı" },
    "Rastgele isim": { en: "Random name", az: "Təsadüfi ad" },
    "Yazmazsan bu komik isimle oynarsın.": {
        en: "Leave it and you'll play with this funny name.",
        az: "Yazmasan, bu gülməli adla oynayacaqsan.",
    },
    Kaydet: { en: "Save", az: "Yadda saxla" },
    "Şimdi değil": { en: "Not now", az: "İndi yox" },
    Katıl: { en: "Join", az: "Qoşul" },
    İzle: { en: "Watch", az: "İzlə" },
    Sonuçlar: { en: "Results", az: "Nəticələr" },
    Kazanan: { en: "Winner", az: "Qalib" },
    Sen: { en: "You", az: "Sən" },
    "Kalan {s} sn": { en: "{s}s left", az: "{s} san qalıb" },
    "Bu sefer kazanan çıkmadı.": { en: "No winner this time.", az: "Bu dəfə qalib çıxmadı." },
    "Sen kazandın!": { en: "You won!", az: "Sən qalib gəldin!" },
    "İzliyorsun. Bir sonraki oyuna katılabilirsin.": {
        en: "You're watching. You can join the next game.",
        az: "İzləyirsən. Növbəti oyuna qoşula bilərsən.",
    },
    // At yarışı
    "At yarışı": { en: "Horse race", az: "At yarışı" },
    "Yarış bitti": { en: "Race over", az: "Yarış bitdi" },
    "İlk bitiren: {name}": { en: "First home: {name}", az: "İlk bitirən: {name}" },
    "Hazır ol!": { en: "Get ready!", az: "Hazır ol!" },
    "Bitirdin!": { en: "You finished!", az: "Bitirdin!" },
    "SAĞA KAYDIR!": { en: "SWIPE RIGHT!", az: "SAĞA SÜRÜŞDÜR!" },
    "Atını koşturmak için soldan sağa kaydır": {
        en: "Swipe left to right to make your horse run",
        az: "Atını qaçırmaq üçün soldan sağa sürüşdür",
    },
    // Şans çarkı
    "Şans çarkı": { en: "Wheel of fortune", az: "Bəxt çarxı" },
    "Çark hazırlanıyor…": { en: "Getting the wheel ready…", az: "Çarx hazırlanır…" },
    "Ödül çarkı": { en: "Prize wheel", az: "Hədiyyə çarxı" },
    Shot: { en: "Shot", az: "Şot" },
    Bira: { en: "Beer", az: "Pivə" },
    Çikolata: { en: "Chocolate", az: "Şokolad" },
    Çakmak: { en: "Lighter", az: "Alışqan" },
    "Ücretsiz giriş": { en: "Free entry", az: "Pulsuz giriş" },
    "Bir LƏYSAN sahnesine ücretsiz giriş": {
        en: "Free entry to one LƏYSAN show", az: "Bir LƏYSAN konsertinə pulsuz giriş",
    },
    "Çark dönüyor…": { en: "Spinning…", az: "Çarx fırlanır…" },
    "Çark durdu!": { en: "The wheel stopped!", az: "Çarx dayandı!" },
    "{n} kişi çarkta": { en: ["{n} on the wheel", "{n} on the wheel"], az: "{n} nəfər çarxda" },
    // Soru
    "Çoğunluk Ne Dedi?": { en: "What Did Most People Say?", az: "Çoxluq nə dedi?" },
    "En çok oy alan şıklar 1 puan. Eşit puanda hız belirler.": {
        en: "All top picks earn 1 point. Speed breaks score ties.",
        az: "Ən çox səs alan variantlar 1 xal qazandırır. Xallar bərabərdirsə, sürət qalibi müəyyən edir.",
    },
    "Çoğunlukla aynı seçim!": { en: "You picked a top answer!", az: "Çoxluqla eyni seçim!" },
    Soru: { en: "Question", az: "Sual" },
    "Soru geliyor…": { en: "Question coming…", az: "Sual gəlir…" },
    "En hızlı doğru cevap kazanır!": { en: "Fastest correct answer wins!", az: "Ən tez düz cavab qalib gəlir!" },
    "Cevaplamak için oyuna katıl.": { en: "Join the game to answer.", az: "Cavab vermək üçün oyuna qoşul." },
    "Cevabın alındı, sonucu bekle.": {
        en: "Answer received, wait for the result.",
        az: "Cavabın qəbul olundu, nəticəni gözlə.",
    },
    "Cevap vermedin.": { en: "You didn't answer.", az: "Cavab vermədin." },
    "Doğru bildin!": { en: "You got it right!", az: "Düz tapdın!" },
    "Bilemedin.": { en: "Not this time.", az: "Tapa bilmədin." },
    "{n} kişi cevapladı": { en: "{n} answered", az: "{n} nəfər cavab verdi" },
    "En hızlı doğrular": { en: "Fastest correct", az: "Ən tez düz cavablar" },
    // Kim daha yakın
    "Kim daha yakın?": { en: "Who's closest?", az: "Kim daha yaxındır?" },
    "En yakın tahmin kazanır!": { en: "Closest guess wins!", az: "Ən yaxın təxmin qalib gəlir!" },
    "Tahminini yaz": { en: "Type your guess", az: "Təxminini yaz" },
    "Bir sayı yaz.": { en: "Type a number.", az: "Bir rəqəm yaz." },
    "Tahminin: {guess}": { en: "Your guess: {guess}", az: "Təxminin: {guess}" },
    "fark {diff}": { en: "off by {diff}", az: "fərq {diff}" },
    "Tahmin etmek için oyuna katıl.": { en: "Join the game to guess.", az: "Təxmin etmək üçün oyuna qoşul." },
    "Tahminin alındı, sonucu bekle.": {
        en: "Guess received, wait for the result.",
        az: "Təxminin qəbul olundu, nəticəni gözlə.",
    },
    "Tahmin etmedin.": { en: "You didn't guess.", az: "Təxmin etmədin." },
    "En yakın sendin!": { en: "You were the closest!", az: "Ən yaxın sən idin!" },
    "Bu sefer başkası daha yakındı.": {
        en: "Someone else was closer this time.",
        az: "Bu dəfə başqası daha yaxın idi.",
    },
    "Doğru cevap": { en: "Correct answer", az: "Düz cavab" },
    "En yakın tahminler": { en: "Closest guesses", az: "Ən yaxın təxminlər" },
    "En uçuk tahmin": { en: "Wildest guess", az: "Ən uçuq təxmin" },
    // Soru maçı (1, 3, 5, 10 soru)
    "Soru {i}/{n}": { en: "Question {i}/{n}", az: "Sual {i}/{n}" },
    "Her doğru 1 puan. Eşitlikte sadece doğru cevaplarda kalan süreler toplanır.": {
        en: "Each right answer is 1 point. On a tie, only time saved on correct answers counts.",
        az: "Hər düz cavab 1 xaldır. Xallar bərabərdirsə, düzgün cavablarda qalan saniyələrin cəmi çox olan qalib gəlir.",
    },
    "Her soruda en yakın 3 tahmin 3, 2, 1 puan alır. Eşitlikte puan getiren tahminlerde kalan süreler toplanır.": {
        en: "The 3 closest guesses on each question get 3, 2, 1 points. On a tie, only time saved on scoring guesses counts.",
        az: "Hər sualda ən yaxın 3 təxmin 3, 2, 1 xal alır. Bərabərlikdə yalnız xal gətirən təxminlərdə qalan vaxt hesablanır.",
    },
    "Doğru cevap 1 puan, hızlı olan averajda öne geçer!": {
        en: "Right answer is 1 point, faster answers win ties!",
        az: "Düz cavab 1 xaldır, tez cavab verən bərabərlikdə öndə olur!",
    },
    "En yakın 3 tahmin puan alır!": { en: "The 3 closest guesses score!", az: "Ən yaxın 3 təxmin xal alır!" },
    "+{n} puan!": { en: ["+{n} point!", "+{n} points!"], az: "+{n} xal!" },
    "Puan alamadın.": { en: "No points this time.", az: "Bu dəfə xal ala bilmədin." },
    "Sıradaki soru {s} sn sonra": { en: "Next question in {s}s", az: "Növbəti sual {s} san sonra" },
    Sıralama: { en: "Standings", az: "Sıralama" },
    "{n} kişi": { en: ["{n} player", "{n} players"], az: "{n} nəfər" },
    "Tüm sıralamayı gör": { en: "See full standings", az: "Bütün sıralamaya bax" },
    Kısalt: { en: "Show less", az: "Qısalt" },
    "Bu oyunda sıralamaya girmedin.": { en: "You're not in this game's standings.", az: "Bu oyunda sıralamaya düşmədin." },
    "{n} puan": { en: ["{n} point", "{n} points"], az: "{n} xal" },
    "averaj {s} sn": { en: "{s}s left in total", az: "qalan vaxt {s} san" },
    // Tam 10 saniye
    "Tam 10 saniye": { en: "Exactly 10 seconds", az: "Düz 10 saniyə" },
    "Sayaç 5 saniye görünür, sonra kafandan say. Tam 10,00'da DUR'a bas!": {
        en: "The timer shows for 5 seconds, then count in your head. Hit STOP at exactly 10.00!",
        az: "Sayğac 5 saniyə görünür, sonra ağlında say. Düz 10,00-da DAYAN düyməsinə bas!",
    },
    "Sayaç gizlendi, kafandan say!": { en: "Timer hidden, count in your head!", az: "Sayğac gizləndi, ağlında say!" },
    "DUR!": { en: "STOP!", az: "DAYAN!" },
    "Bastın! Sonuç tur bitince gelecek.": {
        en: "Pressed! Results come when the round ends.",
        az: "Basdın! Nəticə tur bitəndə gələcək.",
    },
    "Senin zamanın": { en: "Your time", az: "Sənin vaxtın" },
    "Basmadın.": { en: "You didn't press.", az: "Basmadın." },
    "{n} kişi bastı": { en: ["{n} pressed", "{n} pressed"], az: "{n} nəfər basdı" },
    "En uçuk zaman": { en: "Wildest time", az: "Ən uçuq vaxt" },
    // Yılan
    Yılan: { en: "Snake", az: "İlan" },
    "2 yukarı, 8 aşağı": { en: "2 up, 8 down", az: "2 yuxarı, 8 aşağı" },
    "4 sol, 6 sağ": { en: "4 left, 6 right", az: "4 sol, 6 sağ" },
    "Bombayı yiyen yanar!": { en: "Eat a bomb, you're out!", az: "Bombanı yeyən yanır!" },
    Yukarı: { en: "Up", az: "Yuxarı" },
    Aşağı: { en: "Down", az: "Aşağı" },
    Sol: { en: "Left", az: "Sol" },
    Sağ: { en: "Right", az: "Sağ" },
    "YANDIN!": { en: "YOU'RE OUT!", az: "YANDIN!" },
    "SÜRE BİTTİ!": { en: "TIME'S UP!", az: "VAXT BİTDİ!" },
    "Duvara tosladın!": { en: "You hit the wall!", az: "Divara çırpıldın!" },
    "Kendini ısırdın!": { en: "You bit yourself!", az: "Özünü dişlədin!" },
    "Bombayı yedin!": { en: "You ate the bomb!", az: "Bombanı yedin!" },
    "30 saniye dayandın!": { en: "You lasted 30 seconds!", az: "30 saniyə dözdün!" },
    "Hiç tuşa basmadın.": { en: "You didn't press any key.", az: "Heç bir düyməyə basmadın." },
    "Geç kaldın, bu turu izliyorsun.": { en: "Too late, you're watching.", az: "Gecikdin, bu turu izləyirsən." },
    "{n} kişi yandı, oyun sürüyor…": {
        en: ["{n} player out, still playing…", "{n} players out, still playing…"],
        az: "{n} nəfər yandı, oyun davam edir…",
    },
    "Müzisyen/Grup": { en: "Musician/Band", az: "Musiqiçi/Qrup" },
    "Önce EĞLENELİM, 5 dk sonra müzik yaparız": {
        en: "FUN first, music in 5 minutes",
        az: "Əvvəl ƏYLƏNƏK, 5 dəq sonra musiqi edərik",
    },
    "TAKİP ET": { en: "FOLLOW", az: "İZLƏ" },
    // Matematik
    Matematik: { en: "Maths", az: "Riyaziyyat" },
    // Pasta Kulesi
    "Pasta Kulesi": { en: "Cake Tower", az: "Tort Qülləsi" },
    BIRAK: { en: "DROP", az: "BURAX" },
    "Pasta tam ortaya gelince BIRAK'a bas": {
        en: "Press DROP when the cake is right on top",
        az: "Tort tam ortaya gələndə BURAX-a bas",
    },
    "Taşan kısım kesilir, pasta gittikçe daralır": {
        en: "What sticks out is cut off, so it keeps getting narrower",
        az: "Kənara çıxan hissə kəsilir, tort getdikcə daralır",
    },
    "En çok kat kazanır, eşitlikte en düzgün dizen": {
        en: "Most floors wins, a tie goes to the straightest tower",
        az: "Ən çox mərtəbə qazanır, bərabərlikdə ən düz düzən",
    },
    "Tam isabet!": { en: "Perfect!", az: "Tam üstünə!" },
    "{mm} mm kaydı": { en: "{mm} mm off", az: "{mm} mm sürüşdü" },
    "{n} kat": { en: ["{n} floor", "{n} floors"], az: "{n} mərtəbə" },
    "kayma {mm} mm": { en: "{mm} mm off", az: "sürüşmə {mm} mm" },
    "DEVRİLDİ!": { en: "IT FELL!", az: "AŞDI!" },
    "Hiç bırakmadın.": { en: "You never dropped one.", az: "Heç buraxmadın." },
    "{n} kişi bitirdi, oyun sürüyor…": {
        en: ["{n} player done, still playing…", "{n} players done, still playing…"],
        az: "{n} nəfər bitirdi, oyun davam edir…",
    },
    // Şarkıyı Bil
    "Şarkıyı Bil": { en: "Song Quiz", az: "Mahnını Tap" },
    "Grup bir şarkının bir yerini çalacak. Adını yaz, ne kadar hızlı bilirsen o kadar iyi.": { en: "The band will play part of a song. Type its name, the faster the better.", az: "Qrup bir mahnının bir yerini çalacaq. Adını yaz, nə qədər tez tapsan, o qədər yaxşı." },
    "3 şarkıda en çok bilen kazanır, istediği şarkıyı çaldırır.": { en: "Most songs out of 3 wins and picks one for us to play.", az: "3 mahnıda ən çox tapan qazanır və istədiyi mahnını çaldırır." },
    "Şarkı {i}/{n}": { en: "Song {i}/{n}", az: "Mahnı {i}/{n}" },
    "Bu hangi şarkı?": { en: "What's this song?", az: "Bu hansı mahnıdır?" },
    "Şarkının adını yaz": { en: "Type the song name", az: "Mahnının adını yaz" },
    "Bu değil, tekrar dene.": { en: "Not that one, try again.", az: "Bu deyil, yenidən yoxla." },
    "Bildin!": { en: "You got it!", az: "Tapdın!" },
    "{s} sn sürdü. Grup şarkıyı bitirince devam ediyoruz.": { en: "It took you {s}s. We continue when the band ends the song.", az: "{s} san çəkdi. Qrup mahnını bitirəndə davam edirik." },
    "Henüz bilen yok": { en: "Nobody got it yet", az: "Hələ tapan yoxdur" },
    "Kimse bilemedi": { en: "Nobody got it", az: "Heç kim tapmadı" },
    "İlk bilenler": { en: "First to get it", az: "İlk tapanlar" },
    "Cevap buydu": { en: "The answer was", az: "Cavab bu idi" },
    "Sıradaki şarkı birazdan başlıyor.": { en: "The next song starts soon.", az: "Növbəti mahnı birazdan başlayır." },
    "Kazanan belirleniyor…": { en: "Working out the winner…", az: "Qalib müəyyən edilir…" },
    "Hangisini çalalım?": { en: "Which one should we play?", az: "Hansını çalaq?" },
    "Seçtin, gruba gitti. Değiştirmek için başkasına dokun.": { en: "Sent to the band. Tap another one to change it.", az: "Seçdin, qrupa getdi. Dəyişmək üçün başqasına toxun." },
    "Kazanan şarkısını seçiyor…": { en: "The winner is picking a song…", az: "Qalib mahnısını seçir…" },
    "Kazananın istediği şarkı": { en: "The winner's pick", az: "Qalibin istədiyi mahnı" },
    "Bu şarkı bitti.": { en: "This song is over.", az: "Bu mahnı bitdi." },
    "Şarkı daha başlamadı.": { en: "The song hasn't started yet.", az: "Mahnı hələ başlamayıb." },
    "Bu oyun bitti.": { en: "This game is over.", az: "Bu oyun bitdi." },
    "Şarkıyı sadece kazanan seçebilir.": { en: "Only the winner can pick the song.", az: "Mahnını yalnız qalib seçə bilər." },
    "{n} kişi bildi": { en: ["{n} person got it", "{n} people got it"], az: "{n} nəfər tapdı" },
    // Oyun: sunucudan gelen mesajlar
    "Şu an açık oyun yok.": { en: "There's no open game right now.", az: "Hazırda açıq oyun yoxdur." },
    "Bu isim alınmış, başka bir isim yaz.": {
        en: "That name is taken, pick another.",
        az: "Bu ad artıq götürülüb, başqa ad yaz.",
    },
    "İsim 2 ile 20 karakter arasında olmalı.": {
        en: "Name must be 2 to 20 characters.",
        az: "Ad 2 ilə 20 simvol arasında olmalıdır.",
    },
    "İsme link eklenemez.": { en: "Links aren't allowed in names.", az: "Ada link əlavə etmək olmaz." },
    "Oyun doldu.": { en: "The game is full.", az: "Oyun doldu." },
    "Önce oyuna katıl.": { en: "Join the game first.", az: "Əvvəlcə oyuna qoşul." },
    "Bu soru bitti.": { en: "This question is over.", az: "Bu sual bitdi." },
    "Soru daha başlamadı.": { en: "The question hasn't started yet.", az: "Sual hələ başlamayıb." },
    "Cevap gönderilemedi, tekrar dene.": {
        en: "Couldn't send your answer, try again.",
        az: "Cavab göndərilmədi, yenidən yoxla.",
    },
    "Katılınamadı, tekrar dene.": { en: "Couldn't join, try again.", az: "Qoşulmaq alınmadı, yenidən yoxla." },
    "Oyun alınamadı.": { en: "Couldn't load the game.", az: "Oyun yüklənmədi." },

    // Kendi isteğim
    "İsteğin şimdi çalıyor: {name}": {
        en: "Your request is playing now: {name}",
        az: "İstəyin indi çalınır: {name}",
    },
    "İsteğin onaylandı, çalınacak: {name}": {
        en: "Your request was approved, coming up: {name}",
        az: "İstəyin təsdiqləndi, çalınacaq: {name}",
    },
    "İsteğin repertuvarımızda yok: {name}": {
        en: "Your request isn't in our repertoire: {name}",
        az: "İstəyin repertuarımızda yoxdur: {name}",
    },

    // Yorum formu
    "Çok kötü": { en: "Very bad", az: "Çox pis" },
    Kötü: { en: "Bad", az: "Pis" },
    "Fena değil": { en: "Not bad", az: "Pis deyil" },
    İyi: { en: "Good", az: "Yaxşı" },
    Harika: { en: "Great", az: "Əla" },
    "Önce yıldızlarla bir puan ver.": {
        en: "Pick a star rating first.",
        az: "Əvvəlcə ulduzlarla qiymət ver.",
    },
    "Gönderilemedi, tekrar dene.": { en: "Couldn't send, try again.", az: "Göndərilmədi, yenidən yoxla." },
    "Teşekkürler!": { en: "Thank you!", az: "Təşəkkürlər!" },
    "Yorumun Yorumlar sekmesinde herkese görünüyor.": {
        en: "Your comment is now visible to everyone under Comments.",
        az: "Şərhin Şərhlər bölməsində hamıya görünür.",
    },
    "Puanın bize ulaştı.": { en: "We got your rating.", az: "Qiymətin bizə çatdı." },
    Tamam: { en: "OK", az: "Tamam" },
    "Bize yorum bırak": { en: "Leave us a comment", az: "Bizə şərh yaz" },
    "Bu geceyi nasıl buldun?": { en: "How was tonight?", az: "Bu gecə necə keçdi?" },
    "Genel puan": { en: "Overall rating", az: "Ümumi qiymət" },
    "{n} yıldız, {label}": { en: ["{n} star, {label}", "{n} stars, {label}"], az: "{n} ulduz, {label}" },
    Yorumun: { en: "Your comment", az: "Şərhin" },
    "Ne düşündüğünü yaz…": { en: "Tell us what you think…", az: "Nə düşündüyünü yaz…" },
    İsmin: { en: "Your name", az: "Adın" },
    "(isteğe bağlı)": { en: "(optional)", az: "(istəyə bağlı)" },
    "Boş bırakırsan anonim": { en: "Leave empty to stay anonymous", az: "Boş qoysan, anonim qalar" },
    Gönder: { en: "Send", az: "Göndər" },
    "Yorumlar herkese açık. Küfür ve hakaret içeren yorumlar gönderilemez.": {
        en: "Comments are public. Swearing and insults can't be posted.",
        az: "Şərhlər hamıya açıqdır. Söyüş və təhqir olan şərhlər göndərilə bilməz.",
    },
    "Yorumunda uygunsuz bir kelime var, lütfen düzelt.": {
        en: "Your comment has an inappropriate word, please fix it.",
        az: "Şərhində uyğunsuz söz var, zəhmət olmasa düzəlt.",
    },
    "İsminde uygunsuz bir kelime var.": {
        en: "Your name has an inappropriate word.",
        az: "Adında uyğunsuz söz var.",
    },
    "Yoruma link eklenemez.": {
        en: "Links aren't allowed in comments.",
        az: "Şərhə link əlavə etmək olmaz.",
    },

    // Yorumlar sekmesi
    "{n} değerlendirme": { en: ["{n} rating", "{n} ratings"], az: "{n} qiymət" },
    "5 üzerinden {n}": { en: "{n} out of 5", az: "5-dən {n}" },
    "Henüz yorum yok. İlk yorumu sen yaz!": {
        en: "No comments yet. Be the first to write one!",
        az: "Hələ şərh yoxdur. İlk şərhi sən yaz!",
    },
    "Yorumlar alınamadı.": { en: "Couldn't load comments.", az: "Şərhlər yüklənmədi." },
    Anonim: { en: "Anonymous", az: "Anonim" },

    // Sunucudan gelen hata mesajları (lib/i18n translateServer)
    "İstekler şu an kapalı.": { en: "Requests are closed right now.", az: "İstəklər hazırda bağlıdır." },
    "Çok fazla deneme yaptın, biraz bekle.": {
        en: "Too many attempts, please wait a bit.",
        az: "Çox cəhd etdin, bir az gözlə.",
    },
    "Geçersiz şarkı.": { en: "Invalid song.", az: "Yanlış mahnı." },
    "Şarkı bulunamadı.": { en: "Song not found.", az: "Mahnı tapılmadı." },
    "Bu şarkı istek listesine eklenemez.": {
        en: "This song can't be added to the request list.",
        az: "Bu mahnı istək siyahısına əlavə edilə bilməz.",
    },
    "Bu şarkı repertuvarımızda yok.": {
        en: "This song isn't in our repertoire.",
        az: "Bu mahnı repertuarımızda yoxdur.",
    },
    "Bu şarkıyı zaten istedin.": {
        en: "You've already requested this song.",
        az: "Bu mahnını artıq istəmisən.",
    },
    "Bu şarkı bu gece zaten çalındı.": {
        en: "This song has already been played tonight.",
        az: "Bu mahnı bu gecə artıq çalınıb.",
    },
    "Liste alınamadı.": { en: "Couldn't load the list.", az: "Siyahı yüklənmədi." },
    "Durum alınamadı.": { en: "Couldn't load the status.", az: "Vəziyyət yüklənmədi." },
    "İsteklerin alınamadı.": { en: "Couldn't load your requests.", az: "İstəklərin yüklənmədi." },
    "Öneriler alınamadı.": { en: "Couldn't load suggestions.", az: "Təkliflər yüklənmədi." },
    "Oylar alınamadı.": { en: "Couldn't load votes.", az: "Səslər yüklənmədi." },
    "Anket alınamadı.": { en: "Couldn't load the poll.", az: "Səsvermə yüklənmədi." },
    "Sözler alınamadı.": { en: "Couldn't load the lyrics.", az: "Sözlər yüklənmədi." },
    "Çok fazla istek, biraz bekle.": {
        en: "Too many requests, please wait a bit.",
        az: "Çox sorğu göndərdin, bir az gözlə.",
    },
    "Yorum en fazla {n} karakter olabilir.": {
        en: "A comment can be at most {n} characters.",
        az: "Şərh ən çox {n} simvol ola bilər.",
    },
    "İsim en fazla {n} karakter olabilir.": {
        en: "A name can be at most {n} characters.",
        az: "Ad ən çox {n} simvol ola bilər.",
    },
    "Not en fazla {n} karakter olabilir.": {
        en: "A note can be at most {n} characters.",
        az: "Qeyd ən çox {n} simvol ola bilər.",
    },
    "İstek gönderilemedi. Tekrar dene.": {
        en: "Couldn't send the request. Try again.",
        az: "İstək göndərilmədi. Yenidən yoxla.",
    },
    "İstek gönderilemedi. Tekrar dokun.": {
        en: "Couldn't send the request. Tap again.",
        az: "İstək göndərilmədi. Yenidən toxun.",
    },
    "{w} dakikada {l} istek hakkın var, hepsini kullandın. {m} dk sonra tekrar isteyebilirsin.": {
        en: "Limit reached: {l} per {w} min. You can request again in {m} min.",
        az: "{w} dəqiqədə {l} istək hüququn var, hamısını istifadə etdin. {m} dəq sonra yenidən istəyə bilərsən.",
    },
    "Çok fazla arama yaptın, biraz bekle.": {
        en: "Too many searches, please wait a bit.",
        az: "Çox axtarış etdin, bir az gözlə.",
    },
    "Arama başarısız": { en: "Search failed", az: "Axtarış alınmadı" },
    "Çok fazla işlem.": { en: "Too many actions.", az: "Çox əməliyyat." },
    "Geçersiz oy.": { en: "Invalid vote.", az: "Yanlış səs." },
    "Çok hızlı oy veriyorsun, biraz bekle.": {
        en: "You're voting too fast, wait a bit.",
        az: "Çox tez səs verirsən, bir az gözlə.",
    },
    "Şu an oy verilemiyor.": { en: "Voting isn't available right now.", az: "Hazırda səs vermək olmur." },
    "Bu şarkıya oy verilemez.": { en: "You can't vote for this song.", az: "Bu mahnıya səs vermək olmaz." },
    "Oy gönderilemedi. Tekrar dene.": { en: "Vote failed. Try again.", az: "Səs göndərilmədi. Yenidən yoxla." },
    "Oylama bitti.": { en: "Voting has ended.", az: "Səsvermə bitib." },
    "Geçersiz istek.": { en: "Invalid request.", az: "Yanlış sorğu." },
    "Lütfen 1 ile 5 arasında bir puan ver.": {
        en: "Please give a rating from 1 to 5.",
        az: "Zəhmət olmasa 1-dən 5-ə qədər qiymət ver.",
    },
    "Çok sık yorum yapıyorsun, biraz sonra tekrar dene.": {
        en: "You're commenting too often, try again in a bit.",
        az: "Çox tez-tez şərh yazırsan, bir azdan yenidən yoxla.",
    },
    "Yorum gönderilemedi, tekrar dene.": {
        en: "Couldn't send the comment, try again.",
        az: "Şərh göndərilmədi, yenidən yoxla.",
    },

    // Hata sayfası
    "Bir şeyler ters gitti": { en: "Something went wrong", az: "Nəsə səhv getdi" },
    "Sayfa yüklenirken bir sorun oldu. Tekrar dene, düzelmezse sayfayı yenile.": {
        en: "There was a problem loading the page. Try again, or refresh if it persists.",
        az: "Səhifə yüklənərkən problem yarandı. Yenidən yoxla, düzəlməsə səhifəni yenilə.",
    },
} satisfies Record<string, Entry>;

export type MsgKey = keyof typeof DICT;

// Sayı içeren sunucu mesajları: kalıba uyarsa çevrilir
export const SERVER_PATTERNS: {
    re: RegExp;
    key: MsgKey;
    vars: (m: RegExpExecArray) => Record<string, string | number>;
}[] = [
    {
        re: /^(\d+) dakikada (\d+) istek hakkın var, hepsini kullandın\. (\d+) dk sonra tekrar isteyebilirsin\.$/,
        key: "{w} dakikada {l} istek hakkın var, hepsini kullandın. {m} dk sonra tekrar isteyebilirsin.",
        vars: (m) => ({ w: m[1], l: m[2], m: m[3] }),
    },
    {
        re: /^Yorum en fazla (\d+) karakter olabilir\.$/,
        key: "Yorum en fazla {n} karakter olabilir.",
        vars: (m) => ({ n: m[1] }),
    },
    {
        re: /^İsim en fazla (\d+) karakter olabilir\.$/,
        key: "İsim en fazla {n} karakter olabilir.",
        vars: (m) => ({ n: m[1] }),
    },
    {
        re: /^Not en fazla (\d+) karakter olabilir\.$/,
        key: "Not en fazla {n} karakter olabilir.",
        vars: (m) => ({ n: m[1] }),
    },
];
