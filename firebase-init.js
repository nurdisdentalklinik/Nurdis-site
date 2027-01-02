/* =========================================================
   NUR DİŞ & DENTAL KLİNİK — Firebase bağlantısı
   Bu dosya bir ES module'dür (index.html'de type="module" ile
   yüklenir). Firebase Authentication (Google + admin e-posta/şifre)
   ve Firestore (gerçek zamanlı senkron veri) burada kurulur ve
   window.fb üzerinden app.js'in kullanımına açılır.
========================================================= */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile,
  sendPasswordResetEmail, onAuthStateChanged, deleteUser,
  signInWithRedirect, getRedirectResult,
  getMultiFactorResolver, TotpMultiFactorGenerator,
  PhoneAuthProvider, PhoneMultiFactorGenerator, setPersistence, browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, addDoc, onSnapshot, query, orderBy, serverTimestamp,
  doc, setDoc, updateDoc, deleteDoc, getDocs, getDoc, where, deleteField,
  increment, writeBatch, getDocsFromServer, getDocFromServer, runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  initializeAppCheck, ReCaptchaV3Provider, ReCaptchaEnterpriseProvider
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js";
import {
  getMessaging, getToken, deleteToken, onMessage, isSupported as messagingDestekli
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js";

const firebaseConfig = {
  apiKey: "AIzaSyDbLNDyGs-9TQkdEwd85SeR464gIjNipog",
  authDomain: "nur-dis-klinik.firebaseapp.com",
  projectId: "nur-dis-klinik",
  storageBucket: "nur-dis-klinik.firebasestorage.app",
  messagingSenderId: "1022892629591",
  appId: "1:1022892629591:web:a3eb7abe4bb730390b8d12"
};

/* ÖNEMLİ: Yönetici panelini yalnızca bu e-postaya kilitliyoruz.
   Firebase konsolunda Authentication > Users kısmından bu e-posta
   ile bir kullanıcı oluşturman gerekiyor (şifreyi orada belirlersin). */
const ADMIN_EMAIL = "nurdisdentalklinik@gmail.com";

const app = initializeApp(firebaseConfig);

/* =====================================================================
   APP CHECK — uygulama doğrulaması
   ---------------------------------------------------------------------
   AMAÇ: Firebase API'lerine yalnızca GERÇEK uygulamamızdan gelen
   isteklerin erişmesini sağlar. Botlar, kopya siteler ve curl gibi
   araçlarla yapılan toplu istekler engellenir.

   NASIL ÇALIŞIR:
   reCAPTCHA v3 sessizce bir puan üretir → Firebase bu puanı doğrular →
   her isteğe bir "token" eklenir. Kullanıcı hiçbir şey görmez.

   ⚠️ KRİTİK KURULUM SIRASI (yanlış sıra siteyi kilitler):
     1. reCAPTCHA v3 site key alınır          ← SEN
     2. Firebase Console → App Check → Kaydet ← SEN
     3. Site key buraya yazılır               ← BEN
     4. Kod yayınlanır, metrikler izlenir     ← BEN
     5. "Enforce" AÇILIR (ancak o zaman!)     ← SEN
   Enforce'u erken açarsan TÜM istekler reddedilir ve site çalışmaz.
   ===================================================================== */

const RECAPTCHA_SITE_KEY = "6LeNbxUuAAAAAHjDVvqxfb1aTGiHg059426TF0xd";   // reCAPTCHA v3 site key (herkese açık)

/* App Check sağlayıcı seçimi
   "v3"         → reCAPTCHA Classic (Firebase'de "reCAPTCHA" seçeneği)
   "enterprise" → Fraud Defense / reCAPTCHA Enterprise (Firebase'de "Fraud Defense")
   Google Classic'i kullanımdan kaldırınca bu satırı "enterprise" yapıp
   Enterprise anahtarını yukarıya yazmak yeterli olacak. */
/* Google, 3 Kasım 2026 itibarıyla reCAPTCHA Classic (v3) ile YENİ KAYIT
   kabul etmiyor. Firebase Konsolu artık yalnızca "Fraud Defense"
   (reCAPTCHA Enterprise) seçeneğini kaydediyor.
   Bu yüzden provider "enterprise" olarak ayarlandı. */
const APPCHECK_PROVIDER = "enterprise";

let appCheck = null;
if (RECAPTCHA_SITE_KEY && RECAPTCHA_SITE_KEY.length > 10) {
  try {
    /* Yerel geliştirme için hata ayıklama token'ı.
       Üretimde (pages.dev / github.io) bu blok çalışmaz. */
    const yerelMi = /localhost|127\.0\.0\.1/.test(location.hostname);
    if (yerelMi) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;

    const saglayici = (APPCHECK_PROVIDER === "enterprise")
      ? new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY)
      : new ReCaptchaV3Provider(RECAPTCHA_SITE_KEY);

    appCheck = initializeAppCheck(app, {
      provider: saglayici,
      isTokenAutoRefreshEnabled: true   // token otomatik yenilenir
    });
    console.log("App Check: aktif (" + APPCHECK_PROVIDER + ")");
    window.__acDeneme = appCheck;   // teşhis için (zararsız)
  } catch (e) {
    /* App Check başlatılamazsa site ÇALIŞMAYA DEVAM EDER.
       Asla uygulamayı kilitlemeyiz. */
    console.warn("App Check başlatılamadı:", e && e.message);
  }
} else {
  console.log("App Check: site key tanımlı değil, devre dışı");
}

const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

/* ---------------- AUTH ---------------- */

async function signInGoogle() {
  try {
    const sonuc = await _googleGirisDene();
    if (sonuc.tip === "redirect") return { ok: false, redirect: true };
    return { ok: true, user: sonuc.user };
  } catch (err) {
    console.error("Google giriş hatası:", err);
    return { ok: false, error: _googleHataMesaji(err) };
  }
}

/* ---------------- ÇOK FAKTÖRLÜ DOĞRULAMA (MFA) ----------------
   İki yöntem desteklenir:
     A) Google ile giriş → Google hesabının kendi 2 adımlı doğrulaması
        devreye girer. ÜCRETSİZ, ek plan gerekmez.
     B) Firebase TOTP MFA (authenticator uygulaması: Google Authenticator,
        Microsoft Authenticator, Authy). Bunun için Firebase projesinin
        "Identity Platform" sürümüne yükseltilmesi gerekir (Blaze planı).
   Kod her iki duruma da hazırdır. */

let _bekleyenMfa = null;

async function adminSignIn(email, password) {
  try {
    await setPersistence(auth, browserLocalPersistence);
    const res = await signInWithEmailAndPassword(auth, email, password);
    if (res.user.email !== ADMIN_EMAIL) {
      await signOut(auth);
      return { ok: false, error: "Bu hesap yönetici olarak tanımlı değil." };
    }
    return { ok: true, user: res.user };
  } catch (err) {
    /* Şifre doğru ama ikinci faktör isteniyorsa panel kilitlenmesin */
    if (err && (err.code === "auth/multi-factor-auth-required" || err.code === "auth/need-second-factor")) {
      try {
        const resolver = getMultiFactorResolver(auth, err);
        const ipucu = (resolver.hints || []).find(h => h.factorId === "totp") || (resolver.hints || [])[0];
        _bekleyenMfa = { resolver, ipucu };
        return {
          ok: false,
          mfa: true,
          yontem: ipucu && ipucu.factorId === "totp" ? "totp" : "sms",
          ipucu: ipucu ? (ipucu.displayName || "") : ""
        };
      } catch (e) {
        return { ok: false, error: "İkinci faktör başlatılamadı: " + (e.message || "") };
      }
    }
    return { ok: false, error: "E-posta veya şifre hatalı." };
  }
}

/* İkinci faktör kodunu doğrula (TOTP veya SMS) */
async function adminMfaDogrula(kod) {
  if (!_bekleyenMfa) return { ok: false, error: "Doğrulama oturumu bulunamadı, tekrar giriş yapın." };
  const temiz = (kod || "").replace(/\s/g, "");
  if (!/^[0-9]{6,8}$/.test(temiz)) return { ok: false, error: "6 haneli kodu girin." };

  try {
    const { resolver, ipucu } = _bekleyenMfa;
    let assertion;

    if (ipucu && ipucu.factorId === "totp") {
      assertion = TotpMultiFactorGenerator.assertionForSignIn(ipucu.uid, temiz);
    } else if (ipucu && ipucu.factorId === "phone") {
      const cred = PhoneAuthProvider.credential(ipucu.sessionInfo.verificationId, temiz);
      assertion = PhoneMultiFactorGenerator.assertion(cred);
    } else {
      return { ok: false, error: "Desteklenmeyen ikinci faktör türü." };
    }

    const res = await resolver.resolveSignIn(assertion);
    if (res.user.email !== ADMIN_EMAIL) {
      await signOut(auth);
      return { ok: false, error: "Bu hesap yönetici olarak tanımlı değil." };
    }
    _bekleyenMfa = null;
    return { ok: true, user: res.user };
  } catch (err) {
    return { ok: false, error: "Kod hatalı veya süresi dolmuş." };
  }
}

/* Google ile giriş — İKİ AŞAMALI DAYANIKLI YÖNTEM
   1) Popup denenir (hızlı, sayfa yenilenmez)
   2) Popup engellenirse veya tarayıcı desteklemezse tam sayfa
      yönlendirmesine (redirect) geçilir.
   Mobil tarayıcılarda (Instagram/WhatsApp içi tarayıcı, Safari ITP)
   popup sık engellendiği için redirect yedek yolu şart. */
async function _googleGirisDene() {
  /* ---- SONSUZ YÖNLENDİRME DÖNGÜSÜ KORUMASI (v63) ----
     SORUN: signInWithRedirect akışı, yönlendirme dönüşünde Firebase
     tarafından otomatik tetiklenir ve "internal-error" ile sonuçlanırsa
     kod popup'ı tekrar deniyor, o da başarısız olup yeniden yönlendirmeye
     gidiyordu → sayfa sonsuz yenileniyordu (kullanıcı bunu "yönetici
     girişi olmuyor" olarak görür; aslında döngüde kalıyor).

     KORUMA: yönlendirme denemesi sayaçla sınırlanır (90 sn içinde en fazla
     2). Sınır aşılırsa kullanıcıya net hata gösterilir, döngü kırılır. */
  const SIMDI = Date.now();
  let gecmis = [];
  try { gecmis = JSON.parse(sessionStorage.getItem("nurdis_giris_deneme") || "[]"); } catch (e) {}
  gecmis = gecmis.filter((t) => SIMDI - t < 90000);
  if (gecmis.length >= 2) {
    return { tip: "hata", error: "Giriş birkaç kez başarısız oldu. Sayfayı yenileyip tekrar deneyin. Sorun sürerse tarayıcı çerezlerini temizleyin." };
  }
  gecmis.push(SIMDI);
  try { sessionStorage.setItem("nurdis_giris_deneme", JSON.stringify(gecmis)); } catch (e) {}

  try {
    const res = await signInWithPopup(auth, googleProvider);
    try { sessionStorage.removeItem("nurdis_giris_deneme"); } catch (e) {}
    return { tip: "popup", user: res.user };
  } catch (err) {
    const kod = (err && err.code) || "";
    const gecici = /popup-blocked|popup-closed-by-user|cancelled-popup-request|internal-error|operation-not-supported|web-storage-unsupported/i.test(kod);
    if (!gecici) throw err;                 // gerçek hata: yukarı fırlat
    await signInWithRedirect(auth, googleProvider);
    return { tip: "redirect" };             // sayfa yönlenecek, buradan dönülmez
  }
}

