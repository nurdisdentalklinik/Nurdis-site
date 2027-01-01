/* =====================================================================
   NUR DİŞ — EK BÖLÜM (Cloudflare Dashboard'a AYRI yapıştırılır)
   =====================================================================
   ⚠️ BU DOSYA TEK BAŞINA ÇALIŞMAZ. "Nurdis-ana" Worker'ına servis
   bağı (service binding) ile bağlanır:
        PUSH.bildir(...)      → push gönderir
        PUSH.randevuBildir(...) → randevu/sipariş/iade/mesaj bildirimi

   NASIL KURULUR:
     1) Cloudflare → Workers & Pages → Create → Worker
        Ad: "Nurdis-bildirim"
     2) Bu dosyanın TAMAMINI kodu yapıştır → Deploy
     3) "Nurdis-ana" worker'ı → Settings → Bindings → Add → Service binding
        Variable name: PUSH
        Service: Nurdis-bildirim
     4) "Nurdis-ana" worker'ı → Settings → Variables and Secrets:
        FCM_PROJECT_ID, FCM_SA_EMAIL, FCM_SA_KEY, RESEND_KEY, BILDIRIM_EPOSTA

   Avantaj: koca cloudflare-worker.js dosyasına DOKUNMAYA GEREK YOK.
   İki küçük dosya, mobilde kolay yapıştırılır.
   ===================================================================== */




/* ---------- JWT imzalama (RS256) — Web Crypto ile, kütüphane yok ---------- */

function b64url(veri) {
  const s = typeof veri === "string" ? veri : String.fromCharCode.apply(null, new Uint8Array(veri));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemCoz(pem) {
  const govde = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\s+/g, "");
  const ham = atob(govde);
  const dizi = new Uint8Array(ham.length);
  for (let i = 0; i < ham.length; i++) dizi[i] = ham.charCodeAt(i);
  return dizi.buffer;
}

async function erisimJetonu(env) {
  const simdi = Math.floor(Date.now() / 1000);
  const basliklar = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const icerik = b64url(JSON.stringify({
    iss: env.FCM_SA_EMAIL,
    scope: "https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: simdi,
    exp: simdi + 3600
  }));

  const imzalanacak = new TextEncoder().encode(basliklar + "." + icerik);
  const anahtar = await crypto.subtle.importKey(
    "pkcs8",
    pemCoz(env.FCM_SA_KEY),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const imza = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", anahtar, imzalanacak);
  const jwt = basliklar + "." + icerik + "." + b64url(imza);

  const yanit = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=" + jwt
  });
  if (!yanit.ok) throw new Error("Jeton alınamadı: " + yanit.status);
  const veri = await yanit.json();
  return veri.access_token;
}

/* ---------- Firestore'dan kayıtlı token'ları oku ---------- */

async function pushTokenlari(env, jeton) {
  const url = "https://firestore.googleapis.com/v1/projects/" + env.FCM_PROJECT_ID +
              "/databases/(default)/documents/admin_push_tokens?pageSize=100";
  const yanit = await fetch(url, { headers: { Authorization: "Bearer " + jeton } });
  if (!yanit.ok) return [];
  const veri = await yanit.json();
  return (veri.documents || [])
    .map(d => d.fields && d.fields.token && d.fields.token.stringValue)
    .filter(Boolean);
}

/* ---------- Tek bir cihaza bildirim gönder ----------

   ⚠️ v111 — DÜRÜST YANIT
   ÖNCEKİ HATA: fonksiyon yalnızca `yanit.ok` döndürüyordu. FCM, aboneliği
   ölmüş bir cihaz için de HTTP 200 döner (mesajı kabul eder, teslim
   edemez). Bu yüzden panel "push:1 — gönderildi" diyordu ama telefona
   hiçbir şey düşmüyordu. Sessiz arıza.

   ARTIK: yanıt gövdesi okunur ve SINIFLANDIRILIR:
     gonderildi → FCM kabul etti (cihazda gösterileceği GARANTİ DEĞİL)
     olu-token  → UNREGISTERED/INVALID_ARGUMENT → cihaz kaydı ölmüş
     hata       → diğer hatalar (kota, auth, yapılandırma)
   ------------------------------------------------------------------ */

