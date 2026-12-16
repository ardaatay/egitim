# Tarayıcıdaki Python oyun alanının Python tarafı (assets/python.js yükler).
# - Çocukların yazdığı kodu her seferinde temiz bir namespace'te çalıştırır.
# - print çıktısını toplar, input()'u tarayıcının soru kutusuyla yanıtlar.
# - Sonsuz loop'larda ve aşırı çıktıda programı durdurur.
# - Basit bir "turtle" modülü sunar: çizim komutları kaydedilir, JavaScript tarafı canvas'a çizer.
# - Hataları çocukların anlayacağı Türkçe ipuçlarıyla açıklar.
import sys
import time
import math
import types
import builtins
import traceback

SURE_SINIRI = 8.0          # saniye (input beklerken geçen süre sayılmaz)
CIKTI_SINIRI = 200_000     # karakter


class _Durdur(Exception):
    """Programı bizim durdurduğumuz durumlar."""


class _Cikti:
    def __init__(self):
        self.parcalar = []
        self.uzunluk = 0

    def write(self, s):
        s = str(s)
        self.uzunluk += len(s)
        if self.uzunluk > CIKTI_SINIRI:
            raise _Durdur("Çok fazla şey yazdırdın, program durduruldu. Bir loop sonsuza kadar mı dönüyor?")
        self.parcalar.append(s)
        return len(s)

    def flush(self):
        pass

    def metin(self):
        return "".join(self.parcalar)

    def son_satirlar(self, n=6):
        satirlar = self.metin().split("\n")
        if satirlar and satirlar[-1] == "":
            satirlar = satirlar[:-1]
        return satirlar[-n:]


# ---------------------------------------------------------------- turtle
_RENKLER_TR = {
    "kırmızı": "red", "kirmizi": "red", "mavi": "blue", "yeşil": "green", "yesil": "green",
    "sarı": "gold", "sari": "gold", "turuncu": "orange", "mor": "purple", "pembe": "hotpink",
    "siyah": "black", "beyaz": "white", "gri": "gray", "kahverengi": "saddlebrown",
    "lacivert": "navy", "açık mavi": "lightskyblue", "acik mavi": "lightskyblue", "altın": "gold",
}


class _Cizim:
    def __init__(self):
        self.komutlar = []
        self.turtlelar = []
        self.renk_modu = 1.0
        self.ana = None

    def renk(self, *args):
        if len(args) == 1:
            args = args[0]
            if isinstance(args, str):
                return _RENKLER_TR.get(args.strip().lower(), args)
        if isinstance(args, (tuple, list)) and len(args) == 3:
            r, g, b = args
            if self.renk_modu == 1.0:
                r, g, b = r * 255, g * 255, b * 255
            return "rgb(%d,%d,%d)" % (max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b)))
        raise _Durdur("Bu rengi anlayamadım: %r. \"red\", \"blue\" ya da \"kırmızı\" gibi bir isim dene." % (args,))


_cizim = _Cizim()


