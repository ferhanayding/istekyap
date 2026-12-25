import { fold } from "@/lib/fold";
import { isBlockedComment } from "@/lib/blocklist";
import type { WordCategory } from "@/lib/game-types";

// İsim Şehir'in kelime listeleri ve kontrol kuralları (sadece sunucuda kullanılır).
// Listede olan kelime sorulmadan kabul edilir. Listede olmayanı lib/tdk.ts sözlükte arar;
// yine belli değilse dashboard'da "olur / olmaz" diye gruba sorulur.
// Karşılaştırma harf işaretine bakmaz: "ayse" = "Ayşe", "bakı" = "Bakı".

// Ğ dışında bütün harfler (Ğ ile kelime başlamaz)
export const WORD_LETTERS = "ABCÇDEFGHIİJKLMNOÖPRSŞTUÜVYZ".split("");

const NAMES = `
Çağla Çağlar Çağrı Çağan Çağatay Çetin Çiğdem Çiçek Çilem Çelik Çınar Çimen Çisem Çisil Çolpan Çiler Çakır Çiğdəm Çinarə
Ilgaz Ilgın Irmak Işık Işıl Işılay Işın Işınsu Itır Ilgım Işıltan Işıkhan Irazca
Jale Jülide Jasmin Janset Jiyan Julia Julya Jan Jankat Jehan Jaklin Jerfi Jennifer James John Jack Jessica
Naci Naciye Nadir Nadide Nagihan Nail Naile Naim Nazan Nazım Nazlı Nazife Nazmi Naz Nebahat Necati Necdet Necip Necla Necmettin Nehir Nergis Nermin Neslihan Neslişah Nesrin Neşe Neşet Nevin Nevra Nevzat Nezih Nihal Nihan Nihat Nil Nilay Nilgün Nilsu Nilüfer Nimet Niyazi Nisa Nisan Nida Nurcan Nuran Nuray Nurettin Nurgül Nuri Nuriye Nursel Nurten Nur Nusret Nükhet Nuh Natəvan Nigar Nicat Nəzrin Nərmin Nurlan Nahid
Ömer Öykü Özge Özgür Özlem Özkan Özcan Özay Özgül Özgün Özden Özer Özen Özhan Özlen Ömür Önder Öner Ömürcan Övgü Övünç Öğünç Özalp Özdemir Özben Önay Özüm Örsan Öznur
Şaban Şafak Şahin Şahika Şakir Şebnem Şefik Şehnaz Şeniz Şenay Şenol Şener Şennur Şerafettin Şeref Şerif Şerife Şevket Şevki Şevval Şeyda Şeyma Şirin Şule Şükran Şükrü Şükriye Şenel Şinasi Şan Şehrazat Şimal Şirvan Şayan Şəhriyar Şəbnəm Şahnaz Şölen Şemsi Şiir
Ufuk Uğur Ulaş Umut Umay Umur Ulviye Ulvi Ulya Uluç Uraz Utku Uygar Uzay Umutcan Uğurcan Ural Uras Urhan Usame Uyanış Ülviyyə Ulduz
Ülkü Ülker Ümit Ümmü Ümmühan Ümran Üner Ünal Ünsal Üzeyir Ülfet Ünzile Üstün Ümmügülsüm Ürün Ümid Ülvi Ülviye Üftade
Açelya Papatya Orkide Manolya Mimoza İris Erguvan Karanfil Petunya Lavanta Leylak Begonya Gelincik Kaplan Kartal Kurt Pars Tay Turna Bülbül Balaban Atmaca Sofya Paris Medine Zeytin Alma Safran Sedir Servi Yosun
Ahmet Ali Ayşe Aylin Aslı Asya Arda Aras Alp Alper Atakan Atilla Aydın Aysel Aysu Ayla Azra Asuman Aslan Ada Adem Akın Alara Anıl Arzu Ateş Aziz Aybüke Aytaç Akif Alev Alihan Alya Armağan Ata Atlas Ayaz Ayten Aydan Ayhan Aykut Aygün Aynur Aytən Afet Anar Araz Arif Aynurə
Barış Berk Berkay Burak Buse Büşra Bora Bade Bahar Banu Başak Batuhan Begüm Belgin Beren Berfin Beril Betül Beyza Bilge Birol Buğra Bülent Burcu Burçin Buket Bayram Bedir Belinay Bulut Bahadır Baran Berat Beste Boran Balım Bilal Birgül Birsen Bəxtiyar
Can Canan Cansu Cem Cemal Cemil Cemile Cenk Ceren Ceyda Ceyhun Cihan Cihat Coşkun Cüneyt Cumhur Candan Caner Ceyhan Ceylan Cevdet Cengiz Cavidan Cahit Canberk Civan Cavid Ceyhunə Cemre
Damla Defne Deniz Derya Dilek Dilara Doğa Doğan Doruk Duygu Duru Dicle Didem Demet Demir Deren Devrim Dursun Davut Derin Destan Dila Dilan Dilay Doğukan Döndü Durmuş Duman Dilarə
Ebru Ece Eda Efe Ege Ekin Ekrem Ela Elçin Elif Emel Emin Emine Emir Emrah Emre Engin Enes Ender Erdem Eren Erhan Erkan Erol Ersin Esin Esma Esra Evren Eylül Ezgi Ercan Erdal Ertuğrul Ethem Eymen Elvan Elnur Elçinə Eldar Esmer
Fadime Fahri Faruk Fatih Fatma Fazıl Feride Ferhan Ferhat Ferit Fidan Figen Fikret Filiz Fuat Funda Furkan Füsun Fevzi Feyza Feyyaz Fulya Firuze Fırat Fikri Fərid Fuad Fidan
Gamze Gizem Gökçe Gökhan Gonca Gözde Gül Gülay Gülcan Gülsüm Gülşen Güney Güneş Gürkan Güven Güler Gülten Göksel Göktuğ Gülnur Gaye Galip Gazi Gani Gülnar Günel Gümüş Gönül
Hakan Hale Halil Halit Halime Hamza Handan Hande Harun Hasan Hatice Hayal Hayri Hazal Hilal Hülya Hüseyin Hüsnü Haluk Havva Helin Hikmet Hira Hidayet Huriye Hacer Hamit Hamdi Hazar Hicran
İbrahim İdil İdris İhsan İlayda İlhan İlkay İlke İlker İlknur İnci İpek İrem İrfan İsmail İsmet İzzet İbo İkbal İlyas İnan İnanç İlham İlqar İradə İsa Işıl Işık Irmak Ilgaz Ilgın Itır
Kaan Kadir Kadriye Kamil Kemal Kenan Kerem Kerim Koray Korkut Kübra Kürşat Kağan Kayra Kıvanç Koçak Kumru Kumsal Kutay Kuzey Kardelen Kader Kazım Kamile Kiraz Kənan Kamran Könül
Lale Leman Levent Leyla Lütfi Lütfiye Lamia Latif Latife Lokman Lara Lina Lidya Ləman Ləyla
Mahmut Mehmet Melek Melike Melis Melisa Meltem Merve Mert Meryem Metin Mine Miray Muhammed Murat Musa Mustafa Mutlu Müge Müjde Münevver Müslüm Mazhar Mahir Masal Mavi Maya Melih Menekşe Mesut Mete Mina Mira Mücahit Mükremin Mısra Mehriban Məmməd Murad Məryəm
Oğuz Oğuzhan Okan Oktay Olcay Onur Orçun Orhan Osman Ozan Oya Okşan Olgun Onat Oral Orkun Oylum Orxan Oruc Oqtay
Pelin Pelinsu Pınar Perihan Petek Pakize Peri Pervin Poyraz Polat Perihan Pembe Paşa Parla Pərviz Pərvin
Rabia Ragıp Rahmi Ramazan Rana Rasim Recep Refik Reyhan Rıza Rıfat Rüya Rüzgar Rukiye Rüstem Ramiz Raif Remzi Resul Reşat Rauf Raşit Rəşad Rövşən Rüfət Ruslan
Sabri Sadık Safiye Salih Sami Samet Sarp Savaş Seda Sedat Sefa Selcan Selçuk Selda Selim Selin Selma Semih Semra Sena Serap Serdar Seren Serhat Serkan Sevda Sevgi Sevil Sevim Seyfi Sezen Sezer Sıla Sibel Sinan Sinem Songül Soner Su Sude Suat Süleyman Sultan Suna Suzan Sümeyye Saniye Sevinç Songul Sevinc Samir Sabina Sarı Sahra Selvi Sümbül
Tahir Tahsin Talha Tamer Tansu Tarık Taylan Tayfun Teoman Tolga Tuana Tuba Tuğba Tuğçe Tuna Tuncay Turan Turgut Tülay Tülin Turgay Tarkan Tayyip Tekin Temel Timur Toprak Tufan Tunahan Türkan Türkay Tan Taner Tural Turqut Tofiq
Vahit Vedat Vefa Veli Volkan Vural Vildan Veysel Vuslat Vahide Varol Verda Vusal Vüqar Vüsal Vəfa
Yağmur Yağız Yakup Yalçın Yalın Yaman Yaprak Yaren Yasemin Yasin Yasir Yaşar Yavuz Yeliz Yeşim Yeter Yıldız Yıldırım Yılmaz Yiğit Yunus Yusuf Yüksel Yonca Yurdagül Yücel Yağız Yaz Yusif Yeganə
Zafer Zehra Zeki Zekiye Zeliha Zerrin Zeynep Ziya Zuhal Zübeyde Zülfü Zahide Zara Züleyha Zümra Zümrüt Zambak Zaur Zöhrə Zeynəb Zahid
`;

