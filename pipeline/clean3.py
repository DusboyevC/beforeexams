"""Third cleaning pass: sideways text (Cambridge's 'DO NOT WRITE IN THIS MARGIN') that is not wholly inside the visible
clip is removed, so Ctrl+F no longer finds the hidden rest of it. Horizontal text keeps clean.py's rule (kept if any part
shows). Built from clean.py's own filter with that one extra test. Marked /BEClean3. python clean3.py <folder or pdf>..."""
import os, re, sys, inspect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import clean as C, clean2 as C2

src = inspect.getsource(C.filtered)
old = "            if drop_line or max(ys) <= lo or min(ys) >= hi or max(xs) <= left or min(xs) >= right:"
assert old in src
new = ("            sideways = abs(m[1]) > abs(m[0])\n"
       "            outside = min(ys) < lo - 1 or max(ys) > hi + 1 or min(xs) < left - 1 or max(xs) > right + 1\n"
       "            if drop_line or max(ys) <= lo or min(ys) >= hi or max(xs) <= left or min(xs) >= right or (sideways and outside):")
ns = dict(vars(C))
exec(src.replace(old, new), ns)
C.filtered = ns['filtered']          # form_copy looks the filter up by name in clean's module
C2.form_copy = C.form_copy
import pikepdf


def clean3(path):
    with pikepdf.open(path) as pdf:
        if '/BEClean3' in pdf.Root:
            return 0, 0
    c, f = C2.clean2.__wrapped__(path) if hasattr(C2.clean2, '__wrapped__') else _run(path)
    return c, f


def _run(path):
    # same as clean2.clean2 but with its own marker
    changed, failed = 0, 0
    from pikepdf import Array
    with pikepdf.open(path, allow_overwriting_input=True) as pdf:
        for pg in pdf.pages:
            c = pg.obj.get('/Contents')
            parts = list(c) if isinstance(c, Array) else [c] if c is not None else []
            b = b''.join(p.read_bytes() for p in parts)
            xo = pg.Resources.get('/XObject') if '/Resources' in pg.obj else None
            if xo is None or not C2.PLACE.search(b):
                continue
            count = [0]

            def sub(m):
                x0, y0, w, h = (float(v) for v in m.groups()[:4])
                mats = [tuple(float(v) for v in cm.group(1).split()) for cm in C2.CM.finditer(m[5])]
                place = mats[-1]
                for M in reversed(mats[:-1]):
                    place = C.mul(place, M)
                name = '/' + m[6].decode(); form = xo.get(name)
                if form is None or str(form.get('/Subtype')) != '/Form':
                    return m[0]
                fm = tuple(float(v) for v in form.get('/Matrix', [1, 0, 0, 1, 0, 0]))
                try:
                    d = C.form_copy(form, C.mul(fm, place), y0, y0 + h, pdf, 0, x0, x0 + w)
                except Exception:
                    count.append('fail'); return m[0]
                count[0] += 1
                nm = '/M%d' % (len(xo.keys()) + count[0])
                while nm in xo:
                    nm += 'x'
                xo[nm] = d
                return m[0].replace(b'/' + m[6] + b' Do', nm.encode() + b' Do')

            nb = C2.PLACE.sub(sub, b)
            failed += count.count('fail')
            if nb != b:
                pg.obj.Contents = pdf.make_stream(nb); changed += count[0]
        pdf.remove_unreferenced_resources()
        pdf.Root['/BEClean3'] = True
        pdf.save(path, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    return changed, failed


if __name__ == '__main__':
    n = tot = fail = 0
    for f in C2.files(sys.argv[1:]):
        c, x = clean3(f); n += 1; tot += c; fail += x
    print('done', n, 'files', tot, 'clips', fail, 'failed')
