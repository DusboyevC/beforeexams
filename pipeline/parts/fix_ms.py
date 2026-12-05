"""Re-cut the mark scheme of written-answer questions whose mark scheme pages show another question (found by
verify_pages.py + the label-column recheck in verify_ms_real.json). The rows of the question are cut afresh from the
official mark scheme PDF: from the question's first row label (3(a), 3 ...) to the next question's row label, over as
many pages as it runs. The question pages are kept. The fixed questions go back into their topics with insert.py.
python fix_ms.py --stage DIR [--only render]   ->  stage files, then run partmark on them"""
import json, os, re, sys
import pikepdf, pdfplumber
from pikepdf import Name, Dictionary, Array
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
sys.path.insert(0, HERE); sys.path.insert(0, PIPE)
import partcut as P
import insert as I
from mcqbuild import SESSDIR

UPRIGHT = os.path.join(os.environ.get('TEMP', '.'), 'be_upright'); os.makedirs(UPRIGHT, exist_ok=True)
ROW = re.compile(r'^(\d{1,2})(\(|$)')
FOOT = re.compile(r'^(©|UCLES|Page$|Cambridge$|\[Turn)')


INTRO = re.compile(r'(?i)generic marking principle|marking principles|list rule|abbreviations|annotations|science-specific|mark scheme abbreviations')
STOP = re.compile(r'(?i)^(\*\*\*.*|appendix)$')


ONE = re.compile(r'([A-Za-z])\1+')


def one(t):
    """text drawn twice for a bold look comes out as 'Queestion', 'SSylllabbus': collapse repeated letters"""
    return ONE.sub(r'\g<1>', t)


def header_band(words, h):
    """bottom of the running page header (syllabus / paper box, PUBLISHED line), 0 if none"""
    keys = [x for x in words if x['top'] < 0.18 * h and one(x['text']) in ('Sylabus', 'PUBLISHED', 'Paper', 'Scheme')]
    if not keys: return 0
    lo = max(x['bottom'] for x in keys)
    nxt = [x for x in words if lo < x['top'] <= lo + 16]   # the box's second line (Cambridge ... 9608 23)
    if any(one(x['text']).startswith('Cambridge') for x in nxt): lo = max(x['bottom'] for x in nxt)
    return max([x['bottom'] for x in words if x['top'] <= lo + 2] + [lo])


def rows(pl):
    """(page, number, top, bottom of the row label) for every row label in the question column, in reading order;
    plus per page the words, height, width. The general marking principle pages at the front are skipped."""
    out, pages = [], []
    first = 0
    for i, pg in enumerate(pl.pages[:8]):
        if INTRO.search(pg.extract_text() or ''): first = i
    for i, pg in enumerate(pl.pages):
        h, w = float(pg.height), float(pg.width)
        words = pg.extract_words()
        pages.append((words, h, w))
        if i < first: continue
        floor = 0
        if i == first:   # the last page of general guidance: rows only under the table's own header, if it has one
            hd = [x['top'] for x in words if one(x['text']) == 'Question' and x['x0'] < 0.25 * w]
            if not hd: continue
            floor = min(hd)
        hb = header_band(words, h)
        cand = [x for x in words if ROW.match(x['text']) and x['x0'] < 0.2 * w and max(40, hb, floor) < x['top'] < h - 50]
        stop = min([x['top'] for x in words if STOP.match(x['text'])] +
                   [x['top'] for k, x in enumerate(words[:-1]) if x['text'] == 'Working' and words[k + 1]['text'] == 'for' and x['x0'] < 0.3 * w], default=h)
        cand = [x for x in cand if x['top'] < stop]
        if not cand:
            if stop < h: out.append((i, -1, stop, stop))
            continue
        tight = [x['x0'] for x in cand if '(' in x['text']]
        colx = min(tight) if tight else min(x['x0'] for x in cand)
        for x in sorted(cand, key=lambda x: x['top']):
            if colx - 25 <= x['x0'] <= colx + 25:
                out.append((i, int(ROW.match(x['text'])[1]), x['top'], x['bottom']))
        if stop < h: out.append((i, -1, stop, stop))   # the end of the mark scheme: nothing after it is a question row
    return out, pages


def find_ms(code_opts, comp, var, ses, yy):
    s, folder = SESSDIR[ses]
    for code in code_opts:
        sub = next((d for d in os.listdir(HOST) if d.endswith({'9608': '9618'}.get(code, code))), None)
        if not sub: continue
        p = os.path.join(HOST, sub, '20' + yy, folder, f'{code}_{s}{yy}_ms_{comp}{var}.pdf')
        if os.path.exists(p): return upright(p)
    return None