// Türkiye'nin 81 ili, bilinen ilçeler, Azerbaycan ve dünya şehirleri (virgüllü: iki kelimelikler var)
const CITIES = `
Çanakkale,Çankırı,Çorum,Çeşme,Çorlu,Çaykara,Çengdu,Çarşamba,Çatalca,Çubuk,Çerkezköy,Çine,Çumra,Çekmeköy,Çayeli,Çaycuma,Çernobil,Çernivtsi,Çelyabinsk,Çermik,Çarşıbaşı,Çukurca,Çıldır
Ilgaz,Isparta,Iğdır,Ilgın,Ilıca,Iowa,Indianapolis,Ihlara
Jakarta,Jena,Johannesburg,Jacksonville,Jersey City,Jerusalem,Juba,Jaipur,Jerez,Jeju,Jinan,Juneau,Jackson
Nevşehir,Niğde,Nahçıvan,Nazilli,Nizip,Nusaybin,Nallıhan,Neftçala,Naftalan,New York,Napoli,Nairobi,Nagoya,Nagazaki,Nantes,Nice,Nis,Nürnberg,Nottingham,New Orleans,New Delhi,Newcastle,Niamey,Nablus,Nantong,Nikosia,Novi Sad,Novosibirsk,Nanjing
Ödemiş,Ören,Özalp,Ömerli,Özdere,Ölüdeniz,Ölüdeniz,Örencik,Örebro,Östersund
Şanlıurfa,Şırnak,Şam,Şanghay,Şeki,Şemkir,Şamahı,Şuşa,Şile,Şişli,Şarköy,Şereflikoçhisar,Şavşat,Şalpazarı,Şebinkarahisar,Şarkışla,Şirvan,Şabran,Şikago,Şarja,Şarm El Şeyh,Şiraz,Şenzen,Şarkikaraağaç,Şehitkamil,Şemdinli,Şırvan
Uşak,Urfa,Ula,Urla,Ulukışla,Uzunköprü,Ulus,Ulubey,Uludere,Ucar,Ulan Batur,Utrecht,Ulm,Uppsala,Urumçi
Ürgüp,Ünye,Üsküp,Üsküdar,Ümraniye,Üzümlü,Üsküp,Ümraniye
Adana,Adıyaman,Afyon,Afyonkarahisar,Ağrı,Aksaray,Amasya,Ankara,Antalya,Ardahan,Artvin,Aydın,Alanya,Akhisar,Akçaabat,Araklı,Arsin,Ayvalık,Atina,Amsterdam,Ağdam,Ağdaş,Ağsu,Ağcabedi,Ağstafa,Astara,Abşeron,Aşkabat,Astana,Almatı,Amman,Addis Ababa,Abu Dabi,Atlanta,Austin,Auckland,Anvers,Ahmedabad,Accra,Adelaide,Abuja
Balıkesir,Bartın,Batman,Bayburt,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Bodrum,Bandırma,Beypazarı,Bergama,Beşikdüzü,Bakü,Bakı,Balaken,Beylegan,Berde,Bilesuvar,Berlin,Bağdat,Barselona,Barcelona,Basel,Belgrad,Bern,Beyrut,Bogota,Bologna,Bombay,Bordeaux,Boston,Bratislava,Bremen,Brüksel,Budapeşte,Buenos Aires,Bükreş,Batum,Buhara,Bişkek,Bonn,Bangkok,Birmingham,Bristol,Baltimore,Bilbao,Brasilia
Ceyhan,Cizre,Celilabad,Cebrayıl,Culfa,Cenevre,Cenova,Cidde,Cezayir,Chicago,Cape Town,Cardiff,Cakarta,Calgary,Canberra,Caracas,Casablanca,Cambridge,Cannes,Cleveland,Cincinnati,Cihanbeyli,Cide,Cumayeri
Denizli,Diyarbakır,Düzce,Datça,Didim,Dalaman,Darıca,Develi,Doğubayazıt,Daşkesen,Dallas,Dakar,Dakka,Delhi,Denver,Detroit,Doha,Dortmund,Dresden,Dubai,Dublin,Dubrovnik,Düsseldorf,Duisburg,Duşanbe,Dakka,Donetsk,Darmstadt
Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Edremit,Ereğli,Erdek,Elbistan,Erbaa,Edinburgh,Eindhoven,Erbil,Erivan,Essen,Ergani,Erdemli
Fethiye,Fatsa,Foça,Finike,Fatih,Füzuli,Fizuli,Frankfurt,Floransa,Freiburg,Filadelfiya,Philadelphia,Feltre,Fulda,Fukuoka
Gaziantep,Giresun,Gümüşhane,Gebze,Gelibolu,Gemlik,Göreme,Görele,Gölcük,Göle,Gence,Gebele,Göyçay,Göygöl,Gedebey,Goranboy,Göteborg,Gdansk,Glasgow,Granada,Graz,Grozni,Guatemala,Gazze,Genk,Gent,Girne,Gazimağusa
Hakkari,Hatay,Hopa,Harput,Haymana,Hisarcık,Havza,Haçmaz,Hankendi,Hocalı,Hırdalan,Hamburg,Hannover,Halep,Hanoi,Havana,Helsinki,Heidelberg,Hiroşima,Houston,Hong Kong,Honolulu,Hartum,Hayfa,Hama,Humus,Haydarabad
Iğdır,Isparta,İstanbul,İzmir,İzmit,İskenderun,İnegöl,İznik,İpsala,İmişli,İsmayıllı,İslamabad,İskenderiye,İsfahan,İnnsbruck,Indianapolis,İslahiye
Kahramanmaraş,Karabük,Karaman,Kars,Kastamonu,Kayseri,Kilis,Kırıkkale,Kırklareli,Kırşehir,Kocaeli,Konya,Kütahya,Kuşadası,Kaş,Karşıyaka,Kadıköy,Kelbecer,Kürdemir,Kazan,Kabil,Kahire,Kiel,Kiev,Kişinev,Köln,Kopenhag,Krakow,Kudüs,Kuala Lumpur,Kyoto,Karaçi,Katmandu,Kerkük,Kinşasa,Kingston,Kansas,Karlsruhe
Lüleburgaz,Lapseki,Lice,Lefkoşa,Lenkeran,Laçın,Lahor,Lagos,Leeds,Leicester,Leipzig,Lille,Lima,Lizbon,Liverpool,Londra,Los Angeles,Las Vegas,Lüksemburg,Lüneburg,Lviv,Lyon,Lozan,Linz,Ljubljana,Lahey
Malatya,Manisa,Mardin,Mersin,Muğla,Muş,Marmaris,Milas,Midyat,Maçka,Merzifon,Mingeçevir,Masallı,Madrid,Malaga,Manchester,Mannheim,Manila,Marakeş,Marsilya,Medine,Mekke,Melbourne,Meksiko,Mexico City,Miami,Milano,Minsk,Moskova,Montreal,Mumbai,Münih,Musul,Memphis,Monako,Maskat,Mogadişu
Ordu,Osmaniye,Of,Ortaca,Orhangazi,Oltu,Ortahisar,Oğuz,Ordubad,Oslo,Osaka,Ottawa,Oxford,Odessa,Orlando,Oporto,Oran,Oakland,Oklahoma
Polatlı,Pamukkale,Pazar,Pendik,Pozantı,Pütürge,Pasinler,Palu,Paris,Pekin,Prag,Porto,Priştine,Pisa,Perth,Phoenix,Portland,Pittsburgh,Palermo,Panama,Pyongyang,Podgorica,Peşaver
Rize,Reyhanlı,Refahiye,Roma,Rio de Janeiro,Rio,Riga,Riyad,Rotterdam,Reykjavik,Rostock,Rostov,Rabat,Rennes,Reims,Rakka,Roterdam,Rosario
Sakarya,Samsun,Siirt,Sinop,Sivas,Safranbolu,Salihli,Serik,Side,Silifke,Silivri,Söke,Sürmene,Soma,Sapanca,Sumgayıt,Saatlı,Sabirabad,Salyan,Siyezen,Samuh,Saraybosna,San Francisco,San Diego,Santiago,Sao Paulo,Selanik,Semerkant,Seul,Sevilla,Sidney,Singapur,Sofya,Stockholm,Strazburg,Stuttgart,Seattle,Salzburg,St. Petersburg,Split
Tekirdağ,Tokat,Trabzon,Tunceli,Tarsus,Tire,Tirebolu,Tonya,Torbalı,Turgutlu,Turhal,Tatvan,Tavas,Terter,Tovuz,Tahran,Taşkent,Tebriz,Tel Aviv,Tiflis,Tiran,Tokyo,Toronto,Torino,Toulouse,Trablus,Tunus,Tallinn,Taipei,Tampa,Trieste
Van,Vakfıkebir,Varto,Vezirköprü,Vize,Viranşehir,Valencia,Vancouver,Varna,Varşova,Vatikan,Venedik,Verona,Viyana,Vilnius,Volgograd,Vladivostok,Valletta
Yalova,Yozgat,Yomra,Yenice,Yenişehir,Yatağan,Yüksekova,Yerköy,Yahyalı,Yardımlı,Yevlah,Yokohama,York,Yaounde,Yalta,Yeni Delhi
Zonguldak,Zile,Zara,Zeytinburnu,Zagatala,Zengilan,Zerdab,Zagreb,Zürih,Zagrep,Zaragoza,Zwolle,Zanzibar
Çanakkale,Çankırı,Çorum,Çeşme,Çorlu,Çaykara,Çengdu,Şanlıurfa,Şırnak,Şam,Şanghay,Şeki,Şemkir,Şamahı,Şuşa,Nevşehir,Niğde,Nahçıvan,New York,Napoli,Uşak,Ürgüp,Ünye,Üsküp
`;

