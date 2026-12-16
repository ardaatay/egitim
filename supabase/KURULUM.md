# Üyelik kurulumu (Supabase)

Site GitHub Pages'te kalır; giriş, ilerleme ve ders içerikleri Supabase'te tutulur.
Proje: `https://xbtxahgpvzolqnuuavcu.supabase.co`

## 1. Veritabanı ve depolama

Panel > **SQL Editor** > New query > [`sema.sql`](sema.sql) dosyasının tamamını yapıştır > **Run**.
Bu adım `ilerleme` tablosunu (her kullanıcı sadece kendi satırını görür) ve özel `dersler` kovasını
(sadece giriş yapmış kullanıcılar okur) oluşturur. Tekrar çalıştırmak zararsızdır.

## 2. Kimlik doğrulama ayarları

Panel > **Authentication**:

1. **Sign In / Providers** > "Allow new users to sign up" **kapalı** (kayıt sadece davetle).
   E-posta sağlayıcısı açık kalsın.
2. **URL Configuration**:
   - Site URL: `https://ardaatay.github.io/egitim/`
   - Redirect URLs: `https://ardaatay.github.io/egitim/**` ve yerel deneme için `http://localhost:8123/**`
3. **Emails > Templates > Magic Link**: Gövdeye kodu da ekle, böylece e-postayı telefonda okuyup kodu
   bilgisayara yazmak mümkün olur. Örneğin bağlantının altına:
   `<p>Giriş kodun: <strong>{{ .Token }}</strong></p>`
4. **E-posta gönderimi**: Supabase'in yerleşik e-posta hizmeti saatte birkaç e-postayla sınırlıdır ve
   yalnızca proje ekibindeki adreslere gönderim yapar. Başka kişilere davet ve giriş e-postası gidebilmesi için
   **Emails > SMTP Settings**'ten kendi SMTP sağlayıcını bağla (örneğin Resend ya da Brevo'nun ücretsiz katmanı).

## 3. Ders içeriğini yükle

İçerik private `egitim-icerik` deposundadır (yerelde `C:\projelerim\egitim-icerik`); komut o klasörde çalıştırılır.
Panel > **Project Settings > API Keys** > **Secret key** (`sb_secret_...`). Bu anahtar tam yetkilidir:
kimseyle paylaşma, dosyaya ya da depoya yazma. Sadece kendi terminalinde ortam değişkeni olarak kullan:

```powershell
$env:SUPABASE_SECRET_KEY = "sb_secret_..."; node scripts/icerik-yukle.mjs; Remove-Item Env:SUPABASE_SECRET_KEY
```

Ders ekleyip değiştirdikçe aynı komutu tekrar çalıştır. Kovada olup artık yerelde olmayan dosyaları da silmek için
`--sil`, sadece listelemek için `--kuru` ekle.

## 4. Kullanıcı davet etme

### Sitenin içinden (önerilen)

Bir kerelik kurulum:

1. **Kendini yönetici yap.** [`sema.sql`](sema.sql) dosyasını tekrar çalıştır (`yoneticiler` tablosunu oluşturur), sonra
   SQL Editor'da kendi e-postanla şunu çalıştır:

   ```sql
   insert into public.yoneticiler (user_id) select id from auth.users where email = 'ad@ornek.com' on conflict do nothing;
   ```

2. **Edge Function'ı yükle.** [`functions/davet/index.ts`](functions/davet/index.ts) davetleri secret key ile gönderir;
   secret key Edge Function ortamında zaten bulunur, ayrıca girmen gerekmez. İki yoldan biri:
   - Panel > **Edge Functions > Deploy a new function > Via Editor**: adı `davet` yap, dosyanın içeriğini yapıştır, **Deploy**.
     "Verify JWT" açık kalsın.
   - Ya da Supabase CLI ile bu klasörde: `npx supabase functions deploy davet --project-ref xbtxahgpvzolqnuuavcu`

Sonra sitede sağ üstteki hesap menüsünde **✉ Davet gönder** görünür (sadece yöneticilere). Açılan sayfada e-posta
adresini yazıp gönderirsin; aynı sayfada üyeleri ve bekleyen davetleri de görürsün. Başka birini yönetici yapmak için
aynı `insert` komutunu onun e-postasıyla çalıştır.

### Panelden

Panel > **Authentication > Users > Add user > Send invitation** ile e-posta adresini gir.

Her iki yolda da davet edilen kişi e-postadaki bağlantıyla ilk girişini yapar; sonraki girişlerde sitede e-postasını yazıp
gelen bağlantı ya da kodla girer. Kullanıcıyı engellemek ya da silmek panelden (Authentication > Users) yapılır;
silinen kullanıcının ilerleme kaydı da otomatik silinir. Davet e-postalarının dışarıya gidebilmesi için 2. adımdaki
SMTP ayarı gerekir.

## 5. İçerik

Dersler bu public depodan kaldırıldı ve private `egitim-icerik` deposuna taşındı. Bu depodaki eski commit'lerde
`courses/` hâlâ bulunur; daha önce yayımlanmış içerik geçmişte, klonlarda ve önbelleklerde kalabilir.
Yeni eklenen ve değiştirilen dersler sadece private depoda ve korumalı kovada bulunur.
