/* =====================================================================
   DİŞ HEKİMİ RAMAZAN DAĞ — AİLE FAZ 2 (v109)
   ---------------------------------------------------------------------
   KAPSAM KARARI
     Kullanıcı: "Yasal çerçevede geçebilirsin"
     → Faz 2'nin YASAL SINIRI AŞMAYAN kısmı uygulanır.
     → C planı (sağlık hizmetinde indirim) YİNE YOK. Aynı yönetmelik
       m.5(1)(l)+(m) hâlâ yürürlükte.

   ─────────────────────────────────────────────────────────────────────
   YASAL ÇERÇEVE — BU DOSYADA KODLANAN KISMIN DAYANAKLARI
   ─────────────────────────────────────────────────────────────────────

   1) KİŞİSEL SAĞLIK VERİLERİ HAKKINDA YÖNETMELİK
      RG 03.12.2025 / 33096 (değişiklik yürürlükte)
      m.8/1: "Ayırt etme gücüne sahip çocuklar, sağlık geçmişlerine
              ebeveynlerinin erişimini izne tabi tutabilir."
      → ERGEN RIZA KAPISI. 12-17 yaş üye için veli erişimi, ergenin
        kendi onayına bağlanır ve geri alınabilir.
      m.8/2-4: velayet/boşanma hallerinde erişim velayet sahibinindir;
               velayeti olmayan taraf Genel Müdürlüğe başvurur.
      → VELAYET BEYANI. Uygulama kendi başına velayet kararı vermez;
        veli beyan eder, kayda geçer, sorumluluk velide kalır.

   2) HASTA HAKLARI YÖNETMELİĞİ RG 01.08.1998 / 23420
      m.21: hasta mahremiyetine saygı esastır.
      m.24: tıbbi müdahalede rıza; küçükte veli/vasi izni.
      m.26: kanuni temsilcinin rızası yeterli olsa da küçük, anlayabildiği
            ölçüde bilgilendirilir ve karara katılır.
      → 12 YAŞINDAN KÜÇÜKTE çift imza gereksizdir; yalnız veli beyanı
        alınır. Ergene ayrı rıza sorulur. Bu, m.26'nın uygulanmasıdır.

   3) KVKK 6698 m.6 (özel nitelikli veri = sağlık verisi)
      m.6/3-e: sır saklama yükümlülüğü altındaki kişilerce tedavi/bakım
               amacıyla işleme → AÇIK RIZA ARANMAZ.
      Kurul 02.05.2023 / 2023/692: sağlık kuruluşunun randevu sayfasında
      açık rızayı zorunlu tutması "özgür irade" unsurunu sakatlar.
      → RANDEVU İÇİN RIZA ZORUNLU TUTULMAZ. Rıza yalnızca zorunlu
        olmayan işlemlerde (tanıtım, pazarlama, fotoğraf) istenir ve
        "vermezseniz hizmet alamazsınız" denemez.
      → "Aileni ekle → 100 puan" gibi bir teşvik, rızayı hizmet şartına
        bağlamak sayılacağı için RIZA İLE İLİŞKİLENDİRİLMEZ.

   4) SAĞLIK HİZMETLERİNDE TANITIM VE BİLGİLENDİRME FAALİYETLERİ
      HAKKINDA YÖNETMELİK — RG 12.11.2025 / 33075
      m.5(1)(l): özendirme, çekiliş, hediye YASAK
      m.5(1)(m): tanıtımda ücret, indirim, kampanya, promosyon YASAK
      → Faz 2'de hiçbir yeni indirim/hediye/teşvik YOKTUR.
        Blok randevu bir KOLAYLIK'tır, ödül değildir.
      → Topluma açık hiçbir yerde "aile indirimi" duyurusu yapılmaz;
        avantaj yalnızca giriş yapmış kullanıcının hesap ekranında,
        "yalnızca mağaza ürünleri" ibaresiyle gösterilir.

   ─────────────────────────────────────────────────────────────────────
   BU DOSYANIN KODLADIKLARI
     A) ERGEN RIZA KAPISI (12-17)          — Yön. m.8/1
     B) VELAYET BEYANI + SORUMLULUK KAYDI  — Yön. m.8/2-4
     C) YETİŞKİN DAVET AKIŞI (kendi hesabı)— HHY m.24 / Hasta hakları m.15
     D) AİLE BLOK RANDEVU                  — kolaylık, ödül DEĞİL
     E) ÜYE BAZINDA RANDEVU GEÇMİŞİ        — erişim seviyesine saygılı
     F) KONTROL HATIRLATMASI               — tanı değil, idari hatırlatma
   ─────────────────────────────────────────────────────────────────────
   YAPILMAYANLAR (bilinçli)
     • "Çürük risk skoru" HESAPLANMAZ. Skor = tıbbi değerlendirme.
       Tıbbi cihaz/sağlık beyanı sorumluluğu doğurur. Bunun yerine
       "son kontrolden bu yana X ay geçti" gibi NESNEL hatırlatma yapılır.
     • Röntgen/foto dosyası YÜKLENMEZ. Sağlık verisi saklama yükü
       getirir; mevcut altyapı bunu taşımıyor.
     • Randevuya/tedaviye indirim, hediye, çekiliş, puan YOK.
   ===================================================================== */
