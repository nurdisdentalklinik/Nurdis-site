/* =====================================================================
   NUR DİŞ — Instagram otomatik paylaşım (GitHub Actions, her salı)
   ---------------------------------------------------------------------
   sosyal/instagram/plan.json sırasıyla her çalışmada BİR gönderi paylaşır,
   yayınlananları sosyal/instagram/durum.json'a yazar (aynı gönderi iki kez
   paylaşılmaz).

   Gerekli GitHub "secrets" (Settings → Secrets and variables → Actions):
     IG_USER_ID  — Instagram profesyonel hesap kimliği
     IG_TOKEN    — Instagram erişim belirteci (instagram_business_content_publish)
   Bunlar yoksa betik hiçbir şey paylaşmadan, hatasız biter.

   İsteğe bağlı "variables":
     IG_API_HOST     — varsayılan graph.instagram.com
                       (Facebook sayfası + sistem kullanıcısı belirteci ile: graph.facebook.com)
     IG_API_VERSION  — varsayılan v26.0
   Görseller GitHub Pages'ten herkese açık JPEG olarak alınır (Instagram şartı).
   ===================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const KLASOR = path.join(path.dirname(fileURLToPath(import.meta.url)), "instagram");
const GORSEL_ADRESI = "https://nurdisdentalklinik.github.io/Nurdis-site/sosyal/instagram/";
const { IG_USER_ID, IG_TOKEN } = process.env;
const HOST = process.env.IG_API_HOST || "graph.instagram.com";
const SURUM = process.env.IG_API_VERSION || "v26.0";

const plan = JSON.parse(fs.readFileSync(path.join(KLASOR, "plan.json"), "utf8"));
const durumYolu = path.join(KLASOR, "durum.json");
const durum = fs.existsSync(durumYolu) ? JSON.parse(fs.readFileSync(durumYolu, "utf8")) : { yayinlanan: [] };

if (!IG_USER_ID || !IG_TOKEN) {
  console.log("IG_USER_ID veya IG_TOKEN tanımlı değil; paylaşım atlandı. Kurulum: sosyal/OKUBENI.md");
  process.exit(0);
}

const sira = plan.find((p) => !durum.yayinlanan.some((y) => y.id === p.id));
if (!sira) {
  console.log("Plandaki tüm gönderiler yayınlandı; plan.json'a yeni gönderi ekleyin.");
  process.exit(0);
}

async function api(yol, govde) {
  const yanit = await fetch(`https://${HOST}/${SURUM}/${yol}`, {
    method: govde ? "POST" : "GET",
    headers: { Authorization: `Bearer ${IG_TOKEN}`, "Content-Type": "application/json" },
    body: govde ? JSON.stringify(govde) : undefined,
  });
  const veri = await yanit.json().catch(() => ({}));
  if (!yanit.ok || veri.error) throw new Error(`${yol.split("?")[0]}: ${JSON.stringify(veri.error || veri)}`);
  return veri;
}
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const icerik = { image_url: GORSEL_ADRESI + sira.gorsel, caption: sira.aciklama, alt_text: sira.alt };
let kap;
try {
  kap = await api(`${IG_USER_ID}/media`, icerik);
} catch (hata) {
  // Bazı API sürümleri alt_text kabul etmeyebilir; o durumda onsuz dene.
  if (!String(hata.message).includes("alt_text")) throw hata;
  delete icerik.alt_text;
  kap = await api(`${IG_USER_ID}/media`, icerik);
}

let hazir = false;
for (let i = 0; i < 20; i++) {
  const { status_code } = await api(`${kap.id}?fields=status_code`);
  if (status_code === "FINISHED") { hazir = true; break; }
  if (status_code === "ERROR" || status_code === "EXPIRED") throw new Error("Instagram görseli işleyemedi: " + status_code);
  await bekle(15000);
}
if (!hazir) throw new Error("Görsel 5 dakikada hazır olmadı; bir sonraki çalışmada yeniden denenecek.");

const yayin = await api(`${IG_USER_ID}/media_publish`, { creation_id: kap.id });
durum.yayinlanan.push({ id: sira.id, medya: yayin.id, tarih: new Date().toISOString() });
fs.writeFileSync(durumYolu, JSON.stringify(durum, null, 2) + "\n");
console.log(`Yayınlandı: ${sira.id} (medya ${yayin.id})`);