def upright(path):
    """a copy (in the scratch folder) with every rotated page turned upright, so text positions and drawing agree"""
    pk = pikepdf.open(path)
    if not any(int(pg.obj.get('/Rotate', 0)) % 360 for pg in pk.pages):
        pk.close(); return path
    for pg in pk.pages:
        r = int(pg.obj.get('/Rotate', 0)) % 360
        if not r: continue
        x0, y0, x1, y1 = [float(v) for v in pg.obj.MediaBox]; W, H = x1 - x0, y1 - y0
        m = {90: b'0 -1 1 0 %.3f %.3f cm' % (-y0, x1), 270: b'0 1 -1 0 %.3f %.3f cm' % (y1, -x0), 180: b'-1 0 0 -1 %.3f %.3f cm' % (x1, y1)}[r]
        pg.contents_coalesce()
        body = pg.obj.Contents.read_bytes()
        pg.obj.Contents = pk.make_stream(b'q ' + m + b'\n' + body + b'\nQ')
        pg.obj.MediaBox = pikepdf.Array([0, 0, H, W] if r in (90, 270) else [0, 0, W, H])
        if '/CropBox' in pg.obj: del pg.obj['/CropBox']
        del pg.obj['/Rotate']
    out = os.path.join(UPRIGHT, os.path.basename(path))
    pk.save(out); pk.close()
    return out


def cut(ms_path, qn):
    """[(page index, top, bottom)] in pdfplumber coordinates (from the top) for question qn's rows"""
    with pdfplumber.open(ms_path) as pl:
        rs, pages = rows(pl)
    start = next((k for k, r in enumerate(rs) if r[1] == qn), None)
    if start is None: return None, pages
    end = next((k for k in range(start + 1, len(rs)) if rs[k][1] != qn), None)
    a = rs[start]; b = rs[end] if end is not None else None
    out = []
    last_page = b[0] if b else a[0]
    if b is None:   # last question: run to the end of its page
        last_page = a[0]
    for i in range(a[0], last_page + 1):
        words, h, w = pages[i]
        body = [x for x in words if not FOOT.match(x['text']) and x['top'] < h - 45]
        if i == a[0]:
            above = [x['bottom'] for x in body if x['bottom'] <= a[2] - 1]
            top = (max(above) + a[2]) / 2 if above and a[2] - max(above) < 30 else a[2] - 10
        else:
            hb = header_band(words, h)
            hd = [x['top'] for x in words if one(x['text']) == 'Question' and x['x0'] < 0.25 * w and x['top'] > hb]
            top = min(hd) - 6 if hd else min((x['top'] for x in body if x['top'] > max(40, hb)), default=40) - 6
        if b and i == b[0]:
            above = [x['bottom'] for x in body if x['bottom'] <= b[2] - 1 and x['top'] >= top]
            bot = (max(above) + b[2]) / 2 if above and b[2] - max(above) < 30 else b[2] - 6
        else:
            bot = max((x['bottom'] for x in body if x['top'] >= top), default=h - 50) + 6
        nxt_hd = [x['top'] for x in words if one(x['text']) == 'Question' and x['x0'] < 0.25 * w and top + 10 < x['top'] < bot]
        if nxt_hd: bot = min(nxt_hd) - 4
        hb2 = header_band(words, h)
        inside = [x for x in body if x['top'] > hb2 and top <= x['top'] and x['bottom'] <= bot and one(x['text']) not in ('Question', 'Answer', 'Marks', 'Guidance', 'Partial')]
        if bot - top > 12 and inside: out.append((i, top, bot))
    return out, pages


