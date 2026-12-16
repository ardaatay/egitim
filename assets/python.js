// Tarayıcıda canlı Python oyun alanı (```python blokları).
// Python, Pyodide (WebAssembly) ile sayfanın içinde çalışır; sunucu gerekmez.
// Python tarafı assets/python-oyun.py'dedir: çıktı toplama, input(), süre sınırı,
// Türkçe hata ipuçları ve basit bir turtle modülü. Turtle komutları burada canvas'a çizilir.
(function () {
  const PYODIDE = "https://cdn.jsdelivr.net/npm/pyodide@314.0.8/";
  const OYUN_PY = "assets/python-oyun.py?v=1";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let hazirlaniyor = null;

  // ---------------------------------------------------------------- Pyodide
  function scriptYukle(src) {
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src; s.onload = res;
      s.onerror = () => rej(new Error("Python indirilemedi. İnternet bağlantını kontrol edip tekrar dene."));
      document.head.appendChild(s);
    });
  }

  function hazirla() {
    if (!hazirlaniyor) {
      hazirlaniyor = (async () => {
        if (!window.loadPyodide) await scriptYukle(PYODIDE + "pyodide.js");
        const [py, kaynak] = await Promise.all([
          window.loadPyodide({ indexURL: PYODIDE }),
          fetch(OYUN_PY).then((r) => { if (!r.ok) throw new Error("python-oyun.py bulunamadı"); return r.text(); }),
        ]);
        py.globals.set("__oyun_kaynak", kaynak);
        return py.runPython(`
import types as __t
__m = __t.ModuleType("_oyun")
exec(compile(__oyun_kaynak, "python-oyun.py", "exec"), __m.__dict__)
del __oyun_kaynak
__m`);
      })();
      hazirlaniyor.catch(() => { hazirlaniyor = null; });   // hata olursa bir sonraki denemede baştan
    }
    return hazirlaniyor;
  }

  // ---------------------------------------------------------------- HTML
  function anahtar(kod) {   // bloğun ilk hâlinden kısa bir özet: çocuğun değişiklikleri buna göre saklanır
    let h = 0;
    for (let i = 0; i < kod.length; i++) h = (h * 31 + kod.charCodeAt(i)) | 0;
    return "egitim.py." + (h >>> 0).toString(36);
  }

  function html(kod) {
    const ilk = kod.replace(/\n$/, "");
    return `<div class="pyoyun" data-ilk="${esc(ilk)}">
      <div class="pg-ust"><span class="lang">python · düzenlenebilir</span><span class="pg-durum"></span>
        <button type="button" data-py="sifirla" title="İlk hâline döndür">↺ Sıfırla</button>
        <button type="button" data-py="kopyala">Kopyala</button>
        <button type="button" class="run" data-py="calistir">▶ Çalıştır</button></div>
      <textarea spellcheck="false" autocapitalize="off" autocorrect="off" aria-label="Python kodu">${esc(ilk)}</textarea>
      <div class="py-sonuc" hidden>
        <canvas class="py-tuval" width="400" height="400" hidden aria-label="Turtle çizimi"></canvas>
        <pre class="py-cikti" hidden></pre>
        <div class="py-hata" hidden></div>
      </div>
    </div>`;
  }

  // ---------------------------------------------------------------- çalıştır
  function bekle(ms) { return new Promise((r) => setTimeout(r, ms)); }

  async function calistir(kutu) {
    if (kutu.dataset.calisiyor) return;
    kutu.dataset.calisiyor = "1";
    const ta = kutu.querySelector("textarea");
    const durum = kutu.querySelector(".pg-durum");
    const dugme = kutu.querySelector('[data-py="calistir"]');
    const sonuc = kutu.querySelector(".py-sonuc");
    const cikti = kutu.querySelector(".py-cikti");
    const hata = kutu.querySelector(".py-hata");
    const tuval = kutu.querySelector(".py-tuval");
    dugme.disabled = true;
    try {
      if (!hazirlaniyor) durum.textContent = "Python hazırlanıyor (ilk seferde biraz sürer)…";
      const oyun = await hazirla();
      durum.textContent = "çalışıyor…";
      await bekle(20);   // durum yazısı ekrana çıksın; Python bu sayfada çalışırken ekran donar
      const soruSor = (onceki) => { const y = window.prompt(onceki); return y === null ? undefined : y; };
      const r = oyun.calistir(ta.value, soruSor);
      const s = r.toJs({ dict_converter: Object.fromEntries, create_pyproxies: false });
      r.destroy();
      durum.textContent = "";
      sonuc.hidden = false;

      let metin = s.cikti;
      const satirlar = metin.split("\n");
      if (satirlar.length > 2000) metin = "… (ilk satırlar gizlendi)\n" + satirlar.slice(-2000).join("\n");
      const cizimVar = s.cizim && s.cizim.length > 0;
      cikti.textContent = metin || (s.hata || cizimVar ? "" : "(Program bitti ama ekrana bir şey yazdırmadı. print() kullanmayı unuttun mu?)");
      cikti.classList.toggle("bos", !metin);
      cikti.hidden = !cikti.textContent;

      if (s.hata) {
        const kodSatiri = s.hata.satir ? ta.value.split("\n")[s.hata.satir - 1] : null;
        hata.innerHTML = `<strong>${s.hata.baslik === "Durduruldu" ? "⏹ " : "🐞 "}${esc(s.hata.ipucu || s.hata.mesaj)}</strong>`
          + (s.hata.satir ? `<div class="py-satir">Satır ${s.hata.satir}: <code>${esc((kodSatiri || "").trim())}</code></div>` : "")
          + (s.hata.ipucu ? `<small>${esc(s.hata.mesaj)}</small>` : "");
        hata.hidden = false;
      } else {
        hata.hidden = true;
      }

      tuval.hidden = !cizimVar;
      if (cizimVar) ciz(tuval, s.cizim);
      else turtleDurdur(tuval);
    } catch (e) {
      durum.textContent = "";
      sonuc.hidden = false;
      hata.innerHTML = `<strong>${esc(e.message || String(e))}</strong>`;
      hata.hidden = false;
    } finally {
      dugme.disabled = false;
      delete kutu.dataset.calisiyor;
    }
  }

  // ---------------------------------------------------------------- turtle çizimi
  // Komutlar (python-oyun.py):
  //   ["t", id, x, y, yon, kalemRenk, dolguRenk, gorunur, hiz, sekil]   turtle'ın yeni durumu
  //   ["l", id, x1, y1, x2, y2, renk, kalinlik, hiz]                     çizgi
  //   ["f", id, noktalar, renk, hiz]   dolgu   ["d", id, x, y, boyut, renk, hiz]   nokta
  //   ["w", id, x, y, yazi, renk, hiza, boyut, hiz]   yazı
  //   ["b", renk] arka plan   ["c"] temizle
  const SEKILLER = {
    classic: [[0, 0], [-9, 5], [-7, 0], [-9, -5]],
    arrow: [[10, 0], [0, 10], [0, -10]],
    triangle: [[10, 0], [-5, 8.66], [-5, -8.66]],
    square: [[10, 10], [-10, 10], [-10, -10], [10, -10]],
    turtle: [[16, 0], [14, 2], [10, 1], [7, 4], [9, 7], [8, 9], [5, 6], [1, 7], [-3, 5], [-6, 8], [-8, 6], [-5, 4], [-7, 0],
      [-5, -4], [-8, -6], [-6, -8], [-3, -5], [1, -7], [5, -6], [8, -9], [9, -7], [7, -4], [10, -1], [14, -2]],
  };

  function turtleDurdur(tuval) {
    if (tuval._animasyon) cancelAnimationFrame(tuval._animasyon);
    tuval._animasyon = null;
  }

  function ciz(tuval, komutlar) {
    turtleDurdur(tuval);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 400;

    // Çizim 400x400'e sığmıyorsa küçült (en az -200..200 görünür)
    let sinir = 200;
    for (const k of komutlar) {
      if (k[0] === "l") sinir = Math.max(sinir, Math.abs(k[2]), Math.abs(k[3]), Math.abs(k[4]), Math.abs(k[5]));
      else if (k[0] === "t" || k[0] === "d" || k[0] === "w") sinir = Math.max(sinir, Math.abs(k[2]), Math.abs(k[3]));
    }
    const olcek = 200 / (sinir + 10);

    tuval.width = W * dpr; tuval.height = W * dpr;
    const ctx = tuval.getContext("2d");
    const taban = document.createElement("canvas");
    taban.width = tuval.width; taban.height = tuval.height;
    const tctx = taban.getContext("2d");
    const donustur = (c) => { c.setTransform(dpr * olcek, 0, 0, -dpr * olcek, (W / 2) * dpr, (W / 2) * dpr); c.lineCap = "round"; c.lineJoin = "round"; };
    donustur(tctx);

    let arkaPlan = "#ffffff";
    const turtlelar = {};
    let i = 0, kismi = null;   // kismi: yarısı çizilmiş çizgi { k, oran }

    function cizgi(c, k, oran) {
      c.strokeStyle = k[6]; c.lineWidth = k[7] / olcek;
      c.beginPath(); c.moveTo(k[2], k[3]); c.lineTo(k[2] + (k[4] - k[2]) * oran, k[3] + (k[5] - k[3]) * oran); c.stroke();
    }

    function uygula(k) {
      switch (k[0]) {
        case "t": turtlelar[k[1]] = { x: k[2], y: k[3], yon: k[4], kalem: k[5], dolgu: k[6], gorunur: k[7], sekil: k[9] }; break;
        case "l": cizgi(tctx, k, 1); break;
        case "f":
          tctx.fillStyle = k[3]; tctx.beginPath();
          k[2].forEach(([x, y], j) => (j ? tctx.lineTo(x, y) : tctx.moveTo(x, y)));
          tctx.closePath(); tctx.fill(); break;
        case "d": tctx.fillStyle = k[5]; tctx.beginPath(); tctx.arc(k[2], k[3], k[4] / 2 / olcek, 0, Math.PI * 2); tctx.fill(); break;
        case "w":
          tctx.save(); tctx.setTransform(dpr, 0, 0, dpr, (W / 2 + k[2] * olcek) * dpr, (W / 2 - k[3] * olcek) * dpr);
          tctx.fillStyle = k[5]; tctx.font = `${Math.round(k[7] * 1.35)}px system-ui, sans-serif`;
          tctx.textAlign = k[6] === "center" ? "center" : k[6] === "right" ? "right" : "left";
          tctx.textBaseline = "bottom"; tctx.fillText(k[4], 0, 0); tctx.restore(); break;
        case "b": arkaPlan = k[1]; break;
        case "c": tctx.save(); tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, taban.width, taban.height); tctx.restore(); break;
      }
    }

    function goster() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = arkaPlan; ctx.fillRect(0, 0, tuval.width, tuval.height);
      ctx.drawImage(taban, 0, 0);
      donustur(ctx);
      if (kismi) cizgi(ctx, kismi.k, kismi.oran);
      for (const t of Object.values(turtlelar)) {
        if (!t.gorunur) continue;
        const sekil = SEKILLER[t.sekil] || SEKILLER.classic;
        const a = (t.yon * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), s = 1 / olcek;
        let x = t.x, y = t.y;
        if (kismi && turtlelar[kismi.k[1]] === t) {   // çizilen çizginin ucunda dur
          x = kismi.k[2] + (kismi.k[4] - kismi.k[2]) * kismi.oran; y = kismi.k[3] + (kismi.k[5] - kismi.k[3]) * kismi.oran;
        }
        ctx.beginPath();
        sekil.forEach(([px, py], j) => { const X = x + (px * cos - py * sin) * s, Y = y + (px * sin + py * cos) * s; j ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
        ctx.closePath();
        ctx.fillStyle = t.dolgu; ctx.strokeStyle = t.kalem; ctx.lineWidth = 1 / olcek;
        ctx.fill(); ctx.stroke();
      }
    }

    function kare() {
      let butce = null;
      while (i < komutlar.length) {
        const k = komutlar[i];
        const hiz = k[0] === "l" ? k[8] : k[0] === "f" ? k[4] : k[0] === "d" ? k[6] : k[0] === "w" ? k[8] : null;
        if (hiz === 0) { uygula(k); kismi = null; i++; continue; }          // speed(0): anında
        if (butce === null && hiz != null) butce = hiz * 5;                  // bu karede ilerlenecek piksel
        if (k[0] === "l") {
          const uzunluk = Math.hypot(k[4] - k[2], k[5] - k[3]) * olcek;
          const kalan = (1 - (kismi ? kismi.oran : 0)) * uzunluk;
          if (butce >= Math.max(kalan, 1)) { butce -= Math.max(kalan, 1.5); uygula(k); kismi = null; i++; continue; }
          if (butce <= 0) break;
          kismi = { k, oran: (kismi ? kismi.oran : 0) + butce / Math.max(uzunluk, 1) };
          butce = 0; break;
        }
        if (hiz != null) { if (butce < 8) break; butce -= 8; }
        uygula(k); i++;
      }
      goster();
      tuval._animasyon = i < komutlar.length ? requestAnimationFrame(kare) : null;
    }
    kare();
  }

  // ---------------------------------------------------------------- düzenleyici
  function baglan(kok) {
    kok.querySelectorAll(".pyoyun").forEach((kutu) => {
      if (kutu.dataset.bagli) return;
      kutu.dataset.bagli = "1";
      const ta = kutu.querySelector("textarea");
      const ilk = kutu.dataset.ilk;
      const depo = anahtar(ilk);
      try { const kayitli = localStorage.getItem(depo); if (kayitli != null) ta.value = kayitli; } catch (_) {}
      const yukseklik = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight + 4, 640) + "px"; };
      const kaydet = () => { try { ta.value === ilk ? localStorage.removeItem(depo) : localStorage.setItem(depo, ta.value); } catch (_) {} };
      const ekle = (metin) => {
        const s = ta.selectionStart, b = ta.selectionEnd;
        ta.setRangeText(metin, s, b, "end");
        ta.dispatchEvent(new Event("input"));
      };
      yukseklik();
      ta.addEventListener("input", () => { yukseklik(); kaydet(); });
      ta.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); calistir(kutu); return; }
        if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); ekle("    "); return; }
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
          // Bir önceki satırın girintisini koru, ":" ile bitiyorsa 4 boşluk daha içeri gir
          const once = ta.value.slice(0, ta.selectionStart);
          const satir = once.slice(once.lastIndexOf("\n") + 1);
          let girinti = satir.match(/^\s*/)[0];
          if (/:\s*$/.test(satir)) girinti += "    ";
          e.preventDefault(); ekle("\n" + girinti);
        }
      });
      kutu.querySelector('[data-py="calistir"]').addEventListener("click", () => calistir(kutu));
      kutu.querySelector('[data-py="sifirla"]').addEventListener("click", () => {
        ta.value = ilk; kaydet(); yukseklik();
        kutu.querySelector(".py-sonuc").hidden = true;
        turtleDurdur(kutu.querySelector(".py-tuval"));
      });
      kutu.querySelector('[data-py="kopyala"]').addEventListener("click", (e) => {
        navigator.clipboard?.writeText(ta.value).then(() => { e.target.textContent = "Kopyalandı"; setTimeout(() => (e.target.textContent = "Kopyala"), 1200); });
      });
    });
  }

  window.PythonOyun = { html, baglan, calistir, hazirla };
})();
