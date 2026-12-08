"""Why the answer is right, for practice: a written explanation (pipeline/explain/written_<key>.json) and the Cambridge
examiner's comment (er_comments/<key>.json, from er_split.py). Writes site/assets/explain/<key>.json as
{question label: [written explanation or "", examiner comment or ""]}.
Only multiple choice papers (A Level paper 1x, IGCSE papers 1x and 2x). python build_explain.py"""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'site', 'assets', 'explain')
KEYS = ['physics', 'chemistry', 'biology', 'ig-physics', 'ig-chemistry', 'ig-biology']


def clean(t):
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.sub(r'\s+([,.;:)])', r'\1', t)
    return t


def main():
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for k in KEYS:
        src = os.path.join(HERE, 'er_comments', k + '.json')
        if not os.path.exists(src): continue
        d = json.load(open(src, encoding='utf8'))
        out = {}
        for items in d.values():
            for label, comment in items:
                paper = label.split('/')[1]
                mcq = paper.startswith('1') or (k.startswith('ig-') and paper[0] in '12')
                c = clean(comment)
                if mcq and len(c) > 25: out[label] = c
        wp = os.path.join(HERE, 'explain', 'written_' + k + '.json')
        written = json.load(open(wp, encoding='utf8')) if os.path.exists(wp) else {}
        both = {q: [clean(written.get(q, '')), out.get(q, '')] for q in sorted(set(out) | set(written))}
        json.dump(both, open(os.path.join(OUT, k + '.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        total += len(both)
        print(k, len(both), 'questions,', len(written), 'written,', len(out), 'examiner,', round(os.path.getsize(os.path.join(OUT, k + '.json')) / 1024), 'KB')
    print('total', total)
    progress()


def progress():
    """site/assets/progress.json: how many multiple choice questions have a written explanation and a difficulty level, for the About page."""
    import glob, datetime
    srcs = set()
    for f in glob.glob(os.path.join(HERE, 'explain', 'questions_*.jsonl')):
        for line in open(f, encoding='utf8'):
            if line.strip(): srcs.add(json.loads(line)['src'])
    written, levels = set(), {}
    for f in glob.glob(os.path.join(HERE, 'explain', 'written_*.json')):
        written |= {q for q, v in json.load(open(f, encoding='utf8')).items() if v.strip()}
    for f in glob.glob(os.path.join(ROOT, 'site', 'assets', 'diff', '*.json')):
        levels.update(json.load(open(f, encoding='utf8')))
    lv = [levels[q] for q in srcs if q in levels]
    out = {'mcq': len(srcs), 'explained': len(srcs & written), 'rated': len(lv), 'easy': lv.count('e'), 'medium': lv.count('m'), 'hard': lv.count('h'),
           'updated': datetime.date.today().isoformat()}
    json.dump(out, open(os.path.join(ROOT, 'site', 'assets', 'progress.json'), 'w', encoding='utf8'), separators=(',', ':'))
    print('progress', out)


if __name__ == '__main__':
    main()