async function adminGoogleSignIn() {
  try {
    // Firebase kimliği cihazda kalır; yönetici paneli 3 günlük süreyi ayrıca denetler.
    await setPersistence(auth, browserLocalPersistence);
    try { sessionStorage.removeItem("nurdis_admin_sekme_v116"); } catch (e) {}
    const sonuc = await _googleGirisDene();
    if (sonuc.tip === "redirect") return { ok: false, redirect: true, error: "" };
    if (sonuc.tip === "hata") return { ok: false, error: sonuc.error };

    const email = (sonuc.user.email || "").toLowerCase();
    if (email !== ADMIN_EMAIL.toLowerCase()) {
      await signOut(auth);
      return { ok: false, error: "Bu Google hesabı yönetici olarak tanımlı değil." };
    }
    const ikinciFaktor = (sonuc.user.multiFactor && sonuc.user.multiFactor.enrolledFactors) || [];
    return { ok: true, user: sonuc.user, mfaSayisi: ikinciFaktor.length };
  } catch (err) {
    return { ok: false, error: _googleHataMesaji(err) };
  }
}

/* Teknik hata kodlarını anlaşılır Türkçeye çevir */
function _googleHataMesaji(err) {
  const kod = (err && err.code) || "";
  if (kod.indexOf("unauthorized-domain") !== -1) {
    return "Bu site adresi Firebase'de yetkili değil. Firebase Konsolu → Authentication → Settings → Authorized domains listesine nurdis.pages.dev eklenmeli.";
  }
  if (kod.indexOf("operation-not-allowed") !== -1) {
    return "Google ile giriş yöntemi Firebase'de kapalı. Authentication → Sign-in method → Google → Enable.";
  }
  if (kod.indexOf("popup-blocked") !== -1) {
    return "Tarayıcı giriş penceresini engelledi. Popup engelleyiciyi kapatıp tekrar deneyin.";
  }
  if (kod.indexOf("network") !== -1) {
    return "İnternet bağlantısı sorunu. Bağlantınızı kontrol edip tekrar deneyin.";
  }
  return "Google girişi başarısız: " + (kod || "bilinmeyen hata");
}

/* Yönlendirmeden dönen kullanıcıyı yakala (sayfa yeniden yüklendiğinde) */
let _redirectSonucu = null;
const _redirectHazir = getRedirectResult(auth).then((res) => {
  if (res && res.user) {
    _redirectSonucu = { email: res.user.email, uid: res.user.uid };
  }
  return _redirectSonucu;
}).catch(() => null);


/* ---------------- MÜŞTERİ HESABI (e-posta / şifre) ----------------
   Trendyol mantığı: alışverişten ÖNCE hesap zorunlu.
   Google ile de girilebilir; iki yol da aynı profile bağlanır. */

async function musteriKayit(adSoyad, email, sifre) {
  try {
    const temizEmail = (email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(temizEmail)) {
      return { ok: false, error: "Geçerli bir e-posta girin." };
    }
    if ((sifre || "").length < 6) {
      return { ok: false, error: "Şifre en az 6 karakter olmalı." };
    }
    const res = await createUserWithEmailAndPassword(auth, temizEmail, sifre);
    if (adSoyad) { try { await updateProfile(res.user, { displayName: adSoyad.trim() }); } catch (e) {} }
    return { ok: true, user: res.user };
  } catch (err) {
    const kod = (err && err.code) || "";
    if (kod.indexOf("email-already-in-use") !== -1) return { ok: false, error: "Bu e-posta ile zaten bir hesap var. Giriş yapın." };
    if (kod.indexOf("weak-password") !== -1) return { ok: false, error: "Şifre çok zayıf. En az 6 karakter girin." };
    if (kod.indexOf("invalid-email") !== -1) return { ok: false, error: "E-posta adresi geçersiz." };
    if (kod.indexOf("operation-not-allowed") !== -1) return { ok: false, error: "E-posta ile kayıt şu an kapalı. Google ile giriş yapabilirsiniz." };
    return { ok: false, error: "Kayıt başarısız: " + (err.message || "") };
  }
}

async function musteriGiris(email, sifre) {
  try {
    const res = await signInWithEmailAndPassword(auth, (email || "").trim().toLowerCase(), sifre);
    return { ok: true, user: res.user };
  } catch (err) {
    const kod = (err && err.code) || "";
    if (kod.indexOf("user-not-found") !== -1 || kod.indexOf("wrong-password") !== -1 || kod.indexOf("invalid-credential") !== -1) {
      return { ok: false, error: "E-posta veya şifre hatalı." };
    }
    if (kod.indexOf("too-many-requests") !== -1) return { ok: false, error: "Çok fazla deneme. Biraz sonra tekrar deneyin." };
    return { ok: false, error: "Giriş başarısız: " + (err.message || "") };
  }
}

async function sifreSifirla(email) {
  try {
    await sendPasswordResetEmail(auth, (email || "").trim().toLowerCase());
    return { ok: true };
  } catch (err) {
    return { ok: false, error: "Sıfırlama e-postası gönderilemedi." };
  }
}


/* =====================================================================
   HESAP VE VERİ SİLME  (KVKK m.7 · Google Play & App Store zorunluluğu)
   ---------------------------------------------------------------------
   Kullanıcının kendi verisini silmesi. Firestore kuralları kullanıcının
   yalnızca KENDİ kaydını silmesine izin veriyor.
   ===================================================================== */

/* Kullanıcıya ait koleksiyonlardaki kayıtları sil */
async function silKullaniciVerileri(uid) {
  const silinen = [];
  const hatalar = [];

  const koleksiyonlar = [
    ["patient_notes", "Hasta notları"],
    ["patient_files", "Hasta dosyaları"]
  ];

  for (const [col, ad] of koleksiyonlar) {
    try {
      const q = query(collection(db, col), where("uid", "==", uid));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        await deleteDoc(doc(db, col, d.id));
        silinen.push(ad + " (" + d.id + ")");
      }
    } catch (e) {
      hatalar.push(ad + ": " + (e && e.code ? e.code : String(e)));
    }
  }

  /* Ürün yorumları: kişisel bilgi çıkarılır, yorum kalır (kamuya açık içerik) */
  try {
    const q = query(collection(db, "product_reviews"), where("uid", "==", uid));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      await updateDoc(doc(db, "product_reviews", d.id), {
        ad: "Silinmiş kullanıcı", uid: "silinmis", anonim: true
      });
      silinen.push("Ürün yorumu anonimleştirildi (" + d.id + ")");
    }
  } catch (e) {
    hatalar.push("Ürün yorumları: " + (e && e.code ? e.code : String(e)));
  }

  /* İade talepleri: kişisel bilgi çıkarılır, kayıt kalır (mali kayıt) */
  try {
    const q = query(collection(db, "returns"), where("uid", "==", uid));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      await updateDoc(doc(db, "returns", d.id), {
        musteri: "Silinmiş kullanıcı", telefon: "", uid: "silinmis", anonim: true
      });
      silinen.push("İade talebi anonimleştirildi (" + d.id + ")");
    }
  } catch (e) {
    hatalar.push("İade talepleri: " + (e && e.code ? e.code : String(e)));
  }

  /* Profil ve fırçalama serisi dokümanları */
  try { await deleteDoc(doc(db, "user_profiles", uid)); silinen.push("Profil"); }
  catch (e) {
    if (e && e.code !== "not-found") hatalar.push("Profil: " + (e && e.code));
  }
  try { await deleteDoc(doc(db, "brush_streaks", uid)); silinen.push("Fırçalama serisi"); }
  catch (e) {
    if (e && e.code !== "not-found") hatalar.push("Fırçalama serisi: " + (e && e.code));
  }

  return { silinen, hatalar };
}

/* Sipariş kaydını anonimleştir — tutar/tarih kalır (yasal), kişisel veri gider */
async function anonimlestirSiparis(id) {
  if (!id) return;
  return updateDoc(doc(db, "orders", id), {
    name: "Silinmiş kullanıcı",
    phone: "",
    address: "—",
    uid: "silinmis",
    musteriEmail: "",
    anonim: true,
    anonimTarih: new Date().toISOString()
  });
}

/* Firebase Auth hesabını sil
   NOT: Firebase son girişten uzun süre geçtiyse "requires-recent-login"
   hatası verir. O durumda kullanıcıya yeniden giriş yapması söylenir. */
async function hesapSilAuth() {
  try {
    const u = auth.currentUser;
    if (!u) return { ok: false, error: "Aktif oturum yok" };
    await deleteUser(u);
    return { ok: true };
  } catch (e) {
    const kod = e && e.code ? e.code : "";
    if (kod.indexOf("requires-recent-login") !== -1) {
      return { ok: false, error: "Güvenlik nedeniyle yeniden giriş yapmanız gerekiyor. Çıkış yapıp tekrar giriş yapın, sonra silmeyi tekrarlayın.", recentLogin: true };
    }
    return { ok: false, error: kod || String(e) };
  }
}

function signOutUser() { return signOut(auth); }

function onAuthChange(cb) {
  onAuthStateChanged(auth, (user) => {
    cb(user ? { uid: user.uid, name: user.displayName || user.email, email: user.email, isAdmin: user.email === ADMIN_EMAIL } : null);
  });
}

/* ---------------- FIRESTORE: canlı koleksiyonlar ---------------- */
/* Her fonksiyon bir onSnapshot aboneliği kurar ve her değişiklikte
   cb(listesi) çağırır — yani bir kullanıcı yorum eklediğinde TÜM
   kullanıcıların ekranı anında güncellenir. */

function subscribe(colName, cb, max=100) {
  const q = query(collection(db, colName), orderBy("createdAt", "desc"));
  return onSnapshot(q, (snap) => {
    const items = [];
    snap.forEach(doc => items.push(colName === "appointments" ? { ...doc.data(), id: doc.id } : { id: doc.id, ...doc.data() }));
    cb(items.slice(0, max));
  }, (err) => { console.error(`${colName} dinleme hatası:`, err); cb([]); });
}

/* ------------------------------------------------------------------
   GİRİŞ TEMİZLİĞİ (halka açık formlar)
   Randevu / sipariş / mesaj / yorum alanları halktan gelir. Buraya
   "<img src=x onerror=...>" gibi HTML yazılırsa yönetici panelinde
   çalışabilir (CSP script'i engeller ama sahte form/arayüz enjekte
   edilebilir). Bu yüzden kayıt daha veritabanına yazılmadan temizlenir:
   açı/burun işaretleri ve kontrol karakterleri atılır, uzunluk kısılır.
   ------------------------------------------------------------------ */
