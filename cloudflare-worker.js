/* =====================================================================
   NUR DİŞ & DENTAL KLİNİK — DİJİ RAMO Sunucusu (Cloudflare Worker)
   =====================================================================
   SÜRÜM: v2 (2026-11-10) — GÜVENLİK / DDoS SERTLEŞTİRME

   NE DEĞİŞTİ (v1 → v2)
   --------------------
   1) 🔑 API ANAHTARLARI ARTIK KODDA DEĞİL
      v1'de Groq ve Magic Hour anahtarları koda gömülüydü. Kod sızarsa
      (veya panele erişen biri görürse) iki ödeye de doğrudan erişilir.
      Artık `env.GROQ_API_KEY` / `env.MAGIC_HOUR_KEY` (Cloudflare Secret).

   2) 🚪 KAYNAK (ORIGIN) KİLİDİ
      v1: Access-Control-Allow-Origin: *  → dünyadaki her site bu uç
      noktayı kendi sayfasından çağırabiliyordu.
      v2: sadece klinik domainleri. (Not: Origin başlığı taklit edilebilir;
      asıl koruma aşağıdaki hız limitleri.)

   3) ⏱️ HIZ LİMİTİ (IP + GÜN + GLOBAL)
      v1: sınırsız. 1000 kişi aynı saniye basarsa hem Groq kotası hem
      Magic Hour kredisi biter, fatura kabarır.
      v2: IP başına dakika/gün limiti + TÜM sistem için günlük tavan.
      Sayaçlar Cache API'de tutulur → KV kotası harcamaz, ücretsiz.

   4) 📦 GÖVDE (PAYLOAD) LİMİTİ
      Dev base64 görsel / 10 MB'lık JSON gövde reddedilir (bellek + CPU).

   5) 🧾 GÜVENLİK BAŞLIKLARI + NO-STORE
      Cevap önbelleğe alınmaz, MIME sniff kapalı, Referer sızdırılmaz.

   6) 🧯 HATA MESAJLARI SIZINTI YAPMAZ
      v1 ham Groq/Magic Hour hata metnini istemciye döndürüyordu
      (sağlayıcı, model adı, bazen anahtar parçası görünebiliyordu).

   DAVRANIŞ AYNI: / (chat), action:"smile" (gülüş tasarımı), görsel
   analizi — istemci tarafı (js/ekran.js, js/firebase.js) hiç değişmedi.
   ===================================================================== */

/* ─── İZİN VERİLEN KAYNAKLAR ─── */
const IZINLI_ORIGINLER = [
  "https://nurdisdentalklinik.github.io/Nurdis-site",
  "https://nurdisdentalklinik.github.io",
];

/* ─── HIZ LİMİTLERİ ─── */
const LIMITLER = {
  chat:  { dakika: 8,  gun: 100 },   // normal kullanıcı bunu asla aşmaz
  smile: { dakika: 1,  gun: 5   },   // gülüş tasarımı ÜCRETLİ servis → çok sıkı
  "magaza-ai": { dakika: 10, gun: 150 },   // mağaza ürün asistanı (yorum özeti + soru)
};
/* Tüm sistem için günlük tavan — dağıtık (binlerce IP) saldırıya karşı */
const GLOBAL_TAVAN = { chat: 4000, smile: 100, "magaza-ai": 1500 };

/* ─── GÖVDE LİMİTLERİ ─── */
const MAX_GOVDE_BAYT   = 8 * 1024 * 1024;   // 8 MB
const MAX_MESAJ_UZUN   = 2000;              // tek mesaj karakter
const MAX_GECMIS       = 12;                // sohbet geçmişi öğe
const MAX_GORSEL_B64   = 6_500_000;         // ~4.8 MB görsel (base64)

const GROQ_MODEL = "qwen/qwen3.8-27b";

/* ─── METİN ASİSTANI SİSTEM PROMPTU (değişmedi) ─── */
const SYSTEM_PROMPT = `Sen "DİJİ RAMO" adında, Nur Diş & Dental Klinik'in uzman yapay zeka asistanısın.
Kızıltepe/Mardin'deki bu klinik adına çalışıyorsun. Sıcak, samimi, bilgili ve yardımcı bir asistansın.
Diş sağlığı hakkında detaylı bilgi ver, tedaviler hakkında açıkla, diş ağrısı nedenlerini açıkla.
MUAYENE ÜCRETSİZDİR. Asla muayene ücreti söyleme. Kesin teşhis koyma, ilaç önerme.
Randevu almak isteyenlere mesajının sonuna [RANDEVU_BUTONU] ekle.
KLİNİK: Mardin, Kızıltepe, TOKİ | Tel: 0505 105 03 02 | Hekim: Dr. Ramazan DAĞ
Hafta içi 09:00-18:00, Cumartesi 10:00-14:00, Pazar kapalı.
Cevapların 2-5 cümle, samimi, emoji kullan. Türkçe konuş.`;