class Turtle:
    def __init__(self, shape="classic", visible=True):
        self._id = len(_cizim.turtlelar)
        _cizim.turtlelar.append(self)
        self._x = 0.0
        self._y = 0.0
        self._yon = 0.0
        self._kalem = True
        self._kalem_renk = "black"
        self._dolgu_renk = "black"
        self._kalinlik = 1
        self._gorunur = visible
        self._dolgu = None
        self._hiz = 6
        self._sekil = shape
        self._durum()

    # kayıt
    def _durum(self):
        _cizim.komutlar.append(["t", self._id, round(self._x, 2), round(self._y, 2), round(self._yon, 2),
                                self._kalem_renk, self._dolgu_renk, self._gorunur, self._hiz, self._sekil])

    def _git(self, x, y):
        if self._kalem:
            _cizim.komutlar.append(["l", self._id, round(self._x, 2), round(self._y, 2), round(x, 2), round(y, 2),
                                    self._kalem_renk, self._kalinlik, self._hiz])
        self._x, self._y = float(x), float(y)
        if self._dolgu is not None:
            self._dolgu.append([round(self._x, 2), round(self._y, 2)])
        self._durum()

    # hareket
    def forward(self, mesafe):
        a = math.radians(self._yon)
        self._git(self._x + mesafe * math.cos(a), self._y + mesafe * math.sin(a))

    def backward(self, mesafe):
        self.forward(-mesafe)

    def left(self, aci):
        self._yon = (self._yon + aci) % 360
        self._durum()

    def right(self, aci):
        self.left(-aci)

    def goto(self, x, y=None):
        if y is None:
            x, y = x
        self._git(x, y)

    def setx(self, x):
        self._git(x, self._y)

    def sety(self, y):
        self._git(self._x, y)

    def setheading(self, aci):
        self._yon = aci % 360
        self._durum()

    def home(self):
        self._git(0, 0)
        self.setheading(0)

    def circle(self, radius, extent=None, steps=None):
        if extent is None:
            extent = 360
        if steps is None:
            steps = 1 + int(min(11 + abs(radius) / 6.0, 59.0) * abs(extent) / 360.0)
        w = extent / steps
        w2 = w / 2.0
        l = 2.0 * radius * math.sin(math.radians(w2))
        if radius < 0:
            l, w, w2 = -l, -w, -w2
        self.left(w2)
        for _ in range(steps):
            self.forward(l)
            self.left(w)
        self.left(-w2)

    # kalem
    def penup(self):
        self._kalem = False

    def pendown(self):
        self._kalem = True

    def isdown(self):
        return self._kalem

    def pensize(self, w=None):
        if w is None:
            return self._kalinlik
        self._kalinlik = max(1, w)

    def pencolor(self, *args):
        if not args:
            return self._kalem_renk
        self._kalem_renk = _cizim.renk(*args)
        self._durum()

    def fillcolor(self, *args):
        if not args:
            return self._dolgu_renk
        self._dolgu_renk = _cizim.renk(*args)
        self._durum()

    def color(self, *args):
        if not args:
            return self._kalem_renk, self._dolgu_renk
        if len(args) == 2:
            self._kalem_renk = _cizim.renk(args[0])
            self._dolgu_renk = _cizim.renk(args[1])
        else:
            self._kalem_renk = self._dolgu_renk = _cizim.renk(*args)
        self._durum()

    def begin_fill(self):
        self._dolgu = [[round(self._x, 2), round(self._y, 2)]]

    def end_fill(self):
        if self._dolgu and len(self._dolgu) > 2:
            _cizim.komutlar.append(["f", self._id, self._dolgu, self._dolgu_renk, self._hiz])
        self._dolgu = None

    def dot(self, size=None, *color):
        renk = _cizim.renk(*color) if color else self._kalem_renk
        if size is None:
            size = max(self._kalinlik + 4, self._kalinlik * 2)
        _cizim.komutlar.append(["d", self._id, round(self._x, 2), round(self._y, 2), size, renk, self._hiz])

    def write(self, arg, move=False, align="left", font=("Arial", 8, "normal")):
        boyut = font[1] if isinstance(font, (tuple, list)) and len(font) > 1 else 8
        _cizim.komutlar.append(["w", self._id, round(self._x, 2), round(self._y, 2), str(arg), self._kalem_renk,
                                align, boyut, self._hiz])

    # görünüm
    def speed(self, s=None):
        if s is None:
            return self._hiz
        adlar = {"fastest": 0, "fast": 10, "normal": 6, "slow": 3, "slowest": 1}
        self._hiz = adlar.get(s, s) if isinstance(s, str) else int(s)
        self._durum()

    def shape(self, ad=None):
        if ad is None:
            return self._sekil
        self._sekil = ad
        self._durum()

    def hideturtle(self):
        self._gorunur = False
        self._durum()

    def showturtle(self):
        self._gorunur = True
        self._durum()

    def isvisible(self):
        return self._gorunur

    # konum
    def position(self):
        return (round(self._x, 2), round(self._y, 2))

    def xcor(self):
        return round(self._x, 2)

    def ycor(self):
        return round(self._y, 2)

    def heading(self):
        return round(self._yon, 2)

    def distance(self, x, y=None):
        if y is None:
            x, y = x
        return math.hypot(x - self._x, y - self._y)

    def towards(self, x, y=None):
        if y is None:
            x, y = x
        return math.degrees(math.atan2(y - self._y, x - self._x)) % 360

    def clear(self):
        _cizim.komutlar.append(["c"])

    def reset(self):
        self.clear()
        self.__init__()

    # kısa adlar
    fd = forward
    bk = back = backward
    lt = left
    rt = right
    setpos = setposition = goto
    seth = setheading
    pu = up = penup
    pd = down = pendown
    width = pensize
    ht = hideturtle
    st = showturtle
    pos = position