def build_src(dst, year_file, lab, n, sub_text, ms_path, crops, pages):
    """a small PDF: the question's own pages from the year file, then the new mark scheme pages"""
    src = pikepdf.Pdf.open(year_file)
    qpages = [i for q in I.questions(year_file) if q[1] == lab for i in q[2] if P.QLAB.search(P.stream(src.pages[i]))]
    out = pikepdf.Pdf.new()
    for i in qpages: out.pages.append(src.pages[i])
    fonts = out.pages[0].obj.Resources.Font
    ms = pikepdf.Pdf.open(ms_path)
    for k, (i, top, bot) in enumerate(crops):
        _, h, w = pages[i]
        pg = ms.pages[i].obj
        c = pg.get('/Contents')
        data = b'\n'.join(s.read_bytes() for s in c) if isinstance(c, Array) else c.read_bytes()
        form = out.copy_foreign(ms.make_stream(data, Type=Name.XObject, Subtype=Name.Form, BBox=pg.get('/MediaBox'), Resources=pg.get('/Resources') or Dictionary()))
        mb = [float(v) for v in pg.get('/MediaBox')]; rot = int(pg.get('/Rotate', 0)) % 360
        turn = {0: b'', 90: b'0 -1 1 0 0 %.3f cm ' % mb[2], 270: b'0 1 -1 0 %.3f 0 cm ' % mb[3], 180: b'-1 0 0 -1 %.3f %.3f cm ' % (mb[2], mb[3])}[rot]
        ly = h - 34
        text = 'Mark scheme \xb7 Question %d' % n + (' (continued)' if k else '')
        lab_ops = P.label_ops(ly, text, sub_text)
        Y, H = h - bot, bot - top            # clip in pdf coordinates
        dy = (ly - 4 - H) - Y                # its top just under the label row
        ops = lab_ops + b'\nq 1 0 0 1 0 %.3f cm 0 %.2f %.2f %.2f re W n /M1 Do Q' % (dy, Y, w, H)
        page = Dictionary(Type=Name.Page, MediaBox=Array([0, 0, w, h]), Resources=Dictionary(Font=fonts, XObject=Dictionary(M1=form)),
                          Contents=out.make_stream(ops))
        out.pages.append(pikepdf.Page(page))
    out.save(dst)
    n_q = len(qpages)
    src.close(); ms.close()
    return list(range(n_q + len(crops)))


def main():
    a = sys.argv[1:]
    stage = a[a.index('--stage') + 1]
    render_only = '--only' in a
    lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    where = {}
    for t in lib['topicals']:
        where[os.path.normcase(HOST + t[8].replace('/', os.sep))] = t
        for y in lib['years'].get(t[0], []): where[os.path.normcase(HOST + y[1].replace('/', os.sep))] = t
    bad = json.load(open(os.path.join(HERE, 'verify_ms_real.json'), encoding='utf8'))
    todo = {}
    for f, pno, lab, why, _ in bad:
        t = where[os.path.normcase(f)]
        m = re.match(r'Paper (\d)(\d) \xb7 (\S+) (\d{4}) \xb7 Q(\d+)', lab)
        ses = I.SESC[m[3]]
        q = f'{P.resolve(t[1], m[1] + m[2], ses, m[4][2:], m[5])}'
        todo.setdefault((t[0], q), (t, m, lab))
    os.makedirs(os.path.join(stage, '_src'), exist_ok=True)
    specs, report = {}, []
    for (tid, q), (t, m, lab) in sorted(todo.items()):
        comp, var, ses, yy, qn = m[1], m[2], I.SESC[m[3]], m[4][2:], int(m[5])
        codes = [q.split('/')[0]] + (['9608', '9618'] if t[1] == 'cs' else [])
        msp = find_ms(codes, comp, var, ses, yy)
        if not msp: report.append((q, t[5], 'no official mark scheme on disk')); continue
        crops, pages = cut(msp, qn)
        if not crops: report.append((q, t[5], 'question rows not found in ' + os.path.basename(msp))); continue
        year = int(m[4]); yf = next((HOST + y[1].replace('/', os.sep) for y in lib['years'][tid] if y[0] == year), None)
        short = q.split('/', 1)[1]
        if not any(x[1] == short for x in I.questions(yf)): report.append((q, t[5], "not found in " + yf)); continue
        with pikepdf.open(yf) as yp:
            ql = [P.QLAB.search(P.stream(yp.pages[i])) for x in I.questions(yf) if x[1] == short for i in x[2]]
        ql = [x for x in ql if x]
        if not ql: report.append((q, t[5], 'no question pages in ' + yf)); continue
        n = int(ql[0].group(2))
        dst = os.path.join(stage, '_src', re.sub(r'[^\w]+', '_', tid + '_' + q) + '.pdf')
        pg = build_src(dst, yf, short, n, lab, msp, crops, pages)
        report.append((q, t[5], 'mark scheme re-cut: %d page(s) from %s' % (len(crops), os.path.basename(msp))))
        specs.setdefault(tid, dict(key=t[1], topicals=[tid], insert={}))['insert'][q] = dict(src=dst, pages=pg)
    for r in report: print(*r, sep=' | ')
    json.dump(specs, open(os.path.join(stage, '_src', 'specs.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    if render_only: return
    out = []
    for tid, sp in specs.items():
        p = os.path.join(stage, '_src', 'spec_%s.json' % tid)
        json.dump(sp, open(p, 'w', encoding='utf8'), ensure_ascii=False)
        out += I.main(p, stage)
    json.dump(out, open(os.path.join(stage, '_src', 'built.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print('built', len(out), 'files')


if __name__ == '__main__':
    main()