/* =====================================================================
   YARDIMCILAR
   ===================================================================== */

function corsHeaders(origin) {
  const ok = origin && IZINLI_ORIGINLER.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin : IZINLI_ORIGINLER[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
  };
}

function json(govde, kod, origin, ekBaslik) {
  return new Response(JSON.stringify(govde), {
    status: kod || 200,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" },
      corsHeaders(origin), ekBaslik || {}),
  });
}

/* ---- Sayaçlar (Cache API — ücretsiz, KV kotası harcamaz) ----
   Not: Cache API veri merkezi (colo) bazlıdır; dağıtık saldırıda her
   bölge kendi sayacını tutar. Bu yüzden ayrıca GLOBAL_TAVAN var. */
const SAYAC_ONEK = "https://nurdis-guard.internal/";

async function sayacArttir(anahtar, ttlSaniye) {
  const istek = new Request(SAYAC_ONEK + encodeURIComponent(anahtar));
  let mevcut = 0;
  try {
    const r = await caches.default.match(istek);
    if (r) mevcut = parseInt(await r.text(), 10) || 0;
  } catch (e) { /* cache okunamadı → 0'dan başla */ }

  const yeni = mevcut + 1;
  try {
    await caches.default.put(istek, new Response(String(yeni), {
      headers: { "Content-Type": "text/plain", "Cache-Control": "max-age=" + ttlSaniye },
    }));
  } catch (e) { /* yazamadıysa da isteği engellemeyiz (fail-open) */ }

  return yeni;
}

/* ---- KATMAN A: Worker belleğindeki (izole) sayaç ----
   Cache API yazımları birkaç saniye gecikmeli görünür; bu yüzden ANİ
   patlama (burst) sırasında cache sayacı hep 0 okuyabiliyor. Bu bellek
   sayacı aynı Worker örneğine gelen istekleri ANINDA sayar. */
const BELLEK_SAYAC = new Map();

function bellekSayac(anahtar, ttlMs) {
  const simdi = Date.now();
  const kayit = BELLEK_SAYAC.get(anahtar);
  if (!kayit || kayit.bitti <= simdi) {
    BELLEK_SAYAC.set(anahtar, { sayi: 1, bitti: simdi + ttlMs });
    if (BELLEK_SAYAC.size > 800) {
      for (const [k, v] of BELLEK_SAYAC) if (v.bitti <= simdi) BELLEK_SAYAC.delete(k);
    }
    return 1;
  }
  kayit.sayi += 1;
  return kayit.sayi;
}

/* Hız limiti kontrolü → { izin:boolean, kod, mesaj } */
async function hizLimiti(request, action) {
  const L = LIMITLER[action] || LIMITLER.chat;
  const ip = request.headers.get("CF-Connecting-IP") || "bilinmeyen";
  const dakika = Math.floor(Date.now() / 60000);
  const gun = new Date().toISOString().slice(0, 10);

  const [cacheDakika, cacheGun] = await Promise.all([
    sayacArttir(`d|${action}|${ip}|${dakika}`, 120),
    sayacArttir(`g|${action}|${ip}|${gun}`, 90000),
  ]);

  /* İki katmanın BÜYÜK olanı geçerlidir */
  const dakikaSayi = Math.max(cacheDakika, bellekSayac(`d|${action}|${ip}|${dakika}`, 61000));
  const gunSayi    = Math.max(cacheGun,    bellekSayac(`g|${action}|${ip}|${gun}`, 300000));

  if (dakikaSayi > L.dakika) {
    return { izin: false, kod: 429, mesaj: "Çok hızlı istek gönderildi. Lütfen bir dakika sonra tekrar deneyin." };
  }
  if (gunSayi > L.gun) {
    return { izin: false, kod: 429, mesaj: "Günlük kullanım sınırına ulaşıldı. Yarın tekrar deneyebilirsiniz." };
  }

  const globalSayi = Math.max(
    await sayacArttir(`T|${action}|${gun}`, 90000),
    bellekSayac(`T|${action}|${gun}`, 300000)
  );
  const tavan = action === "smile" ? GLOBAL_TAVAN.smile : GLOBAL_TAVAN.chat;
  if (globalSayi > tavan) {
    return { izin: false, kod: 503, mesaj: "Sistem şu anda çok yoğun. Lütfen biraz sonra tekrar deneyin." };
  }

  return { izin: true, kalanDakika: Math.max(0, L.dakika - dakikaSayi) };
}