Pen = RawTurtle = Turtle


class _Ekran:
    def bgcolor(self, *args):
        _cizim.komutlar.append(["b", _cizim.renk(*args)])

    def colormode(self, mod=None):
        if mod is None:
            return _cizim.renk_modu
        _cizim.renk_modu = 255 if mod == 255 else 1.0

    def setup(self, *a, **k): pass
    def title(self, *a, **k): pass
    def tracer(self, *a, **k): pass
    def update(self): pass
    def mainloop(self): pass
    def exitonclick(self): pass
    def bye(self): pass
    def listen(self): pass
    def screensize(self, *a, **k): pass
    def window_width(self): return 400
    def window_height(self): return 400

    def onkey(self, *a, **k):
        raise _Durdur("Bu oyun alanında klavye ile kontrol (onkey) çalışmıyor; çizimler program bitince ekrana gelir.")

    onkeypress = onkeyrelease = onclick = onscreenclick = ontimer = onkey
    done = mainloop


_ekran = _Ekran()


def Screen():
    return _ekran


def _ana():
    if _cizim.ana is None:
        _cizim.ana = Turtle()
    return _cizim.ana


def _turtle_modulu():
    m = types.ModuleType("turtle")
    m.Turtle = Turtle
    m.Pen = Pen
    m.RawTurtle = RawTurtle
    m.Screen = Screen
    m.Terminator = _Durdur
    for ad in [a for a in dir(Turtle) if not a.startswith("_")]:
        def sar(ad=ad):
            def f(*a, **k):
                return getattr(_ana(), ad)(*a, **k)
            f.__name__ = ad
            return f
        setattr(m, ad, sar())
    for ad in [a for a in dir(_Ekran) if not a.startswith("_")]:
        setattr(m, ad, getattr(_ekran, ad))
    return m


# ---------------------------------------------------------------- hata açıklamaları
def _ipucu(e):
    ad = type(e).__name__
    mesaj = str(e)
    if isinstance(e, IndentationError):
        return ("Girinti hatası: satır başlarındaki boşluklar karışmış. if, for, while ve def satırından sonraki "
                "satırlar 4 boşluk içeride olmalı, aynı bloktaki satırlar da aynı hizada durmalı.")
    if isinstance(e, SyntaxError):
        m = mesaj.lower()
        if "never closed" in m or "was not closed" in m or "unterminated" in m or "eol" in m or "eof" in m:
            return "Açtığın bir parantez ya da tırnak kapanmamış. Her ( için bir ), her \" için bir \" olmalı."
        if "expected ':'" in m:
            return "Satırın sonunda iki nokta (:) eksik. if, else, for, while ve def satırları : ile biter."
        if "'=' " in m or "maybe you meant '=='" in m:
            return "Karşılaştırma yaparken = değil == kullanılır: if sayi == 5:"
        return "Python bu satırı anlayamadı. Yazım hatası, eksik parantez, tırnak ya da iki nokta (:) olabilir."
    if isinstance(e, NameError):
        isim = getattr(e, "name", None) or (mesaj.split("'")[1] if "'" in mesaj else "")
        if isim in ("yazdir", "Print", "PRINT"):
            return "Python'da ekrana yazdırma komutu küçük harfle print'tir."
        return ("Python '%s' ismini tanımıyor. Harflerini kontrol et (büyük/küçük harf fark eder). Bir variable ise "
                "önce ona bir değer vermelisin. Yazı demek istediysen tırnak içine al: \"%s\"." % (isim, isim))
    if isinstance(e, ZeroDivisionError):
        return "Bir sayıyı sıfıra bölemezsin, matematikte de bölünmez!"
    if isinstance(e, TypeError):
        if "can only concatenate str" in mesaj or "unsupported operand" in mesaj and "str" in mesaj:
            return ("Yazı ile sayıyı + ile birleştiremezsin. Sayıyı yazıya çevirmek için str(sayi), yazıyı sayıya "
                    "çevirmek için int(yazi) kullan. Ya da print içinde virgül koy: print(\"Yaşın:\", yas)")
        if "'<' not supported" in mesaj or "'>' not supported" in mesaj:
            return "Yazı ile sayı karşılaştırılamaz. input() hep yazı verir; sayı istiyorsan int(input(...)) kullan."
        if "not callable" in mesaj:
            return "Bir şeyi function gibi çağırdın ama o bir function değil. Fazladan bir parantez olabilir mi?"
        if "argument" in mesaj:
            return "Bir function'a fazla ya da eksik değer verdin. Parantez içindeki değerleri say."
        return "Bu işlem bu tür verilerle yapılamıyor. Sayı mı yazı mı kullandığına bak."
    if isinstance(e, ValueError):
        if "invalid literal for int()" in mesaj:
            return "int() sadece rakamlardan oluşan yazıyı sayıya çevirebilir. Sayı yerine harf mi yazdın?"
        return "Bu değer burada işe yaramıyor."
    if isinstance(e, IndexError):
        return "Listede olmayan bir sıraya ulaşmaya çalıştın. Unutma: sıra numaraları 0'dan başlar."
    if isinstance(e, KeyError):
        return "Sözlükte bu anahtar yok: %s" % mesaj
    if isinstance(e, AttributeError):
        return "Bu şeyin öyle bir özelliği ya da komutu yok. Yazımına bak, belki bir harf eksik."
    if isinstance(e, RecursionError):
        return "Function kendini durmadan çağırıyor. Bir yerde durması gerekiyor."
    if isinstance(e, ModuleNotFoundError):
        return "Bu module bu oyun alanında yok. random, math, time ve turtle var."
    return ""