function _temizMetin(v, max) {
  if (typeof v !== "string") return v;
  return v
    .replace(/[<>]/g, "")              // HTML etiketi kurmayı imkânsız kıl
    .replace(/[\u0000-\u001F\u007F]/g, " ")  // kontrol karakterleri
    .replace(/\s{3,}/g, "  ")
    .trim()
    .slice(0, max || 500);
}

const _PUBLIC_ALANLAR = {
  name: 80, phone: 20, date: 10, time: 5, note: 300, address: 400,
  msg: 1500, text: 1000, email: 120, doctor: 60, treatment: 80,
  subject: 120, items: 0
};

function _temizPaket(data) {
  const cikti = {};
  Object.keys(data || {}).forEach((k) => {
    const v = data[k];
    if (typeof v === "string") {
      cikti[k] = _temizMetin(v, _PUBLIC_ALANLAR[k] || 400);
    } else {
      cikti[k] = v;   // sayı, dizi, boolean olduğu gibi
    }
  });
  return cikti;
}

function addItem(colName, data) {
  return addDoc(collection(db, colName), { ..._temizPaket(data), createdAt: serverTimestamp() });
}

/* Basit anahtar->deger haritaları (id -> {url}) — hizmet videoları ve
   ürün görselleri için. Herkes okuyabilir, sadece admin yazar (bkz.
   Firestore güvenlik kuralları). */
function subscribeMap(colName, cb) {
  return onSnapshot(collection(db, colName), (snap) => {
    const map = {};
    snap.forEach(d => { map[d.id] = d.data().url || ""; });
    cb(map);
  }, (err) => { console.error(`${colName} dinleme hatası:`, err); cb({}); });
}

function setMapValue(colName, id, url) {
  return setDoc(doc(db, colName, id), { url, updatedAt: serverTimestamp() });
}

function replyToReview(reviewId, replyText) {
  return updateDoc(doc(db, "reviews", reviewId), { adminReply: replyText, adminReplyAt: serverTimestamp() });
}

function deleteItem(colName, id) {
  return deleteDoc(doc(db, colName, id));
}

function addToBlockedUsers(uid) {
  return setDoc(doc(db, "blocked_users", uid), { uid, blockedAt: serverTimestamp() });
}

function removeFromBlockedUsers(uid) {
  return deleteDoc(doc(db, "blocked_users", uid));
}

function subscribeBlockedUsers(cb) {
  return onSnapshot(collection(db, "blocked_users"), (snap) => {
    const blocked = [];
    snap.forEach(d => { blocked.push(d.id); });
    cb(blocked);
  }, (err) => { console.error("blocked_users dinleme hatası:", err); cb([]); });
}

function setSocialMedia(id, url) {
  return setDoc(doc(db, "social_media", id), { url, updatedAt: serverTimestamp() });
}

function subscribeSocialMedia(cb) {
  return onSnapshot(collection(db, "social_media"), (snap) => {
    const social = {};
    snap.forEach(d => { social[d.id] = d.data().url || ""; });
    cb(social);
  }, (err) => { console.error("social_media dinleme hatası:", err); cb({}); });
}

/* ---------------- KULLANICI PROFİLLERİ ---------------- */
function saveUserProfile(uid, profile) {
  return setDoc(doc(db, "user_profiles", uid), { ...profile, updatedAt: serverTimestamp() });
}

function loadUserProfile(uid) {
  return getDocs(query(collection(db, "user_profiles"), where("__name__", "==", uid))).then(snap => {
    if (!snap.empty) {
      const data = snap.docs[0].data();
      delete data.updatedAt;
      return data;
    }
    return null;
  });
}

function saveBrushStreak(uid, data) {
  return setDoc(doc(db, "brush_streaks", uid), { ...data, updatedAt: serverTimestamp() });
}

function loadBrushStreak(uid) {
  return getDocs(query(collection(db, "brush_streaks"), where("__name__", "==", uid))).then(snap => {
    if (!snap.empty) return snap.docs[0].data();
    return null;
  });
}

/* Yönetici: brushing video URL kaydet/oku */
function setBrushingVideo(url) {
  return setDoc(doc(db, "settings", "brushing_video"), { url, updatedAt: serverTimestamp() });
}

function subscribeBrushingVideo(cb) {
  return onSnapshot(doc(db, "settings", "brushing_video"), (d) => {
    cb(d.exists() ? (d.data().url || "") : "");
  }, (err) => { console.error("brushing_video dinleme hatası:", err); cb(""); });
}

/* ---------------- SAĞLIK İPUÇLARI ---------------- */
function subscribeHealthTips(cb) {
  return onSnapshot(collection(db, "health_tips"), (snap) => {
    const tips = [];
    snap.forEach(d => tips.push({ id: d.id, ...d.data() }));
    cb(tips);
  }, (err) => { console.error("health_tips dinleme hatası:", err); cb([]); });
}

function addHealthTip(text) {
  return addDoc(collection(db, "health_tips"), { text, createdAt: serverTimestamp() });
}

function deleteHealthTip(id) {
  return deleteDoc(doc(db, "health_tips", id));
}

/* ---------------- DUYURULAR ---------------- */
function subscribeAnnouncements(cb) {
  return onSnapshot(query(collection(db, "announcements"), orderBy("createdAt", "desc")), (snap) => {
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));
    cb(items);
  }, (err) => { console.error("announcements dinleme hatası:", err); cb([]); });
}

function addAnnouncement(data) {
  return addDoc(collection(db, "announcements"), { ...data, createdAt: data.createdAt || new Date().toISOString() });
}

function deleteAnnouncement(id) {
  return deleteDoc(doc(db, "announcements", id));
}

/* Duyuru düzenleme / yayından alma (v62) */
function updateAnnouncement(id, data) {
  return updateDoc(doc(db, "announcements", id), { ...data, updatedAt: new Date().toISOString() });
}

/* ---------------- MUHASEBE ---------------- */
function addAccountingEntry(data) {
  const col = data.type === "income" ? "accounting_incomes" : "accounting_expenses";
  return addDoc(collection(db, col), { ...data, createdAt: data.createdAt || new Date().toISOString() });
}

function subscribeAccounting(type, cb) {
  const col = type === "income" ? "accounting_incomes" : "accounting_expenses";
  return onSnapshot(query(collection(db, col), orderBy("createdAt", "desc")), (snap) => {
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));
    cb(items);
  }, (err) => { console.error(col + " dinleme hatası:", err); cb([]); });
}

/* ---------------- TEDAVİLER (admin ekler, kullanıcı görür) ---------------- */
function subscribeTreatments(cb) {
  return onSnapshot(query(collection(db, "treatments"), orderBy("date", "desc")), (snap) => {
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));
    cb(items);
  }, (err) => { console.error("treatments dinleme hatası:", err); cb([]); });
}

function addTreatment(data) {
  return addDoc(collection(db, "treatments"), { ...data, createdAt: serverTimestamp() });
}

function updateTreatment(id, veri) {
  /* recete:null gönderilirse alan tamamen silinir (deleteField) — Firestore'da
     updateDoc null değeri yazar; bu da reçetenin "var ama boş" görünmesine yol açar. */
  const temiz = { ...veri };
  if (temiz.recete === null) temiz.recete = deleteField();
  return updateDoc(doc(db, "treatments", id), { ...temiz, guncelleme: new Date().toISOString() });
}

function deleteTreatment(id) {
  return deleteDoc(doc(db, "treatments", id));
}

/* ---------------- window.fb üzerinden dışa aç ---------------- */

/* =====================================================================
   v107 — PUSH BİLDİRİM (FCM)
   NEDEN: Randevu/sipariş bildirimleri yalnızca YÖNETİCİ PANELİ AÇIKKEN
   çalışıyordu (Firestore canlı aboneliği). Telefon kilitliyken veya
   uygulama kapalıyken hiçbir bildirim düşmüyordu. Bu bölüm, uygulama
   kapalıyken de bildirim almayı sağlar.

   ⚠️ SUNUCU TARAFI GEREKLİ (tek seferlik, Firebase Konsolu):
      Firebase → Project settings → Cloud Messaging →
      "Web Push certificates" → Generate key pair → VAPID anahtarı.
      Anahtar buradaki VAPID_KEY sabitine yazılmalı.
   ===================================================================== */

/* v107c: Firebase Konsolu → Cloud Messaging → Web Push certificates
   bölümünden alınan VAPID açık anahtarı. Doğrulandı: 87 karakter,
   65 bayt, 0x04 sıkıştırılmamış P-256 noktası. */
const VAPID_KEY = "BHY4A0J6Kdx6pyDKCgY4XuK4oIaVpXeb102yLtbdnNct4erhLbHfpMmh2-SSqFks_FOZjFH3960I_wzKOEH5-4c";

let _messaging = null;
let _pushToken = null;

async function pushBaslat(zorla) {
  try {
    /* zorla=true → eski token/abonelik atılıp yeniden alınır */
    if (zorla) { _pushToken = null; _messaging = null; }
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      return { ok: false, sebep: "Bu tarayıcı push bildirimi desteklemiyor" };
    }
    if (!VAPID_KEY) {
      return { ok: false, sebep: "VAPID anahtarı tanımlı değil (Firebase Konsolu → Cloud Messaging)" };
    }
    const destek = await messagingDestekli();
    if (!destek) return { ok: false, sebep: "Firebase Messaging bu tarayıcıda desteklenmiyor" };

    _messaging = getMessaging(app);

    /* ⚠️ sw.js Firebase'in beklediği ada sahip olmalı. Mevcut service
       worker'ımız sw.js olduğu için kayıt elle veriliyor. */
    const kayit = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    await navigator.serviceWorker.ready;

    if (Notification.permission !== "granted") {
      const izin = await Notification.requestPermission();
      if (izin !== "granted") return { ok: false, sebep: "Bildirim izni verilmedi" };
    }

    _pushToken = await getToken(_messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: kayit
    });

    if (!_pushToken) return { ok: false, sebep: "Cihaz kaydı alınamadı" };

    /* Token'ı Firestore'a yaz: admin_push_tokens/{token} — sunucu buradan
       okuyup bildirim gönderecek. */
    try {
      await setDoc(doc(db, "admin_push_tokens", _pushToken), {
        token: _pushToken,
        platform: /iPhone|iPad|iPod/.test(navigator.userAgent) ? "ios" : "android",
        guncellendi: serverTimestamp()
      }, { merge: true });
    } catch (e) {
      console.warn("push token yazılamadı:", e && e.message);
    }

    /* Uygulama AÇIKKEN gelen push → uygulama içi bildirim */
    onMessage(_messaging, (payload) => {
      const b = payload.notification || {};
      const d = payload.data || {};
      try {
        if (typeof showNotif === "function") {
          showNotif(b.title || "Diş Hekimi Ramazan Dağ", b.body || "", d.tur || "notif");
        }
      } catch (e) {}
    });

    return { ok: true, token: _pushToken };
  } catch (e) {
    return { ok: false, sebep: (e && e.message) || "Bilinmeyen hata" };
  }
}


