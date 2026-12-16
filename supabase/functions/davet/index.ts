// Sitedeki "Davet gönder" sayfasının arka ucu. Sadece public.yoneticiler tablosundaki kullanıcılar çağırabilir.
//   { "islem": "listele" }                          -> üyeleri ve bekleyen davetleri listeler
//   { "islem": "davet", "eposta": "ad@ornek.com" }  -> davet e-postası gönderir
// Secret key Edge Function ortamında otomatik bulunur (SUPABASE_SECRET_KEYS); tarayıcıya hiç gitmez.
import { withSupabase } from "npm:@supabase/server@1";

const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const hata = (status: number, mesaj: string) => Response.json({ hata: mesaj }, { status });

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") return hata(405, "Sadece POST kabul edilir.");
    const uid = ctx.userClaims?.id ?? ctx.jwtClaims?.sub;
    if (!uid) return hata(401, "Oturum bulunamadı.");

    // Yetki kontrolü: çağıran kullanıcı yönetici mi? (yoneticiler tablosu, secret key ile okunur)
    const admin = ctx.supabaseAdmin;
    const { data: yonetici, error: yErr } = await admin.from("yoneticiler").select("user_id").eq("user_id", uid).maybeSingle();
    if (yErr) return hata(500, "Yetki kontrol edilemedi: " + yErr.message);
    if (!yonetici) return hata(403, "Bu işlem için yönetici yetkisi gerekli.");

    let govde: { islem?: string; eposta?: string; yonlendirme?: string };
    try { govde = await req.json(); } catch { return hata(400, "Geçersiz istek gövdesi."); }

    if (govde.islem === "listele") {
      const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (error) return hata(500, "Üyeler listelenemedi: " + error.message);
      const uyeler = data.users
        .map((u) => ({
          eposta: u.email ?? "",
          davet: u.invited_at ?? null,
          olusturma: u.created_at,
          sonGiris: u.last_sign_in_at ?? null,
          onayli: !!(u.email_confirmed_at || u.confirmed_at),
        }))
        .sort((a, b) => (b.davet ?? b.olusturma).localeCompare(a.davet ?? a.olusturma));
      return Response.json({ uyeler });
    }

    if (govde.islem === "davet") {
      const eposta = String(govde.eposta ?? "").trim().toLowerCase();
      if (!EPOSTA.test(eposta)) return hata(400, "Geçerli bir e-posta adresi yaz.");
      // Yönlendirme adresi Supabase'teki Redirect URLs listesinde değilse Auth bunu yok sayıp Site URL'ye döner.
      const secenek = govde.yonlendirme ? { redirectTo: String(govde.yonlendirme) } : undefined;
      const { error } = await admin.auth.admin.inviteUserByEmail(eposta, secenek);
      if (error) {
        const m = error.message.toLowerCase();
        if (m.includes("already") || m.includes("registered")) return hata(409, "Bu e-posta adresi zaten üye ya da daha önce davet edilmiş.");
        if (m.includes("rate limit")) return hata(429, "E-posta gönderim sınırına takıldı. Biraz bekleyip tekrar dene (ya da SMTP ayarlarını kontrol et).");
        return hata(500, "Davet gönderilemedi: " + error.message);
      }
      return Response.json({ ok: true, eposta });
    }

    return hata(400, "Bilinmeyen işlem.");
  }),
};
