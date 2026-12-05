"""Rebuild a topic's multiple choice topical PDFs (year files and full / ranged topicals) from als/final/<key>.json.
Each question's crop blocks are taken from wherever that question already sits in the subject's multiple choice year
files, and laid out exactly like the existing files (relabel.py labels, 'Answer: X' beside the mark scheme label).
Covers, library.json, jump lists and page maps (used by practice) are written too.
python mcqbuild.py <key> <group> <topic> [--stage DIR]"""
import io, json, os, re, sys
import pikepdf
from pikepdf import Array, Dictionary, Name
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
sys.path.insert(0, PIPE); sys.path.insert(0, HERE)
import cover, trends, partcut as P
from reportlab.pdfbase.pdfmetrics import stringWidth

SO = {'O/N': 0, 'M/J': 1, 'F/M': 2}
SESN = {'Feb/March': 'F/M', 'May/June': 'M/J', 'Oct/Nov': 'O/N'}
LINE = {'chemistry': 'A-Level Chemistry', 'biology': 'A-Level Biology', 'physics': 'A-Level Physics', 'maths': 'A-Level Mathematics', 'cs': 'A-Level Computer Science', 'ig-physics': 'IGCSE Physics', 'ig-chemistry': 'IGCSE Chemistry', 'ig-biology': 'IGCSE Biology', 'ig-maths': 'IGCSE Mathematics', 'ig-cs': 'IGCSE Computer Science'}
PLACE = re.compile(rb'^q (?:1 0 0 1 0 -?[\d.]+ cm )?(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re W n (.*?)\s*/(\w+) Do Q$')   # files this script built have a 'move' first
ANS = re.compile(rb'Td \(Answer: ([A-D\-\x96]+)\) Tj')
TOP, BOTTOM = 807.89, 24.0
RECUT = []   # questions cut afresh from the original paper in this run


def order(q):
    m = re.match(r'\d{4}/(\d)(\d)/(\w/\w)/(\d\d) Q(\d+)', q)
    return (-int(m[4]), SO[m[3]], int(m[1] + m[2]), int(m[5]))


def year_of(q):
    return 2000 + int(re.match(r'\d{4}/\d\d/\w/\w/(\d\d)', q)[1])


def read_items(path, code):
    """{label: {'answer', 'blocks': [(X, Y, W, H, mid, xobj)]}} for every multiple choice question in a built PDF"""
    pdf = pikepdf.Pdf.open(path)
    items, cur = {}, None
    for pg in pdf.pages:
        b = P.stream(pg)
        if b'/F1 8 Tf 1 1 1 rg' not in b:
            continue
        xo = pg.obj.get('/Resources', {}).get('/XObject', {})
        for line in b.split(b'\n'):
            line = line.strip()
            if P.QLAB.search(line):
                cur = 'pending'; continue
            s = P.SUB.search(line)
            if s and cur is not None:
                pap, ses, yr, qn = (x.decode('cp1252') for x in s.groups()[1:5])
                lab = P.resolve(KEY[0], pap, SESN[ses], yr[2:], qn)
                cur = items.setdefault(lab, {'answer': '', 'blocks': []}); continue
            m = PLACE.match(line)
            if m and isinstance(cur, dict):
                cur['blocks'].append((float(m[1]), float(m[2]), float(m[3]), float(m[4]), m[5], xo['/' + m[6].decode()]))
                continue
            a = ANS.search(line)
            if a and isinstance(cur, dict):
                cur['answer'] = a[1].decode('cp1252'); cur = None
    return pdf, items


SESSDIR = {'M/J': ('s', 'May-June'), 'O/N': ('w', 'Oct-Nov'), 'F/M': ('m', 'Feb-March')}
_orig, _forms = {}, {}


