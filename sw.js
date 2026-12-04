/* Sürüm numarasını HER değişiklikte artır — eski önbellek otomatik silinir. */
const CACHE_VERSION = "v105c";
const CACHE_NAME = "nurdis-" + CACHE_VERSION;
const ASSETS = [
  "./index.html", "./manifest.json", "./gizlilik.html",
  "./urunler/c1.webp", "./urunler/c2.webp", "./urunler/y1.webp", "./urunler/y2.webp", "./urunler/y3.webp",
  "./urunler/y4.webp", "./urunler/y5.webp", "./urunler/y6.webp", "./urunler/y7.webp", "./urunler/y8.webp", "./icon-192.png", "./icon-512.png",
  "./icon-portal.webp",
  "./icon-kvkk.webp",
  "./icon-kampanya.webp",
  "./icon-kargo.webp",

  "./js/core.js", "./js/vergi-kunye.js", "./js/ozet-filtre.js", "./js/olcum-panel.js", "./js/i18n.js", "./js/duyuru.js", "./js/guvenlik.js", "./js/donusum.js", "./js/splash.js", "./js/modul-yukleyici.js", "./splash-1-space.jpg", "./splash-2-continents.jpg", "./splash-3-turkey.jpg", "./splash-4-mardin.jpg", "./splash-5-toki.jpg", "./splash-6-clinic.jpg", "./js/tembel.js", "./js/stok.js", "./js/crm.js", "./js/randevu.js",
  "./js/ekran.js", "./js/kargo.js", "./js/hesap.js", "./js/iade.js", "./js/magaza-ek.js", "./js/hesap-sil.js", "./js/medya.js", "./js/doktorlar.js", "./js/magaza.js", "./js/magaza-ai.js", "./js/recete.js", "./js/senkron.js", "./js/portal.js", "./js/firebase.js",
  "./doctor-photo.webp", "./clinic-hero.webp", "./whitening-before-after.webp",
  "./treatment-process.webp", "./info-toothache.webp",
  /* v97: GERÇEK klinik fotoğrafları (kullanıcının kendi çekimleri) */
  "./foto/once-sonra-1.webp", "./foto/klinik-ekip.webp", "./foto/klinik-tedavi.webp",
  "./foto/surec-kanal.webp", "./foto/surec-kamera.webp",
  /* v98: TEMSİLİ görseller (kliniğe ait değil, etiketli) */
  "./foto/beyazlatma-once-sonra.webp", "./foto/temizlik-once-sonra.webp", "./foto/temsili-implant.webp",
  /* v99: köprü + implant GERÇEK önce→sonra (aynı hasta) */
  "./foto/kopru-implant-once-sonra.webp",
  /* v100: konum QR kodu (koordinat gömülü) */
  "./qr-konum-stil.png", "./qr-konum.png",
  "./screenshot-1-home.png", "./screenshot-2-services.png", "./screenshot-3-booking.png"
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