def _satir_bul(e):
    if isinstance(e, SyntaxError) and e.filename == "<senin kodun>":
        return e.lineno
    satir = None
    for kare in traceback.extract_tb(e.__traceback__):
        if kare.filename == "<senin kodun>":
            satir = kare.lineno
    return satir


# ---------------------------------------------------------------- çalıştır
def calistir(kod, soru_sor):
    """kod: kullanıcının Python kodu. soru_sor(metin) -> str | None (tarayıcının soru kutusu)."""
    cikti = _Cikti()
    _cizim.__init__()
    durum = {"baslangic": time.monotonic(), "sayac": 0}

    def izle(frame, olay, arg):
        durum["sayac"] += 1
        if durum["sayac"] % 2000 == 0 and time.monotonic() - durum["baslangic"] > SURE_SINIRI:
            raise _Durdur("Program %d saniyeden uzun sürdü, durduruldu. Bitmeyen bir while loop'u olabilir mi?"
                          % SURE_SINIRI)
        return izle

    def girdi(soru=""):
        soru = str(soru)
        cikti.write(soru)
        onceki = "\n".join(cikti.son_satirlar(6))
        yanit = soru_sor(onceki)
        if yanit is None or type(yanit).__name__ in ("JsNull", "JsUndefined"):
            cikti.write("\n")
            raise _Durdur("Soruyu iptal ettin, program durdu.")
        yanit = str(yanit)
        cikti.write(yanit + "\n")
        durum["baslangic"] = time.monotonic()
        return yanit

    ad_alani = {"__name__": "__main__", "__builtins__": builtins}
    eski = (sys.stdout, sys.stderr, builtins.input, sys.modules.get("turtle"))
    sys.stdout = sys.stderr = cikti
    builtins.input = girdi
    sys.modules["turtle"] = _turtle_modulu()
    hata = None
    try:
        derlenmis = compile(kod, "<senin kodun>", "exec")
        sys.settrace(izle)
        try:
            exec(derlenmis, ad_alani)
        finally:
            sys.settrace(None)
    except _Durdur as e:
        hata = {"baslik": "Durduruldu", "mesaj": str(e), "ipucu": "", "satir": None}
    except KeyboardInterrupt:
        hata = {"baslik": "Durduruldu", "mesaj": "Program durduruldu.", "ipucu": "", "satir": None}
    except SystemExit:
        pass
    except BaseException as e:
        hata = {
            "baslik": type(e).__name__,
            "mesaj": "%s: %s" % (type(e).__name__, e.msg if isinstance(e, SyntaxError) else e) if str(e) else type(e).__name__,
            "ipucu": _ipucu(e),
            "satir": _satir_bul(e),
        }
    finally:
        sys.stdout, sys.stderr, builtins.input = eski[0], eski[1], eski[2]
        if eski[3] is not None:
            sys.modules["turtle"] = eski[3]
        else:
            sys.modules.pop("turtle", None)

    return {
        "cikti": cikti.metin(),
        "hata": hata,
        "cizim": _cizim.komutlar if len(_cizim.komutlar) > 0 and _cizim.turtlelar else [],
    }