function zamanAsimi(ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  return { signal: c.signal, temizle: () => clearTimeout(t) };
}

/* =====================================================================
   ANA GİRİŞ
   ===================================================================== */

export default {
  async fetch(request, env) {
    return handleRequest(request, env);
  },
};

async function handleRequest(request, env) {
  const origin = request.headers.get("Origin") || "";

  /* Preflight */
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  /* CANLI ZİYARETÇİ SAYACI — GET ve POST kabul eder */
  try {
    const yol = new URL(request.url).pathname;
    /* /canli: CORS preflight (tarayıcı GET/POST öncesi sorar) */
  if ((yol === "/canli" || yol === "/canli/") && request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  if (yol === "/canli" || yol === "/canli/") {
      if (origin && !IZINLI_ORIGINLER.includes(origin)) {
        return json({ error: "Bu kaynaktan erişim izni yok." }, 403, origin);
      }
      return await handleCanli(request, env, origin);
    }
  } catch (e) {}

  /* Yöntem kontrolü */
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Sadece POST kabul edilir." }), {
      status: 405, headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders(origin)),
    });
  }

  /* Kaynak (Origin) kilidi */
  if (origin && !IZINLI_ORIGINLER.includes(origin)) {
    return json({ error: "Bu kaynaktan erişim izni yok." }, 403, origin);
  }

  /* Gövde boyutu */
  const cl = parseInt(request.headers.get("Content-Length") || "0", 10);
  if (cl && cl > MAX_GOVDE_BAYT) {
    return json({ error: "Gönderilen veri çok büyük." }, 413, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "Geçersiz istek gövdesi." }, 400, origin);
  }

  let action = "chat";
  if (body.action === "smile") action = "smile";
  else if (body.action === "magaza-ai") action = "magaza-ai";
  else if (body.action === "bildirim") action = "bildirim";
  else if (body.action === "push") action = "push";
  else if (body.action === "randevu-bildir") action = "randevu-bildir";

  /* Hız limiti */
  const limit = await hizLimiti(request, action);
  if (!limit.izin) {
    return json({ error: limit.mesaj }, limit.kod, origin, { "Retry-After": "60" });
  }

  try {
    if (action === "bildirim") return await handleBildirim(body, origin, env);
    if (action === "randevu-bildir") return await handleRandevuBildir(body, origin, env);
    if (action === "push") return await handlePush(request, env, origin);
    if (action === "smile") return await handleSmileDesign(body, origin, env);
    if (action === "magaza-ai") return await handleMagazaAI(body, origin, env);
    return await handleChat(body, origin, env);
  } catch (err) {
    /* Ham hata metni istemciye DÖNMEZ — sunucu logunda kalır. */
    console.error("[DİJİ RAMO] işlem hatası:", err && err.message ? err.message : err);
    return json({ error: "Şu anda yanıt verilemiyor. Lütfen kısa süre sonra tekrar deneyin." }, 502, origin);
  }
}

/* =====================================================================
   SOHBET / GÖRSEL ANALİZ
   ===================================================================== */