const ANIMALS = `
çakal,çita,çekirge,çinekop,çupra,çipura,çalıkuşu,çalı kuşu,çaça,çaça balığı,çaylak,çıngıraklı yılan,çulluk,çinçilla,çiyan,çoban köpeği,çavuşkuşu,çöl faresi,çöl tilkisi,çamurcun,çekiç balığı,çam baştankarası
ıstakoz,ıspinoz,ıstavrit,ıskarmoz
jaguar,japon balığı,jako papağanı,jako,jakana,japon turnası,japon kedisi,jaguarundi
narval,nar bülbülü,nandu,nutria,nil timsahı,nil kaplumbağası,nematod
ördek,öküz,örümcek,örümcek maymunu,öküzbaşı antilop,öveç,ördek gagalı ornitorenk
şahin,şempanze,şebek,şah kartal,şakrak kuşu,şamua,şişek,şam kedisi,şinşilla,şeytan balığı,şeytan vatozu
uğur böceği,uskumru,uçan balık,uğurböceği,uçan sincap,uyuz böceği,uhu,uludoğan,ulu doğan,uzun kulaklı yarasa,uçan tilki,un kurdu
üveyik,üvez,üç parmaklı tembel hayvan,üveyik kuşu,üç boynuzlu dinozor
at,aslan,ayı,arı,ahtapot,akrep,alabalık,ateş böceği,antilop,alpaka,ağaçkakan,akbaba,ağustos böceği,atmaca,armadillo,anakonda,angut,aygır,alageyik,altın balık,atlı karınca,akvaryum balığı,ağ kurbağası
balık,baykuş,böcek,balina,boğa,buffalo,bufalo,bizon,buldok,bıldırcın,bülbül,babun,barbun,boz ayı,bukalemun,boğa yılanı,buzağı,bit,bok böceği,boa,beluga,balıkçıl,barakuda
ceylan,civciv,cırcır böceği,cırcır,cırcırböceği,caretta caretta,caretta,camgöz,cırboğa,cüce hamster,cennet kuşu
deve,dana,domuz,deniz atı,denizatı,deniz anası,denizanası,deniz yıldızı,deniz kaplumbağası,devekuşu,doğan,domuz balığı,dinozor,dil balığı,dağ keçisi,düve,dağ aslanı,dalmaçyalı,delice,danaburnu
eşek,eşek arısı,ejderha balığı,engerek,ev faresi,emu,enik,echidna,engerek yılanı,ebabil
fare,fil,fok,flamingo,fino,farebalığı,fındık faresi,firavun faresi,fino köpeği,fahri kuşu,fenek tilkisi,fener balığı
geyik,goril,güvercin,güve,gelincik,gergedan,gibon,guguk kuşu,guguk,gelin böceği,göçmen kuş,gümüş balığı,gri balina,gece kuşu,gübre böceği
hamsi,hamster,hindi,horoz,hipopotam,hamam böceği,hamamböceği,hüthüt,hüthüt kuşu,has ipek böceği,habeş kedisi
inek,iguana,ipek böceği,ipekböceği,istavrit,ispinoz,ibibik,impala,ibis,istiridye,istakoz,ıstakoz,iskete,it,iguanodon,izmarit,ishak kuşu
kedi,köpek,kaplan,kaplumbağa,karga,karınca,karınca yiyen,kartal,katır,kaz,keçi,kelebek,kene,kertenkele,kirpi,kobra,koyun,koç,koala,köpek balığı,köpekbalığı,köstebek,kuğu,kumru,kunduz,kurbağa,kurt,kuş,kuzu,kanarya,kanguru,kalamar,karabatak,karaca,karides,karatavuk,kefal,keklik,kırkayak,kırlangıç,kısrak,kolibri,koç,kokarca,kuzgun,kukumav,köpek,kara sinek,karasinek,kabuklu böcek,kalkan,kalkan balığı,kızıl geyik,kutup ayısı,katil balina,kivi kuşu,kobay,komodo ejderi,kedi balığı
lama,leopar,leylek,levrek,lemur,lüfer,lepistes,lağım faresi,lori,lipsoz,labrador,limon balığı
maymun,manda,martı,mors,muhabbet kuşu,mirket,midye,mamut,mürekkep balığı,mersin balığı,mezgit,merkep,moğol atı,muflon,marmot,malaklı,mercan,müren,maki,mandrill
orangutan,orkinos,oğlak,okapi,orka,orman kedisi,ornitorenk,oklu kirpi,orfoz,opossum,ördek,öküz,örümcek,oklukirpi
panda,papağan,penguen,panter,puma,pelikan,pire,palamut,piton,pirana,porsuk,pars,pavurya,pisi balığı,pitbull,palyaço balığı,pisi,puhu,puhu kuşu,papaz balığı,pangolin
rakun,ren geyiği,rottweiler,roka balığı,rus finosu,rina,ringa,ringa balığı
serçe,sincap,sinek,sivrisinek,sırtlan,sığır,sığırcık,solucan,somon,su aygırı,su samuru,sülük,sülün,saksağan,salyangoz,samur,sardalya,sazan,semender,salamander,suaygırı,süne,su kaplumbağası,sarı kanarya,siyam kedisi,saka,saka kuşu,sansar,smilodon
tavşan,tavuk,tavus kuşu,tilki,timsah,tırtıl,turna,turna balığı,tarantula,tay,teke,tembel hayvan,termit,topraksolucanı,toprak solucanı,tosbağa,tukan,tazı,tapir,tatarcık,ton balığı,tekir,tekir balığı,tahta kurusu,tahtakurusu,tarla faresi,tiranozor
vaşak,van kedisi,vatoz,varan,vombat,vizon,vantuz balığı,velociraptor,vampir yarasa
yılan,yarasa,yunus,yunus balığı,yengeç,yılan balığı,yaban domuzu,yaban ördeği,yaban arısı,yaban kedisi,yak,yayın balığı,yalıçapkını,yavru kedi,yusufçuk,yeşil kaplumbağa,yer sincabı,yaban eşeği
zebra,zürafa,zargana,zebra balığı,zebu
çakal,çita,çekirge,çinekop,çupra,çipura,şahin,şempanze,şebek,narval,nar bülbülü,uğur böceği,uskumru,uçan balık
pişik,it,at,donuz,ceyran,qartal,tısbağa,toyuq,xoruz,ilan,canavar
`;

