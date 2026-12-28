/* =====================================================================
   NUR DİŞ — Arama motorlarına otomatik bildirim (IndexNow)
   ---------------------------------------------------------------------
   GitHub Actions her site güncellemesinden sonra çalıştırır: değişen
   sayfaları Bing ve Yandex'e bildirir (ChatGPT araması Bing'i kullanır).
   Site haritası değiştiyse tüm sayfalar bildirilir.
   Anahtar dosyası herkese açıktır: https://nurdisdentalklinik.github.io/<ANAHTAR>.txt
   Ağ hatası olursa iş başarısız sayılmaz; bir sonraki güncellemede yeniden bildirilir.
   ===================================================================== */
import fs from "node:fs";
import { execSync } from "node:child_process";

const ANAHTAR = "dd7df01e99cf591f9ce235dd0a575323";
const ALAN = "nurdisdentalklinik.github.io";
const KOK = `https://${ALAN}/Nurdis-site/`;

const tumu = [...fs.readFileSync("sitemap.xml", "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
let liste = tumu;
try {
  const degisen = execSync("git diff --name-only HEAD~1 HEAD", { encoding: "utf8" }).split("\n").filter(Boolean);
  const sayfalar = degisen
    .filter((f) => /\.(html|txt)$/.test(f) && !f.startsWith(".github/") && !f.startsWith("sosyal/"))
    .map((f) => KOK + (f === "index.html" ? "" : f.replace(/(^|\/)index\.html$/, "$1")));
  if (!degisen.includes("sitemap.xml") && sayfalar.length) liste = sayfalar;
} catch {
  /* geçmiş okunamazsa tüm sayfalar bildirilir */
}
liste = [...new Set([...liste, KOK + "llms.txt"])];

const govde = JSON.stringify({ host: ALAN, key: ANAHTAR, keyLocation: `https://${ALAN}/${ANAHTAR}.txt`, urlList: liste });
for (const uc of ["https://api.indexnow.org/indexnow", "https://yandex.com/indexnow"]) {
  try {
    const yanit = await fetch(uc, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body: govde });
    console.log(`${uc} -> ${yanit.status} (${liste.length} adres)`);
  } catch (hata) {
    console.log(`${uc} -> bağlantı hatası: ${hata.message}`);
  }
}