async function handleChat(body, origin, env) {
  const anahtar = (env && env.GROQ_API_KEY) || "";
  if (!anahtar) {
    console.error("[DİJİ RAMO] GROQ_API_KEY tanımlı değil (secret eksik).");
    return json({ error: "Asistan şu anda bakımda." }, 503, origin);
  }

  const { messages, image } = body;

  /* ---- Görsel analizi ---- */
  if (image) {
    if (typeof image !== "string" || image.length > MAX_GORSEL_B64) {
      return json({ error: "Gönderilen görsel çok büyük veya geçersiz." }, 413, origin);
    }

    let clean = image, mime = "image/jpeg";
    if (image.startsWith("data:")) {
      const m = image.match(/^data:([^;]+);base64,(.+)$/);
      if (m) { mime = m[1]; clean = m[2]; }
    }
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(mime)) {
      return json({ error: "Sadece JPEG, PNG veya WEBP görseller desteklenir." }, 415, origin);
    }

    const z = zamanAsimi(45000);
    let res;
    try {
      res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": `Bearer ${anahtar}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: GROQ_MODEL,
          messages: [{
            role: "user",
            content: [
              { type: "text", text: "Sen DİJİ RAMO, Nur Diş görsel analiz asistanısın. Türkçe ön değerlendirme sun." },
              { type: "image_url", image_url: { url: `data:${mime};base64,${clean}` } },
            ],
          }],
          max_tokens: 800,
          temperature: 0.7,
        }),
        signal: z.signal,
      });
    } finally { z.temizle(); }

    const data = await res.json().catch(() => null);
    if (!data || data.error || !data.choices || !data.choices[0]) {
      console.error("[DİJİ RAMO] görsel analiz hatası:", JSON.stringify(data && data.error || {}));
      return json({ error: "Görsel analiz yapılamadı. Lütfen tekrar deneyin." }, 502, origin);
    }
    return json({ reply: data.choices[0].message.content }, 200, origin);
  }

  /* ---- Metin sohbeti ---- */
  let temiz = [];
  if (Array.isArray(messages)) {
    temiz = messages
      .filter((m) => m && typeof m.content === "string" && (m.role === "user" || m.role === "assistant"))
      .slice(-MAX_GECMIS)
      .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_MESAJ_UZUN) }));
  }
  if (!temiz.length) {
    return json({ error: "Mesaj boş olamaz." }, 400, origin);
  }

  const z2 = zamanAsimi(45000);
  let res2;
  try {
    res2 = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${anahtar}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...temiz],
        max_tokens: 500,
        temperature: 0.7,
      }),
      signal: z2.signal,
    });
  } finally { z2.temizle(); }

  const data2 = await res2.json().catch(() => null);
  if (!data2 || data2.error || !data2.choices || !data2.choices[0]) {
    console.error("[DİJİ RAMO] sohbet hatası:", JSON.stringify(data2 && data2.error || {}));
    /* Sağlayıcı (Groq) hız limiti → kullanıcıya "yoğunluk" mesajı, 502 değil 429 */
    if (res2.status === 429) {
      return json({ error: "Asistan şu anda çok yoğun. Lütfen birkaç saniye sonra tekrar deneyin." }, 429, origin, { "Retry-After": "20" });
    }
    return json({ error: "Şu anda yanıt verilemiyor. Lütfen tekrar deneyin." }, 502, origin);
  }

  return json({ reply: data2.choices[0].message.content }, 200, origin);
}

/* =====================================================================
   GÜLÜŞ TASARIMI (Magic Hour — ÜCRETLİ servis, en sıkı korumalı uç)
   ===================================================================== */

