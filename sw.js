/* Sürüm numarasını HER değişiklikte artır — eski önbellek otomatik silinir. */
const CACHE_VERSION = "v161";
const CACHE_NAME = "nurdis-" + CACHE_VERSION;
const ASSETS = [
  "./index.html", "./manifest.json?v=160", "./gizlilik.html",
  // Sayfanın ve yükleyicinin kullandığı sürümlü URL'ler birebir eşleşmeli.
  "./js/core.js?v=160", "./js/ekran.js?v=160", "./js/i18n.js?v=139", "./js/modul-yukleyici.js?v=160",
  "./js/splash.js?v=102", "./js/onbellek-kirici.js?v=73",
  "./urunler/c1.webp", "./urunler/c2.webp", "./urunler/y1.webp", "./urunler/y2.webp", "./urunler/y3.webp",
  "./urunler/y4.webp", "./urunler/y5.webp", "./urunler/y6.webp", "./urunler/y7.webp", "./urunler/y8.webp", "./icon-192.png?v=160", "./icon-512.png?v=160", "./icon-maskable-192.png?v=160", "./icon-maskable-512.png?v=160",
  "./assets/hasta-simge/kisi.webp", "./assets/hasta-simge/kimlik.webp", "./assets/hasta-simge/tarih.webp",
  "./assets/hasta-simge/cinsiyet.webp", "./assets/hasta-simge/meslek.webp", "./assets/hasta-simge/telefon.webp",
  "./assets/hasta-simge/eposta.webp", "./assets/hasta-simge/fotograf.webp", "./assets/hasta-simge/kaydet.webp", "./assets/hasta-simge/dis.webp",
  "./assets/cene136/front.webp", "./assets/cene136/molar.webp",
  /* v140: kuronsuz implant (vida) görselleri + hatırlatıcı */
  "./assets/cene140/implant.webp", "./assets/cene140/implant_molar.webp", "./assets/cene140/implant_dayanak.webp", "./assets/cene140/implant_dayanak_molar.webp",
  "./assets/hatirlatici/saat.webp", "./js/hatirlatici.js",
  /* v148: randevu ekranı */
  "./assets/randevu/takvim-3d.webp", "./assets/randevu/onay-3d.webp",
  "./assets/cene133/incisor.webp", "./assets/cene133/canine.webp", "./assets/cene133/molar.webp", "./assets/cene133/implant.webp", "./assets/cene133/implant_molar.webp", "./assets/cene133/kanal.webp", "./assets/cene133/metal.webp",
  "./assets/cene132/kanal.webp", "./assets/cene132/kaplama.webp",
  "./assets/cene131/incisor.webp", "./assets/cene131/canine.webp", "./assets/cene131/premolar.webp", "./assets/cene131/molar.webp", "./assets/cene131/implant.webp", "./assets/cene131/implant_molar.webp", "./assets/cene131/kaplama.webp", "./assets/cene131/dolgu.webp", "./assets/cene131/kanal.webp",
  "./assets/cene130/diseti.webp", "./assets/cene130/incisor.webp", "./assets/cene130/canine.webp", "./assets/cene130/premolar.webp", "./assets/cene130/molar.webp",
  "./assets/cene/temsili-cene.webp",
  "./assets/dis-gercekci/kesici.webp", "./assets/dis-gercekci/kopek.webp", "./assets/dis-gercekci/kucuk-azi.webp", "./assets/dis-gercekci/azi.webp",
  "./icon-portal.webp",
  "./icon-kvkk.webp",
  "./icon-kampanya.webp",
  "./icon-kargo.webp",

  "./js/core.js", "./js/vergi-kunye.js", "./js/ozet-filtre.js", "./js/olcum-panel.js", "./js/i18n.js", "./js/duyuru.js", "./js/guvenlik.js", "./js/donusum.js", "./js/splash.js", "./js/modul-yukleyici.js", "./splash-1-space.jpg", "./splash-2-continents.jpg", "./splash-3-turkey.jpg", "./splash-4-mardin.jpg", "./splash-5-toki.jpg", "./splash-6-clinic.jpg?v=160", "./js/tembel.js", "./js/stok.js", "./js/crm.js", "./js/randevu.js",
  "./js/hasta-dosya.js", "./js/hasta-birlestir.js", "./js/tedavi-plani.js",
  "./js/ekran.js", "./js/kargo.js", "./js/hesap.js", "./js/hukuk.js", "./js/aile.js", "./js/aile-faz2.js", "./js/iade.js", "./js/magaza-ek.js", "./js/hesap-sil.js", "./js/medya.js", "./js/doktorlar.js", "./js/magaza.js", "./js/magaza-ai.js", "./js/recete.js", "./js/senkron.js", "./js/portal.js", "./js/firebase.js",
  "./doctor-photo.webp", "./clinic-hero.webp?v=160", "./whitening-before-after.webp",
  "./treatment-process.webp", "./info-toothache.webp",
  /* v97: GERÇEK klinik fotoğrafları (kullanıcının kendi çekimleri) */
  "./foto/once-sonra-1.webp", "./foto/klinik-ekip.webp", "./foto/klinik-tedavi.webp",
  /* v141: ana sayfa vitrini (3D simgeler + hekimin küçük fotoğrafı) */
  "./js/vitrin.js", "./vitrin/logo-dis.webp", "./vitrin/dis-3d.webp", "./vitrin/hijyen.webp", "./vitrin/saat.webp",
  "./vitrin/acil.webp", "./vitrin/yildiz.webp", "./vitrin/hekim.webp",
  "./foto/surec-kanal.webp", "./foto/surec-kamera.webp",
  /* v98: TEMSİLİ görseller (kliniğe ait değil, etiketli) */
  "./foto/beyazlatma-once-sonra.webp", "./foto/temizlik-once-sonra.webp", "./foto/temsili-implant.webp",
  /* v99: köprü + implant GERÇEK önce→sonra (aynı hasta) */
  "./foto/kopru-implant-once-sonra.webp",
  /* v100: konum QR kodu (koordinat gömülü) */
  "./qr-konum-stil.png", "./qr-konum.png",
  "./screenshot-1-home.png?v=160", "./screenshot-2-services.png?v=160", "./screenshot-3-booking.png?v=160"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .catch((err) => console.error("Önbellekleme hatası:", err))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => {
        // Tüm açık sekmelere "yeni sürüm yüklendi" mesajı gönder.
        return self.clients.matchAll({ type: "window" }).then((clients) => {
          clients.forEach((client) => client.postMessage({ type: "NURDIS_UPDATED", version: CACHE_VERSION }));
        });
      })
  );
});

