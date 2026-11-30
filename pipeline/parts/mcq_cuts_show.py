"""Picture of a flagged question: its original paper page with the crop in green and the proposed new bottom in red.
python mcq_cuts_show.py <key> <year file> <label> <out.jpg>"""
import sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(HERE))
import pypdfium2 as pdfium
from PIL import ImageDraw
import mcqbuild as M, mcq_cuts as C


def show(key, path, label, out):
    M.KEY[0] = key
    pdf, items = M.read_items(path, M.P.CODE[key])
    X, Y, W, H, mid, xo = items[label]['blocks'][-1]
    m = C.CM.search(mid or b''); tx, ty = (float(m[5]), float(m[6])) if m else (0, 0)
    g = C.gap(label, X, Y, W, H, mid, xo)
    pl, qn = C.original(label)
    pno = g[4] if g else 1
    img = pdfium.PdfDocument(pl.stream.name if hasattr(pl.stream, 'name') else pl.path)[pno - 1].render(scale=1).to_pil().convert('RGB')
    d = ImageDraw.Draw(img); Hp = img.height
    y = lambda v: Hp - (v - ty)
    d.rectangle([X - tx, y(Y + H), X - tx + W, y(Y)], outline=(0, 160, 0), width=3)
    if g: d.line([0, y(g[0]), img.width, y(g[0])], fill=(220, 0, 0), width=3)
    img.save(out, quality=80); pdf.close(); return g


if __name__ == '__main__':
    print(show(*sys.argv[1:5]))