const PLANTS = `
çilek,çam,çınar,çay,çavdar,çimen,çim,çiğdem,çarkıfelek,çuha çiçeği,çördük,çörek otu,çörekotu,çalı,çançiçeği,çan çiçeği,çemen,çeltik,çam ağacı,çınar ağacı,çarliston biber,çarkıfelek meyvesi,çayır otu,çoban çantası,çobançantası,çiriş otu,çitlembik
ıspanak,ıhlamur,ısırgan,ısırgan otu,ısırganotu,ıtır,ılgın,ıhlamur ağacı,ıtırşahi,ılgın ağacı
japon gülü,jojoba,japon eriği,japon elması,jalapeno,jalapeno biberi,japon sarmaşığı,japon kirazı,japon akçaağacı,japon şemsiyesi,jakaranda
nar,nane,nohut,nergis,nilüfer,nektarin,nar çiçeği,narenciye,nar ağacı,nilüfer çiçeği,nohut otu,nemrut lalesi,nevruz otu
ökse otu,ökseotu,öküzgözü,ölmez otu,ölmezotu,ölmez çiçek,ödağacı,öd ağacı,öksürük otu,öksürükotu,öküz gözü,öküzdili
şeftali,şalgam,şeker pancarı,şakayık,şeker kamışı,şekerkamışı,şerbetçi otu,şerbetçiotu,şevketibostan,şevketi bostan,şebboy,şimşir,şeker kavunu,şamfıstığı,şam fıstığı,şeftali ağacı,şeytan şalgamı
unutmabeni,unutma beni,unutmabeni çiçeği,unutma beni çiçeği,ut ağacı,uzun biber,uzun kabak,uçkun,udi hindi
üzüm,üzerlik,üvez,üçgül,üç gül,üzüm asması,üzüm ağacı,üzerlik otu
armut,ayva,ananas,avokado,asma,ayçiçeği,akasya,ardıç,arpa,ahududu,aloe vera,açelya,antep fıstığı,ahlat,ayrık otu,ada çayı,adaçayı,acur,akçaağaç,altıntop,anason,aslanağzı,at kestanesi,atkestanesi,alıç,ağaç,acı biber,arnavut biberi
badem,biber,buğday,böğürtlen,bezelye,bamya,bakla,barbunya,begonya,brokoli,bambu,biberiye,bal kabağı,balkabağı,börülce,begonvil,bonsai,brüksel lahanası,bergamot
ceviz,ceviz ağacı,cennet hurması,camgüzeli,cam güzeli,cennet elması,cennet kuşu çiçeği,cin mısırı,civanperçemi,cehennem biberi,carolina reaper
domates,dut,defne,dereotu,dere otu,dev sekoya,deve dikeni,devedikeni,diken,düğün çiçeği,dağ çileği,dolmalık biber,deniz börülcesi,dişbudak,dulavrat otu,dağ kekiği
elma,erik,enginar,ebegümeci,ekin,elma ağacı,eğrelti otu,eğreltiotu,ejder meyvesi,ekinezya,erguvan,ermeni salatalığı,ebe gümeci,eşek dikeni
fasulye,fındık,fesleğen,fıstık,fulya,frenk üzümü,frambuaz,fıstık çamı,fidan,frezya,ficus,fikus,funda,fil kulağı
gül,greyfurt,gelincik,gelinparmağı,glayöl,gardenya,ginkgo,ginseng,göknar,gürgen,gojiberry,goji berry,guava,geven,gece sefası,gecesefası,gün çiçeği,günebakan,güvercin otu
havuç,hıyar,hurma,hanımeli,hindistan cevizi,hindiba,haşhaş,hardal,hardal otu,hatmi,hercai,hercai menekşe,hercaimenekşe,ıhlamur,hüsnüyusuf,hünnap,hodan,hint fıstığı
incir,ıspanak,ıtır,iğde,ısırgan,ısırgan otu,ısırganotu,ihlamur,ince biber,inci çiçeği,iris,incir ağacı,ip kabağı
karpuz,kavun,kiraz,kayısı,kivi,kabak,karnabahar,karanfil,kaktüs,kavak,kestane,kekik,kereviz,kırmızı biber,kızılcık,krizantem,kasımpatı,kardelen,kuşburnu,kuru fasulye,kuşkonmaz,kına çiçeği,kına,köknar,kauçuk,kahve,kakao,kamkat,karabuğday,karayemiş,karadut,keten,kimyon,kişniş,kinoa,köri,kamış,kara lahana,karalahana,kudret narı,kapari,kayın,kıvırcık,kuşüzümü,kırlangıç otu
limon,lale,lahana,lavanta,leylak,lotus,lilyum,liçi,ladin,lupin,limon otu,latin çiçeği,laden,longan
muz,mandalina,mısır,maydanoz,marul,mantar,menekşe,meşe,manolya,mimoza,mercimek,mango,mercanköşk,melisa,mersin,murdum eriği,muşmula,mor lahana,maş fasulyesi,mürver,mor menekşe,meyan kökü,meyan
orkide,ortanca,okaliptüs,ot,oğul otu,oğulotu,ormangülü,orman gülü,orman meyvesi,okra,oya ağacı,ökse otu,ortanca çiçeği
patates,patlıcan,papatya,portakal,pırasa,pancar,palmiye,pamuk,petunya,pirinç,pelit,pıtrak,passiflora,pitaya,pomelo,papaya,papatya çiçeği,palamut,paşa kılıcı,paşakılıcı,pazı,portakal ağacı
roka,reyhan,rezene,ravent,rambutan,rododendron,roman marul
salatalık,sarımsak,soğan,semizotu,semiz otu,susam,sardunya,sümbül,söğüt,sarmaşık,sedir,selvi,servi,soya,soya fasulyesi,safran,sivri biber,siklamen,sarıçam,sarı lale,salep,salkım söğüt,saz,sukulent,sekoya,sinameki,sinir otu,sumak,su kabağı,starking elma
turp,tarçın,tere,taze fasulye,taze soğan,trabzon hurması,tütün,turunç,tatlı patates,trüf mantarı,trüf,tarhun,tekesakalı,tatlı biber,tesbih ağacı,taflan,top akasya
vişne,vanilya,venüs sinekkapanı,vişne ağacı
yaban mersini,yabanmersini,yasemin,yonca,yer elması,yerelması,yer fıstığı,yerfıstığı,yulaf,yosun,yıldız çiçeği,yılbaşı çiçeği,yenidünya,yeni dünya,yeşil biber,yeşil soğan,yeşil elma,yucca,yuka,yaban gülü,yaban çileği,yoğurt otu,yılan yastığı
zeytin,zambak,zencefil,zerdeçal,zerdali,zakkum,zeytin ağacı,zinya,zahter,zater
çilek,çam,çınar,çay,çavdar,şeftali,şalgam,şeker pancarı,şakayık,nar,nane,nohut,nergis,nilüfer,üzüm,üzerlik
alma,qarpız,yemiş,göyərti,badımcan,xiyar,çiyelek,kələm,pomidor,kartof
`;