/* =====================================================================
   v111 — PUSH TEŞHİS ve OTOMATİK ONARIM
   ---------------------------------------------------------------------
   NEDEN: FCM mesajı KABUL EDİYOR (HTTP 200) ama telefon göstermiyorsa
   sorun sunucuda değil, CİHAZDA:
     • bildirim izni kapatılmış
     • push aboneliği düşmüş (tarayıcı verisi silindi / OS iptal etti)
     • service worker kaydı bozulmuş
   FCM bunların hiçbirini bildirmez; "gönderdim" der. Bu fonksiyon
   cihazın GERÇEK durumunu ölçer ve tek dokunuşla onarır.
   ===================================================================== */
async function pushDurum() {
  const d = { destek: false, izin: "yok", sw: "yok", abonelik: "yok",
              token: "", sonKayit: "", sebep: "" };
  try {
    d.destek = ("serviceWorker" in navigator) && ("PushManager" in window);
    if (!d.destek) { d.sebep = "Tarayıcı push desteklemiyor"; return d; }

    d.izin = (typeof Notification !== "undefined") ? Notification.permission : "yok";

    const kayit = await navigator.serviceWorker.getRegistration();
    if (!kayit) { d.sw = "kayıtsız"; d.sebep = "Service worker kayıtlı değil"; return d; }
    d.sw = (kayit.active && kayit.active.state) || (kayit.installing ? "kuruluyor" : "bekliyor");
    d.swKapsam = kayit.scope;

    const ab = await kayit.pushManager.getSubscription();
    if (!ab) { d.abonelik = "yok"; d.sebep = "Push aboneliği yok — yeniden kayıt gerekli"; return d; }
    d.abonelik = "var";
    d.abonelikSonu = ab.expirationTime ? new Date(ab.expirationTime).toISOString() : "süresiz";
    d.endpoint = ab.endpoint;

    /* 🔴 v111c — EN SIK GİZLİ ARIZA SEBEBİ:
       Abonelik ESKİ/BAŞKA bir VAPID anahtarıyla kurulmuşsa, FCM mesajı
       KABUL eder (200) ama bu aboneliğe ASLA teslim edemez. Sunucu
       "gönderildi" der, telefon susar. Ne teşhis ne log bunu göstermez.
       Çözüm: abonelik anahtarını mevcut VAPID ile karşılaştır. */
    try {
      const abAnahtar = ab.options && ab.options.applicationServerKey;
      const ham = (b64) => {
        if (!b64) return "";
        let s2 = String(b64).replace(/-/g, "+").replace(/_/g, "/");
        while (s2.length % 4) s2 += "=";
        return s2;
      };
      const beklenen = ham(VAPID_KEY);
      const mevcut = abAnahtar ? ham(String.fromCharCode.apply(null, new Uint8Array(abAnahtar))) : "";
      d.vapidEslesme = mevcut ? (mevcut === beklenen) : "bilinmiyor";
      if (d.vapidEslesme === false) {
        d.sebep = "⚠️ Abonelik ESKİ bir VAPID anahtarıyla kurulmuş — "
                + "FCM bu aboneliğe mesaj TESLİM EDEMEZ (200 döner ama telefon susar).";
        d.kritik = "vapid-eski";
      }

      /* 🔴 v111d — OPERA TUZAĞI
         Android'de Opera tarayıcısı push aboneliğini birkaç hafta sonra
         sessizce iptal eder (pil tasarrufu). Abonelik "var" görünür ama
         ölüdür → FCM 200 döner, telefon susar. Opera'da push güvenilmez;
         Chrome veya Brave kullanılmalı. */
      const ua = navigator.userAgent || "";
      d.tarayici = /OPR\/|Opera/.test(ua) ? "opera"
                 : /Brave/.test(ua) ? "brave"
                 : /Edg\//.test(ua) ? "edge"
                 : /Firefox/.test(ua) ? "firefox"
                 : /Chrome/.test(ua) ? "chrome"
                 : /Safari/.test(ua) ? "safari" : "bilinmiyor";
      d.standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
                     || navigator.standalone === true;
      if (d.tarayici === "opera") {
        d.uyari = "🔴 OPERA: Android'de Opera push aboneliğini birkaç hafta sonra "
                + "sessizce iptal eder — bildirimler bu yüzden ölür. "
                + "Çözüm: siteyi Chrome veya Brave ile açıp yeniden kaydedin.";
        d.kritik = d.kritik || "opera";
      }
      if (/iPhone|iPad|iPod/.test(ua) && !d.standalone) {
        d.uyari = "🔴 iOS: Bildirim için siteyi Ana Ekrana Eklemek ZORUNLU. "
                + "Safari → Paylaş → Ana Ekrana Ekle, sonra oradan açın.";
        d.kritik = d.kritik || "ios-standalone";
      }
    } catch (e) { d.vapidEslesme = "okunamadı"; }

    const t = await getToken(_messaging || getMessaging(app), {
      vapidKey: VAPID_KEY, serviceWorkerRegistration: kayit
    }).catch(() => null);
    d.token = t || "";
    if (!t) d.sebep = "FCM token alınamadı";
    /* Firestore'daki kayıtla eşleşiyor mu */
    try {
      const snap = await getDoc(doc(db, "admin_push_tokens", t));
      if (snap.exists()) {
        const v = snap.data() || {};
        d.sonKayit = (v.guncellendi && v.guncellendi.toDate) ? v.guncellendi.toDate().toISOString() : "";
      } else {
        d.sonKayit = "YOK — sunucu bu cihazı tanımıyor";
        d.sebep = "Token Firestore'da kayıtlı değil";
      }
    } catch (e) {}

    if (d.izin === "granted" && d.abonelik === "var" && d.token && d.sonKayit && d.sonKayit !== "YOK — sunucu bu cihazı tanımıyor") {
      d.saglikli = true;
    }
    return d;
  } catch (e) {
    d.sebep = (e && e.message) || "Bilinmeyen hata";
    return d;
  }
}

/* Aboneliği zorla yenile (bozuk durumda onarım) */
async function pushOnar() {
  /* v111c — TAM ONARIM
     Yalnız unsubscribe + getToken yetmez: eski token Firestore'da kalırsa
     sunucu ölü token'a göndermeye devam eder. Sıra:
       1) Eski aboneliği iptal et
       2) Eski token'ı Firestore'dan SİL
       3) SW'yi güncelle (yeni sw.js hemen devreye girsin)
       4) Yeni abonelik + yeni FCM token al
       5) Yeni token'ı Firestore'a yaz
     Dönen sonuç: { ok, eskiTokenSilindi, yeniToken, sebep } */
  const rapor = { ok: false, adimlar: [], eskiTokenSilindi: false, yeniToken: "" };
  const adim = (m) => { rapor.adimlar.push(m); };

  try {
    /* 0) bu tarayıcının TÜM push aboneliklerini bul ve iptal et.
       Opera/Chrome bazen birden fazla kayıt tutar; en eskisi ölü kalır. */
    try {
      const kayitlar = await navigator.serviceWorker.getRegistrations();
      for (const k of kayitlar) {
        try {
          const ab = await k.pushManager.getSubscription();
          if (ab) { await ab.unsubscribe(); adim("Eski abonelik iptal edildi (" + (k.scope || "?") + ")"); }
        } catch (e) {}
      }
    } catch (e) {}

    /* 0b) 🔴 ESKİ VAPID ANAHTARINI TEMİZLE
       Firebase'in deleteToken'ı, bu cihaz için üretilmiş token'ı FCM tarafında
       GEÇERSİZ kılar. Eski aboneliğe bağlı token ölür; yenisi yeni anahtarla
       üretilir. Bu adım olmadan eski anahtar kalıcı kalabiliyor. */
    try {
      await deleteToken(getMessaging(app));
      adim("Eski FCM token FCM tarafında geçersiz kılındı (deleteToken)");
    } catch (e) {
      adim("deleteToken atlandı: " + ((e && e.message) || "?").slice(0, 40));
    }

    /* 1) Eski abonelik + token bilgisi */
    const eskiToken = _pushToken || "";
    let eskiToken2 = "";
    try {
      const k0 = await navigator.serviceWorker.getRegistration();
      if (k0) {
        const ab0 = await k0.pushManager.getSubscription();
        if (ab0) { try { await ab0.unsubscribe(); adim("Eski push aboneliği iptal edildi"); } catch (e) {} }
      }
    } catch (e) {}

    /* 2) Firestore'daki eski kayıtları temizle */
    for (const t of [eskiToken, eskiToken2]) {
      if (!t) continue;
      try {
        await deleteDoc(doc(db, "admin_push_tokens", t));
        rapor.eskiTokenSilindi = true;
        adim("Eski token Firestore'dan silindi");
      } catch (e) {}
    }

    /* 3) SW'yi güncelle — yeni sw.js (yerel test + loopback) hemen gelsin */
    try {
      const k = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
      if (k.update) { await k.update().catch(() => {}); adim("Service worker güncellendi"); }
      await navigator.serviceWorker.ready;
    } catch (e) { adim("SW güncellenemedi: " + (e && e.message)); }

    /* 4) Yeni abonelik + token */
    _pushToken = null;
    _messaging = null;
    const r = await pushBaslat(true);
    if (!r.ok) {
      rapor.sebep = r.sebep || "Yeniden kurulum başarısız";
      return rapor;
    }
    rapor.ok = true;
    rapor.yeniToken = r.token || "";
    adim("Yeni abonelik + FCM token alındı");

    /* 5) Doğrulama: yeni token Firestore'da var mı? */
    try {
      const snap = await getDoc(doc(db, "admin_push_tokens", rapor.yeniToken));
      adim(snap.exists() ? "Yeni token Firestore'a yazıldı ✓" : "⚠️ Yeni token Firestore'da GÖRÜNMÜYOR");
    } catch (e) { adim("Firestore doğrulaması yapılamadı"); }

    rapor.sebep = "Onarım tamamlandı.";
    return rapor;
  } catch (e) {
    rapor.sebep = (e && e.message) || "Onarım başarısız";
    return rapor;
  }
}

/* Test bildirimi iste — Worker'daki /push ucundan kendine gönder */
/* =====================================================================
   v111b — LOOPBACK PUSH TESTİ  (GERÇEK teslim kanıtı)
   ---------------------------------------------------------------------
   ESKİ HATA: pushTest() Worker'a token'ı gönderiyor, Worker FCM'e
   gönderiyor, FCM "200" diyor ve panel "✅ gönderildi" yazıyordu.
   Ama 200 = "kuyruğa aldım", "cihaz gösterdi" DEĞİL. Bu yüzden test
   her seferinde "başarılı" görünüp telefon susuyordu.

   YENİ YÖNTEM — KENDİNE GÖNDER, KENDİNİ DİNLE:
     1) Bu tarayıcı kendi token'ını Worker'a verir.
     2) Worker o token'a push atar.
     3) Push YİNE BU tarayıcının service worker'ına düşer.
     4) sw.js push olayını yakalar → sekmeye NURDIS_PUSH_ALINDI postalar.
     5) Bu fonksiyon o mesajı bekler.
   Mesaj gelmezse cevap DÜRÜST olur: "cihaza ULAŞMADI".
   ===================================================================== */
let _pushTestBekleyen = null;
let _pushTestSayac = 0;