async function fcmGonder(env, jeton, cihazToken, baslik, govde, tur) {
  const url = "https://fcm.googleapis.com/v1/projects/" + env.FCM_PROJECT_ID + "/messages:send";
  const govdeJson = {
    message: {
      token: cihazToken,
      notification: { title: baslik, body: govde },
      data: Object.assign({ tur: tur || "genel", url: "./index.html" }, ekVeri || {}),
      webpush: {
        headers: { Urgency: "high", TTL: "86400" },
        fcm_options: { link: "https://nurdisdentalklinik.github.io/Nurdis-site/index.html" },
        notification: {
          icon: "https://nurdisdentalklinik.github.io/Nurdis-site/icon-192.png",
          badge: "https://nurdisdentalklinik.github.io/Nurdis-site/icon-192.png",
          vibrate: [300, 120, 300, 120, 300],
          requireInteraction: false,
          tag: "nurdis-" + (tur || "genel") + "-" + Date.now()
        }
      }
    }
  };

  try {
    const yanit = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + jeton, "Content-Type": "application/json" },
      body: JSON.stringify(govdeJson)
    });

    const metin = await yanit.text();
    let veri = {};
    try { veri = JSON.parse(metin); } catch (e) {}

    if (yanit.ok) {
      return { durum: "gonderildi", mesajId: veri.name || "", http: yanit.status };
    }

    /* Hata sınıflandırma — FCM hata kodları */
    const hata = (veri.error && veri.error.status) || "";
    const ayrinti = (veri.error && veri.error.details && veri.error.details[0]) || {};
    const fcmKod = ayrinti.errorCode || "";

    const oluKodlar = ["UNREGISTERED", "INVALID_ARGUMENT", "NOT_FOUND", "SENDER_ID_MISMATCH"];
    const olu = oluKodlar.includes(fcmKod) ||
                hata === "NOT_FOUND" ||
                hata === "INVALID_ARGUMENT" ||
                /not a valid FCM registration token|Requested entity was not found/i.test(metin);

    return {
      durum: olu ? "olu-token" : "hata",
      http: yanit.status,
      hata: hata || "HTTP " + yanit.status,
      fcmKod: fcmKod,
      mesaj: metin.slice(0, 300)
    };
  } catch (e) {
    return { durum: "hata", hata: (e && e.message) || "istek hatası" };
  }
}

/* Ortak gönderici — AYRINTILI SONUÇ döner
   { gonderildi, oluToken[], hatalar[], toplam }  */
async function bildirimPushGonderDetay(env, baslik, govde, tur) {
  const sonuc = { gonderildi: 0, oluToken: [], hatalar: [], toplam: 0 };
  try {
    if (!env || !env.FCM_SA_EMAIL || !env.FCM_SA_KEY || !env.FCM_PROJECT_ID) {
      sonuc.hatalar.push("FCM yapılandırması eksik (FCM_SA_EMAIL / FCM_SA_KEY / FCM_PROJECT_ID)");
      return sonuc;
    }
    const jeton = await erisimJetonu(env);
    const tokenlar = await pushTokenlari(env, jeton);
    sonuc.toplam = tokenlar.length;

    for (const t of tokenlar) {
      const r = await fcmGonder(env, jeton, t, baslik, govde, tur);
      if (r.durum === "gonderildi") sonuc.gonderildi++;
      else if (r.durum === "olu-token") sonuc.oluToken.push({ token: t, kod: r.fcmKod || r.hata });
      else sonuc.hatalar.push(r.hata + (r.fcmKod ? " / " + r.fcmKod : ""));
    }

    /* Ölü token'ları Firestore'dan sil — her seferinde FCM'i meşgul etmesin */
    for (const x of sonuc.oluToken) {
      try {
        await fetch("https://firestore.googleapis.com/v1/projects/" + env.FCM_PROJECT_ID +
          "/databases/(default)/documents/admin_push_tokens/" + encodeURIComponent(x.token),
          { method: "DELETE", headers: { Authorization: "Bearer " + jeton } });
        console.log("[ek] olu token silindi:", x.token.slice(0, 20), x.kod);
      } catch (e) {}
    }
    return sonuc;
  } catch (e) {
    sonuc.hatalar.push((e && e.message) || "bilinmeyen hata");
    return sonuc;
  }
}

