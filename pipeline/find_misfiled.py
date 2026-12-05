"""Find multiple-choice topical questions that are probably in the wrong chapter.
Cambridge Paper 1 / Paper 1-2 questions follow the syllabus order, so each chapter's questions sit in a typical band of
question numbers (scaled to the paper's length). A question far outside its own chapter's band, that sits inside another
chapter's band, is flagged. Writes pipeline/misfiled.json.   python find_misfiled.py"""
import json, os, re, statistics
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
SRC = re.compile(r'^(\d{4})/(\d{2})/(M/J|O/N|F/M)/(\d{2}) Q(\d+)$')
LEN = {'9702': 40, '9701': 40, '9700': 40, '0625': 40, '0620': 40, '0610': 40}
base = lambda name: re.sub(r'\s*\(\d{4}(?:[–-]\d{4})?\)$', '', name)

items = defaultdict(list)   # subject -> [(chapter, pos, src, tid, year, n)]
for t in lib['topicals']:
    tid, subj, code, comp, chap, name = t[:6]
    if subj not in ('physics', 'chemistry', 'biology', 'ig-physics', 'ig-chemistry', 'ig-biology'): continue
    f = os.path.join(ROOT, 'site', 'assets', 'pages', tid + '.json')
    if not os.path.exists(f): continue
    for year, y in json.load(open(f, encoding='utf8')).items():
        if 'x' not in y.get('p', ''): continue
        for n, src, letter in y.get('a', []):
            m = SRC.match(src)
            if m: items[subj].append((base(name), int(m[5]) / LEN.get(m[1], 40), src, tid, year, n))

flagged = []
for subj, rows in items.items():
    band = {}
    for ch in {r[0] for r in rows}:
        ps = sorted(r[1] for r in rows if r[0] == ch)
        if len(ps) < 8: continue
        q1, q3 = ps[len(ps) // 10], ps[(len(ps) * 9) // 10]   # the middle 80% of the chapter's positions
        band[ch] = (q1, q3, statistics.median(ps))
    for ch, pos, src, tid, year, n in rows:
        if ch not in band: continue
        lo, hi, med = band[ch]
        margin = 0.08   # about 3 question numbers
        if lo - margin <= pos <= hi + margin: continue
        fits = [c for c, (a, b, m_) in band.items() if c != ch and a <= pos <= b]
        if not fits: continue
        flagged.append({'subject': subj, 'chapter': ch, 'src': src, 'topical': tid, 'year': year, 'n': n, 'fits': fits, 'distance': round(min(abs(pos - lo), abs(pos - hi)), 3)})
flagged.sort(key=lambda f: -f['distance'])
json.dump(flagged, open(os.path.join(ROOT, 'pipeline', 'misfiled.json'), 'w'), indent=1)
by = defaultdict(int)
for f in flagged: by[(f['subject'], f['chapter'])] += 1
print(len(flagged), 'questions outside their chapter\'s usual range (of', sum(len(v) for v in items.values()), 'checked)')
for k, v in sorted(by.items(), key=lambda kv: -kv[1])[:25]: print(f'  {v:3d}  {k[0]}: {k[1]}')
print('furthest out:'); [print('   ', f['src'], 'in', f['chapter'], '-> fits', f['fits'][:2]) for f in flagged[:15]]
