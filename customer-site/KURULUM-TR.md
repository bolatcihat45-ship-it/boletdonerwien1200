# BOLET telefon AI'si — kalan kurulum adımları

Site bölümü ve Vercel API kodu hazır. Bu bilgisayarda Vercel projesi, harici servis hesapları veya erişim anahtarları bağlı değil. Bu dosya, gerçek çağrıları açmadan önce tamamlanması gereken dış bağlantıları sıralar.

## Güvenli varsayılan durum

Telefon siparişi, web siparişi ve sipariş kaydı kapalıdır. Gerekli servisler, telefon yönlendirmesi, menü ve gizlilik kontrolleri doğrulanmadan `.env`/Vercel anahtarlarını `true` yapma. Henüz hiçbir gerçek sipariş alınmıyor; hiçbir ücretli servis bu kodla başlatılmadı.

## 1. Menüyü tek kaynakta doğrula

Bu en önemli açık. Önceden verilen fiyatlar Tavuk Döner Sandviç 4,90 €, Et Döner Sandviç 5,90 €, Pizzaschnitte 2,00 € ve yaklaşık Schnitzel 5,00 € şeklindeydi. Gönderilen dükkân menüsü fotoğrafında ise Tavuk Döner Sandviç 5,50 €, Rind Döner Sandwich 6,50 €, Pizzaschnitte 1,90 € ve farklı ürünler görünüyor. AI menüsü bu fiyatlarla eşleşmiyor.

İşletmedeki güncel fiyat listesinden her ürün adını ve fiyatını doğrula; `menu-data.js` dosyasını o listeyle eşleştir. Schnitzel fiyatı yaklaşık kaldığı sürece otomatik sipariş sisteminde kapalı tutulur. Menü eşleşmesi tamamlanınca ancak `MENU_VERIFIED=true` yapılabilir.

## 2. Vercel Preview projesi

1. [Vercel](https://vercel.com/) hesabında önce Preview/Staging projesi aç ve GitHub deposunu bağla. Önemli: `outputs/bolet-doner-wien` şu anda yalnızca bu bilgisayardaki yerel klasör; GitHub deposuna gönderilmedi. Vercel'de kök dizin olarak seçilebilmesi için bu proje dosyaları önce GitHub'a eklenmeli.
2. Build komutu `npm run build`, çıktı klasörü `dist` olmalı. `vercel.json` bu ayarları içerir.
3. Önce Preview'a dağıt. Gerçek BOLET numarasına trafik yönlendirme veya Production değişkenleri ekleme.

## 3. Veritabanı

1. Neon Postgres hesabı/projesi aç. Planı ve olası kullanım ücretlerini panelde kontrol et.
2. Veritabanında `db/001_orders.sql` dosyasını bir kez çalıştır.
3. Bağlantı URL'sini yalnız Vercel Preview ortam değişkenlerine `DATABASE_URL` olarak ekle.
4. Şema çalıştırılıp doğrulanmadan `DATABASE_SCHEMA_READY=true` yapma.

## 4. Telegram bildirimi (babanın telefonu)

1. Telegram'da `@BotFather` ile bot oluştur. Token'ı parola yöneticisinde sakla.
2. Baban botu kendi telefonunda açıp `/start` göndermeli. Bot özel sohbeti kendiliğinden başlatamaz.
3. Botun hedef sohbet kimliğini güvenli şekilde al; Vercel Preview'a `TELEGRAM_BOT_TOKEN` ve `TELEGRAM_CHAT_ID` ekle.
4. Gerçek sipariş oluşturmadan test bildirimi gönder ve Telegram API yanıtında `ok: true` olduğunu doğrula. Ancak bundan sonra `TELEGRAM_TESTED=true` yapılabilir.

## 5. Almanca/Türkçe telefon AI'si

1. Vapi hesabı ve Assistant oluştur. Platform, dil modeli/ses ve telefon görüşmeleri ücretli olabilir; kullanmadan önce Vapi panelindeki geçerli fiyatı kontrol et.
2. `docs/VAPI-ASSISTANT.md` içindeki sistem talimatını Assistant'a; `docs/vapi-tools.example.json` içindeki araçları da Vapi'ye ekle.
3. Vercel Preview dağıtımından sonra Vapi araçlarını `https://<preview-domain>/api/vapi` adresine bağla. `VAPI_WEBHOOK_TOKEN` için güçlü ve rastgele bir sır üret; aynı Bearer kimlik bilgisini Vapi'ye tanımla.
4. Mevcut `+43 660 6980025` hattı burada otomatik bağlanmış değil. Hattın sahibi mevcut operatörle arama yönlendirmesi, geri dönüş/normal çalma ve ücretleri görüşmeli. Numara yönlendirmesi, yedek çalma ve iki dilde test aramaları başarıyla doğrulanmadan `VAPI_PHONE_ROUTE_VERIFIED=true` yapma.

## 6. Gizlilik ve açılış kapıları

Sipariş adı/telefonu yalnızca müşteri verirse alınır. Gerçek sağlayıcıları gizlilik metnine ekle, ses kaydı/transkript saklamasını kapat veya azalt, siparişler için yasal saklama süresini belirle ve `privacy.html` metnini güncelle. Ardından `PRIVACY_NOTICE_UPDATED=true`, `ORDER_RETENTION_REVIEWED=true` ve seçilen tam gün sayısını `ORDER_RETENTION_DAYS` olarak gir.

Vercel Preview'da `npm test`, `npm run build`, çalışan sayfasına giriş, menüden sepete ekleme, özel not, gel-al saati, yinelenen istek ve Telegram bildirimi akışını test et. `WEBSITE_ORDERS_ENABLED=true` değerini ancak `/siparisler.html` çalışan erişim kodu ve Vercel'deki tüm sipariş ön kontrolleri hazır olduktan sonra aç. Telefon siparişlerini açmak için ayrıca Vapi/numara yönlendirmesi gerekir.

Çalışan sipariş ekranı yayımdan sonra `https://<site-adresi>/siparisler.html` adresinde açılır. Eski `/mitarbeiter.html` yolu da çalışmaya devam eder. `STAFF_DASHBOARD_TOKEN` için en az 32 karakterlik rastgele bir kodu Vercel'in sunucu tarafı Environment Variables ayarına ekle; bu kodu HTML'ye veya GitHub'a koyma. Mevcut veritabanına `db/002_staff_workflow.sql` migration'ını uygula.

## Bu ortamda doğrulananlar

- `.env.example` hazır; gerçek anahtar içermiyor.
- Yerel ve Vercel için API, veritabanı şeması, outbox bildirim tekrar denemeleri ve fail-closed kapıları mevcut.
- Otomatik testler: 15/15 geçti.
- Vite üretim derlemesi başarılı.
- Bu bilgisayarda Vercel CLI/oturum, `.vercel/project.json`, `.env.local`, veritabanı, Vapi, Telegram ve Vercel tokenı bulunmadığından Preview dağıtımı ve gerçek telefon aramaları yapılamadı.

Detaylı teknik açıklama: [`docs/AI-ORDERING-SETUP.md`](./docs/AI-ORDERING-SETUP.md).
