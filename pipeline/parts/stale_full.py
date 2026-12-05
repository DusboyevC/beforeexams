"""Compare every topical's whole-topic PDF with its year PDFs. For each question label (e.g. 'Paper 11 · Oct/Nov 2024 · Q25')
both files should crop the same original page in the same place. A difference means the whole-topic file is out of date
(the year files are the ones the site shows and the ones the crop checks repaired).
python stale_full.py  ->  parts/stale_full.json and a summary per subject"""
import hashlib, json, os, re, sys
import pikepdf
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); HOST = r'E:\BeforeExams'
lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
LABEL = re.compile(rb'\((Paper \d+ \xb7 [^)]*? \xb7 Q\d+)\) Tj')
PLACE = re.compile(rb'(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re W n .*?cm /(\w+) Do Q')
_digest = {}


def xdigest(x):
    k = x.objgen
    if k not in _digest:
        _digest[k] = hashlib.md5(x.read_bytes()).hexdigest()[:12]   # the original page's drawing, copied in
    return _digest[k]


def crops(path):
    """{label: [(page digest, clip y, clip h), ...]} in the order they appear"""
    out = {}
    _digest.clear()   # object numbers only mean something inside one file
    try:
        pdf = pikepdf.open(path)
    except Exception as e:
        return None
    for p in pdf.pages:
        res = p.obj.get('/Resources', {}); xo = res.get('/XObject', {}) if res else {}
        cont = p.obj.Contents
        b = b''.join(c.read_bytes() for c in cont) if isinstance(cont, pikepdf.Array) else cont.read_bytes()
        cur = None
        for line in b.split(b'\n'):
            m = LABEL.search(line)
            if m and b'Mark scheme' not in line: cur = m[1].decode('latin-1'); out.setdefault(cur, []); continue
            m = PLACE.search(line)
            if m and cur and ('/' + m[5].decode()) in xo:
                out[cur].append((xdigest(xo['/' + m[5].decode()]), round(float(m[2]) - float(m[4]) * 0, 1), round(float(m[4]), 1)))
    pdf.close()
    return out


def run():
    report, per = [], {}
    todo = [t for t in lib['topicals'] if lib['years'].get(t[0])]
    for k, t in enumerate(todo):
        full = HOST + t[8].replace('/', os.sep)
        if not os.path.exists(full): continue
        fc = crops(full)
        if fc is None: report.append({'topical': t[0], 'name': t[5], 'subject': t[1], 'problem': 'whole file unreadable'}); continue
        yc = {}
        for y in lib['years'][t[0]]:
            c = crops(HOST + y[1].replace('/', os.sep)) or {}
            yc.update(c)
        bad = [lab for lab in yc if lab in fc and [d for d, *_ in fc[lab]] != [d for d, *_ in yc[lab]]]
        missing = [lab for lab in yc if lab not in fc]
        if bad or missing:
            report.append({'topical': t[0], 'name': t[5], 'subject': t[1], 'questions': len(yc), 'different': len(bad), 'missing_from_whole': len(missing), 'examples': (bad + missing)[:5]})
        s = per.setdefault(t[1], [0, 0, 0]); s[0] += 1; s[1] += 1 if (bad or missing) else 0; s[2] += len(bad) + len(missing)
        _digest.clear()
        if k % 40 == 0: print(k, '/', len(todo), flush=True)
    json.dump(report, open(os.path.join(HERE, 'stale_full.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print('subject: topicals checked, whole files out of date, questions affected')
    for s, v in sorted(per.items()): print(f'  {s:14s} {v[0]:4d} {v[1]:4d} {v[2]:6d}')


if __name__ == '__main__':
    run()
