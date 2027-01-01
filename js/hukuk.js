/* =====================================================================
   DİŞ HEKİMİ RAMAZAN DAĞ — HUKUK MOTORU (v110)
   ---------------------------------------------------------------------
   AMAÇ
   Bu dosya "hukukçu" rolünün kod hâlidir. Tüm hukuki eşikler, yasaklar
   ve gerekçeler TEK YERDE toplanır. Başka dosyalarda sabit yaş, sabit
   yasak veya dağınık gerekçe BIRAKILMAZ.

   KURAL: Bir hukuki sayı değişecekse SADECE burada değişir.
   Her sabitin yanında DAYANAĞI yazılıdır. Dayanaksız sabit eklenmez.

   ⚠️ BU DOSYAYI DEĞİŞTİREN, HUKUKİ SONUCU DA DEĞİŞTİRİR.
   ===================================================================== */
(function () {
  "use strict";

  /* ==================================================================
     1) RIZA VE EHLİYET EŞİKLERİ
     ================================================================== */

  var YAS = {
    /* 0-11: ayırt etme gücü KARİNE OLARAK YOK.
       Dayanak: doktrin + Yargıtay uygulaması — "12 yaşını tamamlamayan
       küçüklerin hiçbir durumda rıza açıklama ehliyeti yoktur".
       Sonuç: veli tam erişim, ayrıca ergen rızası İSTENMEZ. */
    AYIRT_ESIGI: 12,

    /* 12-14: ayırt etme gücü OLABİLİR (olay bazlı).
       Dayanak: TMK m.13 "akla uygun biçimde davranma yeteneği" — sabit
       yaşa bağlamaz; doktrin 12-15 arasını "temyiz gücü varsa bazı
       konularda rıza ehliyeti olabilir" diye tanımlar.
       Sonuç: ergen rızası İSTENİR, veliye randevu izni VAR. */
    ERGEN_RIZA: 12,

    /* 15+: irade karine olarak GEÇERLİ.
       Dayanak: Yargıtay 5. Ceza Dairesi ve Ceza Genel Kurulu
       (11.03.2008, 253/52) 15 yaşını dolduranın iradesini geçerli sayar.
       Sonuç: sağlık detayı erişimi için ergen rızası, veliye yalnız
       randevu; ayrıca "itiraz hakkı" penceresi tanınır. */
    GECERLI_IRADE: 15,

    /* 18: erginlik ve tam ehliyet. Dayanak: TMK m.11.
       Sonuç: veli erişimi YOK. Yalnızca davet akışı. */
    YETISKIN: 18
  };

  /* Kontrol hatırlatma aralığı — TIBBİ DEĞİL, İDARİ.
     Çocukta 6 ay, yetişkinde 12 ay: koruyucu hekimlik pratiği.
     Bu bir TANI/SKOR değildir; yalnızca zaman hatırlatmasıdır. */
  var KONTROL_ARALIGI_AY = { cocuk: 6, yetiskin: 12 };

  /* ==================================================================
     2) SANKSİYONLAR — ne yasak, ne değil
     Dayanak: Sağlık Hizmetlerinde Tanıtım ve Bilgilendirme Faaliyetleri
     Hakkında Yönetmelik, RG 12.11.2025/33075, m.5(1)(l) ve (m).

       m.5(1)(l): sağlık hizmetleri özendirme, çekiliş ve hediyeye
                  konu edilemez.
       m.5(1)(m): tanıtımda ücret, indirim, kampanya, promosyon
                  bilgisine yer verilemez.

     Ceza: ilk tespitte ≥100.000 TL + önceki ay brüt hizmet gelirinin
     %1'i; tekrarında bir katı + 2 gün faaliyet durdurma.

     YORUM: madde "sağlık hizmeti" ve "tanıtım" kavramlarına bağlıdır.
     Mağaza ÜRÜNÜ satışı sağlık hizmeti değildir (e-ticaret işlemidir);
     ancak tanıtımı sağlık hizmetiyle ilişkilendirilirse madde kapsamına
     girer. Bu yüzden: ürün avantajı HESAP İÇİNDE kalır, halka açık
     tanıtımı YAPILMAZ ve her gösterimde "yalnızca mağaza ürünleri"
     ibaresi bulunur.
     ================================================================== */

  var YASAK_ALAN = {
    /* Sağlık hizmetinde (randevu, muayene, tedavi) ASLA:
       indirim, hediye, çekiliş, puan, kupon, öncelik, kampanya,
       "bedava", "ücretsiz" (fiyat bilgisi içeren), promosyon. */
    hizmet: [
      "indirim", "hediye", "çekiliş", "cekilis", "promosyon", "kampanya",
      "kupon", "puan", "bedava", "öncelik hakkı", "oncelik hakki",
      "kazan", "kazandın", "ikram", "paket fiyat"
    ],
    /* Topluma açık tanıtımda ASLA (sosyal medya, reklam, afiş, SEO):
       ücret ve finansal koşul bilgisi. */
    tanitim: [
      "indirim", "çekiliş", "cekilis", "kampanya", "promosyon",
      "fiyat garantisi", "en ucuz", "hesaplı", "vade farksız"
    ]
  };

  /* Yasaklı kelime taraması — içerik denetimi için.
     Kullanım: Hukuk.tarama("metin", "hizmet") → { temiz, bulunan[] } */
  function tarama(metin, alan) {
    var liste = YASAK_ALAN[alan || "hizmet"] || [];
    var kucuk = String(metin || "").toLocaleLowerCase("tr");
    var bulunan = liste.filter(function (k) {
      return kucuk.indexOf(k) !== -1;
    });
    return { temiz: bulunan.length === 0, bulunan: bulunan, alan: alan || "hizmet" };
  }

  /* ==================================================================
     3) RIZA MİMARİSİ — hangi veri hangi hukuki sebebe dayanır
     ================================================================== */

  /* Açık rıza GEREKMEYEN (hizmetin yürütülmesi) alanlar.
     KVKK m.6/3-e — sır saklama yükümlülüğü altındaki sağlık kuruluşu. */
  var SART_OLMAYAN_RIZA = [
    "tedavi",       /* tedavi/bakım amacıyla işleme  */
    "randevu",      /* randevu kaydı                  */
    "aileProfili",  /* aile bağlantısı                */
    "aydinlatma"    /* aydınlatma okundu teyidi       */
  ];

  /* Açık rıza GEREKEN (zorunlu olmayan işlemler) alanlar.
     Hepsi isteğe bağlı, ayrı ayrı, geri alınabilir. */
  var ACIL_RIZA = [
    "tanitim",      /* koruyucu bilgi + kontrol hatırlatması */
    "pazarlama",    /* mağaza ürün duyurusu (tedavi kapsam dışı) */
    "foto",         /* tedavi öncesi/sonrası görüntü, dosya içi */
    "fotoYayin"     /* görüntünün tanıtımda kullanımı, ayrı */
  ];

  /* ==================================================================
     4) ERİŞİM MATRİSİ — veli neyi görür
     Tek fonksiyon; tüm modüller bunu çağırır.
     ================================================================== */

  /* Döner: {
       yas, katman,                       // veli|ergen|gec-ergen|yetiskin
       randevuAlabilir,                   // veli adına randevu
       saglikDetayiGorur,                 // hizmet adı/tedavi detayı
       rizaGerekli,                       // ergen rızası sorulacak mı
       rizaYoksaNe,                       // "gizli" | "acik" | "velide"
       itirazPenceresi }                  // 15-17: itiraz hakkı
  */
  function erisimMatrisi(yas, rizaVerildi) {
    if (yas == null) {
      return {
        yas: null, katman: "bilinmiyor",
        randevuAlabilir: true, saglikDetayiGorur: false,
        rizaGerekli: false, rizaYoksaNe: "gizli", itirazPenceresi: false
      };
    }
    /* 0-11 — veli tam yetkili */
    if (yas < YAS.ERGEN_RIZA) {
      return {
        yas: yas, katman: "veli",
        randevuAlabilir: true, saglikDetayiGorur: true,
        rizaGerekli: false, rizaYoksaNe: "velide", itirazPenceresi: false
      };
    }
    /* 12-14 — ayırt etme gücü olabilir; ergen rızası sorulur */
    if (yas < YAS.GECERLI_IRADE) {
      return {
        yas: yas, katman: "ergen",
        randevuAlabilir: true,
        saglikDetayiGorur: !!rizaVerildi,
        rizaGerekli: true,
        rizaYoksaNe: "gizli",
        itirazPenceresi: false
      };
    }
    /* 15-17 — irade karine geçerli (Yargıtay). Veli randevu alabilir,
       sağlık detayı yalnız ergen izniyle; ayrıca itiraz penceresi var. */
    if (yas < YAS.YETISKIN) {
      return {
        yas: yas, katman: "gec-ergen",
        randevuAlabilir: true,
        saglikDetayiGorur: !!rizaVerildi,
        rizaGerekli: true,
        rizaYoksaNe: "gizli",
        itirazPenceresi: true
      };
    }
    /* 18+ — ergin; veli erişimi yok */
    return {
      yas: yas, katman: "yetiskin",
      randevuAlabilir: false, saglikDetayiGorur: false,
      rizaGerekli: false, rizaYoksaNe: "gizli", itirazPenceresi: false
    };
  }

  /* ==================================================================
     5) YAŞ HESABI — tek kaynak
     ================================================================== */
  function yasHesapla(dogumTarihi) {
    if (!dogumTarihi) return null;
    var d = new Date(dogumTarihi);
    if (isNaN(d.getTime())) return null;
    var b = new Date();
    var y = b.getFullYear() - d.getFullYear();
    var m = b.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && b.getDate() < d.getDate())) y--;
    return y >= 0 && y < 130 ? y : null;
  }

  /* ==================================================================
     6) YASAL METİN ŞABLONLARI — tek kaynak
     Metin değişirse her yerde değişir; kopyala-yapıştır yok.
     ================================================================== */

  var METIN = {
    aydinlatmaBaslik: "Aydınlatma Metni",
    aydinlatmaNot: "Bu metin bilgilendirmedir; onay istemez. Okuduğunuzu teyit etmeniz yeterlidir.",
    rizaBaslik: "Açık Rıza (isteğe bağlı)",
    rizaNot: "Aşağıdakiler hizmetin şartı değildir. İşaretlemezseniz de aile profili çalışır, " +
             "randevu alabilirsiniz. Her birini ayrı ayrı, dilediğiniz zaman geri alabilirsiniz.",
    ergenNot: "Ayırt etme gücüne sahip çocuklar, sağlık geçmişlerine ebeveynlerinin erişimini " +
              "izne tabi tutabilir. (Kişisel Sağlık Verileri Yön. RG 03.12.2025/33096 m.8/1)",
    itirazNot: "15 yaşını doldurduğunuz için irade beyanınız geçerli kabul edilir. " +
               "Veliniz randevu alabilir; sağlık detaylarınız yalnız izninizle görünür. " +
               "İzninizi istediğiniz an geri alabilirsiniz.",
    velayetNot: "Kişisel Sağlık Verileri Yönetmeliği (3 Aralık 2025) uyarınca çocuk verilerine " +
                "erişimde velayet durumu esas alınır.",
    magazaSinir: "Bu avantaj yalnızca mağaza ürünleri içindir. Sağlık hizmetlerinde (muayene, " +
                 "tedavi) indirim/kampanya uygulanması 12 Kasım 2025 tarihli yönetmelik uyarınca " +
                 "yasaktır; bu yüzden tedaviye uygulanmaz.",
    blokNot: "Blok randevu bir kolaylıktır; indirim, hediye veya öncelik hakkı sağlamaz.",
    kontrolNot: "Bu bir zaman hatırlatmasıdır, tıbbi değerlendirme değildir.",
    davetNot: "Bu yalnızca bağlantı kurar; sağlık verileri veliye açılmaz."
  };

  /* ==================================================================
     7) KARAR GÜNLÜĞÜ — verilen hukuki kararlar ve gerekçeleri
     Kod incelemesinde "neden böyle" sorusunun tek cevabı.
     ================================================================== */
  var KARARLAR = [
    {
      id: "K1",
      soru: "Ergen rıza eşiği kaç olmalı?",
      karar: 12,
      gerekce: "Doktrin: 12 yaşını tamamlamayanın rıza ehliyeti yok. " +
               "12-15 arası olay bazlı. TMK m.13 sabit yaş vermiyor.",
      dayanak: ["TMK m.13", "Doktrin (Küçüğün Tıbbi Müdahaleye Rızası)", "Yargıtay uygulaması"],
      risk: "Düşük — 12 en koruyucu makul eşik."
    },
    {
      id: "K2",
      soru: "12-17 üyede veli randevu alabilir mi?",
      karar: "EVET",
      gerekce: "Randevu almak TIBBİ MÜDAHALE değildir; HHY m.24 rıza şartı " +
               "müdahaleye ilişkindir, randevu kaydına değil. Veli, çocuğunun " +
               "sağlık hizmetine erişimini engellemek yerine kolaylaştırıyor. " +
               "Ayrıca HHY m.24/2 velinin bilgilendirme sürecine katılımını " +
               "öngörür; veliyi tamamen dışlamak çocuğun menfaatine aykırı.",
      dayanak: ["HHY m.24", "Hasta Hakları Yön. m.15 (bilgi alma)", "TMK m.342 (velayet)"],
      risk: "Düşük — tedavi kararı/veri erişimi verilmiyor, sadece takvim."
    },
    {
      id: "K3",
      soru: "Blok randevu 33075 m.5(1-l) kapsamında 'öncelik' sayılır mı?",
      karar: "HAYIR",
      gerekce: "Madde özendirme/çekiliş/hediye yasaklıyor. Blok randevu " +
               "ekonomik bir menfaat (ücret, indirim, hediye) sağlamıyor; " +
               "yalnızca aynı gün art arda saat seçimine yarıyor. Fiyat, sıra " +
               "veya erişim avantajı doğurmuyor. Ücret tarifesi aynı kalıyor.",
      dayanak: ["Tanıtım Yön. RG 12.11.2025/33075 m.5(1-l)"],
      risk: "Orta — müfettiş 'öncelik' yorumu yaparsa. Azaltıcı tedbir: " +
            "her gösterimde 'indirim/hediye/öncelik sağlamaz' ibaresi (kodda var)."
    },
    {
      id: "K4",
      soru: "Aile profili için açık rıza zorunlu tutulmalı mı?",
      karar: "HAYIR",
      gerekce: "Tedavi/bakım amacıyla işlemede KVKK m.6/3-e gereği açık rıza " +
               "aranmaz. Kurul 2023/692: rızayı hizmetin ön şartı yapmak özgür " +
               "iradeyi sakatlar. v108'de bu hata vardı, v110'da kaldırıldı.",
      dayanak: ["KVKK m.6/3-e", "Kurul 02.05.2023/2023/692"],
      risk: "Kaldırılmaması hâlinde ceza: açık rıza olmaksızın işleme / " +
            "şartı ihlali (2026: 173.736–3.474.720 TL bandı)."
    },
    {
      id: "K5",
      soru: "Aydınlatma ve rıza aynı kutuda olabilir mi?",
      karar: "HAYIR",
      gerekce: "Kurul 18.02.2026/2026/347 (RG 24.03.2026/33203): ayrı başlık, " +
               "ayrı metin, ayrı beyan. Aydınlatma için rıza istenemez.",
      dayanak: ["Kurul 2026/347", "Aydınlatma Tebliği m.5(1-f)"],
      risk: "İdari para cezası — aydınlatma ihlali (2026: 57.914–1.158.240 TL)."
    },
    {
      id: "K6",
      soru: "Mağaza ürün indirimi 33075'e aykırı mı?",
      karar: "HAYIR (koşullu)",
      gerekce: "Ürün satışı sağlık hizmeti değil, e-ticaret işlemidir. Ancak " +
               "tanıtımı sağlık hizmetiyle ilişkilendirilirse madde kapsamına girer. " +
               "Bu yüzden: (a) hesap içinde, (b) halka açık duyuru yok, " +
               "(c) 'yalnızca mağaza ürünleri' ibaresi zorunlu, " +
               "(d) çekiliş/hediye/özendirme yok.",
      dayanak: ["Tanıtım Yön. m.5(1-l,m)", "6502 sayılı TKHK"],
      risk: "Orta — tanıtım diline bağlı. Kodda 'kazanın' → 'yararlanın' düzeltildi."
    },
    {
      id: "K7",
      soru: "Çürük risk skoru hesaplanmalı mı?",
      karar: "HAYIR",
      gerekce: "Skor üretmek TIBBİ DEĞERLENDİRMEdir. Tıbbi cihaz/yazılım " +
               "mevzuatı ve hekim sorumluluğu doğurur; klinik validasyon " +
               "gerektirir. Yerine NESNEL zaman hatırlatması yapılır.",
      dayanak: ["Tıbbi Cihaz Yönetmeliği (genel ilke)", "hekim sorumluluğu"],
      risk: "Yanlış pozitif skor → hasta güvenliği + sorumluluk."
    },
    {
      id: "K8",
      soru: "Sağlık verisi (röntgen, tedavi notu) uygulamada saklanmalı mı?",
      karar: "HAYIR (bu sürümde)",
      gerekce: "Sağlık verisi saklamak ek yükümlülük getirir: saklama süresi, " +
               "imha, erişim logu, Kurul'un yeterli tedbirleri (m.6/4). Mevcut " +
               "altyapı bunu karşılamıyor. Firestore'da family_health koleksiyonu " +
               "kurala 'allow write: if false' olarak yazıldı.",
      dayanak: ["KVKK m.6/4", "Kurul 31.01.2018/2018/10 yeterli tedbirler"],
      risk: "Denetimde yetersiz tedbir → ağır ceza. Şimdilik ERTELENDİ."
    }
  ];

  /* ==================================================================
     DIŞA AÇMA
     ================================================================== */
  window.NurdisHukuk = {
    YAS: YAS,
    KONTROL_ARALIGI_AY: KONTROL_ARALIGI_AY,
    YASAK_ALAN: YASAK_ALAN,
    SART_OLMAYAN_RIZA: SART_OLMAYAN_RIZA,
    ACIL_RIZA: ACIL_RIZA,
    METIN: METIN,
    KARARLAR: KARARLAR,

    tarama: tarama,
    erisimMatrisi: erisimMatrisi,
    yasHesapla: yasHesapla,

    /* Sürüm — kayıt altına alınan rıza/beyanlara yazılır */
    SURUM: "v110"
  };

  try {
    console.log("[hukuk] motor yüklendi — " + KARARLAR.length +
      " karar, ergen eşiği " + YAS.ERGEN_RIZA + ", yetişkin " + YAS.YETISKIN);
  } catch (e) {}
})();