def page_form(pk, i):
    """An original page as a Form XObject, without parsing its drawing code (pikepdf's as_form_xobject parses it,
    and some Cambridge PDFs have content it refuses). The page's content streams are only decompressed and joined."""
    key = (id(pk), i)
    if key not in _forms:
        pg = pk.pages[i].obj
        c = pg.get('/Contents')
        data = b'\n'.join(s.read_bytes() for s in c) if isinstance(c, Array) else (c.read_bytes() if c is not None else b'')
        box = pg.get('/MediaBox') or Array([0, 0, 595.276, 841.89])
        res = pg.get('/Resources') or Dictionary()
        _forms[key] = pk.make_stream(data, Type=Name.XObject, Subtype=Name.Form, BBox=box, Resources=res)
    return _forms[key]


def recrop(q, keep_open):
    """Cut a question afresh from the original paper: from its number down to the next question's number (or the page
    footer), continuing onto the next page when the question runs over. Returns crop blocks, or None if not found."""
    import pdfplumber
    m = re.match(r'(\d{4})/(\d)(\d)/(\w/\w)/(\d\d) Q(\d+)', q)
    if not m: return None
    code, comp, var, ses, yy, n = m[1], m[2], m[3], m[4], m[5], int(m[6])
    sub = next((d for d in os.listdir(HOST) if d.endswith(code)), None)
    if not sub: return None
    s, folder = SESSDIR[ses]
    path = os.path.join(HOST, sub, '20' + yy, folder, f'{code}_{s}{yy}_qp_{comp}{var}.pdf')
    if not os.path.exists(path): return None
    if path not in _orig:
        pk = pikepdf.Pdf.open(path); keep_open.append(pk)
        with pdfplumber.open(path) as pl:
            marks = []   # (page, number, pdf-y of its top, page height, page width) for every question number at the left margin
            for i, pg in enumerate(pl.pages[1:], 1):
                h, wd = float(pg.height), float(pg.width)
                for w in pg.extract_words():   # some 2015-17 papers are A3-sized (842 wide): judge the margin by the page width
                    if w['x0'] < 0.12 * wd and re.fullmatch(r'\d{1,2}', w['text']): marks.append((i, int(w['text']), h - w['top'], h, wd))
        _orig[path] = (pk, marks)
    pk, marks = _orig[path]
    start = next((mk for mk in marks if mk[1] == n), None)
    if not start: return None
    after = next((mk for mk in marks if mk[1] == n + 1 and (mk[0], -mk[2]) > (start[0], -start[2])), None)
    blocks = []
    h, wd = start[3], start[4]
    sc = 595.0 / wd   # draw the page at A4 width
    for page in range(start[0], (after[0] if after else start[0]) + 1):
        top = start[2] + 14 / sc if page == start[0] else h - 36 / sc
        bottom = after[2] + 8 / sc if after and page == after[0] else 48 / sc
        if (top - bottom) * sc < 20: continue
        form = page_form(pk, page)
        blocks.append((0.0, bottom * sc, 595.0, (top - bottom) * sc, b'%.5f 0 0 %.5f 0 0 cm' % (sc, sc), form))
    return blocks or None


def label(text, y, extra=None, ans=None):
    w = stringWidth(text, 'Helvetica-Bold', 8) + 10
    out = b'q 0.18 0.49 0.36 rg 14 %.2f %.2f 12 re f Q\nBT /F1 8 Tf 1 1 1 rg 19 %.2f Td (' % (y, w, y + 3.4) + P.pdf_str(text) + b') Tj ET'
    if extra:
        out += b'\nBT /F2 8 Tf 0.2 0.2 0.2 rg %.2f %.2f Td (' % (14 + w + 7, y + 3.4) + P.pdf_str(extra) + b') Tj ET'
    if ans is not None:
        out += b'\nBT /F1 9 Tf 0.1 0.1 0.1 rg %.2f %.2f Td (' % (14 + w + 7, y + 3) + P.pdf_str(ans) + b') Tj ET'
    return out


def sub_text(q):
    m = re.match(r'\d{4}/(\d\d)/(\w/\w)/(\d\d) Q(\d+)', q)
    return f'Paper {m[1]} \xb7 {dict((v, k) for k, v in SESN.items())[m[2]]} 20{m[3]} \xb7 Q{m[4]}'