/** Karşılaştırma anahtarı: küçük harf, işaretsiz, tek boşluk. ə → e */
export const wordKey = (s: string) =>
    fold(s.replace(/[əƏ]/g, "e"))
        .replace(/[^\p{L}\p{N} ]/gu, "")
        .replace(/\s+/g, " ")
        .trim();

const lower = (s: string) => s.toLocaleLowerCase("tr");
const spaceless = (key: string) => key.replace(/ /g, "");
// Kelime → gerçek yazımının baş harfleri. "cam" yazılınca listedeki "çam" bulunur ama Ç ile
// başladığı bilinir. "deniz anası" = "denizanası" olsun diye anahtarlar boşluksuz.
function toMap(raw: string, by: RegExp): Map<string, Set<string>> {
    const map = new Map<string, Set<string>>();
    for (const w of raw.split(by)) {
        const key = spaceless(wordKey(w));
        if (!key) continue;
        map.set(key, (map.get(key) ?? new Set()).add(lower(w.trim())[0]));
    }
    return map;
}
export const WORD_LISTS: Record<WordCategory, Map<string, Set<string>>> = {
    isim: toMap(NAMES, /\s+/),
    sehir: toMap(CITIES, /[,\n]/),
    hayvan: toMap(ANIMALS, /[,\n]/),
    bitki: toMap(PLANTS, /[,\n]/),
};
const known = (c: WordCategory, key: string) => WORD_LISTS[c].get(spaceless(key));