/* ÖNEMLİ: index.html ve app.js için ÖNCE AĞ, olmazsa önbellek (network-first).
   Önceki sürümde önbellek önce kontrol ediliyordu; bu da güncelleme
   yayınlansa bile kullanıcıların hep eski app.js'i görmesine, bazen de
   yarım/bozuk bir karışıma (index.html yeni, app.js eski gibi) yol açıp
   "uygulama düzgün yüklenemedi" hatasına neden oluyordu. */
const NETWORK_FIRST = ["index.html", "app.js", "firebase-init.js", "manifest.json"];

/* js/ klasöründeki tüm parçalar da network-first olmalı:
   biri güncellenip diğeri önbellekten gelirse sürüm karışır. */
function isJsPart(path) {
  return path.indexOf("/js/") !== -1 || path.endsWith("/js") ;
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const isNetworkFirst = NETWORK_FIRST.some((f) => url.pathname.endsWith(f)) || url.pathname === "/" || url.pathname.endsWith("/Nurdis-site/");

  if (isNetworkFirst) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Görseller ve diğer statik dosyalar: önce önbellek, sonra ağ (hızlı açılış).
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

/* =====================================================================
   v107 — PUSH BİLDİRİM DESTEĞİ
   ÖNCEKİ DURUM: sw.js'te "push" ve "notificationclick" dinleyicisi HİÇ
   YOKTU. Bu yüzden uygulama kapalıyken/arka plandayken bildirim
   gösterilemiyordu (yalnızca panel açıkken çalışan canlı abonelik vardı).

   Bu dinleyiciler, sunucudan (Firebase Cloud Messaging) push geldiğinde
   bildirimi gösterir; tıklanınca ilgili ekranı açar.
   ===================================================================== */

self.addEventListener("push", (event) => {
  let veri = {};
  try {
    veri = event.data ? event.data.json() : {};
  } catch (e) {
    try { veri = { body: event.data ? event.data.text() : "" }; } catch (e2) {}
  }

  /* FCM "notification" biçimi gönderirse başlık/gövde farklı yerde olur */
  const bildirim = veri.notification || {};
  const baslik = veri.title || bildirim.title || "Diş Hekimi Ramazan Dağ";
  const govde = veri.body || bildirim.body || "";
  const tur = (veri.data && veri.data.tur) || veri.tur || "genel";

  const secenekler = {
    body: govde,
    icon: "./icon-192.png?v=160",
    badge: "./icon-192.png?v=160",
    tag: "nurdis-" + tur + "-" + Date.now(),
    renotify: true,
    vibrate: [300, 120, 300, 120, 300],
    data: { tur: tur, url: (veri.data && veri.data.url) || veri.url || "./index.html", testId: (veri.data && veri.data.testId) || "" },
  };

  /* =================================================================
     v111b — LOOPBACK TESLİM KANITI
     -----------------------------------------------------------------
     Push gerçekten CİHAZA düştüyse açık sekmelere haber ver. Sekme
     bunu bekliyorsa testin sonucu "cihaz ALDI" olur.
     Bu satır olmadan "FCM kabul etti" ile "cihaz gösterdi" ayırt
     edilemiyordu — sessiz arızanın ta kendisi.
     ================================================================= */
  const testId = (veri.data && veri.data.testId) || veri.testId || "";
  const sekmelereHaber = (async () => {
    try {
      if (testId && self.clients && self.clients.matchAll) {
        const liste = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const c of liste) {
          try {
            c.postMessage({ tip: "NURDIS_PUSH_ALINDI", testId: testId, baslik: baslik, govde: govde });
          } catch (e) {}
        }
      }
    } catch (e) {}
  })();

  event.waitUntil(Promise.all([
    self.registration.showNotification(baslik, secenekler),
    sekmelereHaber
  ]));
});