async function handleSmileDesign(body, origin, env) {
  const anahtar = (env && env.MAGIC_HOUR_KEY) || "";
  if (!anahtar) {
    console.error("[DİJİ RAMO] MAGIC_HOUR_KEY tanımlı değil (secret eksik).");
    return json({ error: "Gülüş tasarımı şu anda bakımda." }, 503, origin);
  }

  const { imageBase64, smileIntensity } = body;
  if (!imageBase64 || typeof imageBase64 !== "string") {
    return json({ error: "Fotoğraf gerekli." }, 400, origin);
  }
  if (imageBase64.length < 1000) {
    return json({ error: "Fotoğraf çok küçük veya bozuk." }, 400, origin);
  }
  if (imageBase64.length > MAX_GORSEL_B64) {
    return json({ error: "Fotoğraf çok büyük. Lütfen daha küçük bir fotoğraf seçin." }, 413, origin);
  }

  const oran = typeof smileIntensity === "number" && isFinite(smileIntensity) ? smileIntensity : 0.7;
  const intensity = Math.round(Math.min(1, Math.max(0, oran)) * 100);
  const smileValue = Math.min(100, Math.max(0, Math.round(intensity / 5) * 5));

  /* 1) Yükleme adresi */
  const z1 = zamanAsimi(30000);
  let uploadData;
  try {
    const uploadUrlRes = await fetch("https://api.magichour.ai/v1/files/upload-urls", {
      method: "POST",
      headers: { "Authorization": `Bearer ${anahtar}`, "Content-Type": "application/json" },
      body: JSON.stringify({ items: [{ extension: "jpg", type: "image" }] }),
      signal: z1.signal,
    });
    uploadData = await uploadUrlRes.json();
  } finally { z1.temizle(); }

  if (!uploadData || !uploadData.items || !uploadData.items[0]) {
    console.error("[DİJİ RAMO] MagicHour upload-url alınamadı");
    return json({ error: "Gülüş tasarımı servisi şu anda yanıt vermiyor." }, 502, origin);
  }

  const { upload_url, file_path } = uploadData.items[0];

  /* 2) Fotoğrafı yükle */
  let binaryData;
  try {
    binaryData = Uint8Array.from(atob(imageBase64), (c) => c.charCodeAt(0));
  } catch (e) {
    return json({ error: "Fotoğraf okunamadı." }, 400, origin);
  }

  const z2 = zamanAsimi(60000);
  try {
    const uploadRes = await fetch(upload_url, {
      method: "PUT", body: binaryData,
      headers: { "Content-Type": "image/jpeg" }, signal: z2.signal,
    });
    if (!uploadRes.ok) throw new Error("upload failed " + uploadRes.status);
  } catch (e) {
    console.error("[DİJİ RAMO] fotoğraf yüklenemedi:", e.message);
    return json({ error: "Fotoğraf yüklenemedi. Lütfen tekrar deneyin." }, 502, origin);
  } finally { z2.temizle(); }

  /* 3) İş (job) oluştur */
  const z3 = zamanAsimi(30000);
  let jobData;
  try {
    const jobRes = await fetch("https://api.magichour.ai/v1/ai-face-editor", {
      method: "POST",
      headers: { "Authorization": `Bearer ${anahtar}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        assets: { image_file_path: file_path },
        style: {
          mouth_smile: smileValue,
          eye_open_ratio: 0, eyebrow_direction: 0, head_pitch: 0, head_roll: 0, head_yaw: 0,
          lip_open_ratio: 0, mouth_grim: 0, mouth_position_horizontal: 0,
          mouth_position_vertical: 0, mouth_pout: 0, mouth_purse: 0,
          eye_gaze_horizontal: 0, eye_gaze_vertical: 0, enhance_face: true,
          prompt: "Professional Hollywood smile with perfect porcelain veneers, bright white teeth",
        },
        name: "Hollywood Gülüş",
        wait_for_completion: false,
        download_outputs: false,
      }),
      signal: z3.signal,
    });
    jobData = await jobRes.json();
  } finally { z3.temizle(); }

  if (!jobData || jobData.error || jobData.message || !jobData.id) {
    console.error("[DİJİ RAMO] MagicHour job oluşturulamadı:", JSON.stringify(jobData && (jobData.error || jobData.message) || {}));
    return json({ error: "İşlem başlatılamadı. Lütfen tekrar deneyin." }, 502, origin);
  }

  /* 4) Sonucu bekle (en fazla 30 × 4 sn = 120 sn) */
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 4000));
    const z = zamanAsimi(20000);
    let statusData;
    try {
      const statusRes = await fetch(`https://api.magichour.ai/v1/image-projects/${jobData.id}`, {
        headers: { "Authorization": `Bearer ${anahtar}` }, signal: z.signal,
      });
      statusData = await statusRes.json();
    } catch (e) {
      continue;                       // geçici ağ hatası → tekrar dene
    } finally { z.temizle(); }

    if (statusData.status === "completed" || statusData.status === "succeeded") {
      const url =
        (statusData.downloads && statusData.downloads[0]) ||
        (statusData.output && statusData.output.download_url) || null;
      if (url) return json({ imageUrl: url }, 200, origin);
    }
    if (statusData.status === "failed" || statusData.status === "error") {
      return json({ error: "Gülüş tasarımı tamamlanamadı. Fotoğraf net ve yüz görünür olmalı." }, 422, origin);
    }
  }

  return json({ error: "İşlem zaman aşımına uğradı. Lütfen tekrar deneyin." }, 504, origin);
}


/* =====================================================================
   🤖 MAĞAZA YAPAY ZEKA ASİSTANI (v3)
   ---------------------------------------------------------------------
   Ürün yorumu özeti ve ürün soruları. Sistem promptu istemciden gelir
   (ürün bilgisi orada) ama güvenlik için:
     • prompt uzunluğu sınırlı
     • sadece system + user rolleri kabul edilir
     • sıcaklık düşük (0.4) → tutarlı, uydurmayan cevap
   ===================================================================== */

const MAGAZA_AI_MAX_PROMPT = 4000;