/** Sözlükten ya da gruptan gelen karar (game_words satırı) */
export type WordRow = {
    category: WordCategory;
    word: string;
    /** grup: olur / olmaz; tdk: türü belliyse */
    ok: boolean | null;
    source: "grup" | "tdk" | "bekliyor" | "hata";
    /** Sözlükte bu kelime var mı */
    found: boolean | null;
};

export type Verdict = {
    /** ask: grup karar versin; dokunmazsa ok alanı geçerli olur */
    ask: boolean;
    ok: boolean;
    /** Kesin yanlış (harf, saçma, küfür): grup da değiştiremez */
    fixed?: boolean;
    /** Dashboard'da görünen kısa sebep */
    why: string;
};

const no = (why: string): Verdict => ({ ask: false, ok: false, why });
const yes = (why: string): Verdict => ({ ask: false, ok: true, why });

/** Sözlüğe bakmadan belli olan kararlar; belli değilse null */
export function quickVerdict(category: WordCategory, text: string, letter: string): Verdict | null {
    const key = wordKey(text);
    const never = (why: string): Verdict => ({ ...no(why), fixed: true });
    if (!key) return never("boş");
    if (isBlockedComment(text)) return never("küfür");

    // Baş harf aynen tutmalı: I ile İ, C ile Ç, O ile Ö, S ile Ş, U ile Ü ayrı harfler
    const wanted = lower(letter);
    const typed = lower(text.replace(/[^\p{L}\p{N}]/gu, "").replace(/[əƏ]/g, "e"))
        .replace(/â/g, "a").replace(/î/g, "i").replace(/û/g, "u")[0];
    if (typed !== wanted) return never("harf yanlış");
    const initials = known(category, key);
    if (initials?.has(wanted)) return yes("listede");

    // Rakam, "aaaddd" gibi üç aynı harf, sesli harf yok, yan yana dört sessiz harf
    const nonsense = /\p{N}|(.)\1\1|[^aeiou ]{4}/u;
    if (!initials && (key.length < 2 || nonsense.test(key) || !/[aeiou]/.test(key))) return never("saçma");
    // "Cam" yazmış ama listede "çam" var: C ile başlayan başka bir kelime de olabilir
    if (initials) return { ask: true, ok: false, why: `${letter} ile mi başlıyor?` };
    return null;
}

