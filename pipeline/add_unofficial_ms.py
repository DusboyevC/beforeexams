"""Put BeforeExams' unofficial mark scheme pages into topical and year PDFs whose questions have no mark scheme
(papers where Cambridge published none). The rebuild looked only for the plain Cambridge file name, so these pages were dropped.

python add_unofficial_ms.py <list.json> [--dry]
list.json: [[topical pdf path, [[question number, "Paper 21 · May/June 2026 · Q1"], ...]], ...] (from a mark scheme scan).

For each question: a landscape "Mark scheme · Question N" page, same label style as the rest, with the unofficial page drawn
on it, goes straight after the question's last page. Backups go to E:/BE-msfix-backup first. The site's jump list and page map
for that file are updated so later pages keep their numbers right."""
import json, os, re, shutil, sys
import pikepdf
from pikepdf import Dictionary, Name, Array

HOST = 'E:/BeforeExams'
BACKUP = 'E:/BE-msfix-backup'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'site', 'assets')
LIB = json.load(open(os.path.join(ASSETS, 'library.json'), encoding='utf8'))
SES = {'May/June': ('s', 'May-June'), 'Oct/Nov': ('w', 'Oct-Nov'), 'Feb/March': ('m', 'Feb-March')}
SUBJ = {'9702': 'Physics 9702', '9701': 'Chemistry 9701', '9709': 'Mathematics 9709'}
W, H = 841.8898, 595.2756
DIGIT = 4.448   # Helvetica-Bold digit width at 8 pt


def unofficial(code, src):
    """(pdf path, page index) of the unofficial mark scheme page for 'Paper 21 · May/June 2026 · Q1'."""
    m = re.match(r'Paper (\d)(\d) · (\S+) (\d{4}) · Q(\d+)', src)
    comp, var, ses, year, q = m.groups()
    s, folder = SES[ses]
    d = os.path.join(HOST, SUBJ[code], year, folder)
    stem = f'{code}_{s}{year[2:]}_ms_{comp}{var}'
    for f in os.listdir(d):
        if 'UNOFFICIAL' not in f:
            continue
        if f.startswith(stem + '_Q' + q + ' '):
            return os.path.join(d, f), 1   # one file per question: page 1 is the note, page 2 the scheme
        if f.startswith(stem + ' '):
            return os.path.join(d, f), int(q)   # whole paper: page 1 is the note, then one page per question
    raise SystemExit(f'no unofficial mark scheme for {code} {src}')


def where(path):
    """(topical id, year or None) for a host PDF path."""
    rel = '/' + os.path.relpath(path, HOST).replace('\\', '/')
    for t in LIB['topicals']:
        if t[8] == rel:
            return t[0], None
    for tid, rows in LIB['years'].items():
        for r in rows:
            if r[1] == rel:
                return tid, r[0]
    raise SystemExit('not in library.json: ' + rel)


def qpages(pdf, n):
    pat = re.compile(rb'\(Question ' + str(n).encode() + rb'(?: \\\(continued\\\))?\) Tj')
    out = []
    for i, p in enumerate(pdf.pages):
        c = p.obj.get('/Contents')
        b = b''.join(s.read_bytes() for s in c) if isinstance(c, Array) else (c.read_bytes() if c is not None else b'')
        if pat.search(b) and b'Mark scheme' not in b[:400]:
            out.append(i)
    return out


def template(pdf):
    """Fonts and bar width of an existing landscape mark scheme label in this file."""
    for p in pdf.pages:
        c = p.obj.get('/Contents')
        b = b''.join(s.read_bytes() for s in c) if isinstance(c, Array) else (c.read_bytes() if c is not None else b'')
        m = re.search(rb'14 561\.28 ([\d.]+) 12 re f Q\s*BT /F1 8 Tf 1 1 1 rg 19 564\.68 Td \(Mark scheme \xb7 Question (\d+)\) Tj', b)
        if m:
            return p.obj.Resources.Font, float(m[1]) - DIGIT * len(m[2])
    for p in pdf.pages:   # any label: portrait question pages use the same fonts
        if '/Font' in p.obj.Resources and '/F1' in p.obj.Resources.Font:
            return p.obj.Resources.Font, 108.70 - DIGIT
    raise SystemExit('no label fonts found')


def esc(s):
    return s.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)').encode('latin-1')


