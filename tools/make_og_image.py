#!/usr/bin/env python3
"""Draw assets/og-share.png (1200x630), the picture shown when a link to the finder is shared.
Plain design on purpose: no logo of any government body, no crest, no endorsement. Re-run after changing the wording:
  python3 tools/make_og_image.py
Needs Pillow and the DejaVu Sans fonts (fonts-dejavu-core)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "og-share.png"
W, H = 1200, 630
TEAL, TEAL_DARK, CREAM, INK, MUTED = (29, 75, 74), (18, 52, 51), (246, 243, 238), (28, 36, 36), (74, 88, 88)
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
def font(size, bold=False): return ImageFont.truetype(str(FONT_DIR / ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")), size)

SS = 2  # draw at 2x then shrink, for smooth edges
img = Image.new("RGB", (W * SS, H * SS), CREAM)
d = ImageDraw.Draw(img)
def S(v): return int(v * SS)

# left accent band
d.rectangle([0, 0, S(22), S(H)], fill=TEAL)
# map-pin mark (plain geometry)
cx, cy, r = 118, 128, 46
d.rounded_rectangle([S(56), S(66), S(180), S(190)], radius=S(26), fill=TEAL)
d.ellipse([S(cx - 26), S(cy - 38), S(cx + 26), S(cy + 14)], fill=CREAM)
d.polygon([(S(cx - 24), S(cy + 6)), (S(cx + 24), S(cy + 6)), (S(cx), S(cy + 46))], fill=CREAM)
d.ellipse([S(cx - 11), S(cy - 23), S(cx + 11), S(cy - 1)], fill=TEAL)

d.text((S(212), S(84)), "Victoria Legal Navigator", font=font(S(64), True), fill=TEAL_DARK)
d.text((S(212), S(176)), "Free & Low-Cost Legal Help in Victoria", font=font(S(44)), fill=INK)
d.text((S(212), S(240)), "Choose your problem and your place. See who to call, with", font=font(S(30)), fill=MUTED)
d.text((S(212), S(282)), "phone numbers and hours. We do not store your choices.", font=font(S(30)), fill=MUTED)

# chips
chips = [("39 languages", 212), ("Private: no tracking", 462), ("Works offline", 812)]
x = 212
for text, _ in chips:
    f = font(S(27), True)
    tw = d.textlength(text, font=f) / SS
    pad = 22
    d.rounded_rectangle([S(x), S(360), S(x + tw + 2 * pad), S(424)], radius=S(32), fill=TEAL)
    d.text((S(x + pad), S(376)), text, font=f, fill=(255, 255, 255))
    x += tw + 2 * pad + 18

# honesty line
d.line([S(60), S(500), S(W - 60), S(500)], fill=(210, 204, 194), width=S(2))
d.text((S(60), S(520)), "Independent project by Uo Automation Lab. Not legal advice.", font=font(S(28), True), fill=INK)
d.text((S(60), S(564)), "Not a law firm. Not a government service. Machine-translated languages.", font=font(S(26)), fill=MUTED)

OUT.parent.mkdir(exist_ok=True)
img = img.resize((W, H), Image.LANCZOS)
img.save(OUT, optimize=True)
print("wrote", OUT, img.size, OUT.stat().st_size, "bytes")
