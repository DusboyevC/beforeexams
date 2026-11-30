"""Insert questions into a topic's built PDFs (year files and the full topical) by copying their pages from other
topicals, in the pipeline's usual order (newest first). Labels are renumbered, covers rebuilt, and library.json, the jump
lists and page maps updated. Old part marks on copied pages are removed (run partmark afterwards).
python insert.py insert_<topic>.json [--stage DIR]   (without --stage the host files and site assets are replaced)"""
import io, json, os, re, sys, shutil
import pikepdf
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
sys.path.insert(0, PIPE); sys.path.insert(0, HERE)
import cover, partmark, trends, partcut as P
from apply_years import marks as count_marks

SO = {'Oct/Nov': 0, 'May/June': 1, 'Feb/March': 2}
SESC = {'Oct/Nov': 'O/N', 'May/June': 'M/J', 'Feb/March': 'F/M'}
LINE = {'chemistry': 'A-Level Chemistry', 'biology': 'A-Level Biology', 'physics': 'A-Level Physics', 'maths': 'A-Level Mathematics', 'cs': 'A-Level Computer Science', 'ig-physics': 'IGCSE Physics', 'ig-chemistry': 'IGCSE Chemistry', 'ig-biology': 'IGCSE Biology', 'ig-maths': 'IGCSE Mathematics', 'ig-cs': 'IGCSE Computer Science'}
QNUM = re.compile(rb'\((Question |Mark scheme \xb7 Question )(\d+)( \\\(continued\\\))?\) Tj')


def stream(pg):
    return P.stream(pg)


def questions(path):
    """[(sortkey, label, [page indexes])] of a built PDF, in file order"""
    out, cur = [], None
    with pikepdf.open(path) as pdf:
        for i, pg in enumerate(pdf.pages):
            b = stream(pg)
            s = P.SUB.search(b)
            if not s or not (P.QLAB.search(b) or P.MLAB.search(b)):
                continue
            pap, ses, yr, qn = (x.decode('cp1252') for x in s.groups()[1:5])
            key = (-int(yr), SO[ses], int(pap), int(qn))
            if cur is None or cur[0] != key:
                cur = (key, f'{pap}/{SESC[ses]}/{yr[2:]} Q{qn}', []); out.append(cur)
            cur[2].append(i)
    return out