def build(dst, title, line, code, group, ytxt, qs, items):
    out = pikepdf.Pdf.new()
    fonts = out.make_indirect(Dictionary(
        F1=Dictionary(Type=Name.Font, Subtype=Name.Type1, BaseFont=Name('/Helvetica-Bold'), Encoding=Name.WinAnsiEncoding),
        F2=Dictionary(Type=Name.Font, Subtype=Name.Type1, BaseFont=Name('/Helvetica'), Encoding=Name.WinAnsiEncoding)))
    cov = pikepdf.Pdf.open(io.BytesIO(cover.make_cover(title, line, code, group, ytxt, len(qs))))
    for p in cov.pages:
        out.pages.append(p)
    copied = {}
    state = {'ops': [], 'xo': {}, 'y': TOP}

    def flush():
        if state['ops']:
            pg = Dictionary(Type=Name.Page, MediaBox=Array([0, 0, 595.2756, 841.8898]), Resources=Dictionary(Font=fonts, XObject=Dictionary(state['xo'])),
                            Contents=out.make_stream(b'\n'.join(state['ops'])))
            out.pages.append(pikepdf.Page(pg))
        state['ops'], state['xo'], state['y'] = [], {}, TOP

    for n, q in enumerate(qs, 1):
        it = items[q]
        need = 16 + sum(b[3] for b in it['blocks']) + 20 + 12
        if state['y'] - need < BOTTOM and state['ops']:
            flush()
        y = state['y']
        state['ops'].append(label('Question %d' % n, y, sub_text(q)))
        top = y - 4
        for X, Y, W, H, mid, xobj in it['blocks']:
            # no cache of our own: object numbers repeat between source files, so a cache keyed by them handed questions
            # the wrong page. pikepdf's copy_foreign already returns the same copy when one source object is copied twice.
            nm = '/M%d' % (len(state['xo']) + 1)
            state['xo'][nm] = out.copy_foreign(xobj)
            dy = (top - H) - Y   # move the clip so its top sits at `top`
            state['ops'].append(b'q 1 0 0 1 0 %.3f cm %.2f %.2f %.2f %.2f re W n %s %s Do Q' % (dy, X, Y, W, H, mid, nm.encode()))
            top -= H
        msy = top - 20
        ans = it['answer'] if it['answer'] in ('A', 'B', 'C', 'D') else ''
        state['ops'].append(label('Mark scheme \xb7 Question %d' % n, msy, None, 'Answer: ' + ans if ans else 'No published answer for this question.'))
        state['y'] = msy - 28
    flush()
    for k in ('/BEClean', '/BEClean2', '/BEClean3', '/BELabels', '/BEFonts2'):
        out.Root[k] = True
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    out.save(dst, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)


def pagemap(path, code):
    """p (c cover / x multiple choice page), s (mark scheme label heights per page), a ([n, label, answer]), k, l"""
    kinds, strips, answers, labels = [], {}, [], {}
    with pikepdf.open(path) as pdf:
        for i, pg in enumerate(pdf.pages):
            b = P.stream(pg)
            if b'/F1 8 Tf 1 1 1 rg' not in b:
                kinds.append('c'); continue
            kinds.append('x')
            n = None; last = 0.0
            for line in b.split(b'\n'):
                q = P.QLAB.search(line); m = P.MLAB.search(line); s = P.SUB.search(line); a = ANS.search(line)
                r = re.search(rb'rg 14 ([\d.]+) [\d.]+ 12 re f', line)
                if r:   # the label's box comes on the line before its text
                    last = float(r[1]); continue
                y = [None, last]
                if q:
                    n = int(q.group(2)); labels.setdefault(str(i), []).append([float(y[1]) if y else 0, f'Q{n} QUESTION'])
                if s and n:
                    pap, ses, yr, qn = (x.decode('cp1252') for x in s.groups()[1:5])
                    answers.append([n, P.resolve(KEY[0], pap, SESN[ses], yr[2:], qn), ''])
                if m:
                    yy = float(y[1]) if y else 0
                    strips.setdefault(str(i), []).append(round(yy, 1)); labels.setdefault(str(i), []).append([yy, f'Q{m.group(1).decode()} MARK SCHEME'])
                if a and answers:
                    answers[-1][2] = a[1].decode('cp1252')
    return dict(p=''.join(kinds), s=strips, a=answers, k=len(answers), l=labels)