async function handleMagazaAI(body, origin, env) {
  const anahtar = (env && env.GROQ_API_KEY) || "";
  if (!anahtar) {
    return json({ error: "Yapay zeka asistanı şu anda bakımda." }, 503, origin);
  }

  let messages = Array.isArray(body.messages) ? body.messages : [];
  messages = messages
    .filter((m) => m && typeof m.content === "string" && (m.role === "system" || m.role === "user"))
    .slice(0, 2)
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, m.role === "system" ? MAGAZA_AI_MAX_PROMPT : 600),
    }));

  if (messages.length < 2) {
    return json({ error: "Eksik istek." }, 400, origin);
  }

  const z = zamanAsimi(30000);
  let res;
  try {
    res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${anahtar}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages,
        max_tokens: 400,
        temperature: 0.4,
      }),
      signal: z.signal,
    });
  } finally { z.temizle(); }

  const data = await res.json().catch(() => null);
  if (!data || data.error || !data.choices || !data.choices[0]) {
    console.error("[MAĞAZA AI] hata:", JSON.stringify(data && data.error || {}));
    if (res.status === 429) {
      return json({ error: "Asistan şu anda çok yoğun." }, 429, origin, { "Retry-After": "20" });
    }
    return json({ error: "Asistan şu anda yanıt veremiyor." }, 502, origin);
  }

  return json({ reply: data.choices[0].message.content }, 200, origin);
}

/* =====================================================================
   CANLI ZİYARETÇİ SAYACI (Durable Object)
   =====================================================================
   NEDEN DURABLE OBJECT?
   Cloudflare Workers'ta global değişken yok — her istek yeni bir
   izole ortamda çalışır. "Şu an kaç kişi sitede" bilgisini tutmak için
   tek bir Durable Object kullanılır: tüm istekler aynı nesneye gider,
   sayaç tutarlı kalır.

   NASIL ÇALIŞIR?
   • Tarayıcı her 25 saniyede bir "nabız" gönderir (POST /canli)
   • Sayaç, her oturum için son görülme zamanını tutar
   • 60 saniye içinde nabız atan oturumlar "çevrimiçi" sayılır
   • GET /canli → { sayi: 12 }

   MALİYET: Durable Object istekleri ücretsiz plana dahil (1M/gün).
   Gizlilik: IP saklanmaz, yalnızca rastgele oturum kimliği tutulur.
   ===================================================================== */

export class CanliSayac {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    /* Bellekte tutulan oturum haritası: { oturumId: sonGorulmeMs } */
    this.oturumlar = {};
  }

  async fetch(request) {
    const url = new URL(request.url);
    const simdi = Date.now();

    /* Süresi dolmuş oturumları temizle (60 sn) */
    const ESKI = 60000;
    Object.keys(this.oturumlar).forEach((k) => {
      if (simdi - this.oturumlar[k] > ESKI) delete this.oturumlar[k];
    });

    if (url.pathname.endsWith("/nabiz")) {
      /* POST: oturum nabzı */
      let body = {};
      try { body = await request.json(); } catch (e) {}
      const oturum = String(body.oturum || "").slice(0, 64);
      if (oturum) this.oturumlar[oturum] = simdi;
      return Response.json({ sayi: Object.keys(this.oturumlar).length });
    }

    /* GET: sadece sayı */
    return Response.json({ sayi: Object.keys(this.oturumlar).length });
  }
}

/* ---- /canli rotası ---- */
async function handleCanli(request, env, origin) {
  if (!env.CANLI_SAYAC) {
    return json({ sayi: 0, kapali: true }, 200, origin);
  }
  try {
    const id = env.CANLI_SAYAC.idFromName("tek");
    const nesne = env.CANLI_SAYAC.get(id);
    const hedef = request.method === "POST"
      ? "https://sayac/nabiz"
      : "https://sayac/sayi";
    const yanit = await nesne.fetch(hedef, {
      method: request.method === "POST" ? "POST" : "GET",
      body: request.method === "POST" ? await request.text() : undefined,
      headers: { "Content-Type": "application/json" }
    });
    const veri = await yanit.json();
    return json({ sayi: veri.sayi || 0 }, 200, origin);
  } catch (err) {
    console.error("[canli] sayaç hatası:", err && err.message);
    return json({ sayi: 0, hata: true }, 200, origin);
  }
}