/* Eski imza korunur (ana worker sayı bekliyor) */
async function bildirimPushGonder(env, baslik, govde, tur) {
  const r = await bildirimPushGonderDetay(env, baslik, govde, tur);
  return r.gonderildi;
}

/* Tek cihaza test gönderimi */
async function tekCihazTest(env, token, baslik, metin, testId) {
  try {
    if (!token) return { ok: false, sebep: "Cihaz token'ı yok — önce 'Bu Cihazı Kaydet' yapın." };
    const jeton = await erisimJetonu(env);
    const r = await fcmGonder(env, jeton, token, baslik || "Diş Hekimi Ramazan Dağ", metin || "Test", "test", testId ? { testId: testId } : null);
    if (r.durum === "gonderildi") {
      return { ok: true, durum: r.durum, mesajId: r.mesajId,
               not: "FCM mesajı kabul etti (teslim DEĞİL). Tarayıcı loopback dinliyor: push cihaza düşerse testId ile eşleşip \"cihaz ALDI\" sonucu döner." };
    }
    return { ok: false, durum: r.durum, hata: r.hata, fcmKod: r.fcmKod, mesaj: r.mesaj };
  } catch (e) {
    return { ok: false, hata: (e && e.message) || "hata" };
  }
}

/* =====================================================================
   SERVİS BAĞLANTISI (ana worker bu uçları çağırır)
   ===================================================================== */

export default {
  async fetch(request, env) {
    let govde = {};
    try { govde = await request.json(); } catch (e) {}

    const islem = govde.islem || "bildir";
    const baslik = String(govde.baslik || "Diş Hekimi Ramazan Dağ").slice(0, 120);
    const metin = String(govde.metin || "").slice(0, 300);
    const tur = String(govde.tur || "genel").slice(0, 30);

    if (islem === "push") {
      const r = await bildirimPushGonderDetay(env, baslik, metin, tur);
      return Response.json({
        ok: true, pushGitti: r.gonderildi, toplam: r.toplam,
        oluToken: r.oluToken.length, hatalar: r.hatalar,
        uyari: r.toplam === 0 ? "Kayıtlı cihaz yok — panelden 'Bu Cihazı Kaydet' yapın."
              : (r.gonderildi === 0 ? "Hiçbir cihaza ulaşılamadı — token'lar ölü olabilir." : "")
      });
    }

    if (islem === "pushTest") {
      const r = await tekCihazTest(env, govde.token, baslik, metin, govde.testId);
      return Response.json(r);
    }

    if (islem === "eposta") {
      const ok = await epostaGonder(env, baslik, govde.html || metin);
      return Response.json({ ok: true, epostaGitti: ok });
    }

    /* varsayılan: push + e-posta */
    const sayi = await bildirimPushGonder(env, baslik, metin, tur);
    const eposta = govde.html ? await epostaGonder(env, baslik, govde.html) : false;
    return Response.json({ ok: true, pushGitti: sayi, epostaGitti: eposta });
  }
};

/* Basit e-posta gönderici (Resend) */
async function epostaGonder(env, konu, html) {
  try {
    const anahtar = (env && env.RESEND_KEY) || "";
    const hedef = (env && env.BILDIRIM_EPOSTA) || "";
    if (!anahtar || !hedef) return false;
    const y = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + anahtar, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Dis Hekimi Ramazan Dag Bildirim <onboarding@resend.dev>",
        to: [hedef], subject: konu, html: html || konu
      })
    });
    return y.ok;
  } catch (e) { return false; }
}