/* =====================================================================
   v111 — ABONELİK YENİLEME (pushsubscriptionchange)
   ---------------------------------------------------------------------
   SORUN: FCM token'ı Firestore'da duruyor ama cihazdaki push aboneliği
   düşmüş olabilir (tarayıcı verisi temizlendi, süre doldu, OS aboneliği
   iptal etti). Bu durumda FCM mesajı KABUL EDER ama cihaz GÖSTERMEZ —
   sunucu 200 alır, kullanıcı hiçbir şey görmez. Sessiz arıza.

   ÇÖZÜM: Abonelik değiştiğinde yeni aboneliği alıp açık sekmelere
   bildir; sekme yeni FCM token'ını Firestore'a yazar.
   ===================================================================== */
/* =====================================================================
   v111c — YEREL BİLDİRİM TESTİ (FCM'i TAMAMEN ATLAR)
   ---------------------------------------------------------------------
   AMAÇ: Sorunun nerede olduğunu kesin ayırmak.
     • Bu test bildirimi GÖSTERİLİYORSA → telefon/OS bildirim gösterebiliyor
       → sorun FCM tesliminde (abonelik/token).
     • Bu test bildirimi de GÖSTERİLMİYORSA → telefon veya Chrome
       bildirimi ENGELLİYOR → bizim kodumuzla ilgisi yok.
   Sunucu yok, FCM yok, token yok. Sadece service worker → showNotification.
   ===================================================================== */
self.addEventListener("message", (event) => {
  const d = (event && event.data) || {};

  /* v111d — sayfayı devral: mesaj dinleyicisi controller olmadan da çalışsın */
  if (d.tip === "NURDIS_CLAIM") {
    event.waitUntil((async () => { try { await self.clients.claim(); } catch (e) {} })());
    return;
  }

  if (d.tip !== "NURDIS_YEREL_BILDIRIM_TEST") return;
  event.waitUntil((async () => {
    const rapor = { tip: "NURDIS_YEREL_TEST_SONUC", ok: false, hata: "" };
    try {
      if (typeof Notification === "undefined") throw new Error("Notification API yok");
      if (Notification.permission !== "granted") throw new Error("izin=" + Notification.permission);
      await self.registration.showNotification(d.baslik || "Diş Hekimi Ramazan Dağ — Yerel Test", {
        body: d.govde || "Bu bildirimi görüyorsan telefon bildirim gösterebiliyor.",
        icon: "./icon-192.png?v=160",
        badge: "./icon-192.png?v=160",
        tag: "nurdis-yerel-" + Date.now(),
        requireInteraction: true,
        vibrate: [400, 200, 400],
        data: { tur: "yerel-test", url: "./index.html" }
      });
      rapor.ok = true;
    } catch (e) {
      rapor.hata = (e && e.message) || String(e);
    }
    try {
      if (self.clients && self.clients.matchAll) {
        const liste = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const c of liste) { try { c.postMessage(rapor); } catch (e) {} }
      }
    } catch (e) {}
  })());
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil((async () => {
    try {
      const eski = event.oldSubscription || {};
      const yeni = await self.registration.pushManager.subscribe(
        event.newSubscription || eski.options || { userVisibleOnly: true }
      );
      const j = yeni.toJSON ? yeni.toJSON() : {};
      const liste = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of liste) {
        c.postMessage({ type: "NURDIS_PUSH_ABONELIK_YENILENDI", abonelik: j });
      }
      /* Açık sekme yoksa bir sonraki açılışta pushBaslat() zaten
         token'ı tazeler; burada yalnızca kaydı tutuyoruz. */
      try {
        const cache = await caches.open("nurdis-push");
        await cache.put("/push-abonelik", new Response(JSON.stringify({
          abonelik: j, tarih: new Date().toISOString()
        }), { headers: { "Content-Type": "application/json" } }));
      } catch (e) {}
      console.log("[sw] push aboneliği yenilendi");
    } catch (e) {
      console.error("[sw] abonelik yenileme hatası:", e && e.message);
    }
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const tur = (event.notification.data && event.notification.data.tur) || "genel";

  /* Bildirime tıklanınca uygulamayı aç (varsa öne getir) */
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((liste) => {
      for (const c of liste) {
        if (c.url.indexOf(self.registration.scope) === 0 && "focus" in c) {
          c.postMessage({ type: "NURDIS_BILDIRIM_TIKLANDI", tur: tur });
          return c.focus();
        }
      }
      return self.clients.openWindow("./index.html?bildirim=" + encodeURIComponent(tur));
    })
  );
});
