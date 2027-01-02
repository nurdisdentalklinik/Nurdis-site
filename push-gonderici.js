/* =====================================================================
   v107c — PUSH BİLDİRİM GÖNDERİCİ (Cloudflare Worker'a eklenecek bölüm)

   AMAÇ: Yeni randevu / sipariş / iade talebi geldiğinde, uygulama KAPALI
   olsa bile yöneticinin telefonuna bildirim düşürmek.

   NASIL ÇALIŞIR:
     1) Yönetici panelinde "Bu Cihazı Kaydet" → tarayıcı FCM token'ı alır
        → Firestore'a `admin_push_tokens/{token}` olarak yazılır.
     2) Bu Worker ucu token'ları Firestore'dan okur (REST API, API key ile)
        ve FCM v1 API'sine bildirim gönderir.

   GEREKLİ SECRET'LAR (Cloudflare panel → Settings → Variables):
     FCM_SA_EMAIL    → Firebase service account e-posta (…@….iam.gserviceaccount.com)
     FCM_SA_KEY      → Service account PRIVATE KEY (-----BEGIN PRIVATE KEY-----…)
     FCM_PROJECT_ID  → nur-dis-klinik
     FIREBASE_API_KEY→ AIzaSyDbLNDyGs-9TQkdEwd85SeR464gIjNipog (public, zaten sitede)

   ⚠️ Service account JSON'ı Firebase Konsolu'ndan indirilir:
      Project settings → Service accounts → Generate new private key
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

/* ---------- Tek bir cihaza bildirim gönder ---------- */

async function fcmGonder(env, jeton, cihazToken, baslik, govde, tur) {
  const url = "https://fcm.googleapis.com/v1/projects/" + env.FCM_PROJECT_ID + "/messages:send";
  const yanit = await fetch(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + jeton, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        token: cihazToken,
        notification: { title: baslik, body: govde },
        data: { tur: tur || "genel" },
        webpush: {
          fcm_options: { link: "https://nurdisdentalklinik.github.io/Nurdis-site/index.html" },
          notification: {
            icon: "https://nurdisdentalklinik.github.io/Nurdis-site/icon-192.png?v=160",
            badge: "https://nurdisdentalklinik.github.io/Nurdis-site/icon-192.png?v=160",
            vibrate: [300, 120, 300, 120, 300],
            tag: "nurdis-" + (tur || "genel") + "-" + Date.now()
          }
        }
      }
    })
  });
  return yanit.ok;
}

/* ---------- DIŞARI AÇILAN UÇ ----------
   POST /push   { baslik, govde, tur }
   Yetki: Authorization: Bearer <PUSH_GIZLI_ANAHTAR>
   (Bu secret tanımlıysa istek bu anahtarı taşımalı; yoksa uç kapalıdır.)
   ---------------------------------------------------------------------- */

async function handlePush(request, env, origin) {
  const gizli = (env && env.PUSH_GIZLI_ANAHTAR) || "";
  if (!gizli) {
    return json({ error: "Push ucu yapılandırılmamış (PUSH_GIZLI_ANAHTAR yok)." }, 503, origin);
  }
  const gelen = request.headers.get("Authorization") || "";
  if (gelen !== "Bearer " + gizli) {
    return json({ error: "Yetkisiz." }, 401, origin);
  }
  if (!env.FCM_SA_EMAIL || !env.FCM_SA_KEY || !env.FCM_PROJECT_ID) {
    return json({ error: "FCM service account tanımlı değil." }, 503, origin);
  }

  let govde = {};
  try { govde = await request.json(); } catch (e) {}
  const baslik = String(govde.baslik || "Diş Hekimi Ramazan Dağ").slice(0, 120);
  const metin = String(govde.govde || "").slice(0, 300);
  const tur = String(govde.tur || "genel").slice(0, 30);

  try {
    const jeton = await erisimJetonu(env);
    const tokenlar = await pushTokenlari(env, jeton);
    if (!tokenlar.length) {
      return json({ ok: false, gonderilen: 0, uyari: "Kayıtlı cihaz yok. Yönetici panelinden 'Bu Cihazı Kaydet' yapılmalı." }, 200, origin);
    }

    let basarili = 0;
    const gecersiz = [];
    for (const t of tokenlar) {
      const ok = await fcmGonder(env, jeton, t, baslik, metin, tur);
      if (ok) basarili++;
      else gecersiz.push(t);
    }

    /* Geçersiz token'ları temizle (cihaz değişmiş/kaldırılmış olabilir) */
    for (const t of gecersiz) {
      try {
        await fetch("https://firestore.googleapis.com/v1/projects/" + env.FCM_PROJECT_ID +
          "/databases/(default)/documents/admin_push_tokens/" + encodeURIComponent(t),
          { method: "DELETE", headers: { Authorization: "Bearer " + jeton } });
      } catch (e) {}
    }

    return json({ ok: true, gonderilen: basarili, toplam: tokenlar.length, temizlenen: gecersiz.length }, 200, origin);
  } catch (e) {
    console.error("[push] hata:", e && e.message);
    return json({ error: "Push gönderilemedi." }, 502, origin);
  }
}

/* =====================================================================
   RANDEVU / SİPARİŞ OTOMATİK BİLDİRİMİ
   handleBildirim() içinden çağrılır — e-posta ile birlikte push da gider.
   ===================================================================== */

async function bildirimPushGonder(env, baslik, govde, tur) {
  try {
    if (!env.FCM_SA_EMAIL || !env.FCM_SA_KEY || !env.FCM_PROJECT_ID) return;
    const jeton = await erisimJetonu(env);
    const tokenlar = await pushTokenlari(env, jeton);
    for (const t of tokenlar) {
      await fcmGonder(env, jeton, t, baslik, govde, tur);
    }
  } catch (e) {
    console.error("[bildirim] push hatasi:", e && e.message);
  }
}
