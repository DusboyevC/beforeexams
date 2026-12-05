"""Helpers for writing multiple choice explanations in batches.
python tools.py batches          make batches/bNNNN.json (60 questions each, newest year first, skipping written ones)
python tools.py render bNNNN Q.. render question pictures for a batch into pics/bNNNN/ (all, or only the labels given)
python tools.py check bNNNN      check out/bNNNN.json: every question explained, no contradiction of the official letter
python tools.py merge            merge every checked out/*.json into written_<key>.json, then run build_explain.py
python tools.py status           how many batches exist, are done, checked"""
import glob, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
CODE = {'9702': 'physics', '9701': 'chemistry', '9700': 'biology', '0625': 'ig-physics', '0620': 'ig-chemistry', '0610': 'ig-biology'}
B, O, P = os.path.join(HERE, 'batches'), os.path.join(HERE, 'out'), os.path.join(HERE, 'pics')


def written():
    w = {}
    for f in glob.glob(os.path.join(HERE, 'written_*.json')): w.update(json.load(open(f, encoding='utf8')))
    for f in glob.glob(os.path.join(O, 'b????.json')):
        try: w.update(json.load(open(f, encoding='utf8')))
        except Exception: pass
    return w


def batches():
    os.makedirs(B, exist_ok=True)
    done = written(); have = {q['src'] for f in glob.glob(os.path.join(B, '*.json')) for q in json.load(open(f, encoding='utf8'))}
    rows = []
    for f in glob.glob(os.path.join(HERE, 'questions_*.jsonl')):
        for l in open(f, encoding='utf8'):
            r = json.loads(l)
            if 'error' in r or r['src'] in done or r['src'] in have: continue
            r['subject'] = CODE[r['src'][:4]]
            r['text'] = re.sub(r'^Question \d+ Paper [^\n]*\n', '', r['text'])
            rows.append(r)
    year = lambda r: 2000 + int(r['src'].split('/')[4][:2])
    rows.sort(key=lambda r: (-year(r), r['subject'], r['src']))
    n0 = len(glob.glob(os.path.join(B, '*.json')))
    for i in range(0, len(rows), 60):
        n0 += 1
        json.dump(rows[i:i + 60], open(os.path.join(B, 'b%04d.json' % n0), 'w', encoding='utf8'), ensure_ascii=False, indent=0)
    print(len(rows), 'questions in', (len(rows) + 59) // 60, 'new batches; total batches', n0)


def render(bid, labels):
    import pypdfium2 as pdfium
    rows = json.load(open(os.path.join(B, bid + '.json'), encoding='utf8'))
    out = os.path.join(P, bid); os.makedirs(out, exist_ok=True)
    for r in rows:
        if labels and r['src'] not in labels: continue
        d = pdfium.PdfDocument(HOST + r['file'].replace('/', os.sep)); pg = d[r['page'] - 1]; h = pg.get_height(); sc = 1.4
        im = pg.render(scale=sc).to_pil()
        im = im.crop((0, int((h - r['top']) * sc), im.width, int((h - r['bottom']) * sc)))
        fn = os.path.join(out, re.sub(r'[^\w]+', '_', r['src']) + '.png'); im.save(fn); d.close()
        print(fn)


def check(bid, quiet=False):
    rows = json.load(open(os.path.join(B, bid + '.json'), encoding='utf8'))
    fp = os.path.join(O, bid + '.json')
    if not os.path.exists(fp): return print(bid, 'no output yet') or False
    out = json.load(open(fp, encoding='utf8')); bad = []
    for r in rows:
        t = (out.get(r['src']) or '').strip()
        if len(t) < 30: bad.append((r['src'], 'missing or too short')); continue
        m = re.findall(r'\b(?:answer|correct (?:answer|option|choice)) is ([A-D])\b', t)
        if any(x != r['ans'] for x in m): bad.append((r['src'], 'says %s, official %s' % ('/'.join(m), r['ans'])))
        elif int(bid[1:]) >= 14 and not m: bad.append((r['src'], 'must end with "so the answer is %s."' % r['ans']))   # rule from batch 14 on
    seen = set(os.listdir(os.path.join(P, bid))) if os.path.isdir(os.path.join(P, bid)) else set()
    unseen = [r['src'] for r in rows if r.get('diagram') and re.sub(r'[^\w]+', '_', r['src']) + '.png' not in seen]
    if unseen: bad.append(('diagram questions not looked at (render them, check each explanation against its picture)', unseen))
    extra = set(out) - {r['src'] for r in rows}
    if extra: bad.append(('extra keys', len(extra)))
    if not quiet:
        print(bid, len(rows), 'questions,', len(bad), 'problems')
        for b in bad[:20]: print('  ', b)
    return not bad


def merge():
    per = {}
    for f in sorted(g for g in glob.glob(os.path.join(O, '*.json')) if not g.endswith('.flags.json')):
        bid = os.path.basename(f)[:-5]
        if not check(bid, quiet=True): print('skipping', bid, '(problems)'); continue
        for k, v in json.load(open(f, encoding='utf8')).items(): per.setdefault(CODE[k[:4]], {})[k] = v
    for key, d in per.items():
        fp = os.path.join(HERE, 'written_' + key + '.json')
        cur = json.load(open(fp, encoding='utf8')) if os.path.exists(fp) else {}
        cur.update(d); json.dump(cur, open(fp, 'w', encoding='utf8'), ensure_ascii=False, indent=0)
        print(key, len(cur), 'written')
    import subprocess; subprocess.run([sys.executable, os.path.join(PIPE, 'build_explain.py')])


def status():
    bs = sorted(glob.glob(os.path.join(B, '*.json'))); done = [b for b in bs if os.path.exists(os.path.join(O, os.path.basename(b)))]
    print(len(bs), 'batches,', len(done), 'with output')


if __name__ == '__main__':
    a = sys.argv[1:]
    {'batches': lambda: batches(), 'render': lambda: render(a[1], set(a[2:])), 'check': lambda: check(a[1]), 'merge': merge, 'status': status}[a[0]]()