/* sw.js'ten gelen "push alındı" mesajı; bir kez bağlanır */
function _pushTestDinleyiciKur() {
  if (!("serviceWorker" in navigator) || _pushTestDinleyiciKur.kuruldu) return;
  _pushTestDinleyiciKur.kuruldu = true;
  navigator.serviceWorker.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if (!d || d.tip !== "NURDIS_PUSH_ALINDI") return;
    if (_pushTestBekleyen && _pushTestBekleyen.id === d.testId) {
      _pushTestBekleyen.coz({ alindi: true, baslik: d.baslik || "", zaman: Date.now() });
      _pushTestBekleyen = null;
    }
  });
}

async function pushTest(sessizToken) {
  _pushTestDinleyiciKur();

  /* 1) ÖN KOŞUL — cihaz gerçekten hazır mı? (göndermeden önce ölç) */
  const durum = await pushDurum();
  const onKosulSorunlari = [];
  if (!durum.destek) onKosulSorunlari.push("Tarayıcı push desteklemiyor");
  if (durum.izin !== "granted") onKosulSorunlari.push("Bildirim izni kapalı (" + durum.izin + ")");
  if (!durum.abonelik) onKosulSorunlari.push("Push aboneliği YOK — düşmüş");
  const tok = sessizToken || _pushToken || durum.token || "";
  if (!tok) onKosulSorunlari.push("FCM token yok — 'Bu Cihazı Kaydet' gerekli");

  if (onKosulSorunlari.length) {
    /* Cihaz zaten hazır değilse göndermenin anlamı yok: DÜRÜST cevap */
    return {
      ok: false, durum: "cihaz-hazir-degil", alindi: false,
      sebep: onKosulSorunlari.join(" · "),
      onKosul: durum,
      cozum: durum.izin !== "granted"
        ? "Telefon/tarayıcı ayarlarından bildirim iznini açın."
        : (!durum.abonelik ? "Panelden '🔧 Aboneliği Onar' basın." : "Panelden 'Bu Cihazı Kaydet' basın.")
    };
  }

  /* 2) Loopback beklentisi kur */
  const testId = "t" + Date.now() + "-" + (++_pushTestSayac);
  const beklenti = new Promise((coz) => { _pushTestBekleyen = { id: testId, coz }; });

  /* 3) Worker'a gönder */
  let workerYanit = null, workerHata = null;
  try {
    const r = await fetch(WORKER_ADRES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "pushTest", token: tok, testId: testId,
        baslik: "✅ Diş Hekimi Ramazan Dağ — Test Bildirimi",
        metin: "Bu bildirimi görüyorsanız bildirimler çalışıyor."
      })
    });
    workerYanit = await r.json().catch(() => ({}));
  } catch (e) {
    workerHata = (e && e.message) || "istek hatası";
  }

  /* 4) SW'nin push'u almasını bekle (en fazla 20 sn) */
  const zamanAsimi = new Promise((coz) => setTimeout(() => coz({ alindi: false, zamanAsimi: true }), 20000));
  const sonuc = await Promise.race([beklenti, zamanAsimi]);
  _pushTestBekleyen = null;

  /* 5) DÜRÜST RAPOR */
  const fcmKabul = !!(workerYanit && (workerYanit.ok || workerYanit.durum === "gonderildi"));
  if (sonuc.alindi) {
    return {
      ok: true, durum: "teslim-edildi", alindi: true, testId: testId,
      sebep: "Cihaz bildirimi ALDI — push zinciri uçtan uca çalışıyor. ✅",
      worker: workerYanit
    };
  }
  let sebep, cozum;
  if (workerHata) {
    sebep = "Worker'a ulaşılamadı: " + workerHata;
    cozum = "İnternet bağlantınızı kontrol edin.";
  } else if (workerYanit && workerYanit.durum === "olu-token") {
    sebep = "FCM token ÖLÜ (kodu: " + (workerYanit.fcmKod || "?") + ") — abonelik düşmüş.";
    cozum = "Panelden '🔧 Aboneliği Onar' basın, sonra tekrar test edin.";
  } else if (workerYanit && workerYanit.durum === "hata") {
    sebep = "FCM hatası: " + (workerYanit.hata || "bilinmiyor");
    cozum = "Worker yapılandırmasını kontrol edin.";
  } else if (fcmKabul) {
    sebep = "FCM mesajı KABUL ETTİ ama cihaz 20 saniyede ALMADI. "
          + "Bu tam olarak 'sessiz arıza' — abonelik ölü veya bildirim izni kapalı.";
    cozum = "Kesin çözüm sırası: 1) Bildirim iznini kontrol et  2) '🔧 Aboneliği Onar'  3) Chrome'u pil optimizasyonundan çıkar  4) Tekrar test et.";
  } else {
    sebep = "Bilinmeyen durum: cihaz almadı, FCM yanıtı okunamadı (eski Worker deploy'u).";
    cozum = "Worker'ı güncelle, sonra tekrar test et.";
  }
  return {
    ok: false, durum: "cihaza-ulasmadi", alindi: false, testId: testId,
    sebep: sebep, cozum: cozum, worker: workerYanit,
    not: fcmKabul ? "FCM 'kabul etti' cevabı TESLİM DEĞİLDİR." : undefined
  };
}


/* =====================================================================
   v111c — YEREL BİLDİRİM TESTİ (FCM ve sunucu TAMAMEN devre dışı)
   ---------------------------------------------------------------------
   NEDEN: "pushGitti:1 ama telefon susuyor" durumunda iki ihtimal var:
     A) FCM mesajı teslim etmiyor (abonelik ölü / token sorunlu)
     B) Telefon/Chrome bildirimi hiç göstermiyor (izin/OS/pil)
   Bu test A'yı atlar: doğrudan service worker'a "bildirim göster" der.
   GOSTERILDIYSE → B elenir, suç FCM tesliminde.
   GOSTERILMEDIYSE → B kesin, kodda sorun yok.
   ===================================================================== */
let _yerelTestBekleyen = null;

/* v111d — yanit-yok DÜZELTMESİ
   ESKİ HATA: yalnız navigator.serviceWorker'a "message" dinleyicisi
   ekleniyordu. Sayfa SW tarafından CONTROL EDİLMİYORSA (yeni ziyaret /
   SW yeni güncellendi) bu olay HİÇ gelmez → "8 saniyede cevap vermedi".
   ÇÖZÜM: SW'nin kendisine kayıt ol (kayit.addEventListener) — controller
   gerekmez — ve mümkünse clients.claim() ile sayfayı devral. */
function _yerelTestDinleyiciKur(kayit) {
  const isleyici = (ev) => {
    const d = ev && ev.data;
    if (!d || d.tip !== "NURDIS_YEREL_TEST_SONUC") return;
    if (_yerelTestBekleyen) { _yerelTestBekleyen(d); _yerelTestBekleyen = null; }
  };
  try {
    if (kayit && kayit.addEventListener && !kayit.__nurdisDinleyici) {
      kayit.addEventListener("message", isleyici);
      kayit.__nurdisDinleyici = true;
    }
  } catch (e) {}
  try {
    if ("serviceWorker" in navigator && !_yerelTestDinleyiciKur.kuruldu) {
      navigator.serviceWorker.addEventListener("message", isleyici);
      _yerelTestDinleyiciKur.kuruldu = true;
    }
  } catch (e) {}
}

async function pushYerelTest() {
  try {
    if (!("serviceWorker" in navigator)) {
      return { ok: false, durum: "destek-yok", sebep: "Bu tarayıcı service worker desteklemiyor." };
    }
    const izin = (typeof Notification !== "undefined") ? Notification.permission : "yok";
    if (izin !== "granted") {
      return { ok: false, durum: "izin-yok", sebep: "Bildirim izni: " + izin,
               cozum: "Telefon/tarayıcı ayarlarından bildirim iznini açın." };
    }
    const kayit = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    /* yeni sw.js hemen devreye girsin */
    try { if (kayit.update) await kayit.update().catch(() => {}); } catch (e) {}
    await navigator.serviceWorker.ready;
    await new Promise((r2) => setTimeout(r2, 400));

    /* 🎯 DİNLEYİCİ: navigator DEĞİL, kayıt üzerinde — controller gerekmez */
    _yerelTestDinleyiciKur(kayit);

    const aktif = kayit.active || kayit.waiting || kayit.installing || navigator.serviceWorker.controller;
    if (!aktif) {
      return { ok: false, durum: "sw-yok", sebep: "Service worker aktif değil — sayfayı yenileyin.",
               cozum: "Sayfayı tamamen kapatıp yeniden açın." };
    }

    /* Sayfa SW tarafından kontrol edilmiyorsa, aktif SW'ye devralma emri ver */
    const kontrolEdiliyor = !!navigator.serviceWorker.controller;
    if (!kontrolEdiliyor) {
      try { aktif.postMessage({ tip: "NURDIS_CLAIM" }); } catch (e) {}
      await new Promise((r2) => setTimeout(r2, 300));
    }

    const beklenti = new Promise((coz) => { _yerelTestBekleyen = coz; });
    aktif.postMessage({
      tip: "NURDIS_YEREL_BILDIRIM_TEST",
      baslik: "🦷 Diş Hekimi Ramazan Dağ — YEREL TEST",
      govde: "Bu bildirimi görüyorsan telefon bildirim gösterebiliyor. Sorun FCM tesliminde."
    });

    const sonuc = await Promise.race([
      beklenti,
      new Promise((coz) => setTimeout(() => coz({ tip: "zaman-asimi" }), 8000))
    ]);

    if (sonuc.tip === "zaman-asimi") {
      return { ok: false, durum: "yanit-yok",
               sebep: "Service worker 8 saniyede cevap vermedi.",
               cozum: "Sayfayı yenileyip tekrar deneyin." };
    }
    if (sonuc.ok) {
      return { ok: true, durum: "gosterildi",
               sebep: "✅ Bildirim GÖSTERİLDİ. Telefon bildirim gösterebiliyor → "
                    + "sorun FCM tesliminde (abonelik ölü).",
               cozum: "Panelden '🔧 Aboneliği Onar' basın, sonra '📨 Test Bildirimi' deneyin." };
    }
    return { ok: false, durum: "gosterilemedi", hata: sonuc.hata,
             sebep: "❌ Bildirim GÖSTERİLEMEDİ: " + (sonuc.hata || "bilinmeyen"),
             cozum: "Bu bir TELEFON/OS engeli. Chrome → Bildirimler izni + pil optimizasyonunu kontrol edin." };
  } catch (e) {
    return { ok: false, durum: "hata", sebep: (e && e.message) || "bilinmeyen hata" };
  }
}

