# BOLET müşteri sitesi ve sipariş sistemi — durum / kurulum

## Yayındaki müşteri sitesi

- Müşteri sayfası: https://boletdonerwien1200.vercel.app/bolet1200wien.html
- Ana adres: https://boletdonerwien1200.vercel.app/
- Vercel projesi: `boletdonerwien1200`
- GitHub deposu: `bolatcihat45-ship-it/boletdonerwien1200`
- Vercel Root Directory: `customer-site`
- Derleme: `npm run build` → `dist`

GitHub Desktop'ta `main` dalına gönderilen her commit Vercel'de yeni bir dağıtım başlatır. Dağıtımın `Ready` olmasını bekleyip sayfayı yenileyin.

## Menü düzeltmesi

Menü, işletmenin paylaştığı fiyat panosu fotoğrafıyla eşleştirildi:

- Tavuk Döner Sandwich: 5,50 €
- Rind Döner Sandwich: 6,50 €
- Pizza Schnitte: 1,90 €
- Weichkäse: 0,80 €
- 50 cm pizza büyük/aile boyudur; fotoğrafta ayrıca 18 € Familienpizza ürünü yoktur.
- Genel Schnitzel satırındaki yaklaşık fiyat çevrimiçi siparişe kapalıdır.

Fiyat panosunun hâlâ güncel olduğunu işletme teyit edene kadar Vercel'de `MENU_VERIFIED=true` yapmayın.

## Siparişlerin şu anki durumu

Sipariş sepeti ve çalışan ekranı uygulamada bulunur. Ancak gerçek sipariş API'si, veritabanı ve bildirim ayarları tamamlanmadan sipariş kabul etmez. Bu güvenlik kapısı siparişin kaybolmasını önlemek için kapalı tutulur.

Canlı durumu şu adreste kontrol edin: https://boletdonerwien1200.vercel.app/api/status

`orders.website` değeri `true` değilse sipariş BOLET'e gönderilmez ve ekranda bunu açıkça görmelisiniz. Gerçek siparişleri etkinleştirmek için aşağıdakilerin hepsi müşteri sitesinin Vercel projesinde Production ortamında doğru olmalıdır:

- `DATABASE_URL`: Neon bağlantı adresi. Yalnız Vercel Environment Variables içine girin; GitHub'a veya sohbete koymayın.
- `DATABASE_SCHEMA_READY=true`: Neon'da `db/001_orders.sql` ve `db/002_staff_workflow.sql` başarılı uygulanıp kontrol edildikten sonra.
- `TELEGRAM_BOT_TOKEN` ve `TELEGRAM_CHAT_ID`: personel bildirimi; gerçek bir deneme mesajı alındıktan sonra `TELEGRAM_TESTED=true`.
- `SITE_ORIGIN=https://boletdonerwien1200.vercel.app`
- Gizlilik metni gerçek hizmet sağlayıcılarını ve saklama süresini yansıtmalı; ancak sonra `PRIVACY_NOTICE_UPDATED=true`.
- İşletme menüyü güncel diye onayladıktan sonra `MENU_VERIFIED=true`.
- Saklama süresi belirlenip incelendikten sonra `ORDER_RETENTION_REVIEWED=true` ve `ORDER_RETENTION_DAYS` (1–36500 arası tam sayı).
- Yukarıdakiler doğrulandıktan sonra `ORDERS_ENABLED=true` ve `WEBSITE_ORDERS_ENABLED=true`.

Değişken eklendiğinde Vercel'de son dağıtımı yeniden başlatın. Değerleri yalnızca **boletdonerwien1200** projesine ekleyin; çalışan için ayrı proje olsa bile müşteri sipariş API'si müşteri projesinde çalışır. Hazır olmayan bir ayarı `true` yapmayın.

## Çalışan ekranı

https://boletdonerwien1200.vercel.app/siparisler.html

Çalışan erişim kodu sunucu tarafındaki `STAFF_DASHBOARD_TOKEN` değişkenidir. Kod veya veritabanı parolası HTML içinde ya da herkese açık GitHub deposunda bulunmamalıdır.

## Telefon AI'si

Bu site içindeki tarayıcı yardımcısı telefon görüşmesi değildir. Gerçek gelen aramalar için Vapi asistanı, güvenli webhook anahtarı ve işletme telefonundan doğrulanmış arama yönlendirmesi gerekir. Telefon hattını yönlendirmeden önce telefon operatörünün şartlarını/ücretlerini ve normal aramaya dönüşü doğrulayın. Bu kurulum tamamlanmadıysa telefon AI'sini etkinleştirmeyin.

Teknik ayrıntılar: [AI-ORDERING-SETUP.md](./docs/AI-ORDERING-SETUP.md) ve [VAPI-ASSISTANT.md](./docs/VAPI-ASSISTANT.md).
