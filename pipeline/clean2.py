r"""Second cleaning pass: remove every bit of text that Ctrl+F finds but nobody can see, in topical and year PDFs.
clean.py only recognised clips drawn with one 'cm' step, so rotated (landscape mark scheme) pages and some others kept
the hidden text of neighbouring questions and page headers. This pass reads any number of 'cm' steps, keeps only text
inside the visible clip, and never touches fonts (clean.py already thickened them). Marked /BEClean2; skipped when run again.
python clean2.py <folder or pdf>...   (past papers are skipped: only paths with \Topicals\ are touched)"""
import glob, os, re, sys
import pikepdf
from pikepdf import Array
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clean import form_copy, mul

PLACE = re.compile(rb'q ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) re W n\s+((?:(?:[-\d.]+\s+){6}cm\s+)+)/(\w+) Do Q')
CM = re.compile(rb'((?:[-\d.]+\s+){6})cm')


def clean2(path):
    changed, failed = 0, 0
    with pikepdf.open(path, allow_overwriting_input=True) as pdf:
        if '/BEClean2' in pdf.Root:
            return 0, 0
        for pg in pdf.pages:
            c = pg.obj.get('/Contents')
            parts = list(c) if isinstance(c, Array) else [c] if c is not None else []
            b = b''.join(p.read_bytes() for p in parts)
            xo = pg.Resources.get('/XObject') if '/Resources' in pg.obj else None
            if xo is None or not PLACE.search(b):
                continue
            count = [0]

            def sub(m):
                x0, y0, w, h = (float(v) for v in m.groups()[:4])
                mats = [tuple(float(v) for v in cm.group(1).split()) for cm in CM.finditer(m[5])]
                place = mats[-1]
                for M in reversed(mats[:-1]):   # 'cm A cm B': B acts first, then A
                    place = mul(place, M)
                name = '/' + m[6].decode()
                form = xo.get(name)
                if form is None or str(form.get('/Subtype')) != '/Form':
                    return m[0]
                fm = tuple(float(v) for v in form.get('/Matrix', [1, 0, 0, 1, 0, 0]))
                try:
                    d = form_copy(form, mul(fm, place), y0, y0 + h, pdf, 0, x0, x0 + w)
                except Exception:
                    count.append('fail'); return m[0]
                count[0] += 1
                nm = '/K%d' % (len(xo.keys()) + count[0])
                while nm in xo:
                    nm += 'x'
                xo[nm] = d
                return m[0].replace(b'/' + m[6] + b' Do', nm.encode() + b' Do')

            nb = PLACE.sub(sub, b)
            failed += count.count('fail')
            if nb != b:
                pg.obj.Contents = pdf.make_stream(nb); changed += count[0]
        pdf.remove_unreferenced_resources()
        pdf.Root['/BEClean2'] = True
        pdf.save(path, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    return changed, failed


def files(args):
    for a in args:
        if os.path.isdir(a):
            yield from (f for f in glob.glob(os.path.join(a, '**', '*.pdf'), recursive=True) if os.sep + 'Topicals' + os.sep in f)
        elif os.sep + 'Topicals' + os.sep in os.path.abspath(a):
            yield a


if __name__ == '__main__':
    tot = fail = n = 0
    for f in files(sys.argv[1:]):
        c, x = clean2(f); tot += c; fail += x; n += 1
        if n % 50 == 0: print(n, 'files', tot, 'clips cleaned', fail, 'failed', flush=True)
    print('done', n, 'files', tot, 'clips cleaned', fail, 'failed')