// Numaralar yalnızca özel yönetici koleksiyonunda tutulur. Aynı anda çalışan
// cihazlarda benzersizlik indeks belgesinin transaction içinde alınmasıyla sağlanır.
function hdRastgeleNo() { return String(Math.floor(Math.random()*100000)).padStart(5,'0'); }
async function hdNumaraliIslem(hastaId, yeniHasta, randevu, randevuId) {
  const hastaRef=hastaId ? doc(db,'clinic_patients',hastaId) : doc(collection(db,'clinic_patients'));
  const randevuRef=randevu ? (randevuId ? doc(db,'appointments',randevuId) : doc(collection(db,'appointments'))) : null;
  for(let deneme=0;deneme<60;deneme++) {
    const aday=hdRastgeleNo(), indis=doc(db,'clinic_patient_numbers',aday);
    try {
      return await runTransaction(db,async tx=>{
        const hasta=await tx.get(hastaRef);
        const randevuOnce=randevuRef ? await tx.get(randevuRef) : null;
        if(randevuOnce && randevuOnce.exists()) return {id:randevuOnce.data().patientId, randevuId:randevuRef.id, tekrar:true};
        if(yeniHasta && hasta.exists()) throw Error('Hasta kaydı zaten mevcut.');
        if(!yeniHasta && !hasta.exists()) throw Error('Hasta bulunamadı; listeyi yenileyin.');
        const kayit=yeniHasta || hasta.data();
        if (!yeniHasta && kayit.arsivli===true) throw Error('Bu dosya arşivde. Önce geri getirin.');
        let no=String(kayit.hastaNo||'');
        const yeniNumara=!/^\d{5}$/.test(no);
        if(yeniNumara) {
          const numara=await tx.get(indis);
          if(numara.exists()) { const e=Error('Numara çakışması');e.hdNoDolu=true;throw e; }
          no=aday;
        }
        if(yeniNumara)tx.set(indis,{hastaId:hastaRef.id});
        if(yeniHasta)tx.set(hastaRef,{...yeniHasta,hastaNo:no,olusturma:new Date().toISOString()});
        else if(yeniNumara)tx.update(hastaRef,{hastaNo:no});
        if(randevuRef)tx.set(randevuRef,{...randevu,patientId:hastaRef.id,hastaNo:no,
          name:[kayit.ad,kayit.soyad].filter(Boolean).join(' '),phone:kayit.telefon||'',createdAt:serverTimestamp()});
        return {id:hastaRef.id,hastaNo:no,randevuId:randevuRef?.id};
      });
    }catch(e){if(e.hdNoDolu)continue;throw e;}
  }
  throw Error('Benzersiz hasta numarası oluşturulamadı; yeniden deneyin.');
}

// Yöneticiye özel ilişkilendirme: kaynak kayıtları taşınmaz veya silinmez.
// Hiçbir zaman hasta tarafına okuma yetkisi vermez, mali hareket oluşturmaz.
function hbKimlikDogrula(v) {
  if(typeof v!=='string' || !v || v.includes('/') || v.length>1500)throw Error('Geçersiz kayıt kimliği.');
  return v;
}
function hbProfilOzet(p) { return {firstName:String(p.firstName||''),lastName:String(p.lastName||''),email:String(p.email||''),telefon:String(p.phone||'')}; }
function hbTedaviOzet(p) { return {userName:String(p.userName||''),treatmentName:String(p.treatmentName||''),date:String(p.date||'')}; }
function hbHastaOzet(p) { return {ad:String(p.ad||''),soyad:String(p.soyad||''),hastaNo:String(p.hastaNo||'')}; }
function hbAyniKimlik(a,b) { return !!b && Object.keys(a).every(k=>a[k]===b[k]); }
async function hbHesapBagla(hastaId, uid, beklenen, hastaBeklenen, ipucu, beklenenHastaTelefon) {
  hbKimlikDogrula(hastaId);hbKimlikDogrula(uid);
  const hastaRef=doc(db,'clinic_patients',hastaId), profilRef=doc(db,'user_profiles',uid), indis=doc(db,'clinic_account_links',uid);
  return runTransaction(db,async tx=>{
    const hasta=await tx.get(hastaRef), profil=await tx.get(profilRef), bag=await tx.get(indis);
    const randevu=ipucu ? await tx.get(doc(db,'appointments',hbKimlikDogrula(ipucu.id))) : null;
    if(!hasta.exists())throw Error('Hasta dosyası bulunamadı.');
    if(!hbAyniKimlik(hbHastaOzet(hasta.data()),hastaBeklenen) || (beklenenHastaTelefon!==undefined && String(hasta.data().telefon||'')!==beklenenHastaTelefon))throw Error('Hasta bilgileri değişti; dosyayı yenileyip tekrar doğrulayın.');
    if(!profil.exists())throw Error('Seçilen hesap profili bulunamadı; listeyi yenileyin.');
    if(auth.currentUser?.uid===uid)throw Error('Yönetici hesabı hasta hesabı olarak bağlanamaz.');
    if(!hbAyniKimlik(hbProfilOzet(profil.data()),beklenen))throw Error('Hesap bilgileri değişti. Tekrar seçip doğrulayın.');
    if(ipucu && (!randevu.exists() || randevu.data().uid!==uid || String(randevu.data().name||'')!==ipucu.name || String(randevu.data().phone||'')!==ipucu.phone))throw Error('Hesap randevusu değişti. Tekrar seçip doğrulayın.');
    if(String(profil.data().email||'').toLowerCase()===ADMIN_EMAIL.toLowerCase())throw Error('Yönetici hesabı hasta hesabı olarak bağlanamaz.');
    if(bag.exists() && bag.data().hastaId!==hastaId)throw Error('Bu hesap başka bir hasta dosyasına bağlı. Önce mevcut bağlantıyı kaldırın.');
    const onceki=String(hasta.data().hesapUid||'');
    if(onceki && onceki!==uid)throw Error('Önce bu dosyanın mevcut hesap bağlantısını kaldırın.');
    tx.set(indis,{hastaId,baglandi:serverTimestamp()});tx.update(hastaRef,{hesapUid:uid});
    return {uid};
  });
}
async function hbHesapAyir(hastaId, uid) {
  hbKimlikDogrula(hastaId);hbKimlikDogrula(uid);
  const hastaRef=doc(db,'clinic_patients',hastaId), indis=doc(db,'clinic_account_links',uid);
  return runTransaction(db,async tx=>{
    const hasta=await tx.get(hastaRef), bag=await tx.get(indis);
    if(!hasta.exists() || hasta.data().hesapUid!==uid)throw Error('Bağlantı değişmiş; dosyayı yenileyin.');
    if(bag.exists() && bag.data().hastaId!==hastaId)throw Error('Bağlantı tutarsız; işlem durduruldu.');
    if(bag.exists())tx.delete(indis);tx.update(hastaRef,{hesapUid:deleteField()});
  });
}
async function hbEskiTedaviDogrula(tedaviId) {
  hbKimlikDogrula(tedaviId);const snap=await getDocFromServer(doc(db,'treatments',tedaviId));
  if(!snap.exists() || snap.data().uid)throw Error('Eski tedavi bulunamadı veya bir hesaba bağlanmış.');
  return hbTedaviOzet(snap.data());
}
async function hbEskiTedaviBagla(hastaId, tedaviId, beklenen, hastaBeklenen) {
  hbKimlikDogrula(hastaId);hbKimlikDogrula(tedaviId);
  const hastaRef=doc(db,'clinic_patients',hastaId), kaynak=doc(db,'treatments',tedaviId), indis=doc(db,'clinic_legacy_links',tedaviId);
  return runTransaction(db,async tx=>{
    const hasta=await tx.get(hastaRef), tedavi=await tx.get(kaynak), bag=await tx.get(indis);
    if(!hasta.exists() || !tedavi.exists())throw Error('Hasta veya eski tedavi bulunamadı.');
    if(!hbAyniKimlik(hbHastaOzet(hasta.data()),hastaBeklenen))throw Error('Hasta bilgileri değişti; dosyayı yenileyip tekrar doğrulayın.');
    if(tedavi.data().uid)throw Error('Bu kayıt bir hasta hesabına bağlı; hesabı ilişkilendirin.');
    if(!hbAyniKimlik(hbTedaviOzet(tedavi.data()),beklenen))throw Error('Eski kayıt değişti; tekrar seçip doğrulayın.');
    if(bag.exists() && bag.data().hastaId!==hastaId)throw Error('Bu kayıt başka bir hasta dosyasına bağlı.');
    tx.set(indis,{hastaId,baglandi:serverTimestamp()});
  });
}
async function hbEskiTedaviAyir(hastaId, tedaviId) {
  hbKimlikDogrula(hastaId);hbKimlikDogrula(tedaviId);
  const ref=doc(db,'clinic_legacy_links',tedaviId);
  return runTransaction(db,async tx=>{const bag=await tx.get(ref);if(!bag.exists() || bag.data().hastaId!==hastaId)throw Error('Kayıt bağlantısı değişmiş.');tx.delete(ref);});
}
async function hbHesapListesi() {
  const snap=await getDocsFromServer(collection(db,'user_profiles'));const out=[];
  snap.forEach(d=>{const p=d.data();if(d.id!==auth.currentUser?.uid && String(p.email||'').toLowerCase()!==ADMIN_EMAIL.toLowerCase()){const o=hbProfilOzet(p);out.push({uid:d.id,...o,ad:[o.firstName,o.lastName].filter(Boolean).join(' ')});}});
  return out.sort((a,b)=>String(a.ad||a.email||a.uid).localeCompare(String(b.ad||b.email||b.uid),'tr'));
}
async function hbKayitlariGetir(hastaId) {
  hbKimlikDogrula(hastaId);const hastaRef=doc(db,'clinic_patients',hastaId);
  const hasta=await getDocFromServer(hastaRef);if(!hasta.exists())throw Error('Hasta dosyası bulunamadı.');
  const uid=String(hasta.data().hesapUid||'');
  const linkler=await getDocsFromServer(query(collection(db,'clinic_legacy_links'),where('hastaId','==',hastaId)));
  const tedaviler=await Promise.all(linkler.docs.map(d=>getDocFromServer(doc(db,'treatments',d.id))));
  const eski=tedaviler.filter(d=>d.exists() && !d.data().uid).map(d=>({id:d.id,...d.data(),bagTip:'manuel'}));
  let notlar=[],dosyalar=[],hesapTedaviler=[];
  if(uid) {
    const indis=await getDocFromServer(doc(db,'clinic_account_links',hbKimlikDogrula(uid)));
    if(!indis.exists() || indis.data().hastaId!==hastaId)throw Error('Hesap bağlantısı tutarsız; kayıtlar gösterilmedi.');
    const getir=async kol=>{const snap=await getDocsFromServer(query(collection(db,kol),where('uid','==',uid)));return snap.docs.map(d=>({id:d.id,...d.data()}));};
    [notlar,dosyalar,hesapTedaviler]=await Promise.all([getir('patient_notes'),getir('patient_files'),getir('treatments')]);
    const kontrol=await getDocFromServer(hastaRef), sonIndis=await getDocFromServer(doc(db,'clinic_account_links',uid));
    if(!kontrol.exists() || kontrol.data().hesapUid!==uid || !sonIndis.exists() || sonIndis.data().hastaId!==hastaId)throw Error('Hesap bağlantısı değişti; kayıtlar gösterilmedi.');
  }
  return {uid,eski,notlar,dosyalar,hesapTedaviler};
}

