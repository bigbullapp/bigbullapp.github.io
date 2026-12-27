"""Nuvio koleksiyon kapaklarını üretir: assets/koleksiyon/<klasör-id>.jpg (1280x720).

Kapakta yazı yok: Nuvio klasör adını kendisi gösterir. Renk: her klasörün koyu zemini, tek altın vurgu (DESIGN.md).
Kullanım: python scripts/collection-covers.py   (Chrome ve Pillow gerekir)
"""

import math
import pathlib
import subprocess
import sys
import tempfile
import time

from PIL import Image

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets" / "koleksiyon"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
A = "#F4B942"  # marka altını, kapak başına tek öğe
W = "#F3F6FF"


def star(cx, cy, r, inner=0.45, n=5, rot=-90):
    pts = []
    for i in range(n * 2):
        rad = r if i % 2 == 0 else r * inner
        a = math.radians(rot + i * 180 / n)
        pts.append(f"{cx + rad * math.cos(a):.1f},{cy + rad * math.sin(a):.1f}")
    return " ".join(pts)


# id: (zemin, orta ton, açık ton, çizim). Çizimde M = orta ton, L = açık ton.
COVERS = {
    "bb-f-yeni": ("#0E152B", "#22325F", "#3F5AA6", """
      <rect x="300" y="150" width="300" height="430" rx="18" fill="M" transform="rotate(-10 450 365)"/>
      <rect x="430" y="130" width="320" height="460" rx="18" fill="L" transform="rotate(-3 590 360)"/>
      <rect x="590" y="110" width="340" height="490" rx="18" fill="W" transform="rotate(5 760 355)"/>
      <path d="M760 235v240M640 355h240" stroke="A" stroke-width="44" stroke-linecap="round" transform="rotate(5 760 355)"/>"""),
    "bb-f-populer": ("#101A3A", "#263C7A", "#4A69C4", """
      <rect x="250" y="430" width="170" height="290" fill="M"/><rect x="450" y="330" width="170" height="390" fill="L"/>
      <rect x="650" y="230" width="170" height="490" fill="W"/><rect x="850" y="110" width="170" height="610" fill="A"/>"""),
    "bb-f-imdb": ("#141B33", "#2A3763", "#4B5F9E", f"""
      <circle cx="640" cy="360" r="290" fill="M"/><circle cx="640" cy="360" r="215" fill="L"/>
      <polygon points="{star(640, 372, 190)}" fill="A" stroke="A" stroke-width="22" stroke-linejoin="round"/>"""),
    "bb-f-yerli": ("#4A1018", "#7A1B27", "#B4293A", f"""
      <path d="M0 720V560l150-90 140 80 170-150 190 160 160-110 210 130 260-150v290z" fill="M"/>
      <circle cx="600" cy="290" r="185" fill="W"/><circle cx="650" cy="290" r="150" fill="#4A1018"/>
      <polygon points="{star(790, 290, 84, 0.4, 5, 180)}" fill="W"/>"""),
    "bb-f-yesilcam": ("#1D3324", "#35593F", "#5E8C68", """
      <circle cx="430" cy="250" r="150" fill="L"/><circle cx="720" cy="220" r="180" fill="M"/>
      <g fill="#1D3324"><circle cx="430" cy="185" r="32"/><circle cx="430" cy="315" r="32"/><circle cx="365" cy="250" r="32"/><circle cx="495" cy="250" r="32"/>
      <circle cx="720" cy="140" r="40"/><circle cx="720" cy="300" r="40"/><circle cx="640" cy="220" r="40"/><circle cx="800" cy="220" r="40"/></g>
      <rect x="360" y="410" width="460" height="220" rx="24" fill="W"/><path d="M850 520l170-100v200z" fill="A"/>"""),
    "bb-f-anime-asya": ("#3A1230", "#6B2256", "#A83F87", """
      <circle cx="640" cy="330" r="230" fill="A"/>
      <path d="M250 250q390 70 780 0l-18 70q-372 58-744 0z" fill="W"/>
      <rect x="330" y="395" width="620" height="42" fill="W"/><rect x="400" y="300" width="58" height="420" fill="W"/><rect x="822" y="300" width="58" height="420" fill="W"/>"""),
    "bb-f-cocuk-belgesel": ("#0F3340", "#1C5A6E", "#3590AB", """
      <circle cx="560" cy="380" r="260" fill="L"/>
      <path d="M390 290q90-90 170-20t130-40q90 60 20 140t-150 40q-60 90-130 20t-40-140z" fill="M"/>
      <ellipse cx="560" cy="380" rx="390" ry="92" fill="none" stroke="W" stroke-width="26" transform="rotate(-18 560 380)"/>
      <circle cx="945" cy="215" r="58" fill="A"/>"""),
    "bb-f-tur-aksiyon": ("#3B1410", "#74281E", "#B54532", f"""
      <polygon points="{star(640, 360, 330, 0.62, 12, 0)}" fill="M"/><polygon points="{star(640, 360, 235, 0.6, 12, 12)}" fill="L"/>
      <path d="M720 130L500 400h130l-70 200 240-290H660z" fill="A"/>"""),
    "bb-f-tur-dram": ("#1B1F3D", "#363D73", "#5C67B0", """
      <path d="M260 170h330v190a165 190 0 0 1-330 0z" fill="L" transform="rotate(-8 425 330)"/>
      <path d="M660 220h330v190a165 190 0 0 1-330 0z" fill="W" transform="rotate(8 825 380)"/>
      <g fill="none" stroke="#1B1F3D" stroke-width="24" stroke-linecap="round"><path d="M320 290q32-34 64 0M456 270q32-34 64 0M345 390q80 80 160-24"/>
      <path d="M735 360q32 30 64 6M868 378q32 30 64 6M740 520q80-84 160 22"/></g><path d="M772 408q-34 56 0 74 34-18 0-74z" fill="A"/>"""),
    "bb-f-tur-komedi": ("#4A3208", "#7D5710", "#C08A1F", """
      <circle cx="640" cy="360" r="280" fill="A"/>
      <path d="M465 385h350a175 175 0 0 1-350 0z" fill="#4A3208"/><path d="M530 500a175 175 0 0 0 220 0q-110-70-220 0z" fill="#B4293A"/>
      <g fill="none" stroke="#4A3208" stroke-width="30" stroke-linecap="round"><path d="M480 295q48-62 96 0M704 295q48-62 96 0"/></g>"""),
    "bb-f-tur-gerilim": ("#16211F", "#2C4541", "#4C7770", """
      <path d="M0 720L520 0h240l520 720z" fill="M"/><path d="M300 720L590 0h100l290 720z" fill="L"/>
      <circle cx="640" cy="255" r="62" fill="#0B1110"/><path d="M540 720l22-330q78-70 156 0l22 330z" fill="#0B1110"/><circle cx="640" cy="0" r="74" fill="A"/>"""),
    "bb-f-tur-bilim-kurgu": ("#0B2036", "#174468", "#2E77AE", """
      <circle cx="960" cy="560" r="330" fill="M"/><circle cx="330" cy="190" r="70" fill="L"/>
      <path d="M640 90q130 130 110 330l-60 90H590l-60-90q-20-200 110-330z" fill="W" transform="rotate(28 640 330)"/>
      <circle cx="668" cy="280" r="50" fill="#0B2036"/><path d="M500 520l-120 150 185-70z" fill="A"/>"""),
    "bb-f-tur-suc": ("#1E1E24", "#3A3A46", "#62626F", """
      <circle cx="560" cy="310" r="215" fill="M"/><circle cx="560" cy="310" r="165" fill="W"/>
      <g fill="none" stroke="#1E1E24" stroke-width="16" stroke-linecap="round"><path d="M480 390q-20-150 80-155t82 110q0 60-22 100"/><path d="M522 415q-20-125 38-128t42 80q0 60-22 96"/><path d="M560 340v110"/></g>
      <path d="M712 462l200 200" stroke="A" stroke-width="66" stroke-linecap="round"/>"""),
    "bb-f-tur-korku": ("#1A0F24", "#38204D", "#5C3A7C", """
      <circle cx="820" cy="230" r="170" fill="A"/><path d="M0 720V610l280-40 80-230 120-120 120 120 70 230 610 50v100z" fill="M"/>
      <rect x="430" y="410" width="60" height="90" fill="#0C0712"/><rect x="520" y="410" width="44" height="90" fill="#0C0712"/>
      <path d="M720 250q60-60 100 0 40-60 100 0-60-10-70 40-30-30-60 0-10-50-70-40z" fill="#0C0712"/>"""),
    "bb-f-tur-macera": ("#123026", "#22594A", "#3C9079", """
      <path d="M0 720l330-420 190 230 210-330 550 520z" fill="M"/><path d="M730 200l-96 150 60 36 50-40 60 50 46-38z" fill="W"/>
      <path d="M0 720l240-190 260 150 330-120 450 160z" fill="L"/><path d="M730 200V70" stroke="W" stroke-width="14"/><path d="M737 70l130 42-130 42z" fill="A"/>"""),
    "bb-f-tur-fantastik": ("#24163F", "#48307A", "#7655BC", f"""
      <path d="M330 720V330l60-90 60 90v110h110V250l80-130 80 130v190h110V330l60-90 60 90v390z" fill="L"/>
      <path d="M560 720V570a80 80 0 0 1 160 0v150z" fill="#24163F"/><g fill="M"><rect x="372" y="390" width="36" height="66" rx="18"/><rect x="872" y="390" width="36" height="66" rx="18"/></g>
      <polygon points="{star(960, 170, 86, 0.3, 4)}" fill="A"/>"""),
    "bb-f-tur-romantik": ("#451327", "#7D2547", "#C24773", """
      <path d="M500 610C190 420 210 170 370 150c90-10 130 70 130 100 0-30 60-110 150-90 140 30 150 260-150 450z" fill="L"/>
      <path d="M800 640C560 490 580 300 700 285c70-8 100 54 100 76 0-22 40-84 110-68 110 24 120 200-110 347z" fill="A"/>"""),
    "bb-f-tur-gizem": ("#142433", "#28465F", "#457499", """
      <path d="M140 360Q640-60 1140 360 640 780 140 360z" fill="W"/><circle cx="640" cy="360" r="185" fill="L"/><circle cx="640" cy="360" r="140" fill="#142433"/>
      <circle cx="640" cy="325" r="44" fill="A"/><path d="M615 350h50l18 100h-86z" fill="A"/>"""),
    "bb-f-tur-animasyon": ("#103A3A", "#1D6666", "#34A3A0", """
      <path d="M640 90c-220 0-370 130-370 290 0 150 120 250 270 250 70 0 60-60 40-100-24-50 20-90 80-90h140c120 0 190-60 190-150 0-120-150-200-350-200z" fill="W"/>
      <circle cx="450" cy="270" r="50" fill="#B54532"/><circle cx="610" cy="205" r="50" fill="A"/><circle cx="780" cy="245" r="50" fill="L"/><circle cx="400" cy="420" r="50" fill="#4A69C4"/>"""),
    "bb-f-tur-aile": ("#2B2A14", "#55532A", "#8E8B4C", """
      <path d="M250 380L640 90l390 290v340H250z" fill="M"/><path d="M200 400L640 70l440 330" fill="none" stroke="W" stroke-width="44" stroke-linejoin="round" stroke-linecap="round"/>
      <rect x="560" y="470" width="160" height="250" fill="A"/><rect x="350" y="430" width="130" height="120" fill="L"/><rect x="800" y="430" width="130" height="120" fill="L"/>"""),
    "bb-f-tur-tarih": ("#33240F", "#5F4621", "#99743B", """
      <path d="M250 260L640 80l390 180z" fill="W"/><rect x="270" y="280" width="740" height="44" fill="L"/>
      <g fill="W"><rect x="320" y="340" width="84" height="250"/><rect x="505" y="340" width="84" height="250"/><rect x="690" y="340" width="84" height="250"/><rect x="876" y="340" width="84" height="250"/></g>
      <rect x="250" y="605" width="780" height="50" fill="L"/><rect x="200" y="655" width="880" height="65" fill="M"/><circle cx="640" cy="190" r="38" fill="A"/>"""),
    "bb-f-tur-savas": ("#262B1C", "#4A5436", "#77865A", f"""
      <path d="M640 80l270 90v200c0 150-110 240-270 300-160-60-270-150-270-300V170z" fill="M"/><path d="M640 140l210 70v165c0 115-84 188-210 238-126-50-210-123-210-238V210z" fill="L"/>
      <polygon points="{star(640, 365, 140)}" fill="A"/>"""),
    "bb-f-tur-belgesel": ("#102C24", "#1E5445", "#37876F", """
      <rect x="230" y="230" width="700" height="370" rx="36" fill="M"/><rect x="430" y="160" width="230" height="90" rx="20" fill="M"/>
      <circle cx="580" cy="415" r="150" fill="W"/><circle cx="580" cy="415" r="105" fill="#102C24"/><circle cx="545" cy="380" r="32" fill="L"/><circle cx="850" cy="305" r="30" fill="A"/>"""),
    "bb-f-live-canlitv-general": ("#0E152B", "#22325F", "#3F5AA6", """
      <path d="M520 60l120 130L760 60" fill="none" stroke="L" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="260" y="180" width="760" height="450" rx="46" fill="W"/><rect x="310" y="230" width="660" height="350" rx="18" fill="M"/><path d="M575 310l170 95-170 95z" fill="A"/>"""),
    "bb-f-live-canlitv-sports": ("#0D2F1E", "#175237", "#23794F", """
      <g fill="none" stroke="L" stroke-width="14"><path d="M640 0v720"/><circle cx="640" cy="360" r="300"/><path d="M0 150h180v420H0M1280 150h-180v420h180"/></g>
      <circle cx="640" cy="360" r="190" fill="W"/><polygon points="640,270 726,332 693,433 587,433 554,332" fill="#0D2F1E"/>
      <g stroke="#0D2F1E" stroke-width="14"><path d="M640 270V174M726 332l92-30M693 433l58 78M587 433l-58 78M554 332l-92-30"/></g><rect x="1000" y="90" width="110" height="150" rx="10" fill="A" transform="rotate(14 1055 165)"/>"""),
    "bb-f-live-canlitv-news": ("#2A1416", "#552A2E", "#8F474D", """
      <rect x="290" y="130" width="600" height="500" rx="20" fill="W"/><rect x="890" y="240" width="110" height="390" rx="20" fill="L"/>
      <rect x="340" y="185" width="500" height="70" fill="A"/><rect x="340" y="295" width="230" height="170" fill="M"/>
      <g fill="#8F474D"><rect x="610" y="295" width="230" height="26"/><rect x="610" y="343" width="230" height="26"/><rect x="610" y="391" width="230" height="26"/><rect x="610" y="439" width="150" height="26"/><rect x="340" y="505" width="500" height="26"/><rect x="340" y="553" width="380" height="26"/></g>"""),
    "bb-f-live-canlitv-documentary": ("#17301A", "#2C5A32", "#4B9155", """
      <path d="M640 640V330" stroke="W" stroke-width="30" stroke-linecap="round"/><path d="M640 400C420 420 300 310 290 120c210 0 350 90 350 280z" fill="L"/>
      <path d="M640 470c20-170 150-250 350-240-10 170-140 270-350 240z" fill="W"/><path d="M0 720q640-190 1280 0z" fill="M"/><circle cx="930" cy="130" r="60" fill="A"/>"""),
    "bb-f-live-canlitv-kids": ("#123250", "#1F5788", "#3A8AD0", """
      <ellipse cx="430" cy="270" rx="145" ry="175" fill="L"/><ellipse cx="850" cy="270" rx="145" ry="175" fill="W"/><ellipse cx="640" cy="230" rx="160" ry="195" fill="A"/>
      <g fill="none" stroke="W" stroke-width="10"><path d="M430 445q80 120 200 275M850 445q-80 120-200 275M640 425v295"/></g>"""),
    "bb-f-live-canlitv-music": ("#2C1538", "#562B6D", "#8A4BAB", """
      <circle cx="560" cy="380" r="280" fill="M"/><g fill="none" stroke="L" stroke-width="8"><circle cx="560" cy="380" r="230"/><circle cx="560" cy="380" r="185"/><circle cx="560" cy="380" r="140"/></g>
      <circle cx="560" cy="380" r="92" fill="A"/><circle cx="560" cy="380" r="20" fill="#2C1538"/><path d="M960 90v250L780 500" fill="none" stroke="W" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/><circle cx="960" cy="90" r="46" fill="W"/>"""),
    "bb-f-live-canlitv": ("#141B33", "#2A3763", "#4B5F9E", """
      <g fill="M"><rect x="250" y="110" width="240" height="150" rx="16"/><rect x="520" y="110" width="240" height="150" rx="16"/><rect x="790" y="110" width="240" height="150" rx="16"/><rect x="250" y="290" width="240" height="150" rx="16"/><rect x="790" y="290" width="240" height="150" rx="16"/><rect x="250" y="470" width="240" height="150" rx="16"/><rect x="520" y="470" width="240" height="150" rx="16"/><rect x="790" y="470" width="240" height="150" rx="16"/></g>
      <rect x="505" y="278" width="270" height="174" rx="18" fill="A"/><path d="M610 320l76 45-76 45z" fill="#141B33"/>"""),
}