def jumplist(path, code):
    rows = []
    with pikepdf.open(path) as pdf:
        for i, pg in enumerate(pdf.pages):
            n = None
            for line in P.stream(pg).split(b'\n'):
                q = P.QLAB.search(line); s = P.SUB.search(line)
                if q: n = int(q.group(2))
                if s and n:
                    pap, ses, yr, qn = (x.decode('cp1252') for x in s.groups()[1:5])
                    rows.append([n, P.resolve(KEY[0], pap, SESN[ses], yr[2:], qn), i + 1]); n = None
    return rows


KEY = ['']


def main(key, group, topic, stage=None):
    code = P.CODE[key]; KEY[0] = key
    _orig.clear(); _forms.clear()   # original papers opened by recrop() are closed with keep_open at the end of each topic
    lib_path = os.path.join(ROOT, 'site', 'assets', 'library.json')
    lib_in = os.path.join(stage, 'assets', 'library.json') if stage and os.path.exists(os.path.join(stage, 'assets', 'library.json')) else lib_path
    lib = json.load(open(lib_in, encoding='utf8'))
    final = json.load(open(os.path.join(PIPE, 'als', 'final', key + '.json'), encoding='utf8'))
    want = sorted(set(final[group][topic]), key=order)
    entries = [t for t in lib['topicals'] if t[1] == key and trends.group_of(t) == group and trends.topic_of(t) == topic]
    # every multiple choice question of this group, from all its year files. A copy that verify_crops.py found not showing
    # its own question number is only used when no other copy exists.
    vf = os.path.join(HERE, 'verify_crops.json')
    badcopy = {(os.path.normcase(os.path.normpath(f)), lab) for f, pg, lab, _ in (json.load(open(vf, encoding='utf8')) if os.path.exists(vf) else [])}
    items, keep_open, fallback = {}, [], {}
    for t in lib['topicals']:
        if t[1] != key or trends.group_of(t) != group: continue
        for y in lib.get('years', {}).get(t[0], []):
            f = HOST + y[1].replace('/', os.sep)
            if os.path.exists(f):
                pdf, it = read_items(f, code); keep_open.append(pdf)
                nf = os.path.normcase(os.path.normpath(f))
                for k, v in it.items():
                    if not v['blocks'] or k in items: continue
                    if (nf, sub_text(k)) in badcopy: fallback.setdefault(k, v)
                    else: items[k] = v
    for k, v in fallback.items(): items.setdefault(k, v)
    # any question that showed the wrong thing in some year file is cut afresh from the original paper
    badlab = {lab for _, lab in badcopy}
    recut_here = set()
    for k in list(items):
        if sub_text(k) in badlab:
            fresh = recrop(k, keep_open)
            if fresh:
                items[k] = dict(items[k], blocks=fresh); recut_here.add(k)
                if k not in RECUT: RECUT.append(k)
    # answers missing from the files but printed in the official mark scheme (verify_mcq_answers.py)
    ac = os.path.join(PIPE, 'answer_check.json')
    fill = {w['src']: w['official'] for w in (json.load(open(ac, encoding='utf8'))['wrong'] if os.path.exists(ac) else []) if not w['stored']}
    for k, v in items.items():
        if v.get('answer') not in ('A', 'B', 'C', 'D') and k in fill: v['answer'] = fill[k]
    # crops that stopped above part of their question (mcq_cuts.py found it on the original paper): extend them down
    cf = os.path.join(HERE, f'cuts_{key}.json')
    for lab, fixes in (json.load(open(cf, encoding='utf8')) if os.path.exists(cf) else {}).items():
        if lab not in items or lab in recut_here: continue   # a fresh cut already runs down to the next question
        bl = list(items[lab]['blocks'])
        for fx in fixes:
            i, nb = fx[0], fx[1]
            if i >= len(bl): continue
            X, Y, W, H, mid, xo = bl[i]
            if nb < Y - 0.5 and H + (Y - nb) < TOP - BOTTOM - 80:   # still fits on one page with its labels
                bl[i] = (X, nb, W, H + (Y - nb), mid, xo)
        items[lab]['blocks'] = bl
    missing = [q for q in want if q not in items]
    root = stage or HOST
    assets = os.path.join(stage, 'assets') if stage else os.path.join(ROOT, 'site', 'assets')
    os.makedirs(os.path.join(assets, 'jump'), exist_ok=True); os.makedirs(os.path.join(assets, 'pages'), exist_ok=True)
    title = re.sub(r'\s*\(\d{4}.*\)$', '', entries[0][5])
    summary = []
    for t in entries:
        yrs = [y[0] for y in lib['years'].get(t[0], [])]
        lo, hi = (min(yrs), max(yrs)) if yrs else (2015, 2026)
        m = re.search(r'\((\d{4})\D+(\d{4})\)', t[5])
        if m: lo, hi = int(m[1]), int(m[2])
        mine = [q for q in want if q in items and lo <= year_of(q) <= hi]
        byyear = {}
        for q in mine: byyear.setdefault(year_of(q), []).append(q)
        old = {y[0]: y[1] for y in lib['years'].get(t[0], [])}
        stem = t[8].rsplit('/', 1)
        yl, pm = [], {}
        for y in sorted(byyear, reverse=True):
            rel = old.get(y) or f'{stem[0]}/Years/{re.sub(r" \(\d{4}.*\)$", "", stem[1][:-4])} - {y}.pdf'
            dst = root + rel.replace('/', os.sep)
            build(dst, title, LINE[key], {'cs': '9608 and 9618'}.get(key, code), group, '[%d]' % y, byyear[y], items)
            m2 = pagemap(dst, code); pm[str(y)] = m2; yl.append([y, rel, len(byyear[y]), m2['k']])
            json.dump(jumplist(dst, code), open(os.path.join(assets, 'jump', f'{t[0]}-{y}.json'), 'w', encoding='utf8'), separators=(',', ':'))
        ys = sorted(byyear)
        if not ys:
            summary.append((t[5], 0)); continue
        full = root + t[8].replace('/', os.sep)
        build(full, title, LINE[key], {'cs': '9608 and 9618'}.get(key, code), group, '[%d – %d]' % (ys[0], ys[-1]) if len(ys) > 1 else '[%d]' % ys[0], mine, items)
        json.dump(jumplist(full, code), open(os.path.join(assets, 'jump', f'{t[0]}.json'), 'w', encoding='utf8'), separators=(',', ':'))
        json.dump(pm, open(os.path.join(assets, 'pages', f'{t[0]}.json'), 'w', encoding='utf8'), separators=(',', ':'))
        t[6] = len(mine)
        if not m: t[7] = '%d–%d' % (ys[0], ys[-1]) if len(ys) > 1 else str(ys[0])
        lib['years'][t[0]] = yl
        summary.append((t[5], len(mine)))
    os.makedirs(assets, exist_ok=True)
    json.dump(lib, open(os.path.join(assets, 'library.json') if stage else lib_path, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    for p in keep_open: p.close()
    print(key, group, topic, '|', summary, '| not found anywhere:', missing)
    return missing


if __name__ == '__main__':
    a = sys.argv[1:]
    stage = a[a.index('--stage') + 1] if '--stage' in a else None
    main(a[0], a[1], a[2], stage)