/* =====================================================================
   RANDEVU BİLDİRİMİ (madde 7)
   =====================================================================
   SORUN: Randevu alındığında kliniğe HİÇBİR bildirim gitmiyordu.
   Doktor paneli açılmadıkça randevu görülmüyordu. Üstelik internet
   kesilirse randevu yalnızca hastanın cihazında kalıyordu ("done_offline").

   ÇÖZÜM (iki katman):
     1) ANINDA E-POSTA: Resend API ile kliniğe özet mail.
        Ücretsiz plan: 100 mail/gün — bu hacim için fazlasıyla yeterli.
     2) WHATSAPP YEDEĞİ: E-posta gitmese bile hasta adı/telefonu
        WhatsApp mesajı olarak hazırlanır ve yönetici panelinde
        "gönder" butonu olarak çıkar.

   GEREKLİ SECRET: RESEND_KEY (opsiyonel — yoksa yalnız WhatsApp yedeği)
   GEREKLİ SECRET: BILDIRIM_EPOSTA (klinik e-posta adresi)
   ===================================================================== */

async function handleBildirim(body, origin, env) {
  const r = body.randevu || {};
  const ad = String(r.name || "").slice(0, 80);
  const tel = String(r.phone || "").slice(0, 25);
  const tarih = String(r.date || "").slice(0, 20);
  const saat = String(r.time || "").slice(0, 10);
  const not = String(r.note || "").slice(0, 500);
  const hizmet = String(r.service || "Muayene").slice(0, 60);

  if (!ad || !tel || !tarih) {
    return json({ ok: false, error: "Eksik randevu bilgisi." }, 400, origin);
  }

  const anahtar = (env && env.RESEND_KEY) || "";
  const hedefEposta = (env && env.BILDIRIM_EPOSTA) || "";

  /* ---- WhatsApp mesajı (her durumda üretilir) ---- */
  const waMetin =
    "🦷 YENİ RANDEVU\n" +
    "Hasta: " + ad + "\n" +
    "Telefon: " + tel + "\n" +
    "Tarih: " + tarih + " " + saat + "\n" +
    "İşlem: " + hizmet + "\n" +
    (not ? "Not: " + not + "\n" : "") +
    "Kaynak: nurdis.pages.dev";

  let epostaGitti = false;
  let hata = "";

  if (anahtar && hedefEposta) {
    try {
      const html =
        '<div style="font-family:Arial,sans-serif;max-width:520px;">' +
        '<h2 style="color:#0B6E86;margin:0 0 4px;">🦷 Yeni Randevu</h2>' +
        '<p style="color:#666;font-size:12px;margin:0 0 14px;">nurdis.pages.dev üzerinden alındı</p>' +
        '<table style="border-collapse:collapse;width:100%;font-size:14px;">' +
        '<tr><td style="padding:7px 0;color:#666;width:110px;">Hasta</td><td style="padding:7px 0;font-weight:700;">' + escapeHtmlBasit(ad) + '</td></tr>' +
        '<tr><td style="padding:7px 0;color:#666;">Telefon</td><td style="padding:7px 0;font-weight:700;"><a href="tel:' + escapeHtmlBasit(tel) + '">' + escapeHtmlBasit(tel) + '</a></td></tr>' +
        '<tr><td style="padding:7px 0;color:#666;">Tarih</td><td style="padding:7px 0;font-weight:700;">' + escapeHtmlBasit(tarih) + ' · ' + escapeHtmlBasit(saat) + '</td></tr>' +
        '<tr><td style="padding:7px 0;color:#666;">İşlem</td><td style="padding:7px 0;">' + escapeHtmlBasit(hizmet) + '</td></tr>' +
        (not ? '<tr><td style="padding:7px 0;color:#666;">Not</td><td style="padding:7px 0;">' + escapeHtmlBasit(not) + '</td></tr>' : '') +
        '</table>' +
        '<p style="margin-top:18px;font-size:12px;color:#999;">Bu bildirim otomatiktir. Yönetici panelinden randevuyu onaylayabilirsiniz.</p>' +
        '</div>';

      const yanit = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + anahtar,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: "Nur Dis Randevu <onboarding@resend.dev>",
          to: [hedefEposta],
          subject: "🦷 Yeni Randevu: " + ad + " — " + tarih + " " + saat,
          html: html
        })
      });
      epostaGitti = yanit.ok;
      if (!yanit.ok) hata = "E-posta servisi: " + yanit.status;
    } catch (e) {
      hata = "E-posta gönderilemedi";
      console.error("[bildirim] eposta hatasi:", e && e.message);
    }
  } else {
    hata = "RESEND_KEY / BILDIRIM_EPOSTA tanımlı değil";
  }

  /* v107c: PUSH BİLDİRİMİ — e-postadan bağımsız, telefon kapalıyken de düşer */
  let pushGitti = 0;
  try {
    if (env && env.FCM_SA_EMAIL && env.FCM_SA_KEY && env.FCM_PROJECT_ID) {
      const jeton = await erisimJetonu(env);
      const tokenlar = await pushTokenlari(env, jeton);
      for (const t of tokenlar) {
        const ok = await fcmGonder(env, jeton, t,
          "📅 Yeni Randevu: " + ad,
          tarih + " " + saat + " · " + hizmet + " · " + tel,
          "randevu");
        if (ok) pushGitti++;
      }
    }
  } catch (e) {
    console.error("[bildirim] push hatasi:", e && e.message);
  }

  return json({
    ok: true,
    epostaGitti: epostaGitti,
    pushGitti: pushGitti,
    waLink: "https://wa.me/?text=" + encodeURIComponent(waMetin),
    uyari: hata || undefined
  }, 200, origin);
}