def svg(base, mid, light, art):
    for k, v in (("M", mid), ("L", light), ("W", W), ("A", A)):
        art = art.replace(f'"{k}"', f'"{v}"')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">'
            f'<rect width="1280" height="720" fill="{base}"/>{art}</svg>')


def main():
    only = sys.argv[1:]
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        t = pathlib.Path(tmp)
        for name, spec in COVERS.items():
            if only and name not in only:
                continue
            (t / "a.html").write_text(f"<style>*{{margin:0}}svg{{display:block}}</style>{svg(*spec)}", encoding="utf-8")
            subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                            f"--user-data-dir={t / 'p'}", "--window-size=1280,720", f"--screenshot={t / 'a.png'}",
                            (t / "a.html").as_uri()], check=True, capture_output=True, timeout=60)
            for _ in range(150):  # Windows'ta Chrome süreci, ekran görüntüsü yazılmadan dönebiliyor
                try:
                    img = Image.open(t / "a.png").convert("RGB")
                    break
                except OSError:
                    time.sleep(0.1)
            assert img.size == (1280, 720), (name, img.size)
            img.save(OUT / f"{name}.jpg", quality=88, optimize=True, progressive=True)
            (t / "a.png").unlink()
            del img
    print(len(list(OUT.glob("*.jpg"))), "kapak")


if __name__ == "__main__":
    main()