/** Bir cevabın son hâli: hızlı kurallar, grubun kararı, liste, sözlük */
export function judge(category: WordCategory, text: string, letter: string, row?: WordRow): Verdict {
    const quick = quickVerdict(category, text, letter);
    if (row?.source === "grup" && row.ok !== null && !quick?.fixed) {
        return { ask: false, ok: row.ok, why: "grup kararı" };
    }
    if (quick) return quick;
    const key = wordKey(text);
    const elsewhere = (["hayvan", "bitki", "sehir"] as const).find((c) => c !== category && known(c, key));

    // İsimde aksi belli değilse kabul: nadir ve yabancı isimler haksız yere elenmesin
    if (category === "isim") {
        if (elsewhere) return { ask: true, ok: false, why: elsewhere === "sehir" ? "şehir adı" : elsewhere };
        if (row?.found) return { ask: true, ok: true, why: "sözlükte başka anlamı var" };
        return yes("isim");
    }
    if (category === "sehir") return { ask: true, ok: false, why: "şehir listesinde yok" };
    if (row?.source === "tdk" && row.ok === true) return yes("TDK");
    if (elsewhere === "hayvan" || elsewhere === "bitki" || (row?.source === "tdk" && row.ok === false)) {
        return no(category === "hayvan" ? "hayvan değil" : "bitki değil");
    }
    if (row?.found) return { ask: true, ok: false, why: "TDK'da var, türü belli değil" };
    if (row?.source === "tdk") return { ask: true, ok: false, why: "TDK'da yok" };
    return { ask: true, ok: false, why: "sözlüğe bakılamadı" };
}

/** Sözlüğe sorulması işe yarayan cevap mı (şehirler TDK'da yok) */
export function needsLookup(category: WordCategory, text: string, letter: string): boolean {
    return category !== "sehir" && quickVerdict(category, text, letter) === null;
}