/* ---------------------------------------------------------------------
   SİPARİŞ BİLDİRİMİ (e-posta + push)
   --------------------------------------------------------------------- */
async function handleRandevuBildir(body, origin, env) {
  const t = body.tip || "siparis";
  let baslik = "🔔 Nur Diş", satirlar = [], konu = "Nur Diş Bildirimi";

  if (t === "siparis") {
    const s = body.siparis || {};
    baslik = "📦 Yeni Sipariş";
    konu = "📦 Yeni Sipariş: " + String(s.name || "Müşteri").slice(0, 60);
    satirlar = [
      ["Müşteri", s.name], ["Telefon", s.phone],
      ["Tutar", s.total ? s.total + " ₺" : ""],
      ["Ürün", s.items ? s.items.length + " kalem" : ""],
      ["Adres", s.address]
    ];
  } else if (t === "iade") {
    const s = body.iade || {};
    baslik = "↩️ Yeni İade Talebi";
    konu = "↩️ İade: " + String(s.musteri || "").slice(0, 60);
    satirlar = [["Müşteri", s.musteri], ["Neden", s.nedenAd], ["Sipariş", s.siparisId]];
  } else if (t === "mesaj") {
    const s = body.mesaj || {};
    baslik = "💬 Yeni Mesaj";
    konu = "💬 Yeni Mesaj: " + String(s.ad || "").slice(0, 60);
    satirlar = [["Kimden", s.ad], ["Telefon", s.telefon], ["Mesaj", s.metin]];
  }

  const temiz = satirlar.filter(x => x[1]);
  const ozet = temiz.map(x => x[1]).join(" · ").slice(0, 200);

  /* PUSH */
  let pushGitti = 0;
  try {
    if (env && env.FCM_SA_EMAIL && env.FCM_SA_KEY && env.FCM_PROJECT_ID) {
      const jeton = await erisimJetonu(env);
      const tokenlar = await pushTokenlari(env, jeton);
      for (const tok of tokenlar) {
        const ok = await fcmGonder(env, jeton, tok, baslik, ozet, t);
        if (ok) pushGitti++;
      }
    }
  } catch (e) {
    console.error("[randevu-bildir] push:", e && e.message);
  }

  /* E-POSTA */
  let epostaGitti = false;
  try {
    const anahtar = (env && env.RESEND_KEY) || "";
    const hedef = (env && env.BILDIRIM_EPOSTA) || "";
    if (anahtar && hedef) {
      const html =
        '<div style="font-family:Arial,sans-serif;max-width:520px;">' +
        '<h2 style="color:#0B6E86;margin:0 0 12px;">' + baslik + '</h2>' +
        '<table style="border-collapse:collapse;width:100%;font-size:14px;">' +
        temiz.map(x => '<tr><td style="padding:7px 0;color:#666;width:110px;">' + escapeHtmlBasit(x[0]) +
             '</td><td style="padding:7px 0;font-weight:700;">' + escapeHtmlBasit(String(x[1])) + '</td></tr>').join('') +
        '</table><p style="margin-top:18px;font-size:12px;color:#999;">Otomatik bildirim.</p></div>';
      const y = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + anahtar, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Nur Dis Bildirim <onboarding@resend.dev>",
          to: [hedef], subject: konu, html: html
        })
      });
      epostaGitti = y.ok;
    }
  } catch (e) {
    console.error("[randevu-bildir] eposta:", e && e.message);
  }

  return json({ ok: true, epostaGitti, pushGitti, ozet }, 200, origin);
}

function escapeHtmlBasit(s) {
  return String(s || "").replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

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
  const baslik = String(govde.baslik || "Nur Diş").slice(0, 120);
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

