"""Count text that Ctrl+F finds but nobody can see, in topical and year PDFs: characters drawn outside the page's
visible clips (or off the page). python hidden_scan.py <folder> [max files]  -> per-file counts, worst first."""
import os, re, sys, random
import pikepdf, pdfplumber
PLACE = re.compile(rb'q (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re W n')

def stream(pg):
    c = pg.obj.get('/Contents'); parts = list(c) if isinstance(c, pikepdf.Array) else [c] if c is not None else []
    return b'\n'.join(p.read_bytes() for p in parts)

def scan(path):
    hidden = total = 0
    with pikepdf.open(path) as pdf, pdfplumber.open(path) as pl:
        for pg, pp in zip(pdf.pages, pl.pages):
            H = float(pg.MediaBox[3]); W = float(pg.MediaBox[2])
            clips = [tuple(map(float, m.groups())) for m in PLACE.finditer(stream(pg))]
            for ch in pp.chars:
                if ch.get('fontname') in ('Helvetica', 'Helvetica-Bold'): continue   # our own labels, drawn outside the clips on purpose
                total += 1
                x, y = (ch['x0'] + ch['x1']) / 2, H - (ch['top'] + ch['bottom']) / 2
                if ch['top'] < 30 and not clips: continue
                if y > H - 30 and ch['top'] < 30: continue   # the label row is drawn outside clips on purpose
                if not (0 <= x <= W and 0 <= y <= H) or (clips and not any(cx - 1 <= x <= cx + cw + 1 and cy - 1 <= y <= cy + ch_ + 1 for cx, cy, cw, ch_ in clips)):
                    hidden += 1
    return hidden, total

if __name__ == '__main__':
    root = sys.argv[1]; lim = int(sys.argv[2]) if len(sys.argv) > 2 else 10**9
    files = [os.path.join(d, f) for d, _, fs in os.walk(root) for f in fs if f.lower().endswith('.pdf') and os.sep + 'Topicals' + os.sep in os.path.join(d, f)]
    random.seed(1); random.shuffle(files); files = files[:lim]
    res = []
    for f in files:
        try: h, t = scan(f)
        except Exception as e: h, t = -1, 0
        res.append((h, t, f))
    bad = [r for r in res if r[0] > 0]
    print(f'files {len(res)}  with hidden text {len(bad)}  hidden chars {sum(max(0,r[0]) for r in res)}')
    for h, t, f in sorted(res, reverse=True)[:12]: print(h, t, f.replace(root, ''))
