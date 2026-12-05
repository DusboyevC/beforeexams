"""Check every multiple-choice topical answer letter against the official Cambridge mark scheme of its paper.
Reads site/assets/pages/<topical>.json (answers stored as [n, 'code/variant/session/yy Qk', letter]) and the original
mark scheme PDFs in E:\\BeforeExams. Writes pipeline/answer_check.json and prints a summary.   python verify_mcq_answers.py"""
import glob, json, os, re, sys
import pdfplumber

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAPERS = r'E:\BeforeExams'
SESS = {'M/J': 's', 'O/N': 'w', 'F/M': 'm'}
lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
FOLDER = {s['code']: None for s in lib['subjects']}
for d in os.listdir(PAPERS):
    m = re.search(r'(\d{4})$', d)
    if m: FOLDER[m[1]] = os.path.join(PAPERS, d)

_ms = {}


def ms_answers(code, var, sess, yy):
    key = (code, var, sess, yy)
    if key in _ms: return _ms[key]
    name = f'{code}_{SESS[sess]}{yy}_ms_{var}.pdf'
    hits = glob.glob(os.path.join(FOLDER.get(code) or '', '20' + yy, '*', name))
    out = None
    if hits:
        try:
            with pdfplumber.open(hits[0]) as p:
                txt = '\n'.join((pg.extract_text() or '') for pg in p.pages)
            out = {}
            for m in re.finditer(r'(?m)^\s*(\d{1,2})\s+([A-D])\s+1\b', txt):   # "Question Answer Marks" rows: 12 C 1
                out.setdefault(int(m[1]), m[2])
            for m in re.finditer(r'(?m)^\s*(\d{1,2})\s+([A-D])\s+(\d{1,2})\s+([A-D])\s*$', txt):   # 2015-16: two columns, "1 B 21 B"
                out.setdefault(int(m[1]), m[2]); out.setdefault(int(m[3]), m[4])
            if len(out) < 20:   # some layouts drop the marks column
                for m in re.finditer(r'(?m)^\s*(\d{1,2})\s+([A-D])\s*$', txt): out.setdefault(int(m[1]), m[2])
        except Exception as e:
            out = None
    _ms[key] = out
    return out


SRC = re.compile(r'^(\d{4})/(\d{2})/(M/J|O/N|F/M)/(\d{2}) Q(\d+)$')
mcq_ids = [t[0] for t in lib['topicals'] if t[1] in ('physics', 'chemistry', 'biology', 'ig-physics', 'ig-chemistry', 'ig-biology')]
rows, wrong, nomss, total = [], [], set(), 0
for tid in mcq_ids:
    f = os.path.join(ROOT, 'site', 'assets', 'pages', tid + '.json')
    if not os.path.exists(f): continue
    meta = json.load(open(f, encoding='utf8'))
    for year, y in meta.items():
        if 'x' not in y.get('p', ''): continue   # not a multiple-choice year file
        for n, src, letter in y.get('a', []):
            m = SRC.match(src)
            if not m or letter not in 'ABCD': continue
            total += 1
            ans = ms_answers(m[1], m[2], m[3], m[4])
            if not ans: nomss.add(src.split(' Q')[0]); continue
            true = ans.get(int(m[5]))
            if true and true != letter:
                wrong.append({'topical': tid, 'year': year, 'n': n, 'src': src, 'stored': letter, 'official': true})
by = {}
for w in wrong: by[w['topical']] = by.get(w['topical'], 0) + 1
json.dump({'checked': total, 'wrong': wrong, 'no_mark_scheme': sorted(nomss)}, open(os.path.join(ROOT, 'pipeline', 'answer_check.json'), 'w'), indent=1)
names = {t[0]: f'{t[1]} {t[5]}' for t in lib['topicals']}
print('checked', total, 'answers; wrong', len(wrong), '; papers without a readable mark scheme', len(nomss))
for k, v in sorted(by.items(), key=lambda kv: -kv[1])[:30]: print(f'  {v:4d}  {names.get(k, k)}')
