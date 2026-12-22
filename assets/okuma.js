// Okuma alanı blokları: metnin içine görsel, video ve renkli kutular ekler.
//
//   ```gorsel   {"src":"dosya.jpg","alt":"...","caption":"..."}   dosya: courses/<kurs>/gorsel/, künye: courses/<kurs>/gorseller.json
//   ```video    {"youtube":"ID"} ya da {"ted":"slug"} + "title", "channel", "note"
//   ```kutu     1. satır "tür | başlık" (merak, hikaye, dene, sasirtici, dikkat, ozet), kalanı Markdown
//   ```zaman    her satır "yıl | başlık | açıklama"
//   ```sayi     her satır "sayı | açıklama"
//   ```soz      1. satır söz, 2. satır kime ait olduğu
//
// Video, okuyan kişi düğmeye basana kadar yüklenmez: YouTube ve TED o ana kadar hiçbir istek almaz.
(function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ic = (s) => marked.parseInline(s || "");
  const satirlar = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  const bol = (s, n) => { const p = s.split("|").map((x) => x.trim()); return [...p.slice(0, n - 1), p.slice(n - 1).join(" | ")]; };
  const hata = (tur, e) => `<div class="kutu dikkat"><p>Bu ${esc(tur)} bloğu okunamadı: ${esc(e.message)}</p></div>`;

  const KUTULAR = {
    merak: ["🔍", "Meraklısına"], hikaye: ["📖", "Hikâye"], dene: ["✍️", "Şimdi sen dene"],
    sasirtici: ["🤯", "Şaşırtıcı ama gerçek"], dikkat: ["⚠️", "Dikkat"], ozet: ["🎯", "Aklında kalsın"],
  };

  const uret = {
    gorsel(src) {
      const j = JSON.parse(src);
      if (!/^[\w-]+\.(jpg|png|svg|webp)$/.test(j.src || "")) throw new Error("geçersiz dosya adı");
      return `<figure class="gorsel${j.dar ? " dar" : ""}" data-gorsel="${esc(j.src)}"><div class="gorsel-kutu"><img alt="${esc(j.alt)}" hidden></div>
        <figcaption>${j.caption ? `<span>${ic(j.caption)}</span>` : ""}<small class="kunye"></small></figcaption></figure>`;
    },
    video(src) {
      const j = JSON.parse(src);
      let adres, sayfa, yer;
      if (/^[\w-]{11}$/.test(j.youtube || "")) {
        adres = `https://www.youtube-nocookie.com/embed/${j.youtube}?autoplay=1&rel=0&cc_load_policy=1&cc_lang_pref=tr&hl=tr`;
        sayfa = `https://www.youtube.com/watch?v=${j.youtube}`; yer = "YouTube";
      } else if (/^[a-z0-9_]+$/.test(j.ted || "")) {
        adres = `https://embed.ted.com/talks/lang/tr/${j.ted}`;
        sayfa = `https://www.ted.com/talks/${j.ted}?language=tr`; yer = "TED";
      } else throw new Error("video kimliği yok");
      return `<figure class="video"><div class="video-kutu"><button type="button" class="video-ac" data-video="${esc(adres)}" aria-label="Videoyu oynat: ${esc(j.title)}">
          <span class="video-ok" aria-hidden="true">▶</span><strong>${esc(j.title)}</strong><small>${esc(j.channel || yer)} · ${yer}</small></button></div>
        <figcaption>${j.note ? `<span>${ic(j.note)}</span>` : ""}<small class="kunye"><a href="${esc(sayfa)}" target="_blank" rel="noopener">${yer}'da aç ↗</a></small></figcaption></figure>`;
    },
    kutu(src) {
      const [ilk, ...govde] = src.split("\n");
      const [tur, baslik] = bol(ilk, 2);
      const [simge, ad] = KUTULAR[tur] || (() => { throw new Error(`"${tur}" türü yok`); })();
      return `<aside class="kutu ${tur}"><div class="kutu-bas"><span aria-hidden="true">${simge}</span>${ic(baslik || ad)}</div>${marked.parse(govde.join("\n"), { gfm: true })}</aside>`;
    },
    zaman: (src) => `<ol class="zaman">${satirlar(src).map((s) => { const [y, b, a] = bol(s, 3);
      return `<li><span class="yil">${esc(y)}</span><div><strong>${ic(b)}</strong>${a ? `<p>${ic(a)}</p>` : ""}</div></li>`; }).join("")}</ol>`,
    sayi: (src) => `<div class="sayilar">${satirlar(src).map((s) => { const [n, a] = bol(s, 2);
      return `<div><b>${esc(n)}</b><span>${ic(a)}</span></div>`; }).join("")}</div>`,
    soz(src) {
      const [s, kim] = satirlar(src);
      return `<figure class="soz"><blockquote>${ic(s)}</blockquote>${kim ? `<figcaption>${ic(kim)}</figcaption>` : ""}</figure>`;
    },
  };

  function gorselleriBagla(kok, kurs) {
    // Büyük ilk harf yalnızca metin harfle başlıyorsa: "1956" gibi bir sayı ortasından bölünmesin.
    const ilk = kok.querySelector(".lesson .prose > p");
    if (ilk && !ilk.previousElementSibling && /^\p{L}/u.test(ilk.textContent)) ilk.classList.add("ilk-harf");
    const hepsi = [...kok.querySelectorAll("figure[data-gorsel]:not([data-bagli])")];
    if (!hepsi.length) return;
    const kunyeler = window.Icerik.metin(`${kurs}/gorseller.json`).then(JSON.parse).catch(() => ({}));
    kunyeler.then((k) => hepsi.forEach((f) => {
      const b = k[f.dataset.gorsel]; if (!b) return;
      if (b.w && b.h) f.querySelector(".gorsel-kutu").style.aspectRatio = `${b.w} / ${b.h}`;   // yer baştan ayrılır, metin zıplamaz
      f.querySelector(".kunye").innerHTML = b.kaynak && /^https:\/\//.test(b.kaynak)
        ? `<a href="${esc(b.kaynak)}" target="_blank" rel="noopener">${esc(b.yazar)}</a> · ${esc(b.lisans)}` : esc(b.yazar);
    }));
    const yukle = async (f) => {
      const img = f.querySelector("img");
      try { img.src = await window.Icerik.dosya(`${kurs}/gorsel/${f.dataset.gorsel}`); img.hidden = false; }
      catch (_) { f.classList.add("yok"); f.querySelector(".gorsel-kutu").textContent = "🖼️ " + img.alt; }
    };
    const g = new IntersectionObserver((ks) => ks.forEach((k) => { if (k.isIntersecting) { g.unobserve(k.target); yukle(k.target); } }), { rootMargin: "700px 0px" });
    hepsi.forEach((f) => { f.dataset.bagli = "1"; g.observe(f); });
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-video]"); if (!b) return;
    const f = document.createElement("iframe");
    f.src = b.dataset.video; f.title = b.getAttribute("aria-label"); f.allowFullscreen = true;
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.referrerPolicy = "strict-origin-when-cross-origin";
    b.replaceWith(f);
  });

  window.OkumaBloklari = {
    turler: new Set(Object.keys(uret)),
    html(tur, src) { try { return uret[tur](src.trim()); } catch (e) { return hata(tur, e); } },
    baglan: gorselleriBagla,
  };
})();