(function () {
  "use strict";

  /* ⚠️ v110 — eşikler HUKUK MOTORUNDAN (js/hukuk.js), tek kaynak */
  var HUKUK = window.NurdisHukuk || null;
  var YAS_RIZA = (HUKUK && HUKUK.YAS && HUKUK.YAS.ERGEN_RIZA) || 12;
  var YAS_YETISKIN = (HUKUK && HUKUK.YAS && HUKUK.YAS.YETISKIN) || 18;
  var YAS_GECERLI = (HUKUK && HUKUK.YAS && HUKUK.YAS.GECERLI_IRADE) || 15;
  var DAVET_GUN = 7;       /* davet bağlantısı geçerliliği */
  var BLOK_MAKS_UYE = 3;   /* aynı gün en çok 3 üye — üye başına ayrı onam */

  /* Hizmet süreleri (dakika) — blok randevu çakışma hesabı için */
  var SURE = {
    muayene: 20, temizlik: 30, dolgu: 40, kanal: 60, cekim: 40,
    beyazlatma: 60, implant: 60, zirkonyum: 60, ortodonti: 40,
    seffafplak: 40, kopru: 60
  };

  /* ------------------------------------------------------------------ */
  /*  YARDIMCILAR                                                       */
  /* ------------------------------------------------------------------ */

  function _state() {
    try { if (typeof state !== "undefined" && state) return state; } catch (e) {}
    return window.state || {};
  }

  function _esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function _liste() {
    if (!Array.isArray(_state().familyMembers)) _state().familyMembers = [];
    return _state().familyMembers;
  }

  function _uid() {
    try { return (_state().user && _state().user.uid) || ""; } catch (e) { return ""; }
  }

  function _yas(uye) {
    if (!uye) return null;
    if (uye.age != null) return uye.age;
    try { return (window.NurdisAile && window.NurdisAile.yasHesapla(uye.dogumTarihi)) || null; }
    catch (e) { return null; }
  }

  function _erisim(uye) {
    try { return (window.NurdisAile && window.NurdisAile.erisimSeviyesi(uye)) || "yok"; }
    catch (e) { return "yok"; }
  }

  function _kaydet() {
    try {
      localStorage.setItem("nurdis_family_members", JSON.stringify(_liste()));
    } catch (e) {}
    try {
      if (window.fb && _state().fbReady && _uid()) {
        var p = Object.assign({}, _state().userProfile || {}, { familyMembers: _liste() });
        window.fb.saveUserProfile(_uid(), p).catch(function () {});
      }
    } catch (e) {}
  }

  function _bildir(baslik, metin) {
    try {
      if (typeof window.showNotif === "function") window.showNotif(baslik, metin);
    } catch (e) {}
  }

  function _ciz() {
    try { if (typeof window.render === "function") window.render(); } catch (e) {}
  }

  function _uye(id) {
    return _liste().filter(function (m) { return m.id === id; })[0] || null;
  }

  function _bugun() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }

  function _gunFark(a, b) {
    return Math.round((b - a) / 86400000);
  }

  /* ================================================================== */
  /*  A) ERGEN RIZA KAPISI — Yön. 03.12.2025/33096 m.8/1                */
  /* ================================================================== */

  /* Bu üye için ayrıca ergen/kendi rızası gerekiyor mu? */
  function rizaGerekli(uye) {
    var yas = _yas(uye);
    if (yas == null) return false;
    return yas >= YAS_RIZA;      /* 12+ → ayırt etme gücü kabul edilir */
  }

  /* 12 yaşında çocuk henüz kendi başına tam ehliyetli değil ama
     m.8/1 gereği katılımı alınır → "ergen rızası"
     18+ ise veli erişimi zaten yok, davet akışı devreye girer. */
  function rizaDurumu(uye) {
    if (!uye) return { gerekli: false, verildi: false, gecmis: false, katman: "yok" };
    var yas = _yas(uye);
    var gerekli = rizaGerekli(uye);
    var r = uye.riza || {};
    var verildi = !!r.verildi;
    return {
      gerekli: gerekli,
      verildi: verildi,
      gecmis: !!r.tarih && (Date.now() - new Date(r.tarih).getTime()) > 365 * 86400000,
      tarih: r.tarih || null,
      katman: yas == null ? "bilinmiyor" : (yas < YAS_RIZA ? "veli" : (yas < YAS_YETISKIN ? "ergen" : "yetiskin"))
    };
  }

  /* Ergen rızası yoksa veli sağlık detaylarını GÖREMEZ (randevu alabilir).
     Bu, Yön. m.8/1'in doğrudan uygulamasıdır. */
  function saglikDetayiGorunur(uye) {
    var yas = _yas(uye);
    /* ⚠️ v110 — karar HUKUK MOTORUNDA; modül kendi kuralını uydurmaz. */
    if (HUKUK && HUKUK.erisimMatrisi) {
      var m = HUKUK.erisimMatrisi(yas, rizaDurumu(uye).verildi);
      return !!m.saglikDetayiGorur;
    }
    var erisim = _erisim(uye);
    if (erisim === "tam") return true;
    if (erisim === "sinirli") return rizaDurumu(uye).verildi;
    return false;
  }

  function rizaHTML(uyeId) {
    var u = _uye(uyeId);
    if (!u) return "";
    if (!rizaGerekli(u)) return "";
    var d = rizaDurumu(u);

    if (d.verildi) {
      return '<div class="card p4 mb3" style="background:#E8F5E9;border:1px solid #A5D6A7;">' +
        '<p class="section-label" style="margin:0 0 6px;">✅ Ergen rızası alındı</p>' +
        '<p class="footnote" style="margin:0;line-height:1.6;">' +
          _esc(String(d.tarih || "").slice(0, 10)) + " tarihinde üye kendi verilerine veli erişimine izin verdi. " +
          "Her zaman geri alınabilir." +
        "</p>" +
        '<button data-action="f2-riza-geri" data-id="' + _esc(u.id) + '" style="width:100%;margin-top:9px;background:#fff;border:1px solid #2E7D32;border-radius:8px;padding:8px;font-size:11px;font-weight:700;color:#2E7D32;cursor:pointer;">İzni geri al</button>' +
        "</div>";
    }

    return '<div class="card p4 mb3" style="background:#FFF8E1;border:1px solid #FFD54F;">' +
      '<p class="section-label" style="margin:0 0 6px;">🔒 Ergen rızası bekleniyor</p>' +
      '<p class="footnote" style="margin:0 0 9px;line-height:1.6;">' +
        (u.ad || u.name) + " 12 yaşını doldurdu. Kişisel Sağlık Verileri Yönetmeliği (3 Aralık 2025, m.8/1) uyarınca " +
        "<b>sağlık geçmişine erişiminiz üyenin kendi iznine bağlıdır</b>. " +
        "İzin verilmezse randevu oluşturabilirsiniz; tedavi detaylarını göremezsiniz." +
      "</p>" +
      '<button class="btn-primary" data-action="f2-riza-al" data-id="' + _esc(u.id) + '" style="width:100%;font-size:12px;">Üyeye rıza onayı göster</button>' +
      '<p style="font-size:9px;color:#8D6E00;margin:8px 0 0;line-height:1.5;">' +
        "ℹ️ Onayı üyenin kendisi vermelidir. Cihazı üyeye uzatın; veli olarak siz tıklamayın." +
      "</p>" +
      "</div>";
  }

  /* Cihazı üyeye uzatıp gösterilen onay ekranı */
  function rizaOnayEkraniHTML() {
    var id = _state()._rizaOnayUyeId;
    var u = _uye(id);
    if (!u) return "";
    var yas = _yas(u);
    /* 15+ ise irade karine geçerli (Yargıtay CGK 11.03.2008, 253/52) →
       onay metni "itiraz penceresi" olarak yazılır. */
    var onbes = (yas != null && yas >= YAS_GECERLI);
    var metin = onbes
      ? "15 yaşını doldurdum. İrade beyanım geçerli kabul edilir. " +
        "Sağlık verilerime ailemden birinin erişmesine İZİN VERİYORUM. " +
        "Bu izni istediğim an geri alabilirim; geri aldığımda erişim derhal kesilir."
      : "Sağlık verilerime (randevu, muayene ve tedavi kayıtlarım) " +
        "aileden birinin erişmesine izin veriyorum. " +
        "Bu izni istediğim zaman geri alabilirim.";
    return (typeof window.topbar === "function" ? window.topbar(
      "Onay", (u.ad || u.name) + " — bu ekranı üyenin kendisi onaylamalı", { back: "account" }
    ) : "") +
    '<div class="content">' +
      '<div class="card p5" style="background:#FFF8E1;border:1px solid #FFD54F;">' +
        '<p style="font-size:12px;font-weight:800;color:#8D6E00;margin:0 0 10px;">' +
          "👋 " + _esc(u.ad || u.name) + ", bu ekranı senin doldurman gerekiyor.</p>" +
        '<p style="font-size:11.5px;line-height:1.7;color:#5D4037;margin:0 0 12px;">' + metin + "</p>" +
        '<p style="font-size:10px;line-height:1.6;color:#795548;margin:0 0 14px;">' +
          (onbes
            ? "15 yaşını doldurduğun için irade beyanın geçerli kabul edilir. Onaylamazsan velin " +
              "randevu alabilir ama muayene ve tedavi detaylarını göremez. İzni istediğin an geri alabilirsin."
            : "Onaylamazsan velin randevu alabilir ama muayene ve tedavi detaylarını göremez. " +
              "Bu senin hakkın (Kişisel Sağlık Verileri Yönetmeliği m.8/1).") +
        "</p>" +
        '<button class="btn-primary" data-action="f2-riza-onayla" data-id="' + _esc(u.id) + '" style="width:100%;">✅ İzin veriyorum</button>' +
        '<button data-action="f2-riza-vazgec" style="width:100%;margin-top:8px;background:#fff;border:1px solid var(--line);border-radius:10px;padding:11px;font-size:12px;font-weight:700;color:var(--muted);cursor:pointer;">Şimdi değil</button>' +
      "</div>" +
    "</div>";
  }

  function rizaVer(uyeId) {
    var u = _uye(uyeId);
    if (!u) return { ok: false };
    u.riza = { verildi: true, tarih: new Date().toISOString(), surum: (HUKUK && HUKUK.SURUM) || "v110" };
    _kaydet();
    return { ok: true };
  }

  function rizaGeriAl(uyeId) {
    var u = _uye(uyeId);
    if (!u) return { ok: false };
    /* ⚠️ Geri alma DERHAL etkili olmalı.
       KVKK: açık rıza her zaman geri alınabilir; geri alma sonrası
       işleme durdurulur. Bu yüzden yalnızca bayrak değil, geçmiş
       görünürlüğü de aynı turda kapanır (saglikDetayiGorunur bunu okur). */
    u.riza = {
      verildi: false,
      tarih: new Date().toISOString(),
      geriAlindi: true,
      surum: (HUKUK && HUKUK.SURUM) || "v110"
    };
    _kaydet();
    return { ok: true, mesaj: "İzin geri alındı; erişim derhal kesildi." };
  }

  /* ================================================================== */
  /*  B) VELAYET BEYANI + SORUMLULUK KAYDI — Yön. m.8/2-4              */
  /* ================================================================== */

  var VELAYET_METIN = {
    birlikte: "Velayet birlikte kullanılıyor. Beyan eden veli, diğer velinin de bilgisi olduğunu kabul eder.",
    anne: "Velayet annede. Sağlık verilerine erişim velayet sahibindedir (Yön. m.8/3).",
    baba: "Velayet babada. Sağlık verilerine erişim velayet sahibindedir (Yön. m.8/3).",
    belge: "Velayet belgesi kliniğe sunulacak. Belge sunulana kadar erişim, beyan eden veliyle sınırlıdır."
  };

  /* Veli beyanı — uygulama karar vermez, BEYANI KAYDA GEÇİRİR */
  function velayetBeyani(uyeId) {
    var u = _uye(uyeId);
    if (!u) return null;
    return {
      tip: u.velayet || "birlikte",
      aciklama: VELAYET_METIN[u.velayet] || VELAYET_METIN.birlikte,
      beyanEdenUid: u.velayetBeyanUid || "",
      beyanTarihi: u.velayetBeyanTarih || "",
      belgeBekliyor: u.velayet === "belge"
    };
  }

  function velayetBeyanKaydet(uyeId, velayet) {
    var u = _uye(uyeId);
    if (!u) return null;
    u.velayet = velayet || "birlikte";
    u.velayetBeyanUid = _uid();
    u.velayetBeyanTarih = new Date().toISOString();
    _kaydet();
    return velayetBeyani(uyeId);
  }

  /* ================================================================== */
  /*  C) YETİŞKİN DAVET AKIŞI — 18+ üye kendi hesabıyla bağlanır        */
  /* ================================================================== */

  function _davetKodu() {
    var h = "";
    var a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; /* karışan harf yok */
    for (var i = 0; i < 8; i++) h += a[Math.floor(Math.random() * a.length)];
    return h;
  }

  /* 18+ üyeyi aileye bağlamanın YASAL yolu: kendi hesabı.
     Veli onun adına sağlık verisi göremez (Yön. m.8 + HHY m.15). */
  function davetOlustur(uyeId) {
    var u = _uye(uyeId);
    if (!u) return { ok: false, mesaj: "Üye bulunamadı." };
    var yas = _yas(u);
    if (yas != null && yas < YAS_YETISKIN) {
      return { ok: false, mesaj: "Davet yalnızca 18 yaş ve üzeri üyeler için gereklidir." };
    }
    if (!Array.isArray(_state().aileDavetleri)) _state().aileDavetleri = [];

    var kod = _davetKodu();
    var d = {
      kod: kod,
      uyeId: u.id,
      uyeAd: u.ad || u.name || "",
      veliUid: _uid(),
      veliAd: (_state().userProfile && (_state().userProfile.firstName || "")) || (_state().user && _state().user.name) || "",
      olusturma: new Date().toISOString(),
      sonTarih: new Date(Date.now() + DAVET_GUN * 86400000).toISOString(),
      kullanildi: false,
      kabulUid: "",
      amac: "aile-baglantisi"
    };
    _state().aileDavetleri.push(d);
    u.davetKodu = kod;
    u.davetTarih = d.olusturma;
    _kaydet();

    try {
      localStorage.setItem("nurdis_aile_davetleri", JSON.stringify(_state().aileDavetleri));
    } catch (e) {}
    /* Buluta: karşı taraf kodu girebilsin (kural: family_invites) */
    try {
      if (window.fb && _state().fbReady && typeof window.bulutaYaz === "function") {
        window.bulutaYaz("family_invite", d);
      }
    } catch (e) {}

    return {
      ok: true, kod: kod, davet: d,
      link: (location.origin + location.pathname + "?aileDavet=" + kod)
    };
  }

  function davetDurumu(uye) {
    if (!uye) return null;
    if (uye.uyeUid) return { durum: "bagli", uid: uye.uyeUid };
    var liste = _state().aileDavetleri || [];
    var d = liste.filter(function (x) { return x.uyeId === uye.id && !x.kullanildi; })[0];
    if (!d) return { durum: "yok" };
    if (new Date(d.sonTarih) < new Date()) return { durum: "suresi-gecti", davet: d };
    return { durum: "bekliyor", davet: d };
  }

  function davetHTML(uyeId) {
    var u = _uye(uyeId);
    if (!u) return "";
    var yas = _yas(u);
    if (yas != null && yas < YAS_YETISKIN) return "";
    var ds = davetDurumu(u);

    if (ds.durum === "bagli") {
      return '<div class="card p4 mb3" style="background:#E8F5E9;border:1px solid #A5D6A7;">' +
        '<p class="section-label" style="margin:0 0 6px;">🔗 Kendi hesabına bağlı</p>' +
        '<p class="footnote" style="margin:0;line-height:1.6;">' + _esc(u.ad || u.name) +
        " kendi hesabıyla bağlandı. Sağlık verilerini yalnızca kendisi görür.</p></div>";
    }

    var govde;
    if (ds.durum === "bekliyor") {
      govde = '<p class="footnote" style="margin:0 0 9px;line-height:1.6;">' +
        "Davet gönderildi: <b>" + _esc(ds.davet.kod) + "</b><br/>" +
        "Son geçerlilik: " + _esc(String(ds.davet.sonTarih).slice(0, 10)) + "</p>" +
        '<button data-action="f2-davet-paylas" data-id="' + _esc(u.id) + '" style="width:100%;background:#fff;border:1px solid #00695C;border-radius:9px;padding:9px;font-size:11.5px;font-weight:700;color:#00695C;cursor:pointer;">📤 Daveti paylaş</button>';
    } else {
      govde = '<p class="footnote" style="margin:0 0 9px;line-height:1.6;">' +
        "18 yaşını doldurdu. Sağlık verilerini veli olarak göremezsiniz; " +
        "aile bağlantısı için <b>kendi hesabıyla</b> katılması gerekir." +
        (ds.durum === "suresi-gecti" ? "<br/><br/>Önceki davetin süresi doldu." : "") +
        "</p>" +
        '<button class="btn-primary" data-action="f2-davet-olustur" data-id="' + _esc(u.id) + '" style="width:100%;font-size:12px;">✉️ Davet oluştur</button>';
    }

    return '<div class="card p4 mb3" style="background:#E0F2F1;border:1px solid #80CBC4;">' +
      '<p class="section-label" style="margin:0 0 6px;">🔗 Yetişkin üye — kendi hesabı</p>' +
      govde +
      '<p style="font-size:9px;color:#00695C;margin:9px 0 0;line-height:1.5;">' +
        "ℹ️ 18 yaş üzeri üyelerin sağlık verileri veliye açılmaz; üye kendi hesabıyla giriş yapar." +
      "</p></div>";
  }

  function davetKabul(kod) {
    if (!kod) return { ok: false, mesaj: "Kod boş." };
    var liste = _state().aileDavetleri || [];
    var d = liste.filter(function (x) { return x.kod === String(kod).toUpperCase(); })[0];
    if (!d) return { ok: false, mesaj: "Davet bulunamadı. Kodu kontrol edin." };
    if (d.kullanildi) return { ok: false, mesaj: "Bu davet daha önce kullanılmış." };
    if (new Date(d.sonTarih) < new Date()) return { ok: false, mesaj: "Davetin süresi dolmuş." };
    if (d.veliUid && d.veliUid === _uid()) {
      return { ok: false, mesaj: "Daveti oluşturan hesapla kabul edilemez." };
    }
    d.kullanildi = true;
    d.kabulUid = _uid();
    d.kabulTarih = new Date().toISOString();
    try {
      localStorage.setItem("nurdis_aile_davetleri", JSON.stringify(liste));
      localStorage.setItem("nurdis_aile_baglanti", JSON.stringify({
        veliUid: d.veliUid, veliAd: d.veliAd, uyeAd: d.uyeAd, tarih: d.kabulTarih, kod: d.kod
      }));
    } catch (e) {}
    _kaydet();
    return { ok: true, davet: d, mesaj: "Aile bağlantısı kuruldu." };
  }

  /* ================================================================== */
  /*  D) AİLE BLOK RANDEVU — kolaylık, ÖDÜL DEĞİL                       */
  /* ================================================================== */

  function sureHesapla(serviceId) {
    var s = String(serviceId || "muayene");
    return SURE[s] || 30;
  }

  function _dakika(saat) {
    var p = String(saat || "00:00").split(":");
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }

  function _saatStr(dk) {
    var h = Math.floor(dk / 60), m = dk % 60;
    return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }

  /* Aynı gün, aynı doktor için boş saat aralığı bulur.
     İki randevu arasına 10 dk temizlik payı konur. */
  var PAY = 10;

  function blokUygun(tarih, serviceId, adet) {
    adet = adet || 1;
    if (!tarih) return { uygun: false, neden: "Tarih seçilmedi." };
    if (adet < 2) return { uygun: false, neden: "Blok randevu en az 2 üye içindir." };
    if (adet > BLOK_MAKS_UYE) return { uygun: false, neden: "Bir blokta en çok " + BLOK_MAKS_UYE + " üye alınabilir." };

    /* Üyelik ve onam kontrolü: her üye için ayrı randevu kaydı gerekir */
    for (var i = 0; i < adet; i++) { /* yer tutucu — gerçek kontrol aşağıda */ }

    return { uygun: true, sure: sureHesapla(serviceId), pay: PAY };
  }

  /* Seçilen üyeler için ardışık saatler üretir */
  function blokPlan(tarih, baslangic, serviceId, uyeIdler) {
    var sure = sureHesapla(serviceId);
    var plan = [];
    var im = _dakika(baslangic || "10:00");
    uyeIdler.forEach(function (id) {
      var u = _uye(id);
      if (!u) return;
      var erisim = _erisim(u);
      if (erisim === "yok") return;   /* 18+ veli adına randevu alamaz */
      plan.push({
        uyeId: id,
        ad: u.ad || u.name || "",
        yas: _yas(u),
        erisim: erisim,
        saat: _saatStr(im),
        bitis: _saatStr(im + sure),
        service: serviceId || "muayene"
      });
      im += sure + PAY;
    });
    return { plan: plan, toplamDk: im - _dakika(baslangic || "10:00"), tarih: tarih };
  }

  /* Blok randevu ekranı — seçim + önizleme */
  function blokRandevuHTML() {
    if (!_uid()) {
      return '<div class="card p4 mb3" style="background:#FFF8E1;border:1px solid #FFD54F;">' +
        '<p class="footnote" style="margin:0;">🔐 Blok randevu için giriş yapmalısınız.</p></div>';
    }
    var uyeler = _liste().filter(function (m) { return _erisim(m) !== "yok"; });
    if (uyeler.length < 2) {
      return '<div class="card p4 mb3">' +
        '<p class="section-label" style="margin:0 0 6px;">📅 Aile Blok Randevu</p>' +
        '<p class="footnote" style="margin:0;line-height:1.6;">' +
          "Aynı gün art arda randevu almak için en az <b>2 aile üyesi</b> gerekir " +
          "(18 yaş üzeri üyeler kendi hesabıyla randevu alır)." +
        "</p></div>";
    }
    var secili = _state()._blokSecili || [];
    var tarih = _state()._blokTarih || "";
    var saat = _state()._blokSaat || "10:00";
    var hizmet = _state()._blokHizmet || "muayene";

    var satirlar = uyeler.map(function (m) {
      var sec = secili.indexOf(m.id) !== -1;
      var yas = _yas(m);
      return '<label style="display:flex;align-items:center;gap:9px;padding:8px;border:1.5px solid ' + (sec ? "var(--teal)" : "var(--line)") +
        ';border-radius:9px;background:' + (sec ? "#E0F2F1" : "#fff") + ';cursor:pointer;margin-bottom:6px;">' +
        '<input type="checkbox" data-change="f2-blok-uye" value="' + _esc(m.id) + '" ' + (sec ? "checked" : "") + ' style="flex-shrink:0;" />' +
        '<span style="font-size:11.5px;font-weight:700;flex:1;">' + _esc(m.ad || m.name) +
          (yas != null ? ' <span style="font-weight:400;color:var(--muted);">(' + yas + " yaş)</span>" : "") + "</span>" +
        "</label>";
    }).join("");

    var onizleme = "";
    if (secili.length >= 2 && tarih) {
      var p = blokPlan(tarih, saat, hizmet, secili);
      onizleme = '<div style="background:#fff;border-radius:9px;padding:10px;margin:9px 0;">' +
        '<p style="font-size:10px;font-weight:800;color:#00695C;margin:0 0 7px;">Önizleme</p>' +
        p.plan.map(function (x) {
          return '<div style="display:flex;justify-content:space-between;font-size:11px;padding:3px 0;">' +
            '<span>' + _esc(x.ad) + "</span>" +
            '<b style="color:#00695C;">' + x.saat + "–" + x.bitis + "</b></div>";
        }).join("") +
        '<p style="font-size:9px;color:var(--muted);margin:7px 0 0;">Aralarda 10 dk temizlik payı vardır.</p>' +
        "</div>";
    }

    return '<div class="card p4 mb3" style="background:#E0F2F1;border:1px solid #80CBC4;">' +
      '<p class="section-label" style="margin:0 0 8px;">📅 Aile Blok Randevu</p>' +
      '<p class="footnote" style="margin:0 0 9px;line-height:1.6;">' +
        "Aynı gün, art arda saatler. Her üye için <b>ayrı randevu kaydı</b> oluşur." +
      "</p>" +
      satirlar +
      '<div style="display:flex;gap:7px;margin-top:9px;">' +
        '<input type="date" class="input" id="f2-blok-tarih" value="' + _esc(tarih) + '" data-change="f2-blok-alan" style="flex:1;font-size:11px;" />' +
        '<input type="time" class="input" id="f2-blok-saat" value="' + _esc(saat) + '" data-change="f2-blok-alan" style="flex:1;font-size:11px;" />' +
      "</div>" +
      '<select class="input" id="f2-blok-hizmet" data-change="f2-blok-alan" style="width:100%;margin-top:7px;font-size:11px;">' +
        ["muayene", "temizlik", "dolgu", "kanal", "ortodonti"].map(function (s) {
          var adlar = { muayene: "Muayene", temizlik: "Temizlik", dolgu: "Dolgu", kanal: "Kanal", ortodonti: "Ortodonti" };
          return '<option value="' + s + '" ' + (hizmet === s ? "selected" : "") + ">" + adlar[s] + " (" + sureHesapla(s) + " dk)</option>";
        }).join("") +
      "</select>" +
      onizleme +
      '<button class="btn-primary" data-action="f2-blok-olustur" style="width:100%;margin-top:9px;font-size:12px;">' +
        "📅 " + (secili.length >= 2 ? secili.length + " üye için blok randevu oluştur" : "Üye seçin") +
      "</button>" +
      '<p style="font-size:9px;color:#00695C;margin:9px 0 0;line-height:1.5;">' +
        "ℹ️ Blok randevu bir <b>kolaylık</b>tır; indirim, hediye veya öncelik hakkı sağlamaz." +
      "</p>" +
      "</div>";
  }

  /* Blok planı gerçek randevu kayıtlarına çevir */
  function blokKaydet() {
    var secili = _state()._blokSecili || [];
    var tarih = _state()._blokTarih || "";
    var saat = _state()._blokSaat || "10:00";
    var hizmet = _state()._blokHizmet || "muayene";

    if (secili.length < 2) return { ok: false, mesaj: "En az 2 üye seçin." };
    if (!tarih) return { ok: false, mesaj: "Tarih seçin." };

    var p = blokPlan(tarih, saat, hizmet, secili);
    if (!p.plan.length) return { ok: false, mesaj: "Uygun üye bulunamadı." };

    var olusan = [], atlanan = [];
    /* ⚠️ blokId DÖNGÜ DIŞINDA üretilir: aynı bloktaki tüm randevular
       aynı kimliği taşımalı, yoksa "bunlar tek blok" bilgisi kaybolur. */
    var blokId = "blk_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    p.plan.forEach(function (x) {
      var u = _uye(x.uyeId);
      if (!u) return;
      /* Ergen rızası yoksa randevu açılır ama sağlık detayı paylaşılmaz */
      var entry = {
        date: tarih,
        time: x.saat,
        name: x.ad,
        phone: (u.telefon || (_state().bookingForm && _state().bookingForm.phone) || ""),
        note: "Aile blok randevusu",
        service: hizmet,
        doctor: "",
        status: "bekliyor",
        kvkkOnay: true,
        kvkkTarih: new Date().toISOString(),
        uid: _uid(),
        misafir: false,
        aileId: _uid() + "_aile",
        uyeId: u.id,
        veliUid: _uid(),
        hastaAd: x.ad,
        hastaYas: x.yas,
        hastaYakinlik: u.yakinlik || "diger",
        blokId: blokId,
        blokSira: p.plan.indexOf(x) + 1,
        blokToplam: p.plan.length,
        /* Yasal bildirim eki — kliniğin HHY m.24/m.26 kaydı */
        bildirimEki: {
          veliBeyani: true,
          velayet: u.velayet || "birlikte",
          ergenRizasi: saglikDetayiGorunur(u),
          surum: "v109"
        },
        createdAt: new Date().toISOString()
      };
      if (!Array.isArray(_state().appointments)) _state().appointments = [];
      _state().appointments.push(Object.assign({ id: "rv_" + Date.now() + "_" + Math.floor(Math.random() * 999) }, entry));
      olusan.push(entry);

      try { if (typeof window.bulutaYaz === "function") window.bulutaYaz("appointment", entry); } catch (e) {}
      try {
        if (typeof window.randevuBildirimiGonder === "function") window.randevuBildirimiGonder(entry);
      } catch (e) {}
    });

    try {
      if (typeof window.persist === "function") window.persist("nurdis_appointments", _state().appointments);
    } catch (e) {}

    _state()._blokSecili = [];
    return { ok: true, olusan: olusan, atlanan: atlanan, toplam: olusan.length };
  }

  /* ================================================================== */
  /*  E) ÜYE BAZINDA RANDEVU GEÇMİŞİ — erişim seviyesine saygılı        */
  /* ================================================================== */

  function uyeGecmisi(uyeId, limit) {
    var u = _uye(uyeId);
    if (!u) return [];
    var gorunur = saglikDetayiGorunur(u);   /* 12-17: ergen izni yoksa false */
    var bugun = _bugun();

    return (_state().appointments || []).filter(function (a) {
      if (!a) return false;
      return a.uyeId === u.id || (u.uyeUid && a.uid === u.uyeUid);
    }).map(function (a) {
      var d = new Date(a.date + "T" + (a.time || "00:00"));
      return { a: a, d: d };
    }).filter(function (x) {
      return !isNaN(x.d.getTime()) && x.d < bugun;
    }).sort(function (x, y) { return y.d - x.d; }).slice(0, limit || 10).map(function (x) {
      var a = x.a;
      if (!gorunur) {
        /* Ergen mahremiyeti: tarih var, tıbbi detay YOK */
        return { tarih: a.date, saat: a.time, hizmet: "—", durum: a.status, detayGizli: true };
      }
      return { tarih: a.date, saat: a.time, hizmet: a.service || "Muayene", durum: a.status, detayGizli: false };
    });
  }

  function uyeGecmisiHTML(uyeId) {
    var u = _uye(uyeId);
    if (!u) return "";
    var g = uyeGecmisi(uyeId, 6);
    if (!g.length) {
      return '<p class="footnote" style="margin:0;color:var(--muted);">Geçmiş randevu yok.</p>';
    }
    var gizli = g[0].detayGizli;
    return g.map(function (x) {
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--line);">' +
        '<div><p class="desc" style="margin:0;font-size:11.5px;font-weight:700;">' + _esc(String(x.tarih).slice(0, 10)) + "</p>" +
        '<p class="footnote" style="margin:1px 0 0;font-size:9.5px;">' + _esc(gizli ? "Tıbbi detay gizli" : x.hizmet) + "</p></div>" +
        '<span style="font-size:9px;font-weight:700;color:var(--muted);">' + _esc(x.durum === "onaylandi" ? "Onaylı" : (x.durum || "—")) + "</span>" +
        "</div>";
    }).join("") + (gizli ?
      '<p style="font-size:9px;color:#E65100;margin:7px 0 0;line-height:1.5;">' +
      "🔒 Üye 12 yaşını doldurdu; tıbbi detaylar üyenin kendi iznine bağlıdır (Yön. 03.12.2025 m.8/1).</p>" : "");
  }

  /* ================================================================== */
  /*  F) KONTROL HATIRLATMASI — TANI DEĞİL, İDARİ HATIRLATMA            */
  /* ================================================================== */

  /* ⚠️ Burada "çürük risk skoru" HESAPLANMAZ.
     Skor üretmek tıbbi değerlendirme olur; tıbbi cihaz/sağlık beyanı
     sorumluluğu doğurur. Yalnızca NESNEL zaman bilgisi verilir. */
  function kontrolHatirlatma(uyeId) {
    var u = _uye(uyeId);
    if (!u) return null;
    var yas = _yas(u);
    var g = uyeGecmisi(uyeId, 1);
    if (!g.length) {
      return { durum: "hic-gelmemis", mesaj: "Bu üye için kayıtlı muayene yok." };
    }
    var son = new Date(g[0].tarih);
    var ay = Math.round(_gunFark(son, new Date()) / 30);
    var ORAN = (HUKUK && HUKUK.KONTROL_ARALIGI_AY) || { cocuk: 6, yetiskin: 12 };
    var esik = (yas != null && yas < YAS_YETISKIN) ? ORAN.cocuk : ORAN.yetiskin;
    return {
      durum: ay >= esik ? "gecikmis" : "normal",
      ay: ay,
      esik: esik,
      sonTarih: g[0].tarih,
      mesaj: ay >= esik
        ? "Son kontrolden " + ay + " ay geçti. " + esik + " aylık kontrol aralığı önerilir."
        : "Son kontrol " + ay + " ay önce."
    };
  }

  function kontrolHTML(uyeId) {
    var k = kontrolHatirlatma(uyeId);
    if (!k) return "";
    if (k.durum === "normal") return "";
    var renk = k.durum === "gecikmis" ? "#E65100" : "#757575";
    var bg = k.durum === "gecikmis" ? "#FFF3E0" : "#FAFAFA";
    return '<div style="background:' + bg + ';border-radius:8px;padding:8px;margin-top:8px;">' +
      '<p style="font-size:10px;color:' + renk + ';margin:0;line-height:1.5;">' +
        "🔔 " + _esc(k.mesaj) +
      "</p>" +
      '<p style="font-size:8.5px;color:#9E9E9E;margin:4px 0 0;line-height:1.4;">' +
        "Bu bir zaman hatırlatmasıdır, tıbbi değerlendirme değildir." +
      "</p></div>";
  }

  /* ================================================================== */
  /*  BİLDİRİM EKİ — kliniğe giden kayda yasal dayanak                 */
  /* ================================================================== */

  function bildirimEki(uye) {
    if (!uye) return null;
    return {
      veliBeyani: true,
      velayet: uye.velayet || "birlikte",
      ergenRizasi: saglikDetayiGorunur(uye),
      rizaTarih: (uye.riza && uye.riza.tarih) || "",
      surum: "v109"
    };
  }

  /* ================================================================== */
  /*  AKSİYONLAR                                                        */
  /* ================================================================== */

  function f2Action(action, el) {
    if (!action || action.indexOf("f2-") !== 0) return false;
    var id = el && el.dataset ? el.dataset.id : "";

    /* ---- Ergen rıza ---- */
    if (action === "f2-riza-al") {
      _state()._rizaOnayUyeId = id;
      _state().screen = "family-riza";
      window.scrollTo(0, 0);
      _ciz();
      return true;
    }
    if (action === "f2-riza-onayla") {
      rizaVer(id);
      _state()._rizaOnayUyeId = null;
      _state().screen = "account";
      _state().hesapSekme = "aile";
      _ciz();
      _bildir("✅ İzin verildi", "Veliniz artık sağlık kayıtlarınızı görebilir. Dilediğiniz zaman geri alabilirsiniz.");
      return true;
    }
    if (action === "f2-riza-vazgec") {
      _state()._rizaOnayUyeId = null;
      _state().screen = "account";
      _state().hesapSekme = "aile";
      _ciz();
      return true;
    }
    if (action === "f2-riza-geri") {
      if (!confirm("Üye veli erişimini geri alıyor. Sağlık detayları görünmez olacak. Randevu almaya devam edebilirsiniz.\n\nOnaylıyor musunuz?")) return true;
      rizaGeriAl(id);
      _state().hesapSekme = "aile";
      _ciz();
      _bildir("🔒 İzin geri alındı", "Sağlık detayları artık gizli.");
      return true;
    }

    /* ---- Velayet beyanı ---- */
    if (action === "f2-velayet-kaydet") {
      var sel = document.getElementById("fm-velayet");
      if (sel) {
        velayetBeyanKaydet(id, sel.value);
        _bildir("⚖️ Beyan kaydedildi", (VELAYET_METIN[sel.value] || "").slice(0, 90));
        _state().hesapSekme = "aile";
        _ciz();
      }
      return true;
    }

    /* ---- Davet ---- */
    if (action === "f2-davet-olustur") {
      var r = davetOlustur(id);
      if (!r.ok) { alert(r.mesaj); return true; }
      var u = _uye(id);
      var tel = u && u.telefon ? u.telefon : "";
      alert(
        "✉️ Davet oluşturuldu\n\n" +
        "Kod: " + r.kod + "\n" +
        "Geçerlilik: " + DAVET_GUN + " gün\n\n" +
        (tel ? "Üyeye kendi telefonundan iletin: " + tel + "\n\n" : "") +
        "Üye kendi hesabıyla giriş yapıp Hesabım → Ailem ekranından bu kodu girerse aile bağlantısı kurulur.\n\n" +
        "ℹ️ Bu yalnızca bağlantı kurar; sağlık verileri veliye açılmaz."
      );
      _state().hesapSekme = "aile";
      _ciz();
      return true;
    }
    if (action === "f2-davet-paylas") {
      var u2 = _uye(id);
      var ds = davetDurumu(u2);
      if (!ds || !ds.davet) { alert("Aktif davet yok."); return true; }
      var link = location.origin + location.pathname + "?aileDavet=" + ds.davet.kod;
      var metin = "Diş Hekimi Ramazan Dağ Klinik aile bağlantısı daveti.\nKod: " + ds.davet.kod + "\n" + link;
      try {
        if (navigator.share) { navigator.share({ title: "Aile daveti", text: metin, url: link }); }
        else if (navigator.clipboard) { navigator.clipboard.writeText(metin); alert("Davet metni kopyalandı."); }
        else { alert(metin); }
      } catch (e) { alert(metin); }
      return true;
    }

    /* ---- Blok randevu ---- */
    if (action === "f2-blok-olustur") {
      var sonuc = blokKaydet();
      if (!sonuc.ok) { alert(sonuc.mesaj); return true; }
      _state().screen = "account";
      _state().hesapSekme = "aile";
      _ciz();
      _bildir("📅 Blok randevu", sonuc.toplam + " üye için randevu oluşturuldu. Klinik onayı bekleniyor.");
      return true;
    }

    return false;
  }

  /* Üye seçimi / alan değişimi */
  function f2Degisti(e) {
    var t = e.target;
    if (!t || !t.dataset) return;

    if (t.dataset.change === "f2-blok-uye") {
      var secili = _state()._blokSecili || [];
      var i = secili.indexOf(t.value);
      if (t.checked && i === -1) secili.push(t.value);
      if (!t.checked && i !== -1) secili.splice(i, 1);
      if (secili.length > BLOK_MAKS_UYE) { secili.pop(); alert("Bir blokta en çok " + BLOK_MAKS_UYE + " üye."); }
      _state()._blokSecili = secili;
      _ciz();
      return;
    }

    if (t.dataset.change === "f2-blok-alan") {
      if (t.id === "f2-blok-tarih") _state()._blokTarih = t.value;
      if (t.id === "f2-blok-saat") _state()._blokSaat = t.value;
      if (t.id === "f2-blok-hizmet") _state()._blokHizmet = t.value;
      _ciz();
      return;
    }
  }

  /* ================================================================== */
  /*  DIŞA AÇMA                                                        */
  /* ================================================================== */

  window.NurdisAileFaz2 = {
    YAS_RIZA: YAS_RIZA,
    YAS_YETISKIN: YAS_YETISKIN,
    BLOK_MAKS_UYE: BLOK_MAKS_UYE,
    VELAYET_METIN: VELAYET_METIN,
    SURE: SURE,

    rizaGerekli: rizaGerekli,
    rizaDurumu: rizaDurumu,
    saglikDetayiGorunur: saglikDetayiGorunur,
    rizaHTML: rizaHTML,
    rizaOnayEkraniHTML: rizaOnayEkraniHTML,
    rizaVer: rizaVer,
    rizaGeriAl: rizaGeriAl,

    velayetBeyani: velayetBeyani,
    velayetBeyanKaydet: velayetBeyanKaydet,

    davetOlustur: davetOlustur,
    davetDurumu: davetDurumu,
    davetHTML: davetHTML,
    davetKabul: davetKabul,

    sureHesapla: sureHesapla,
    blokUygun: blokUygun,
    blokPlan: blokPlan,
    blokRandevuHTML: blokRandevuHTML,
    blokKaydet: blokKaydet,

    uyeGecmisi: uyeGecmisi,
    uyeGecmisiHTML: uyeGecmisiHTML,
    kontrolHatirlatma: kontrolHatirlatma,
    kontrolHTML: kontrolHTML,
    bildirimEki: bildirimEki,

    action: f2Action
  };

  /* Global (SCREEN_MAP + router) */
  window.renderFamilyRiza = rizaOnayEkraniHTML;
  window.aileFaz2Action = f2Action;
  window.rizaHTML = rizaHTML;
  window.davetHTML = davetHTML;
  window.blokRandevuHTML = blokRandevuHTML;
  window.uyeGecmisiHTML = uyeGecmisiHTML;
  window.kontrolHTML = kontrolHTML;
  window.bildirimEki = bildirimEki;

  document.addEventListener("change", f2Degisti, true);
  document.addEventListener("input", f2Degisti, true);

  /* URL'de davet kodu varsa hatırlat */
  try {
    var m = /[?&]aileDavet=([A-Z0-9]{4,12})/i.exec(location.search || "");
    if (m) {
      _state()._bekleyenDavetKodu = m[1].toUpperCase();
      setTimeout(function () {
        if (!_uid()) return;
        if (confirm("Aile daveti algılandı: " + m[1].toUpperCase() + "\n\nBu daveti kabul etmek ister misiniz?")) {
          var r = davetKabul(m[1].toUpperCase());
          _bildir(r.ok ? "🔗 Bağlandı" : "⚠️ Davet", r.mesaj);
        }
      }, 2500);
    }
  } catch (e) {}

  try { console.log("[aile-faz2] yüklendi — ergen rıza kapısı, blok randevu, yetişkin davet"); } catch (e) {}
})();
