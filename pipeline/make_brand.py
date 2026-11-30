"""Link preview card and app icons from the BeforeExams logo.  python make_brand.py
Writes site/assets/og.png (1200x630) and site/assets/icons/icon-180/192/512.png plus a maskable 512."""
import json, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(os.path.dirname(HERE), 'site')
BG = (11, 15, 13)
BARS = [  # the favicon's three stacked books: x, y, w, h, colour, label strip (x, y, w, alpha)
    (4, 4, 25, 9, (245, 124, 0), (8, 6.9, 8, 1.0, (26, 26, 24))),
    (7, 15.5, 29, 9, (79, 199, 154), (11, 18.4, 8, .75, (255, 255, 255))),
    (3, 27, 31, 10, (15, 92, 70), (7, 30.4, 9, .75, (255, 255, 255))),
]


def logo(size):
    """The logo drawn crisp at any size (the svg is a 40x40 box)."""
    k = size / 40
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for x, y, w, h, col, (sx, sy, sw, a, scol) in BARS:
        d.rounded_rectangle([x * k, y * k, (x + w) * k, (y + h) * k], radius=3.2 * k, fill=col + (255,))
        d.rounded_rectangle([sx * k, sy * k, (sx + sw) * k, (sy + 2.2) * k], radius=1.1 * k, fill=scol + (int(255 * a),))
    return im


def font(size, bold=True):
    for f in (('segoeuib.ttf' if bold else 'segoeui.ttf'), 'arialbd.ttf' if bold else 'arial.ttf'):
        p = os.path.join(os.environ.get('WINDIR', 'C:\\Windows'), 'Fonts', f)
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def glow(w, h):
    g = Image.new('RGB', (w, h), BG)
    d = ImageDraw.Draw(g)
    d.ellipse([w * .55, -h * .55, w * 1.35, h * .65], fill=(25, 92, 70))
    d.ellipse([-w * .25, h * .55, w * .4, h * 1.5], fill=(92, 52, 12))
    return g.filter(ImageFilter.GaussianBlur(120))


def og():
    lib = json.load(open(os.path.join(SITE, 'assets', 'library.json'), encoding='utf8'))
    W, H = 1200, 630
    im = glow(W, H)
    im.paste(logo(96), (80, 70), logo(96))
    d = ImageDraw.Draw(im)
    d.text((196, 88), 'Before', font=font(52), fill=(255, 255, 255))
    bw = d.textlength('Before', font=font(52))
    d.text((196 + bw, 88), 'Exams', font=font(52), fill=(79, 199, 154))
    d.text((80, 230), 'Free Cambridge past papers,', font=font(72), fill=(255, 255, 255))
    d.text((80, 315), 'sorted by topic and year.', font=font(72), fill=(255, 255, 255))
    facts = f"{len(lib['papers']):,} past papers  ·  {len(lib['topicals'])} topic sets  ·  examiner tips  ·  practice"
    d.text((80, 432), facts, font=font(32, False), fill=(214, 224, 218))
    d.text((80, 478), 'IGCSE and AS & A Level  ·  2015–2026  ·  100% free', font=font(32, False), fill=(214, 224, 218))
    d.rounded_rectangle([80, 540, 80 + d.textlength('beforexams.netlify.app', font=font(28)) + 40, 592], radius=26, fill=(245, 124, 0))
    d.text((100, 550), 'beforexams.netlify.app', font=font(28), fill=(43, 20, 0))
    im.save(os.path.join(SITE, 'assets', 'og.png'), optimize=True)


def icons():
    out = os.path.join(SITE, 'assets', 'icons')
    os.makedirs(out, exist_ok=True)
    for s in (180, 192, 512):
        im = Image.new('RGBA', (s, s), BG + (255,))
        lg = logo(int(s * .72))
        im.paste(lg, ((s - lg.width) // 2, (s - lg.height) // 2), lg)
        im.convert('RGB').save(os.path.join(out, f'icon-{s}.png'), optimize=True)
    im = Image.new('RGBA', (512, 512), BG + (255,))   # maskable: the logo inside the 80% safe circle
    lg = logo(300)
    im.paste(lg, (106, 106), lg)
    im.convert('RGB').save(os.path.join(out, 'icon-maskable-512.png'), optimize=True)


if __name__ == '__main__':
    og(); icons(); print('ok')
