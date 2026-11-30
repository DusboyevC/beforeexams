"""Which topic does each PART of a structured question belong to?
Trains on the single-topic multiple-choice questions (Paper 1x) of the same subject, then scores each part (a), (b), ...
of every structured question. Writes parts/<key>.json = { label: { "stem": text, "parts": [[letter, text, {topic: prob}]] } }.
python classify_parts.py chemistry"""
import json, os, re, sys
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

HERE = os.path.dirname(os.path.abspath(__file__)); ALS = os.path.join(os.path.dirname(HERE), 'als')
CODE = {'chemistry': ['9701'], 'biology': ['9700'], 'physics': ['9702'], 'maths': ['9709'], 'cs': ['9618', '9608'], 'ig-physics': ['0625'], 'ig-chemistry': ['0620'], 'ig-biology': ['0610'], 'ig-maths': ['0580'], 'ig-cs': ['0478']}
SES = {'M/J': 's', 'O/N': 'w', 'F/M': 'm'}
SRC = re.compile(r'(\d{4})/(\d)(\d)/(\w/\w)/(\d\d) Q(\d+)')
PART = re.compile(r'(?:^|\s)\(([a-h])\)\s')
# multiple choice components (no parts to mark): A Level sciences Paper 1, IGCSE sciences Papers 1 and 2; none for maths and CS
MCQ = {'chemistry': '1', 'biology': '1', 'physics': '1', 'ig-physics': '12', 'ig-chemistry': '12', 'ig-biology': '12'}
LABEL_NOISE = re.compile(r'(Mark scheme · )?Question \d+( \(continued\))?( Paper \d\d · [A-Za-z/]+ \d{4} · Q\d+( · see [^A-Z]*)?)?')


def clean(t):
    t = re.sub(r'\(cid:\d+\)', ' ', t); t = re.sub(r'\.{3,}|…', ' ', t)
    t = re.sub(r'Important values, constants and standards.*', ' ', t, flags=re.S)
    return re.sub(r'\s+', ' ', t).strip()


def split_parts(t):
    """stem, [(letter, text)] in order a, b, c... (only accepts letters that run in sequence, so '(g)' state symbols are ignored)"""
    out, want, pos = [], 'a', []
    for m in PART.finditer(t):
        if m.group(1) == want: pos.append((m.start(), want)); want = chr(ord(want) + 1)
    if not pos: return t, []
    stem = t[:pos[0][0]]
    for k, (s, l) in enumerate(pos):
        e = pos[k + 1][0] if k + 1 < len(pos) else len(t)
        part = t[s:e]
        if k + 1 == len(pos):   # the last part ends at the total or where the next question starts (text can spill on)
            m = re.search(r'\[Total: ?\d+\]|\[\d+\]\s+(?:Additional Page|\d{1,2}\s+[A-Z(])', part)
            if m: part = part[:m.end() if m.group(0).startswith('[Total') else m.start() + m.group(0).index(']') + 1]
        out.append((l, part))
    return stem, out


def main(key):
    final = json.load(open(os.path.join(ALS, 'final', key + '.json'), encoding='utf8'))
    texts = {}
    for c in CODE[key]:
        f = os.path.join(ALS, c + '_text.json')
        if os.path.exists(f): texts.update(json.load(open(f, encoding='utf8')))
    alt = os.path.join(HERE, f'texts_{key}.json')   # IGCSE: text read back from the built PDFs (originals lost)
    alt = json.load(open(alt, encoding='utf8')) if os.path.exists(alt) else {}
    def txt(q):
        if q in alt: return clean(LABEL_NOISE.sub(' ', alt[q]))
        c, comp, var, s, yy, n = SRC.search(q).groups()
        return clean(texts.get(f'{c}_{SES[s]}{yy}_qp_{comp}{var}', {}).get(n, ''))
    # training data: questions that sit in exactly one topic of a multiple-choice group
    X, y = [], []
    for g, tps in final.items():
        seen = {}
        for tp, qs in tps.items():
            for q in qs: seen.setdefault(q, set()).add(tp)
        for q, s in seen.items():
            if len(s) == 1:   # one topic only: multiple choice, or a structured question that stays in one topic
                t = txt(q)
                if len(t) > 60: X.append(t); y.append(next(iter(s)))
    vec = TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True, stop_words='english')
    clf = LogisticRegression(max_iter=3000, C=4)
    clf.fit(vec.fit_transform(X), y)
    print(key, 'trained on', len(X), 'questions,', len(set(y)), 'topics')
    out = {}
    for g, tps in final.items():
        for tp, qs in tps.items():
            for q in qs:
                if SRC.search(q).group(2) in MCQ.get(key, '') or q in out: continue
                stem, parts = split_parts(txt(q))
                if not parts: continue
                rows = []
                for l, t in parts:
                    p = clf.predict_proba(vec.transform([stem[-300:] + ' ' + t]))[0]
                    top = sorted(zip(clf.classes_, p), key=lambda z: -z[1])[:4]
                    rows.append([l, t[:600], {k: round(float(v), 3) for k, v in top}])
                out[q] = {'stem': stem[:400], 'parts': rows}
    json.dump(out, open(os.path.join(HERE, key + '.json'), 'w', encoding='utf8'), ensure_ascii=False)
    print('scored', len(out), 'structured questions')


if __name__ == '__main__':
    for k in sys.argv[1:]: main(k)