def build(dst, title, line, code, group, ytxt, items):
    """items: [(src_pdf_path, [pages])] in order"""
    out = pikepdf.Pdf.new()
    keep = [pikepdf.Pdf.open(io.BytesIO(cover.make_cover(title, line, code, group, ytxt, len(items))))]
    for p in keep[0].pages:
        out.pages.append(p)
    srcs = {}
    for n, (src, pages) in enumerate(items, 1):
        if src not in srcs: srcs[src] = pikepdf.Pdf.open(src)
        for i in pages:
            pg = out.copy_foreign(srcs[src].pages[i].obj)
            b = stream(srcs[src].pages[i])
            b = partmark.OLD_BAR.sub(b'', b); b = partmark.OLD_SEE.sub(b'', b)
            b = QNUM.sub(lambda m: b'(' + m[1] + str(n).encode() + (m[3] or b'') + b') Tj', b)
            pg[pikepdf.Name.Contents] = out.make_stream(b)
            out.pages.append(pikepdf.Page(pg))
    for k in ('/BEClean', '/BEClean2', '/BEClean3', '/BELabels', '/BEBold', '/BEFonts2'):
        out.Root[k] = True
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    out.save(dst, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    for s in srcs.values(): s.close()


def pagemap(path):
    """the same shape apply_years.py writes: p (kinds), s, a, k (marks), l (label rows, old wording)"""
    kinds, labels = [], {}
    with pikepdf.open(path) as pdf:
        for i, pg in enumerate(pdf.pages):
            b = stream(pg)
            q, m = P.QLAB.search(b), P.MLAB.search(b)
            if not (q or m):
                kinds.append('c'); continue
            kinds.append('q' if q else 'm')
            n = int(q.group(2) if q else m.group(1)); cont = b'continued' in (q or m).group(0)
            y = float(re.search(rb'rg 14 ([\d.]+) [\d.]+ 12 re f', b).group(1))
            labels[str(i)] = [[y, f'Q{n} {"QUESTION" if q else "MARK SCHEME"}{" (cont.)" if cont else ""}']]
    return dict(p=''.join(kinds), s={}, a=[], k=count_marks(path, kinds, 0), l=labels)


def jumplist(path, code):
    rows = []
    with pikepdf.open(path) as pdf:
        for i, pg in enumerate(pdf.pages):
            b = stream(pg); q = P.QLAB.search(b); s = P.SUB.search(b)
            if q and s and b'continued' not in q.group(0):
                pap, ses, yr, qn = (x.decode('cp1252') for x in s.groups()[1:5])
                rows.append([int(q.group(2)), P.resolve(KEY[0], pap, SESC[ses], yr[2:], qn), i + 1])
    return rows


KEY = ['']


def main(spec_path, stage=None):
    spec = json.load(open(spec_path if os.path.isabs(spec_path) else os.path.join(HERE, spec_path), encoding='utf8'))
    if len(spec['topicals']) > 1:   # a topic split into year-range files: give each question to the file whose years cover it
        lib_path = os.path.join(ROOT, 'site', 'assets', 'library.json')
        staged = os.path.join(stage, 'assets', 'library.json') if stage else None
        lib = json.load(open(staged if staged and os.path.exists(staged) else lib_path, encoding='utf8'))
        out = []
        for tid in spec['topicals']:
            t = next(x for x in lib['topicals'] if x[0] == tid)
            m = re.search(r'\((\d{4})\D+(\d{4})\)', t[5])
            ys = [y[0] for y in lib['years'].get(tid, [])]
            lo, hi = (int(m[1]), int(m[2])) if m else (min(ys), max(ys))
            part = {q: v for q, v in spec['insert'].items() if lo <= 2000 + int(q.split('/')[4][:2]) <= hi}
            rm = [q for q in spec.get('remove', []) if lo <= 2000 + int(q.split('/')[4][:2]) <= hi]
            if part or rm:
                sub = dict(spec, topicals=[tid], insert=part, remove=rm)
                sp = os.path.join(HERE, '_split_%s.json' % tid)
                json.dump(sub, open(sp, 'w', encoding='utf8'), ensure_ascii=False)
                out += main(sp, stage)
        return out
    key = spec['key']; code = P.CODE[key]; KEY[0] = key
    lib_path = os.path.join(ROOT, 'site', 'assets', 'library.json')
    staged = os.path.join(stage, 'assets', 'library.json') if stage else None
    lib = json.load(open(staged if staged and os.path.exists(staged) else lib_path, encoding='utf8'))
    t = next(x for x in lib['topicals'] if x[0] == spec['topicals'][0])
    tid, group = t[0], (trends.group_of(t) if key.startswith('ig-') else 'Paper %s' % t[3])
    years = {y[0]: y[1] for y in lib['years'][tid]}
    base_year_path = lambda y: t[8].rsplit('/', 1)[0] + '/Years/' + t[8].rsplit('/', 1)[1][:-4] + ' - %d.pdf' % y
    # every question per year: (sortkey, label, src, pages)
    per = {}
    for y, p in years.items():
        for k, lab, pages in questions(HOST + p.replace('/', os.sep)):
            per.setdefault(y, {})[lab] = (k, HOST + p.replace('/', os.sep), pages)
    for q in spec.get('remove', []):   # questions taken out of this topic
        y = 2000 + int(q.split('/')[4][:2])
        per.get(y, {}).pop(q.split('/', 1)[1], None)
    per = {y: v for y, v in per.items() if v}
    for q, v in spec['insert'].items():
        m = re.match(r'\d{4}/(\d\d)/(\w/\w)/(\d\d) Q(\d+)', q); y = 2000 + int(m[3])
        ses = {v2: k2 for k2, v2 in SESC.items()}[m[2]]
        k = (-y, SO[ses], int(m[1]), int(m[4]))
        per.setdefault(y, {})[q.split('/', 1)[1]] = (k, v['src'], v['pages'])
    root = stage or HOST
    newyears, allitems = [], []
    for y in sorted(per, reverse=True):
        items = sorted(per[y].values(), key=lambda z: z[0])
        rel = years.get(y) or base_year_path(y)
        dst = root + rel.replace('/', os.sep)
        build(dst, t[5].split(' (')[0], LINE[key], {'cs': '9608 and 9618'}.get(key, code), group, '[%d]' % y, [(s, pg) for _, s, pg in items])
        newyears.append((y, rel, dst, len(items)))
        allitems += [(s, pg) for _, s, pg in items]
    ys = sorted(per)
    full_dst = root + t[8].replace('/', os.sep)
    build(full_dst, t[5].split(' (')[0], LINE[key], {'cs': '9608 and 9618'}.get(key, code), group, '[%d – %d]' % (ys[0], ys[-1]) if len(ys) > 1 else '[%d]' % ys[0], allitems)
    # site data
    assets = os.path.join(stage, 'assets') if stage else os.path.join(ROOT, 'site', 'assets')
    os.makedirs(os.path.join(assets, 'jump'), exist_ok=True); os.makedirs(os.path.join(assets, 'pages'), exist_ok=True)
    pm, yl = {}, []
    for y, rel, dst, nq in newyears:
        m = pagemap(dst); pm[str(y)] = m
        yl.append([y, rel, nq, m['k']])
        json.dump(jumplist(dst, code), open(os.path.join(assets, 'jump', f'{tid}-{y}.json'), 'w', encoding='utf8'), separators=(',', ':'))
    json.dump(jumplist(full_dst, code), open(os.path.join(assets, 'jump', f'{tid}.json'), 'w', encoding='utf8'), separators=(',', ':'))
    json.dump(pm, open(os.path.join(assets, 'pages', f'{tid}.json'), 'w', encoding='utf8'), separators=(',', ':'))
    t[6] = len(allitems); t[7] = '%d–%d' % (ys[0], ys[-1]) if len(ys) > 1 else str(ys[0])
    lib['years'][tid] = yl
    json.dump(lib, open(os.path.join(assets, 'library.json') if stage else lib_path, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(t[5], '| questions', len(allitems), '| years', [(y, n) for y, _, _, n in newyears])
    return [d for _, _, d, _ in newyears] + [full_dst]


if __name__ == '__main__':
    a = sys.argv[1:]
    stage = a[a.index('--stage') + 1] if '--stage' in a else None
    main(a[0], stage)
