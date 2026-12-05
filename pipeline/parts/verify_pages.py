"""Check the written-answer (non multiple choice) topicals: every page drawn into a topical must come from the right place.
  question pages:      the original page's footer code (e.g. 9702/42/M/J/26) must match the page's label
                       (Paper 42 · May/June 2026 · Q1), and the first page of each question must show its number
  mark scheme pages:   the mark scheme rows on the page (1(a), 1(b)(ii) ...) must include the labelled question number
Multiple choice files (checked by verify_crops.py) are skipped.
python verify_pages.py [--root E:\\BeforeExams] [--out file] [--procs N] [key ...]  ->  parts/verify_pages.json"""
import json, os, re, sys, time
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
LAB = re.compile(rb'\((Question \d+(?: \\\(continued\\\))?|Mark scheme \xb7 Question \d+(?: \\\(continued\\\))?)\) Tj.*?\n?.*?\((Paper (\d)(\d) \xb7 (Feb/March|May/June|Oct/Nov) (\d{4}) \xb7 Q(\d+))\) Tj', re.S)
CLIP = re.compile(rb'(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re W n')
SES = {'Feb/March': 'F/M', 'May/June': 'M/J', 'Oct/Nov': 'O/N'}


def check(job):
    """fast version: pdfium reads the text (all of it, including text the crop hides, like the footer code)"""
    path, codes = job
    import pikepdf, pypdfium2 as pdfium
    out = []
    try:
        pk = pikepdf.open(path); doc = pdfium.PdfDocument(path)
    except Exception as e:
        return [(path, -1, 'unreadable', str(e)[:80])]
    for i, page in enumerate(pk.pages):
        c = page.obj.Contents
        b = b''.join(x.read_bytes() for x in c) if isinstance(c, pikepdf.Array) else c.read_bytes()
        m = LAB.search(b)
        if not m: continue
        kind = m[1].decode('latin-1'); cont = 'continued' in kind; ms = kind.startswith('Mark scheme')
        comp, var, ses, year, qn = m[3].decode(), m[4].decode(), SES[m[5].decode()], m[6].decode(), m[7].decode()
        lab = m[2].decode('latin-1')
        tp = doc[i].get_textpage()
        txt = tp.get_text_range() or ''
        if not ms:
            want = [f'{cd}/{comp}{var}/{ses}/{year[2:]}' for cd in codes]
            if not any(w in txt for w in want):
                found = sorted(set(re.findall(r'\d{4}/\d\d/[FMOJN]/[MJN]/\d\d', txt)))
                if found:
                    out.append((path, i + 1, lab, ('continued ' if cont else '') + 'question page from another paper: ' + ', '.join(found)))
                    continue
                if not cont: out.append((path, i + 1, lab, 'unreadable code: question page footer cannot be read (font), checked by number only'))
            if not cont:
                cm = CLIP.search(b)
                if cm:
                    X, Y, W, H = map(float, cm.groups())
                    mv = re.search(rb'q 1 0 0 1 0 (-?[\d.]+) cm', b); dy = float(mv[1]) if mv else 0.0
                    top = Y + dy + H
                    strip = tp.get_text_bounded(left=X, bottom=max(0, top - 60), right=X + 95, top=top) or ''   # the top-left corner of what is shown
                    if not re.search(r'(^|\s)' + re.escape(qn) + r'(\s|\(|\.|$)', strip):
                        out.append((path, i + 1, lab, 'first page does not show question ' + qn + ': ' + ' '.join(strip.split())[:60]))
        else:
            body = txt.split('\n', 1)[1] if '\n' in txt else ''
            nums = set(re.findall(r'(?m)^\s*(\d{1,2})\s*\([a-z]', body))   # real row labels only: 3(a), 3(c)(ii); not marking points or marks
            if nums and qn not in nums:
                out.append((path, i + 1, lab, 'mark scheme page shows question(s) ' + ', '.join(sorted(nums, key=int)) + ' instead of ' + qn))
    pk.close(); doc.close()
    return out


