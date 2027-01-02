/* =====================================================================
   DİŞ HEKİMİ RAMAZAN DAĞ — ERTELENMİŞ MODÜL YÜKLEYİCİ (v101b)
   =====================================================================
   NEDEN VAR
   ---------
   Kullanıcı: "Sayfaya girince 6-7 saniye bekletiyor, hiç bekletmeden
   giriş yapsın."

   ÖLÇÜLEN KÖK NEDEN (yavaş 3G, soğuk cache):
     • index.html'de 38 <script> AYNI ANDA isteniyordu
     • Toplam ~500 KB JS, 400 kbps'de core.js bile 17 saniyede iniyordu
     • Zincirin içinde Firestore/Auth + App Check (reCAPTCHA 358 KB) vardı
     → ölçülen ilk kare: 19,6 saniye

   NE YAPAR
   --------
   index.html'de yalnızca core.js + onbellek-kirici senkron iner.
   core.js ana ekranı çizdikten SONRA bu dosya çağrılır ve kalan
   modülleri SIRAYLA yükler. Ekran zaten göründüğü için bekleme yok.

   ⚠️ NEDEN AYRI DOSYA
   Bu kod önce index.html içine gömülü <script> olarak yazıldı.
   Projenin CSP'si (script-src 'self') satır içi script'i ENGELLEDİ —
   modüller hiç yüklenmedi, site yarım kaldı. Bu yüzden ayrı dosya.
   ===================================================================== */
(function () {
  "use strict";

  /* Etkileşim erken yüklenir; Firebase bağımsız ağ isteği olarak başlatılır. */
  var MODULLER = [
    "js/ekran.js", // Tıklama dinleyicisi dil dosyasını veya Firebase’i beklemez.
    "js/i18n.js",
    "js/domain-yonlendirme.js",
    "js/tembel.js",
    "js/duyuru.js",
    "js/guvenlik.js",
    "js/donusum.js",
    "js/olcum.js",
    "js/olcum-panel.js",
    "js/bilgi.js",
    "js/muhasebe.js",
    "js/stok.js",
    "js/crm.js",
    "js/randevu.js",
    "js/anket.js",
    "js/prim.js",
    "js/hasta-dosya.js",
    "js/hatirlatici.js",      /* v140 — yönetici hatırlatıcıları */
    "js/hasta-birlestir.js",
    "js/tedavi-plani.js",
    "js/mali.js",
    "js/ozet-filtre.js",
    "js/vergi-kunye.js",
    "js/kargo.js",
    "js/hesap.js",
    "js/hukuk.js",           /* v110 — hukuki esikler TEK KAYNAK, aile den once */
    "js/aile.js",
    "js/aile-faz2.js",
    "js/iade.js",
    "js/magaza-ek.js",
    "js/hesap-sil.js",
    "js/medya.js",
    "js/doktorlar.js",
    "js/magaza.js",
    "js/magaza-ai.js",
    "js/recete.js",
    "js/senkron.js",
    "js/portal.js",
    "js/otomasyon.js",
    "js/kvkk.js",
    "js/yedek.js",
    "js/firebase.js",
    "js/erken-cizim.js"
  ];

  var V = "161";          /* cache-bust sürümü */
  var i = 0, basladi = false, biten = 0, hata = 0, tamamlandi = false;

  function sonraki() {
    if (i >= MODULLER.length) {
      tamamlandi = true;
      if (window.__nurdisEksikEkran && typeof state !== "undefined" && state.screen === window.__nurdisEksikEkran && typeof render === "function") {
        try { render(); } catch (e) { console.error("Ekran yüklenemedi:", e); }
      }
      try { window.dispatchEvent(new Event("nurdis-moduller-hazir")); } catch (e) {}
      return;
    }
    var parca = MODULLER[i++].split("|");
    var s = document.createElement("script");
    s.src = parca[0] + "?v=" + V;
    if (parca[1] === "module") s.type = "module";
    s.async = false;
    s.onload = function () {
      biten++;
      // Yalnız açılışta henüz yüklenmemiş ekrana yönlendirilmişse tekrar dene.
      if (window.__nurdisEksikEkran && typeof state !== "undefined" && state.screen === window.__nurdisEksikEkran && typeof render === "function") {
        try { render(); } catch (e) { console.error("Ekran yüklenemedi:", e); }
      }
      sonraki();
    };
    s.onerror = function () { hata++; sonraki(); };
    document.body.appendChild(s);
  }

  window.__nurdisModulleriBaslat = function () {
    if (basladi) return;
    basladi = true;
    // Firebase SDK ağa bağlı gecikebilir; diğer scriptlerin sırasını bloke etmesin.
    var fb = document.createElement("script");
    fb.type = "module"; fb.src = "firebase-init.js?v=" + V;
    document.body.appendChild(fb);
    setTimeout(sonraki, 0);
  };

  /* v102 — SPLASH VARKEN
     Splash ekranı 7 saniye görünüyor. Modülleri hemen yüklersek
     kullanıcı splash'i izlerken arka planda her şey hazır olur —
     splash kapanınca uygulama ANINDA çalışır (bekleme yok).
     Splash yoksa (tekrar gelen ziyaretçi) 900 ms sonra başlar. */
  setTimeout(window.__nurdisModulleriBaslat, 0);

  window.__nurdisModulDurum = function () {
    return { basladi: basladi, istenen: i, biten: biten, toplam: MODULLER.length, hata: hata, tamamlandi: tamamlandi };
  };
})();