def make_pages(pdf, n, src, ms_path, ms_index, fonts, base):
    ms = pikepdf.open(ms_path)
    idx = [ms_index] if ms_index is not None else list(range(len(ms.pages)))
    pages = []
    for k, i in enumerate(idx):
        form = pdf.copy_foreign(ms.pages[i].as_form_xobject())
        bw, bh = [float(v) for v in ms.pages[i].mediabox[2:]]
        top, bottom = 557.27, 41.88
        s = min((W - 28) / bw, (top - bottom) / bh)
        x, y = (W - bw * s) / 2, top - bh * s
        text = f'Mark scheme · Question {n}' + (' (continued)' if k else '')
        bar = base + DIGIT * len(str(n)) + (44.0 if k else 0)
        sub = src + ' · UNOFFICIAL BeforeExams mark scheme'
        content = (b'q 0.18 0.49 0.36 rg 14 561.28 %.2f 12 re f Q\n' % bar
                   + b'BT /F1 8 Tf 1 1 1 rg 19 564.68 Td (' + esc(text) + b') Tj ET\n'
                   + b'BT /F2 8 Tf 0.2 0.2 0.2 rg %.2f 564.68 Td (' % (14 + bar + 7) + esc(sub) + b') Tj ET\n'
                   + b'q %.5f 0 0 %.5f %.3f %.3f cm /U1 Do Q\n' % (s, s, x, y))
        page = Dictionary(Type=Name.Page, MediaBox=Array([0, 0, W, H]),
                          Resources=Dictionary(Font=fonts, XObject=Dictionary(U1=form)),
                          Contents=pdf.make_stream(content))
        pages.append(pikepdf.Page(page))
    return pages, len(idx)


def shift_jump(path, at, by):
    if not os.path.exists(path):
        return
    rows = json.load(open(path, encoding='utf8'))
    for r in rows:
        if r[2] > at:   # 1-based page numbers after the insert point
            r[2] += by
    open(path, 'w', encoding='utf8', newline='\n').write(json.dumps(rows, ensure_ascii=False, separators=(',', ':')))


def shift_map(tid, year, at, n, count):
    path = os.path.join(ASSETS, 'pages', tid + '.json')
    if year is None or not os.path.exists(path):
        return
    m = json.load(open(path, encoding='utf8'))
    e = m.get(str(year))
    if not e:
        return
    e['p'] = e['p'][:at] + 'm' * count + e['p'][at:]   # 0-based page index
    for key in ('l', 's'):
        if isinstance(e.get(key), dict) and e[key]:
            e[key] = {str(int(k) + count if int(k) >= at else int(k)): v for k, v in e[key].items()}
    e.setdefault('l', {})
    for k in range(count):
        e['l'][str(at + k)] = [[561.28, f'Q{n} MARK SCHEME' + (' (cont.)' if k else '')]]
    e['l'] = dict(sorted(e['l'].items(), key=lambda kv: int(kv[0])))
    open(path, 'w', encoding='utf8', newline='\n').write(json.dumps(m, ensure_ascii=False, separators=(',', ':')))


def fix(path, qs, dry):
    tid, year = where(path)
    code = re.search(r'(\d{4})', os.path.relpath(path, HOST))[1]
    pdf = pikepdf.open(path)
    fonts, base = template(pdf)
    plan = []
    for n, src in qs:
        ps = qpages(pdf, n)
        if not ps:
            raise SystemExit(f'{path}: question {n} pages not found')
        plan.append((ps[-1] + 1, n, src))
    print(os.path.relpath(path, HOST), tid, year, [(at, n) for at, n, _ in plan])
    if dry:
        return
    dst = os.path.join(BACKUP, os.path.relpath(path, HOST))
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if not os.path.exists(dst):
        shutil.copy2(path, dst)
    for at, n, src in sorted(plan, reverse=True):   # from the back, so earlier insert points stay right
        ms_path, ms_index = unofficial(code, src)
        pages, count = make_pages(pdf, n, src, ms_path, ms_index, fonts, base)
        for k, pg in enumerate(pages):
            pdf.pages.insert(at + k, pg)
        jump = os.path.join(ASSETS, 'jump', tid + (f'-{year}' if year else '') + '.json')
        shift_jump(jump, at, count)
        shift_map(tid, year, at, n, count)
    tmp = path + '.tmp'
    pdf.save(tmp, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    pdf.close()
    os.replace(tmp, path)


if __name__ == '__main__':
    todo = json.load(open(sys.argv[1], encoding='utf8'))
    for path, qs in todo:
        fix(os.path.normpath(path), qs, '--dry' in sys.argv)
