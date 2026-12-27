# Instagram otomatik paylaşım

Her **salı 10:00**'da `instagram/plan.json` sırasıyla bir gönderi Instagram'a kendiliğinden paylaşılır. Hazır 8 gönderi var (görseller `instagram/*.jpg`). Yayınlananlar `instagram/durum.json`'a yazılır; aynı gönderi iki kez paylaşılmaz.

Anahtar tanımlanana kadar **hiçbir şey paylaşılmaz**.

## Bir kerelik kurulum (yaklaşık 15 dakika)

1. **Instagram hesabını işletme hesabına çevirin:** Instagram → Ayarlar → Hesap türü ve araçlar → Profesyonel hesaba geç → **İşletme**, kategori **Diş hekimi**.
2. **Meta uygulaması:** developers.facebook.com → **Uygulama oluştur** → kullanım alanı **Instagram'da içerik yönet**. "Instagram girişi ile API kurulumu" bölümünde Instagram hesabınızı ekleyin ve **Erişim belirteci oluştur**'a basın. İzinler: `instagram_business_basic`, `instagram_business_content_publish`. Ekranda görünen **Instagram kullanıcı kimliğini** ve **belirteci** kopyalayın. Yalnızca kendi hesabınıza paylaşım için uygulama incelemesi gerekmez.
3. **GitHub'a ekleyin:** github.com/nurdisdentalklinik/Nurdis-site → **Settings → Secrets and variables → Actions → New repository secret**
   - `IG_USER_ID` = Instagram kullanıcı kimliği
   - `IG_TOKEN` = erişim belirteci
4. **Deneyin:** **Actions → Instagram paylaşımı → Run workflow**. İlk gönderi birkaç dakika içinde Instagram'da görünür.

Belirteci kimseyle (sohbette dahil) paylaşmayın; yalnızca GitHub'daki gizli alana yazın.

## Bilinmesi gerekenler

- Belirteç **60 günde bir** yenilenmelidir (Meta uygulamasında yeniden oluşturup `IG_TOKEN`'ı güncelleyin). Süresiz çalışması için Meta Business Suite'te **sistem kullanıcısı belirteci** oluşturup `IG_API_HOST` değişkenini `graph.facebook.com` yapın (bu yol Instagram hesabının bir Facebook sayfasına bağlı olmasını ister).
- Instagram'ın API'si **biyografi ve profil adını değiştirmeye izin vermez**; bunlar elle yapılır.
- Yeni gönderi eklemek için `instagram/` klasörüne JPEG görsel (1080×1350) koyup `plan.json`'a satır ekleyin.
- Gönderiler bilgilendirme amaçlıdır: fiyat, "en iyi/en ucuz" gibi ifadeler ve önce-sonra görseli kullanılmadı (sağlık hizmetlerinde tanıtım kuralları).