window.fb = {
  pushBaslat,
  pushDurum,
  pushOnar,
  pushTest,
  pushYerelTest,
  pushTokenAl: () => _pushToken,
  ready: true,
  musteriKayit, musteriGiris, sifreSifirla,
  silKullaniciVerileri, anonimlestirSiparis, hesapSilAuth,
  signInGoogle, adminSignIn, adminMfaDogrula, adminGoogleSignIn, signOutUser, onAuthChange,
  getRedirectResultSafe: () => _redirectHazir.then(() => _redirectSonucu),
  subscribeReviews: (cb) => subscribe("reviews", cb),
  addReview: (data) => addItem("reviews", data),
  subscribeProducts: (cb) => subscribe("products_custom", cb),
  addProduct: (data) => addItem("products_custom", data),
  /* =================================================================
     CANLI ZİYARETÇİ SAYACI — Firebase tabanlı
     -----------------------------------------------------------------
     NEDEN FIREBASE? Worker'daki Durable Object sürümü yazıldı ama
     deploy edilemedi (telefondan wrangler çalışmıyor). Firebase zaten
     bağlı olduğu için ekstra servis/deploy gerekmiyor.

     NASIL ÇALIŞIR?
       • Her ziyaretçi 30 sn'de bir "canli_ziyaretci/<oturumId>" belgesine
         son görülme zamanını yazar (tek belge, sürekli üzerine yazılır)
       • Sayaç, son 70 sn içinde yazmış oturumları sayar
       • Sekme arkadaysa nabız atmaz → yanlış sayı olmaz

     MALİYET: Her ziyaretçi dakikada 2 yazma + 1 okuma. Ücretsiz kota
     20.000 yazma/gün → günde ~10.000 ziyaretçiye kadar bedava.

     GİZLİLİK: Sadece rastgele oturum kimliği tutulur, IP/ad yok.
     KVKK: meşru menfaat kapsamında anonim istatistik, çerez gerektirmez.
     ================================================================= */
  /* ─── SİTE GENELİ ZİYARET ÖLÇÜMÜ (v92) ───────────────────────
     Aynı gün belgesine atomik sayaç yazar. Koleksiyon: gunluk_olcum
     Belge: YYYY-MM-DD  →  { ekran:3, telefon:1, gun:"2026-07-24" }
     Kişisel veri YOK: sadece sayı. Rıza kapısı olcum-panel.js'te.
     Firestore kuralı yoksa yazım sessizce başarısız olur (site bozulmaz).
  ─────────────────────────────────────────────────────────────── */
  olcumYaz: async (alan) => {
    try {
      const gun = new Date().toISOString().slice(0, 10);
      const ref = doc(db, "gunluk_olcum", gun);
      /* ⏱️ ZAMAN AŞIMI: ağ yoksa/yavaşsa arayüz TAKILMASIN. */
      const yazim = setDoc(ref, { [String(alan)] : increment(1), gun }, { merge: true });
      const sinir = new Promise((res) => setTimeout(() => res("zaman-asimi"), 5000));
      const sonuc = await Promise.race([yazim.then(() => "tamam"), sinir]);
      return sonuc === "tamam";
    } catch (e) { return false; }
  },

  olcumOku: async () => {
    try {
      const gun = new Date().toISOString().slice(0, 10);
      const okuma = getDoc(doc(db, "gunluk_olcum", gun));
      const sinir = new Promise((res) => setTimeout(() => res(null), 6000));
      const snap = await Promise.race([okuma, sinir]);
      if (!snap || !snap.exists || !snap.exists()) return null;
      return snap.data() || null;
    } catch (e) { return null; }
  },

  olcumSonGunler: async (n) => {
    try {
      const adet = Math.max(1, Math.min(31, Number(n) || 7));
      const gunler = [];
      const simdi = new Date();
      for (let i = 0; i < adet; i++) {
        const d = new Date(simdi.getTime() - i * 86400000);
        gunler.push(d.toISOString().slice(0, 10));
      }
      const okuma = Promise.all(gunler.map((g) => getDoc(doc(db, "gunluk_olcum", g))
        .then((s) => ({ gun: g, veri: s && s.exists && s.exists() ? (s.data() || {}) : null }))
        .catch(() => ({ gun: g, veri: null }))));
      const sinir = new Promise((res) => setTimeout(() => res(null), 8000));
      const sonuc = await Promise.race([okuma, sinir]);
      return Array.isArray(sonuc) ? sonuc : [];
    } catch (e) { return []; }
  },

  canliNabiz: async (oturum) => {
    if (!oturum) return false;
    try {
      await setDoc(doc(db, "canli_ziyaretci", String(oturum).slice(0, 48)), {
        son: Date.now()
      });
      return true;
    } catch (e) { return false; }
  },

  canliSayi: async () => {
    try {
      const esik = Date.now() - 70000;
      const snap = await getDocs(collection(db, "canli_ziyaretci"));
      let n = 0;
      snap.forEach((d) => {
        const v = d.data() || {};
        if (typeof v.son === "number" && v.son > esik) n++;
      });
      return n;
    } catch (e) { return null; }
  },

  subscribeAppointments: (cb) => subscribe("appointments", cb),
  addAppointment: (data) => addItem("appointments", data),
  /* İade / değişim talepleri */
  subscribeIade: (cb) => subscribe("returns", cb),
  addIade: (data) => addItem("returns", data),
  updateIade: (id, veri) => updateDoc(doc(db, "returns", id), { ...veri, guncelleme: new Date().toISOString() }),
  deleteIade: (id) => deleteDoc(doc(db, "returns", id)),

  /* Ürün yorumları */
  subscribeUrunYorum: (cb) => subscribe("product_reviews", cb),
  addUrunYorum: (data) => addItem("product_reviews", data),
  deleteUrunYorum: (id) => deleteDoc(doc(db, "product_reviews", id)),

  subscribeOrders: (cb) => subscribe("orders", cb),
  addOrder: (data) => addItem("orders", data),
  /* Sipariş yönetimi (Trendyol mantığı) — yönetici günceller/siler */
  updateOrder: (id, veri) => updateDoc(doc(db, "orders", id), { ...veri, guncelleme: new Date().toISOString() }),
  deleteOrder: (id) => deleteDoc(doc(db, "orders", id)),

  /* Randevu yönetimi — SİLME VE DURUM DEĞİŞİKLİĞİ
     ÖNEMLİ: Bu iki fonksiyon eksikti. Silme sadece tarayıcıda oluyordu,
     sayfa yenilenince Firestore'dan geri geliyordu. */
  updateAppointment: (id, veri) => updateDoc(doc(db, "appointments", id), { ...veri, guncelleme: new Date().toISOString() }),
  // Gerçek belgeyi sunucudan işlem içinde oku: olmayan bir ID için sahte başarı verme.
  deleteAppointment: (id) => runTransaction(db, async tx => {
    const ref=doc(db,"appointments",id), snap=await tx.get(ref);
    if(!snap.exists()) throw new Error("Randevu sunucuda bulunamadı. Listeyi yenileyip tekrar deneyin.");
    tx.delete(ref);
  }),
  addMessage: (data) => addItem("messages", data),
  // Hasta portalı
  subscribePatientFiles: (uid, cb) => window.fb.subscribeMine("patient_files", uid, cb),
  addPatientFile: (data) => addItem("patient_files", data),
  deletePatientFile: (id) => deleteItem("patient_files", id),
  subscribePatientNotes: (uid, cb) => window.fb.subscribeMine("patient_notes", uid, cb),
  addPatientNote: (data) => addItem("patient_notes", data),
  deletePatientNote: (id) => deleteItem("patient_notes", id),
  subscribeServiceVideos: (cb) => subscribeMap("service_videos", cb),
  setServiceVideo: (id, url) => setMapValue("service_videos", id, url),
  subscribeProductImages: (cb) => subscribeMap("product_images", cb),
  setProductImage: (id, url) => setMapValue("product_images", id, url),
  subscribeDeviceVideos: (cb) => subscribeMap("device_videos", cb),
  setDeviceVideo: (id, url) => setMapValue("device_videos", id, url),
  replyToReview: (id, text) => replyToReview(id, text),
  deleteReview: (id) => deleteItem("reviews", id),
  addToBlockedUsers: (uid) => addToBlockedUsers(uid),
  removeFromBlockedUsers: (uid) => removeFromBlockedUsers(uid),
  subscribeBlockedUsers: (cb) => subscribeBlockedUsers(cb),
  setSocialMedia: (id, url) => setSocialMedia(id, url),
  subscribeSocialMedia: (cb) => subscribeSocialMedia(cb),
  // Profil sistemi
  saveUserProfile: (uid, profile) => saveUserProfile(uid, profile),
  loadUserProfile: (uid) => loadUserProfile(uid),
  saveBrushStreak: (uid, data) => saveBrushStreak(uid, data),
  loadBrushStreak: (uid) => loadBrushStreak(uid),
  setBrushingVideo: (url) => setBrushingVideo(url),
  subscribeBrushingVideo: (cb) => subscribeBrushingVideo(cb),
  subscribeHealthTips: (cb) => subscribeHealthTips(cb),
  addHealthTip: (text) => addHealthTip(text),
  subscribeAnnouncements: (cb) => subscribeAnnouncements(cb),
  addAnnouncement: (data) => addAnnouncement(data),
  deleteAnnouncement: (id) => deleteAnnouncement(id),
  updateAnnouncement: (id, data) => updateAnnouncement(id, data),
  addAccountingEntry: (data) => addAccountingEntry(data),
  subscribeAccountingIncomes: (cb) => subscribeAccounting("income", cb),
  subscribeAccountingExpenses: (cb) => subscribeAccounting("expense", cb),
  /* Anlık oturum — yönetici kapısı bunu sunucudan doğrular */
  /* App Check durumu — teşhis için */
  appCheckDurum: () => ({
    siteKeyVar: !!RECAPTCHA_SITE_KEY,
    baslatildi: !!appCheck,
    saglayici: APPCHECK_PROVIDER
  }),
  getCurrentUser: () => {
    const u = auth.currentUser;
    return u ? { uid: u.uid, email: u.email, isAdmin: u.email === ADMIN_EMAIL } : null;
  },
  signOutNow: () => signOut(auth),
  /* Denetim kaydı — kim ne zaman ne yaptı (yalnızca yönetici yazar/okur) */
  addAdminLog: (kayit) => addDoc(collection(db, "admin_log"),
    { ...kayit, createdAt: serverTimestamp() }),
  saveAccountingData: (data) => setDoc(doc(db, "settings", "accounting"), data),
  loadAccountingData: () => getDoc(doc(db, "settings", "accounting")),
  tedaviFiyatlariniDegistir: async (degisen,beklenen) => {
    const u=auth.currentUser;
    if(!u || u.email!==ADMIN_EMAIL || !degisen || typeof degisen!=="object" || !beklenen || typeof beklenen!=="object") throw Error("Yönetici oturumu doğrulanamadı.");
    const names=Object.keys(degisen);
    if(!names.length || names.length>500 || names.some(k=>!k || k.length>100 || ["__proto__","prototype","constructor"].includes(k) || (degisen[k]!==null && (typeof degisen[k]!=="number" || !Number.isFinite(degisen[k]) || degisen[k]<0)))) throw Error("Fiyat verisi geçersiz.");
    const privateRef=doc(db,"settings","accounting"), publicRef=doc(db,"public","klinik");
    return runTransaction(db,async tx=>{
      const privateDoc=await tx.get(privateRef), publicDoc=await tx.get(publicRef);
      if(!privateDoc.exists() || !publicDoc.exists()) throw Error("Fiyat belgeleri bulunamadı; başka kayıtlara dokunulmadı.");
      const old=privateDoc.data().treatmentPrices || {};
      if(typeof old!=="object" || Array.isArray(old))throw Error("Mevcut fiyat listesi geçersiz.");
      for(const name of names){
        const expected=beklenen[name], exists=Object.prototype.hasOwnProperty.call(old,name);
        if(!expected || !!expected.var!==exists || (exists && !Object.is(old[name],expected.deger))) throw Error("Fiyat listesi başka bir cihazda değişti.");
      }
      const next={...old,...degisen};
      tx.update(privateRef,{treatmentPrices:next});
      tx.update(publicRef,{treatmentPrices:next});
      return next;
    });
  },

  /* --- HALKA AÇIK KLİNİK VERİSİ ---
     Finansal veri (ciro, gider, personel maaşı) ile hasta kataloğu AYNI
     dokümanda tutulmamalı. Halka açık kısım burada, özel kısım
     settings/accounting'te (sadece yönetici). */
  savePublicData: (data) => setDoc(doc(db, "public", "klinik"), data),
  loadPublicData: () => getDoc(doc(db, "public", "klinik")),

  /* --- KENDİ KAYITLARIM ---
     Hasta yalnızca kendi kayıtlarını okuyabilir. Koleksiyonun tamamını
     çekmek güvenlik kuralı tarafından reddedilir (ve reddedilmelidir). */
  subscribeMine: (col, uid, cb) => {
    if (!uid) { cb([]); return () => {}; }
    const q = query(collection(db, col), where("uid", "==", uid));
    return onSnapshot(q,
      (snap) => { const items = []; snap.forEach(d => items.push({ id: d.id, ...d.data() })); cb(items); },
      () => cb([])
    );
  },
  /* --- MEDYA DEPOSU ---
     Firestore tek doküman limiti 1 MB. Doktor fotoğrafı, diploma, ürün görseli
     gibi base64 medyalar settings/accounting içine gömülürse limit kısa sürede
     aşılır ve TÜM bulut senkronu sessizce durur. Bu yüzden her medya kendi
     dokümanında tutulur: settings/doktor_<id>, settings/urun_<id>
     Aynı `settings/{id}` kuralı bunları da kapsar — ek kural gerekmez. */
  saveMedya: (tur, id, data) => setDoc(doc(db, "settings", `${tur}_${id}`), data),
  loadMedya: (tur, id) => getDoc(doc(db, "settings", `${tur}_${id}`)),
  deleteMedya: (tur, id) => deleteDoc(doc(db, "settings", `${tur}_${id}`)).catch(() => {}),
  deleteHealthTip: (id) => deleteHealthTip(id),
  /* Klinik hasta dosyası: varsayılan Firestore kuralı yalnız admin'e izin verir.
     Kişisel veriler public/klinik veya localStorage'a yazılmaz. */
  hdHastalariDinle: (cb, hata) => onSnapshot(collection(db,"clinic_patients"), snap => {
    const list=[]; snap.forEach(d=>list.push({id:d.id,...d.data()}));
    list.sort((a,b)=>String(a.ad||'').localeCompare(String(b.ad||''),'tr')); cb(list);
  }, hata),
  hbHesapListesi, hbHesapBagla, hbHesapAyir, hbEskiTedaviDogrula, hbEskiTedaviBagla, hbEskiTedaviAyir, hbKayitlariGetir,
  hdHastaEkle: data => hdNumaraliIslem(null,data,null,null),
  hdHastaNoAta: id => hdNumaraliIslem(id,null,null,null),
  hdRandevuId: () => doc(collection(db,'appointments')).id,
  hdRandevuOlustur: (hastaId,yeniHasta,randevu,randevuId) => hdNumaraliIslem(hastaId,yeniHasta,randevu,randevuId),
  hdHastaGuncelle: (id,data) => updateDoc(doc(db,"clinic_patients",id), {...data,guncelleme:new Date().toISOString()}),
  // Yalnız durum alanı değişir; alt koleksiyonlar, randevular ve mali kayıtlar silinmez.
  hdHastaArsivDurumu: async (id, arsivle) => {
    const user=auth.currentUser;
    if(!user || user.email!==ADMIN_EMAIL || typeof id!=='string' || !id || id.includes('/') || typeof arsivle!=='boolean') throw Error('Yönetici oturumu doğrulanamadı.');
    const ref=doc(db,'clinic_patients',id);
    return runTransaction(db,async tx=>{
      const eski=await tx.get(ref);
      if(!eski.exists()) throw Error('Hasta dosyası bulunamadı.');
      if((eski.data().arsivli===true)===arsivle) throw Error('Dosya durumu zaten değişmiş; listeyi yenileyin.');
      const degisim=arsivle?{arsivli:true,arsivZamani:serverTimestamp(),arsivleyenUid:user.uid}:{arsivli:false,arsivdenDonusZamani:serverTimestamp(),arsivdenDondurenUid:user.uid};
      tx.update(ref,degisim);
    });
  },
  hdOlaylariDinle: (id,cb,hata) => onSnapshot(collection(db,"clinic_patients",id,"events"), {includeMetadataChanges:true}, snap=>{const list=[];snap.forEach(d=>list.push({id:d.id,...d.data()}));cb(list,!snap.metadata.fromCache && !snap.metadata.hasPendingWrites);},hata),
  hdOlaylariSunucudanGetir: async id => {
    const snap=await getDocsFromServer(collection(db,"clinic_patients",id,"events"));
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) throw new Error('Mali hareketler sunucudan doğrulanamadı.');
    const list=[]; snap.forEach(d=>list.push({id:d.id,...d.data()})); return list;
  },
  // İstek kimliği sabit tutulur; ağ hatası sonrası aynı plan ikinci kez yazılmaz.
  hdYeniPlanId: id => doc(collection(db,"clinic_patients",id,"events")).id,
  hdPlanEkle: (id,planId,data) => runTransaction(db, async tx => {
    const ref=doc(db,"clinic_patients",id,"events",planId), eski=await tx.get(ref);
    if(eski.exists()) throw new Error('Bu plan daha önce kaydedilmiş olabilir. Hasta dosyasını kontrol edin.');
    tx.set(ref,{...data,rev:1,zaman:new Date().toISOString(),sunucuZamani:serverTimestamp()});
  }),
  hdPlanGuncelle: (id,planId,rev,data) => runTransaction(db, async tx => {
    const ref=doc(db,"clinic_patients",id,"events",planId), eski=await tx.get(ref);
    if(!eski.exists() || eski.data().tip!=='tedavi_plani') throw new Error('Plan artık bulunamıyor.');
    if((Number(eski.data().rev)||1)!==rev) throw new Error('Plan başka bir yerde değiştirildi. Listeyi yenileyip tekrar açın.');
    tx.update(ref,{...data,rev:rev+1,guncellemeZamani:serverTimestamp()});
  }),
  hdPlanIptal: (id,planId,rev) => runTransaction(db, async tx => {
    const ref=doc(db,"clinic_patients",id,"events",planId), eski=await tx.get(ref);
    if(!eski.exists() || eski.data().tip!=='tedavi_plani') throw new Error('Plan artık bulunamıyor veya zaten iptal edilmiş.');
    if((Number(eski.data().rev)||1)!==rev) throw new Error('Plan başka bir yerde değiştirildi. Listeyi yenileyip tekrar deneyin.');
    tx.update(ref,{tip:'tedavi_plani_iptal',rev:rev+1,iptalZamani:serverTimestamp()});
  }),
  hdOlayEkle: (id,data) => addDoc(collection(db,"clinic_patients",id,"events"),{...data,sunucuZamani:serverTimestamp()}),
  hdOlayGuncelle: (id,olayId,data) => updateDoc(doc(db,"clinic_patients",id,"events",olayId),{...data,guncellemeZamani:serverTimestamp()}),
  /* v140 — HATIRLATICILAR (js/hatirlatici.js). Yazma izni: firestore.rules → match /{document=**} (yalnız yönetici). */
  hatirlaticiDinle: (cb,hata) => onSnapshot(query(collection(db,"clinic_reminders"),orderBy("zamanMs")), s => cb(s.docs.map(d => ({id:d.id,...d.data()}))), hata),
  hatirlaticiEkle: data => addDoc(collection(db,"clinic_reminders"),{...data,olusturma:serverTimestamp()}),
  hatirlaticiGuncelle: (id,data) => updateDoc(doc(db,"clinic_reminders",id),{...data,guncelleme:serverTimestamp()}),
  hatirlaticiSil: id => deleteDoc(doc(db,"clinic_reminders",id)),
  hdDosyalariDinle: (id,cb,hata) => onSnapshot(collection(db,"clinic_patients",id,"files"),snap=>{const list=[];snap.forEach(d=>list.push({id:d.id,...d.data()}));cb(list);},hata),
  hdDosyaEkle: async (id,paket) => {
    // Her parça Firestore 1 MiB belge sınırının altında; tek batch atomiktir.
    const veriler=String(paket.data || ''), parcaBoyu=500000;
    if (!veriler.startsWith('data:application/pdf;base64,JVBERi0') || veriler.length>7100000) throw new Error('PDF geçersiz veya çok büyük.');
    const parcaSayisi=Math.ceil(veriler.length/parcaBoyu), ref=doc(collection(db,"clinic_patients",id,"files"));
    const batch=writeBatch(db);
    batch.set(ref,{ad:paket.ad,zaman:paket.zaman,parcaSayisi});
    for(let i=0;i<parcaSayisi;i++) batch.set(doc(db,"clinic_patients",id,"file_contents",ref.id+'_'+String(i).padStart(3,'0')),{parca:veriler.slice(i*parcaBoyu,(i+1)*parcaBoyu)});
    await batch.commit(); return {id:ref.id};
  },
  hdDosyaGetir: async (id,dosyaId) => {
    const meta=await getDoc(doc(db,"clinic_patients",id,"files",dosyaId));
    if (!meta.exists()) return null;
    const n=meta.data().parcaSayisi;
    if(!Number.isInteger(n) || n<1 || n>15) throw new Error('PDF parça bilgisi geçersiz.');
    const list=await Promise.all(Array.from({length:n},(_,i)=>getDoc(doc(db,"clinic_patients",id,"file_contents",dosyaId+'_'+String(i).padStart(3,'0')))));
    if(list.some(x=>!x.exists() || typeof x.data().parca!=='string')) throw new Error('PDF parçası eksik.');
    return {data:list.map(x=>x.data().parca).join('')};
  },
  subscribeTreatments: (cb) => subscribeTreatments(cb),
  addTreatment: (data) => addTreatment(data),
  updateTreatment: (id, veri) => updateTreatment(id, veri),
  deleteTreatment: (id) => deleteTreatment(id),
};

window.dispatchEvent(new Event("fb-ready"));