def check_slow(job):
    path, codes = job
    import pdfplumber, pikepdf
    out = []
    try:
        pk = pikepdf.open(path); pl = pdfplumber.open(path)
    except Exception as e:
        return [(path, -1, 'unreadable', str(e)[:80])]
    for i, page in enumerate(pk.pages):
        c = page.obj.Contents
        b = b''.join(x.read_bytes() for x in c) if isinstance(c, pikepdf.Array) else c.read_bytes()
        m = LAB.search(b)
        if not m: continue
        kind = m[1].decode('latin-1'); cont = 'continued' in kind; ms = kind.startswith('Mark scheme')
        comp, var, ses, year, qn = m[3].decode(), m[4].decode(), SES[m[5].decode()], m[6].decode(), m[7].decode()
        lab = m[2].decode('latin-1')
        p = pl.pages[i]
        try:
            txt = p.extract_text() or ''
        except Exception:
            txt = ''
        if not ms:
            want = [f'{cd}/{comp}{var}/{ses}/{year[2:]}' for cd in codes]
            if not any(w in txt for w in want):
                found = sorted(set(re.findall(r'\d{4}/\d\d/[FMOJN]/[MJN]/\d\d', txt)))
                if found:   # a readable code from a different paper: wrong page
                    out.append((path, i + 1, lab, ('continued ' if cont else '') + 'question page from another paper: ' + ', '.join(found)))
                    continue
                if not cont: out.append((path, i + 1, lab, 'unreadable code: question page footer cannot be read (font), checked by number only'))
            if not cont:   # the question number at the left margin, inside what is shown
                cm = CLIP.search(b)
                ph = float(p.height)
                words = []
                if cm:
                    X, Y, W, H = map(float, cm.groups())
                    dy = 0.0
                    mv = re.search(rb'q 1 0 0 1 0 (-?[\d.]+) cm', b)
                    if mv: dy = float(mv[1])
                    bbox = (max(0, X), max(0, ph - (Y + dy + H)), min(float(p.width), X + W), min(ph, ph - (Y + dy)))
                    try: words = p.within_bbox(bbox).extract_words()
                    except Exception: words = []
                left = [w['text'] for w in words if w['x0'] < 90]
                if qn not in left and not any(re.match(re.escape(qn) + r'(\b|\(|\.)', w) for w in left):
                    out.append((path, i + 1, lab, 'first page does not show question ' + qn + ': ' + ' '.join(w['text'] for w in words[:10])[:90]))
        else:
            rows = re.findall(r'(?m)^\s*(\d{1,2})\s*(?:\(|\b)', txt)
            body = txt.split('\n', 1)[1] if '\n' in txt else ''
            nums = set(re.findall(r'(?m)^\s*(\d{1,2})(?=\s*\(|\s+[A-Za-z(])', body))
            if nums and qn not in nums:
                out.append((path, i + 1, lab, 'mark scheme page shows question(s) ' + ', '.join(sorted(nums, key=int)) + ' instead of ' + qn))
    pk.close(); pl.close()
    return out


def jobs(lib, root, keys):
    out = []
    for t in lib['topicals']:
        if keys and t[1] not in keys: continue
        pm = os.path.join(ROOT, 'site', 'assets', 'pages', t[0] + '.json')
        meta = json.load(open(pm, encoding='utf8')) if os.path.exists(pm) else {}
        if any('x' in y.get('p', '') for y in meta.values()): continue   # multiple choice: verify_crops.py
        codes = ['9608', '9618'] if t[1] == 'cs' else [t[2]]
        fs = [root + t[8].replace('/', os.sep)] + [root + y[1].replace('/', os.sep) for y in lib['years'].get(t[0], [])]
        out += [(f, codes) for f in fs if os.path.exists(f)]
    return out


if __name__ == '__main__':
    a = sys.argv[1:]
    root = a[a.index('--root') + 1] if '--root' in a else r'E:\BeforeExams'
    outp = a[a.index('--out') + 1] if '--out' in a else os.path.join(HERE, 'verify_pages.json')
    procs = int(a[a.index('--procs') + 1]) if '--procs' in a else max(1, (os.cpu_count() or 4) - 3)
    keys = [k for k in a if not k.startswith('--') and k not in (root, outp, str(procs))]
    lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    js = jobs(lib, root, keys)
    print(len(js), 'files', flush=True)
    t0, bad, done = time.time(), [], 0
    with Pool(procs, maxtasksperchild=40) as pool:
        for r in pool.imap_unordered(check, js, chunksize=1):
            bad += r; done += 1
            if done % 100 == 0: print(done, '/', len(js), 'files,', len(bad), 'pages flagged,', f'{time.time() - t0:.0f}s', flush=True)
    json.dump(bad, open(outp, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    from collections import Counter
    print('done:', len(js), 'files,', len(bad), 'pages flagged')
    kinds = Counter(x[3].split(':')[0] for x in bad); print(kinds.most_common(8))
