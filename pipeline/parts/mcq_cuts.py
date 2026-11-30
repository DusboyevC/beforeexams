"""Find multiple choice questions whose crop stops too early, so a drawing (often the A-D answer diagrams) or text that
belongs to the question was left out. Each crop block is a clip over the original paper page (a form XObject). Below the
clip we look down the original page to the next question number, the page footer or the page end: anything drawn or
written in that gap belongs to the question and was cut off.
Writes parts/cuts_<key>.json = {label: [[block index, new bottom in clip coordinates, what was cut], ...]}
python mcq_cuts.py physics chemistry biology ig-physics ig-chemistry ig-biology"""
import io, json, os, re, sys
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
sys.path.insert(0, HERE); sys.path.insert(0, PIPE)
CM = re.compile(rb'([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) cm')
STOP = re.compile(r'^(\d{1,2}\s|\d{1,2}$)')   # a question number (or the page number) at the left
FOOT = re.compile(r'(©|UCLES|Turn over|BLANK PAGE|Permission to reproduce|Cambridge (International|Assessment|University)|\d{4}/\d{2}/[A-Z/]+/\d{2})')


def form_page(xobj):
    """the original page as a one-page PDF (pdfplumber can't read a form XObject on its own)"""
    import pikepdf
    from pikepdf import Dictionary, Name, Array
    out = pikepdf.Pdf.new()
    f = out.copy_foreign(xobj)
    bb = [float(v) for v in xobj.get('/BBox', [0, 0, 595, 842])]
    pg = Dictionary(Type=Name.Page, MediaBox=Array(bb), Resources=Dictionary(XObject=Dictionary(F=f)), Contents=out.make_stream(b'/F Do'))
    out.pages.append(pikepdf.Page(pg))
    buf = io.BytesIO(); out.save(buf); return buf.getvalue(), bb


SES = {'F/M': 'm', 'M/J': 's', 'O/N': 'w'}
_ORIG = {}


def original(label):
    """the Cambridge question paper a label comes from, opened with pdfplumber (cached per worker)"""
    import pdfplumber, glob
    m = re.match(r'(\d{4})/(\d\d)/(\w/\w)/(\d\d) Q(\d+)', label)
    name = f'{m[1]}_{SES[m[3]]}{m[4]}_qp_{m[2]}.pdf'
    if name not in _ORIG:
        cap = 30 if ram_used() < 80 else 3       # use spare RAM (aim 75-90%), shrink fast when it fills
        while len(_ORIG) >= cap:
            old = _ORIG.pop(next(iter(_ORIG)))
            if old is not None: old.close()
        hits = glob.glob(os.path.join(HOST, '*', '20' + m[4], '*', name))
        _ORIG[name] = pdfplumber.open(hits[0]) if hits else None
    return _ORIG[name], int(m[5])


_ROWS = {}


def rows_of(p):
    k = (id(p.pdf), p.page_number)
    if k in _ROWS: return _ROWS[k]
    if len(_ROWS) > 200: _ROWS.clear()
    _ROWS[k] = r = _rows(p)
    p.flush_cache() if hasattr(p, 'flush_cache') else None
    return r


def _rows(p):
    Hp = float(p.height)
    lines = {}
    for w in p.extract_words(use_text_flow=True):
        if w['text'].strip(): lines.setdefault(round(w['top'] / 3), []).append(w)
    return sorted(([Hp - min(w['top'] for w in ws), Hp - max(w['bottom'] for w in ws), min(w['x0'] for w in ws),
                    ' '.join(w['text'] for w in sorted(ws, key=lambda w: w['x0']))] for ws in lines.values()), key=lambda r: -r[0])


def words_in(rows, yb, yt):
    return set(w for top, bot, x, text in rows if yb - 1 < top < yt + 1 for w in text.split() if len(w) > 2)


