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
            icon: "https://nurdisdentalklinik.github.io/Nurdis-site/icon-192.png",
            badge: "https://nurdisdentalklinik.github.io/Nurdis-site/icon-192.png",
            vibrate: [300, 120, 300, 120, 300],
            tag: "nurdis-" + (tur || "genel") + "-" + Date.now()
          }
        }
      }
    })
  });
  return yanit.ok;
}

/* Ortak gönderici: kaç cihaza gitti */
async function bildirimPushGonder(env, baslik, govde, tur) {
  try {
    if (!env || !env.FCM_SA_EMAIL || !env.FCM_SA_KEY || !env.FCM_PROJECT_ID) return 0;
    const jeton = await erisimJetonu(env);
    const tokenlar = await pushTokenlari(env, jeton);
    let sayi = 0;
    for (const t of tokenlar) {
      const ok = await fcmGonder(env, jeton, t, baslik, govde, tur);
      if (ok) sayi++;
    }
    return sayi;
  } catch (e) {
    console.error("[ek] push hatasi:", e && e.message);
    return 0;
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
    const baslik = String(govde.baslik || "Nur Diş").slice(0, 120);
    const metin = String(govde.metin || "").slice(0, 300);
    const tur = String(govde.tur || "genel").slice(0, 30);

    if (islem === "push") {
      const sayi = await bildirimPushGonder(env, baslik, metin, tur);
      return Response.json({ ok: true, pushGitti: sayi });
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
        from: "Nur Dis Bildirim <onboarding@resend.dev>",
        to: [hedef], subject: konu, html: html || konu
      })
    });
    return y.ok;
  } catch (e) { return false; }
}
