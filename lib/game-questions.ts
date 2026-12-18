// "Kim Sarhoş Olmak İster?" soruları. a: doğru cevap, wrong: üç yanlış şık.
// Şıklar her soruldukta karıştırılır (lib/game.ts). Yeni soru eklemek için listeye bir satır ekle.
// Müzik dışı, komik ve şaşırtıcı genel kültür; her cevap kaynaklardan kontrol edildi.
// Not: dashboard soruyu sıra numarasıyla seçer, araya ekleme yapmak yerine sona eklemek iyi olur.

export type Question = { q: string; a: string; wrong: [string, string, string] };

export const QUESTIONS: Question[] = [
    // Hayvanlar alemi
    { q: "Ahtapotun kaç kalbi var?", a: "3", wrong: ["1", "2", "8"] },
    { q: "Vombat (wombat) adlı hayvanın kakası ne şekildedir?", a: "Küp", wrong: ["Yıldız", "Kalp", "Spiral"] },
    {
        q: "Flamingolar neden pembedir?",
        a: "Yedikleri karides ve alglerden",
        wrong: ["Doğuştan pembe oldukları için", "Güneşte yandıkları için", "Sürekli utandıkları için"],
    },
    { q: "Kelebekler tadı neyle alır?", a: "Ayaklarıyla", wrong: ["Kanatlarıyla", "Gözleriyle", "Sırtlarıyla"] },
    { q: "Zürafanın dili ne renktir?", a: "Koyu mor-lacivert", wrong: ["Pembe", "Sarı", "Yeşil"] },
    { q: "Parmak izi insanınkiyle neredeyse aynı olan hayvan hangisi?", a: "Koala", wrong: ["Panda", "Rakun", "Tembel hayvan"] },
    {
        q: "Deniz samurları uyurken akıntıya kapılmamak için ne yapar?",
        a: "El ele tutuşur",
        wrong: ["Sırayla nöbet tutar", "Ağzıyla kayaya tutunur", "Hiç uyumaz"],
    },
    { q: "Su aygırının teri ne renktir?", a: "Kırmızı", wrong: ["Mavi", "Yeşil", "Mor"] },
    {
        q: "Hamamböceğinin kafası koparsa ne olur?",
        a: "Haftalarca yaşayabilir",
        wrong: ["Anında ölür", "Yeni kafa çıkarır", "Kafası tek başına kaçar"],
    },
    { q: "Denizatlarında yavruları kim doğurur?", a: "Erkek", wrong: ["Dişi", "İkisi birlikte", "Sürünün en yaşlısı"] },
    { q: "Tembel hayvan tuvalet için ağaçtan ne sıklıkla iner?", a: "Haftada bir", wrong: ["Saatte bir", "Günde bir", "Yılda bir"] },
    { q: "Hangi hayvan tatlı tadını hiç alamaz?", a: "Kedi", wrong: ["Köpek", "At", "Ayı"] },
    {
        q: "Bir araştırmaya göre kakasını yaparken kuzey-güney yönüne dönen hayvan hangisi?",
        a: "Köpek",
        wrong: ["Kedi", "Tavuk", "Tavşan"],
    },
    { q: "Bazı kaplumbağalar kış uykusunda nereden nefes alır?", a: "Poposundan", wrong: ["Kulaklarından", "Kabuğundan", "Ayaklarından"] },
    { q: "Japon balığının hafızası ne kadar sürer?", a: "Aylarca", wrong: ["3 saniye", "30 saniye", "1 dakika"] },
    { q: "Devenin hörgücünde ne vardır?", a: "Yağ", wrong: ["Su", "Süt", "Hava"] },
    { q: "Bazı penguenler eşine kur yaparken ne hediye eder?", a: "Çakıl taşı", wrong: ["Balık", "Tüy", "Deniz kabuğu"] },
    { q: "Gıdıklanınca “güldüğü” bilimsel olarak gösterilen hayvan hangisi?", a: "Sıçan", wrong: ["Balık", "Kurbağa", "Yılan"] },
    {
        q: "İngilizcede karga sürüsüne ne denir?",
        a: "Murder (cinayet)",
        wrong: ["Party (parti)", "Gang (çete)", "Funeral (cenaze)"],
    },
    {
        q: "Boğayı asıl kızdıran nedir?",
        a: "Pelerinin hareketi",
        wrong: ["Kırmızı renk", "Matadorun parfümü", "Seyircinin alkışı"],
    },
    { q: "T-Rex'in bugün yaşayan en yakın akrabalarından biri hangisi?", a: "Tavuk", wrong: ["Kertenkele", "Kaplumbağa", "Yılan"] },
    { q: "Hangisi Dünya'da ağaçlardan önce vardı?", a: "Köpekbalıkları", wrong: ["Dinozorlar", "Kediler", "Çiçekler"] },

    // Yeme içme
    { q: "Doğru saklanırsa binlerce yıl bozulmayan yiyecek hangisi?", a: "Bal", wrong: ["Yoğurt", "Ekmek", "Turşu"] },
    { q: "Botanik olarak hangisi “üzümsü meyve” (berry) sayılır?", a: "Muz", wrong: ["Çilek", "Ahududu", "Böğürtlen"] },
    { q: "1830'larda ABD'de ilaç diye satılan şey hangisi?", a: "Ketçap", wrong: ["Mayonez", "Patlamış mısır", "Pizza"] },
    {
        q: "Snickers çikolatası adını nereden alır?",
        a: "Mars ailesinin atından",
        wrong: ["Kurucunun köpeğinden", "Bir kahkaha sesinden", "Bir futbolcudan"],
    },
    {
        q: "Pahalı Kopi Luwak kahvesinin çekirdekleri nereden toplanır?",
        a: "Misk kedisinin dışkısından",
        wrong: ["Ay ışığında dallardan", "Arı kovanlarının içinden", "Okyanus dibinden"],
    },
    { q: "Suya atılınca hangi kola kutusu yüzer?", a: "Şekersiz (diyet) kola", wrong: ["Normal kola", "İkisi de yüzer", "İkisi de batar"] },
    {
        q: "Uçakta pilot ile yardımcı pilot neden genelde farklı yemek yer?",
        a: "İkisi birden zehirlenmesin diye",
        wrong: ["Kavga etmesinler diye", "Kilo almasınlar diye", "Menü yetmediği için"],
    },
    { q: "2001'de Uluslararası Uzay İstasyonu'na teslim edilen fast food neydi?", a: "Pizza", wrong: ["Hamburger", "Döner", "Taco"] },

    // Tarih ve dünya
    {
        q: "Kleopatra hangisine zaman olarak daha yakın yaşadı?",
        a: "Ay'a ilk inişe",
        wrong: ["Büyük Piramit'in yapımına", "Stonehenge'in yapımına", "Yazının icadına"],
    },
    {
        q: "Hangisi en eski?",
        a: "Oxford Üniversitesi",
        wrong: ["Osmanlı Devleti", "Aztek İmparatorluğu", "İnka İmparatorluğu"],
    },
    { q: "Nintendo 1889'da kurulduğunda ne satıyordu?", a: "Oyun kartı", wrong: ["Bisiklet", "Şemsiye", "Saat"] },
    { q: "Tarihin en kısa savaşı (İngiltere-Zanzibar, 1896) ne kadar sürdü?", a: "Yaklaşık 40 dakika", wrong: ["6 saat", "3 gün", "2 hafta"] },
    { q: "Avustralya ordusu 1932'de hangi hayvanlara savaş açıp kaybetti?", a: "Emu kuşlarına", wrong: ["Kangurulara", "Koalalara", "Timsahlara"] },
    {
        q: "Vikingler savaşta boynuzlu miğfer takar mıydı?",
        a: "Hayır, bu bir efsane",
        wrong: ["Evet, hepsi takardı", "Sadece krallar takardı", "Sadece düğünlerde takarlardı"],
    },
    { q: "Astronot Alan Shepard Ay'da ne yaptı?", a: "Golf topuna vurdu", wrong: ["Futbol topu sektirdi", "Pizza yedi", "Kartopu attı"] },
    {
        q: "Finlandiya'daki Dünya Eş Taşıma Şampiyonası'nı kazanan ne alır?",
        a: "Eşinin ağırlığı kadar bira",
        wrong: ["Eşinin ağırlığı kadar altın", "Bir yıllık tatil", "Ömür boyu sırt masajı"],
    },
    { q: "İngiltere'de her yıl dik bir tepeden aşağı ne kovalanır?", a: "Peynir", wrong: ["Karpuz", "Fıçı", "Lastik"] },
    { q: "Hangi ülkede koyun sayısı insan sayısının birkaç katıdır?", a: "Yeni Zelanda", wrong: ["Japonya", "Hollanda", "İtalya"] },
    { q: "Mona Lisa tablosunda ne görünmez?", a: "Kaşları", wrong: ["Burnu", "Elleri", "Saçları"] },
    { q: "Dünyanın en büyük çölü hangisi?", a: "Antarktika", wrong: ["Sahra", "Gobi", "Arabistan Çölü"] },

    // Bizden
    { q: "Kişi başı çay tüketiminde dünya birincisi hangi ülke?", a: "Türkiye", wrong: ["İngiltere", "Çin", "Hindistan"] },
    { q: "Nasreddin Hoca göle ne çaldı?", a: "Maya", wrong: ["Tuz", "Şeker", "Bal"] },
    { q: "Nasreddin Hoca'ya göre komşudan ödünç aldığı kazan ne yaptı?", a: "Doğurdu", wrong: ["Uçtu", "Kaçtı", "Eridi"] },
    { q: "“HızlıKaplumbağa 61” ismindeki 61 hangi ilin plakası?", a: "Trabzon", wrong: ["Rize", "Samsun", "Ordu"] },
    { q: "İngilizcede “turkey” hem Türkiye hem de hangi hayvanın adı?", a: "Hindi", wrong: ["Tavuk", "Ördek", "Kaz"] },
    {
        q: "Sakız yutarsan ne olur?",
        a: "Birkaç günde vücuttan atılır",
        wrong: ["7 yıl midende kalır", "Midene yapışır", "Kana karışır"],
    },

    // Tuhaf korkular
    {
        q: "“Hippopotomonstrosesquippedaliophobia” hangi korkunun adı?",
        a: "Uzun kelimeler",
        wrong: ["Su aygırları", "Canavarlar", "At yarışı"],
    },
    {
        q: "“Arachibutyrophobia” hangi korkunun adı?",
        a: "Fıstık ezmesinin damağa yapışması",
        wrong: ["Örümceklerin ısırması", "Tereyağının erimesi", "Kahvaltıyı kaçırmak"],
    },

    // Azerbaycanca: Türkçeyle karışan, güldüren kelimeler
    { q: "Azerbaycanca “leysan” ne demek?", a: "Sağanak yağmur", wrong: ["Ay ışığı", "Bahar çiçeği", "Gece yıldızı"] },
    { q: "Fok balığına Azerbaycanca ne denir?", a: "Suiti", wrong: ["Fokbalıq", "Dənizpişiyi", "Yağlıbalıq"] },
    {
        q: "Bakü'de restoranda garsona “bana bir sok” diyen ne istiyor?",
        a: "Bir meyve suyu",
        wrong: ["Bir sigara", "Bir tokat", "Bir sucuklu tost"],
    },
    { q: "Hamamböceğine Azerbaycanca ne denir?", a: "Tarakan", wrong: ["Hamambalası", "Mətbəxböcəyi", "Divarqurdu"] },
    {
        q: "Azerbaycanlı arkadaşın “sabah görüşərik” dedi. Ne zaman buluşuyorsunuz?",
        a: "Yarın",
        wrong: ["Bu sabah", "Bu akşam", "Hiçbir zaman"],
    },
    { q: "Azerbaycanca “çərşənbə axşamı” haftanın hangi günü?", a: "Salı", wrong: ["Çarşamba", "Çarşamba akşamı", "Perşembe"] },
    { q: "Azerbaycanca “uşaq” ne demek?", a: "Çocuk", wrong: ["Hizmetçi", "Komşu", "Kanka"] },
    { q: "Bakü'de “toya gedirəm” diyen nereye gidiyor?", a: "Düğüne", wrong: ["Toplantıya", "Maça", "Askere"] },
    { q: "Azerbaycanca “pul” ne demek?", a: "Para", wrong: ["Posta pulu", "Balık pulu", "Düğme"] },
    {
        q: "“SürətliTısbağa 61” Türkçede hangi isim olurdu?",
        a: "HızlıKaplumbağa 61",
        wrong: ["HızlıTavşan 61", "HızlıTilki 61", "HızlıTavuk 61"],
    },
    {
        q: "Azerbaycan'da yemekte söylenen “nuş olsun” ne demek?",
        a: "Afiyet olsun",
        wrong: ["Hesabı sen öde", "Bir daha gelme", "Tabağı bitir"],
    },
    { q: "Azerbaycan'da çayın içildiği ince belli bardağın adı ne?", a: "Armudu", wrong: ["Laleli", "Belinçe", "İncebel"] },
    { q: "Azerbaycanca “çaxır” hangi içki?", a: "Şarap", wrong: ["Rakı", "Bira", "Ayran"] },
    {
        q: "Azerbaycanlı biri “mənə zəng elə” derse ne yapmalısın?",
        a: "Onu telefonla aramalısın",
        wrong: ["Kapısının zilini çalmalısın", "Ona zengin olmalısın", "Ona çay koymalısın"],
    },
    { q: "Azerbaycanca “indi” ne demek?", a: "Şimdi", wrong: ["Aşağı indi", "Dün", "Yarın"] },

    // Azerbaycanca 2: kelimeler
    { q: "Azerbaycanca “pişik” hangi hayvan?", a: "Kedi", wrong: ["Köpek", "Fare", "Tavuk"] },
    { q: "Azerbaycanca “dovşan” hangi hayvan?", a: "Tavşan", wrong: ["Domuz", "Dost", "Sincap"] },
    { q: "Azerbaycanca “siçan” hangi hayvan?", a: "Fare", wrong: ["Sinek", "Serçe", "Yılan"] },
    { q: "Azerbaycanca “dələ” hangi hayvan?", a: "Sincap", wrong: ["Deli", "Delik", "Kirpi"] },
    { q: "Azerbaycanca “pomidor” ne demek?", a: "Domates", wrong: ["Pompa", "Patates", "Biber"] },
    { q: "Azerbaycanca “kartof” ne demek?", a: "Patates", wrong: ["Karton", "Kereviz", "Kart"] },
    { q: "Azerbaycanca “badımcan” ne demek?", a: "Patlıcan", wrong: ["Badem", "Bamya", "Kabak"] },
    { q: "Azerbaycanca “gavalı” hangi meyve?", a: "Erik", wrong: ["Kayısı", "Armut", "Kiraz"] },
    { q: "Bakü'de barda “bir pivə” isteyen ne içer?", a: "Bira", wrong: ["Şarap", "Votka", "Ayran"] },
    { q: "Azerbaycanca “maşın” ne demek?", a: "Araba", wrong: ["Otobüs", "Bisiklet", "Uçak"] },
    { q: "Azerbaycanca “soyuducu” ne demek?", a: "Buzdolabı", wrong: ["Klima", "Vantilatör", "Soğuk su"] },
    { q: "Azerbaycanca “tozsoran” ne demek?", a: "Elektrik süpürgesi", wrong: ["Toz bezi", "Toz şeker", "Fön makinesi"] },
    { q: "Azerbaycanca “kişi” ne demek?", a: "Erkek", wrong: ["Kadın", "Çocuk", "Herhangi biri"] },
    { q: "Azerbaycanca “bibi” kim olur?", a: "Hala", wrong: ["Teyze", "Bebek", "Nine"] },
    { q: "Azerbaycanca “xala” kim olur?", a: "Teyze", wrong: ["Hala", "Halı", "Yenge"] },
    { q: "Azerbaycanca “əmi” kim olur?", a: "Amca", wrong: ["Dayı", "Enişte", "Dede"] },
    { q: "Azerbaycanca “cümə axşamı” haftanın hangi günü?", a: "Perşembe", wrong: ["Cuma akşamı", "Cuma", "Cumartesi"] },
    { q: "Azerbaycanca “qəşəng” ne demek?", a: "Güzel", wrong: ["Kaşar", "Kaşık", "Kızgın"] },
    { q: "Azerbaycanca “balaca” ne demek?", a: "Küçük", wrong: ["Balık", "Bal gibi", "Büyük"] },
    { q: "Azerbaycanlı biri “tez gəl” derse ne demek ister?", a: "Çabuk gel", wrong: ["Tezini getir", "Yavaş gel", "Gelme"] },
    {
        q: "Azerbaycanca “bağışlayın” ne demek?",
        a: "Pardon, özür dilerim",
        wrong: ["Bağış yapın", "Bırakın beni", "Teşekkürler"],
    },
    { q: "Azerbaycanca “başa düşdüm” ne demek?", a: "Anladım", wrong: ["Başım döndü", "Kafamı çarptım", "Yere düştüm"] },
    {
        q: "Azerbaycanlı arkadaşın “dənizdə çimdim” dedi. Ne yapmış?",
        a: "Denizde yüzmüş",
        wrong: ["Çimlere yatmış", "Denize düşmüş", "Balık tutmuş"],
    },
    { q: "Bakü'de “qaqaş” diye seslenen ne demek ister?", a: "Kardeşim, kanka", wrong: ["Kaçak", "Kaş yapan", "Kakao"] },
    {
        q: "Azerbaycanlı teyze “qadan alım” derse ne demek ister?",
        a: "Derdini alayım",
        wrong: ["Kadın alayım", "Kadeh alayım", "Hadi kalkalım"],
    },
    { q: "Azerbaycanca “zarafat” ne demek?", a: "Şaka", wrong: ["Zarafet", "Nezaket", "Zarf"] },
    { q: "Azerbaycanca “şalvar” ne demek?", a: "Pantolon", wrong: ["Şal", "Şalgam", "Etek"] },
    { q: "Azerbaycanca “papaq” ne demek?", a: "Şapka", wrong: ["Papağan", "Papatya", "Pabuç"] },
    { q: "Azerbaycanca “nərd” hangi oyun?", a: "Tavla", wrong: ["Nar toplama", "Satranç", "Dama"] },
    { q: "Azerbaycanlı arkadaşın oyunda “uduzdum” dedi. Ne olmuş?", a: "Kaybetmiş", wrong: ["Kazanmış", "Bir şey yutmuş", "Uyumuş"] },
    {
        q: "Azerbaycanca “yaxşı yol” ne demek?",
        a: "İyi yolculuklar",
        wrong: ["Yol güzel yapılmış", "Sağdan git", "Yol kapalı"],
    },
    { q: "Azerbaycanca “qutab” nedir?", a: "İnce gözleme benzeri hamur işi", wrong: ["Kitap", "Kutu", "Tatlı çorba"] },
    { q: "Azerbaycanca “düşbərə” nedir?", a: "Minik mantılı çorba", wrong: ["Düşük basınç", "Kuru fasulye", "Pirinç tatlısı"] },
    { q: "Azerbaycanca “mürəbbə” nedir?", a: "Reçel", wrong: ["Kare", "Mürekkep", "Turşu"] },

    // Azerbaycanca 3: Azerbaycan'ı tanı
    { q: "Azerbaycan'ın para birimi ne?", a: "Manat", wrong: ["Lira", "Ruble", "Dinar"] },
    { q: "Azerbaycan'a hangi lakap verilir?", a: "Odlar Yurdu", wrong: ["Dağlar Diyarı", "Güneş Ülkesi", "Altın Ülke"] },
    { q: "Bakü'ye hangi lakap verilir?", a: "Rüzgarlar şehri", wrong: ["Yağmurlar şehri", "Köprüler şehri", "Kediler şehri"] },
    { q: "Bakü'nün simgesi olan eski kulenin adı ne?", a: "Qız Qalası", wrong: ["Galata Kulesi", "Saat Kulesi", "Ay Kulesi"] },
    { q: "Bakü'deki alev şeklindeki üç gökdelenin adı ne?", a: "Alov Qüllələri", wrong: ["Od Evleri", "Yanar Kuleler", "Ateş Sarayı"] },
    { q: "Bakü yakınında yıllardır sönmeden yanan yamacın adı ne?", a: "Yanar Dağ", wrong: ["Ateş Tepe", "Kızıl Dağ", "Duman Dağ"] },
    { q: "Azerbaycan'da insanların petrol banyosu yaptığı şehir hangisi?", a: "Naftalan", wrong: ["Neftçala", "Gəncə", "Şəki"] },
    { q: "Dünyada en çok çamur volkanı olan ülke hangisi?", a: "Azerbaycan", wrong: ["İzlanda", "Japonya", "Endonezya"] },
    { q: "Azerbaycan'ın en yüksek dağı hangisi?", a: "Bazardüzü", wrong: ["Ağrı Dağı", "Kazbek", "Şahdağ"] },
    { q: "Şəki şehri hangi tatlısıyla ünlü?", a: "Şəki halvası", wrong: ["Lokum", "Künefe", "Sütlaç"] },
    { q: "Novruz'da “Axır çərşənbə” gecesi neyin üstünden atlanır?", a: "Ateşin", wrong: ["Su birikintisinin", "Masanın", "Halatın"] },
    { q: "Novruz'da masaya konan yeşertilmiş buğdaya ne denir?", a: "Səməni", wrong: ["Semizotu", "Simit", "Sumak"] },
    { q: "Azerbaycan bayrağındaki yıldızın kaç köşesi var?", a: "8", wrong: ["5", "6", "7"] },
    { q: "Hangi harf Azerbaycan alfabesinde var, Türk alfabesinde yok?", a: "Ə", wrong: ["Ö", "Ü", "Ğ"] },
    { q: "Bakü'de her yıl şehrin sokaklarında hangi yarış yapılır?", a: "Formula 1", wrong: ["Deve yarışı", "Eşek yarışı", "Kaplumbağa yarışı"] },
    { q: "1906'da çıkan ünlü Azerbaycan mizah dergisinin adı ne?", a: "Molla Nəsrəddin", wrong: ["Penguen", "Gırgır", "LeMan"] },
];