def gap(label, X, Y, W, H, mid, xo=None):
    """what lies on the original paper page below the clip, down to the next question / footer; None if nothing"""
    import pdfplumber
    tx = ty = 0.0
    m = CM.search(mid or b'')
    if m: tx, ty = float(m[5]), float(m[6])
    xf, yb, yt = X - tx, Y - ty, Y - ty + H      # clip left, bottom and top in the original page's coordinates
    pl, qn = original(label)
    if pl is None: return None
    # the original page is the one whose words inside the clip match the words the topical shows there
    mine = set()
    if xo is not None:
        with pdfplumber.open(io.BytesIO(form_page(xo)[0])) as fp:
            mine = words_in(_rows(fp.pages[0]), yb, yt)
        if mine and mine <= {'BLANK', 'PAGE'}: return None   # a crop of a blank page has nothing to cut
    page, best = None, 0.0
    for p in pl.pages[1:]:                       # never the cover page
        theirs = words_in(rows_of(p), yb, yt)
        if mine:
            score = len(mine & theirs) / max(1, len(mine | theirs))
        else:
            score = 1.0 if any(t.split(' ')[0] == str(qn) and x < 80 and yb - 2 < top < yt + 2 for top, bot, x, t in rows_of(p)) else 0.0
        if score > best: page, best = p, score
    if page is None or best < 0.5: return None
    if True:
        p = page; Hp = float(p.height); x0p = 0.0; y0p = 0.0
        to_y = lambda top: Hp - top + y0p        # pdfplumber top -> PDF y
        rows = rows_of(p)
        # the next question's number line (even one the clip edge slices through), or the footer, ends the search;
        # nothing that reaches down to that line counts (a superscript on it sits a little higher than the number)
        stop = 28.0
        for top, bot, x, text in rows:
            if bot < yb - 1 and (STOP.match(text) and x < xf + 70 or FOOT.search(text) or text.startswith('(cid:') or top < 52):
                stop = top + 1; break
        cut = []
        for top, bot, x, text in rows:
            if bot < yb - 1.5 and bot > stop + 1 and x < xf + W and x + 5 > xf:
                cut.append(('text', round(bot, 1), text[:40]))
        for o in p.lines + p.rects + p.curves + p.images:
            ot, ob = to_y(o['top']), to_y(o['bottom'])
            w_, h_ = o['x1'] - o['x0'], o['bottom'] - o['top']
            if w_ > 0.9 * float(p.width) and h_ > 0.9 * Hp: continue        # page background
            if ob < yb - 1.5 and ob > stop + 1 and o['x0'] + x0p < xf + W and o['x1'] + x0p > xf and (w_ > 1.5 or h_ > 1.5):
                cut.append(('drawing', round(ob, 1), o.get('object_type', '')))
    if not cut: return None
    low = min(c[1] for c in cut)
    return [round(low - 3 + ty, 2), round(yb + ty, 2), sorted({c[0] for c in cut}), [c[2] for c in cut if c[0] == 'text'][:3], page.page_number]


def one(job):
    key, path = job
    import mcqbuild as M
    M.KEY[0] = key
    out = {}
    try:
        pdf, items = M.read_items(path, M.P.CODE[key])
        for lab, it in items.items():
            for i, (X, Y, W, H, mid, xo) in enumerate(it['blocks']):
                g = gap(lab, X, Y, W, H, mid, xo)
                if g: out.setdefault(lab, []).append([i] + g)
        pdf.close()
    except Exception as e:
        return key, path, {}, repr(e)[:200]
    return key, path, out, ''


def ram_used():
    """percent of physical memory in use (Windows)"""
    import ctypes
    class M(ctypes.Structure):
        _fields_ = [('dwLength', ctypes.c_ulong), ('dwMemoryLoad', ctypes.c_ulong)] + [(n, ctypes.c_ulonglong) for n in ('a', 'b', 'c', 'd', 'e', 'f', 'g')]
    m = M(); m.dwLength = ctypes.sizeof(M); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)); return m.dwMemoryLoad


if __name__ == '__main__':
    import time
    lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    keys = sys.argv[1:]
    def mcq(t):
        f = os.path.join(ROOT, 'site', 'assets', 'pages', t[0] + '.json')
        return os.path.exists(f) and any('x' in v.get('p', '') for v in json.load(open(f)).values())
    jobs = [(t[1], HOST + y[1].replace('/', os.sep)) for t in lib['topicals'] if t[1] in keys and mcq(t) for y in lib['years'].get(t[0], [])]
    jobs = [j for j in jobs if os.path.exists(j[1])]
    prog = os.path.join(HERE, 'cuts_progress.jsonl')     # one line per finished file, so a stop loses nothing
    done = {}
    if os.path.exists(prog):
        for line in open(prog, encoding='utf8'):
            r = json.loads(line); done[r['path']] = r
    todo = [j for j in jobs if j[1] not in done]
    print(len(jobs), 'year files,', len(done), 'already done', flush=True)
    errs = []
    with Pool(10, maxtasksperchild=60) as pool, open(prog, 'a', encoding='utf8') as pf:
        pending = []
        for j in todo:
            while len(pending) >= 20 or (pending and ram_used() > 88):   # never let RAM pass ~90%
                for r in [r for r in pending if r.ready()]:
                    key, path, d, e = r.get(); pending.remove(r)
                    pf.write(json.dumps({'key': key, 'path': path, 'd': d, 'e': e}, ensure_ascii=False) + '\n'); pf.flush()
                    done[path] = {'key': key, 'path': path, 'd': d, 'e': e}
                    if len(done) % 100 == 0: print(len(done), 'files', 'RAM', ram_used(), '%', flush=True)
                time.sleep(0.2)
            pending.append(pool.apply_async(one, (j,)))
        for r in pending:
            key, path, d, e = r.get()
            pf.write(json.dumps({'key': key, 'path': path, 'd': d, 'e': e}, ensure_ascii=False) + '\n')
            done[path] = {'key': key, 'path': path, 'd': d, 'e': e}
    res = {k: {} for k in keys}
    for r in done.values():
        if r['key'] in res:
            for lab, v in r['d'].items(): res[r['key']].setdefault(lab, v)
        if r['e']: errs.append((r['path'], r['e']))
    for k, d in res.items():
        json.dump(d, open(os.path.join(HERE, f'cuts_{k}.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=0)
        print(k, len(d), 'questions with something cut off')
    print('errors', len(errs), errs[:3])
