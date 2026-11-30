"""Find question crops whose edge cuts through text.  python cutscan.py <out.json> <folder>...
Uses pdfium's tight glyph boxes (text drawn outside a clip is still reported): a glyph that sticks out more than
1pt on both sides of a clip's top or bottom edge, inside the clip's width, is cut."""
import glob, json, os, re, sys, multiprocessing
import pikepdf, pypdfium2 as pdfium
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clean import PLACE
from cutfix import isolated, boxes as glyphs
import recompose as R

KIND = re.compile(rb'\((Q\d+ (?:QUESTION|MARK SCHEME)[^)]*|Question \d+[^)]*|Mark scheme[^)]*)\) Tj')


def scan(f):
    hits = []
    try:
        pk = pikepdf.open(f); doc = pdfium.PdfDocument(f)
        for i in range(len(doc)):
            b = R.stream(pk.pages[i]); pl = list(PLACE.finditer(b))
            if not pl: continue
            boxes = glyphs(doc[i])
            labels = [m.group(1).decode('latin-1') for m in KIND.finditer(b)]
            for j, m in enumerate(pl):
                x, y, w, h = map(float, m.groups()[:4]); top = y + h
                def cuts(cs):
                    inx = [c for c in cs if x <= (c[0] + c[2]) / 2 <= x + w]
                    return ([c for c in inx if c[3] > top + 1 and c[1] < top - 1],
                            [c for c in inx if c[3] > y + 1 and c[1] < y - 1])
                T, B = cuts(boxes)
                if (T or B) and len(pl) > 1:   # each placement draws a whole page: check it on its own
                    T, B = cuts(isolated(pk, i, m.group(0)))
                if T or B:
                    hits.append(dict(page=i + 1, n=j, places=len(pl), labels=labels,
                                     top=''.join(c[4] for c in T), up=round(max([c[3] - top for c in T], default=0), 1),
                                     bot=''.join(c[4] for c in B), down=round(max([y - c[1] for c in B], default=0), 1)))
        doc.close(); pk.close()
        return f, hits, None
    except Exception as e:
        return f, hits, repr(e)


if __name__ == '__main__':
    out = sys.argv[1]; files = []
    for d in sys.argv[2:]:
        if d.endswith('.txt'):   # a list of files, one per line
            files += [l.strip() for l in open(d, encoding='utf8') if l.strip()]
        else:
            files += sorted(glob.glob(os.path.join(d, '**', '*.pdf'), recursive=True)) if os.path.isdir(d) else [d]
    res = {}; err = {}
    with multiprocessing.Pool(3) as pool:
        for k, (f, h, e) in enumerate(pool.imap_unordered(scan, files, chunksize=4)):
            if h: res[f] = h
            if e: err[f] = e
            if k % 250 == 0: print(k, len(files), flush=True)
    json.dump(dict(hits=res, errors=err), open(out, 'w'), indent=0)
    print('files', len(files), 'with cuts', len(res), 'cuts', sum(len(v) for v in res.values()), 'errors', len(err))
