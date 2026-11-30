"""Examiner report comments, attached to topics.  python er_split.py <code> <subject key>
Reads er/<code>_<series><yy>_er.pdf, splits each paper's "Comments on specific questions" into one comment per
question, finds that question's topic(s) in site/assets/qmap/<key>.json and writes er_comments/<key>.json as
{topical id: [[source, comment], ...]}. The comments are the raw input for writing tips; they are not published."""
import collections, json, os, re, sys
import pypdfium2

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LIB = os.path.join(ROOT, 'site', 'assets', 'library.json')
SESS = {'m': 'F/M', 's': 'M/J', 'w': 'O/N'}


def text_of(path):
    d = pypdfium2.PdfDocument(path)
    try:
        pages = [d[i].get_textpage().get_text_range() or '' for i in range(len(d))]
    finally:
        d.close()
    out = []
    for p in pages:   # drop the running header/footer on each page
        p = re.sub(r'Cambridge International General Certificate of Secondary Education.*?Principal Examiner Report for Teachers\s*', '', p, flags=re.S)
        p = re.sub(r'Cambridge International Advanced (?:Subsidiary )?(?:and Advanced )?Level.*?Principal Examiner Report for Teachers\s*', '', p, flags=re.S)
        p = re.sub(r'©\s*20\d\d\s*', '', p)
        out.append(p)
    return '\n'.join(out)


def split(text, code):
    """{(component, question): comment text}"""
    found = {}
    parts = re.split(r'\n\s*Paper ' + code + r'/(\d{2})\s*\n', '\n' + text)
    for comp, body in zip(parts[1::2], parts[2::2]):
        i = body.find('Comments on specific questions')
        if i < 0:
            continue
        spec = body[i + len('Comments on specific questions'):]
        chunks = re.split(r'\n\s*Question\s+(\d{1,2})\s*\n', '\n' + spec)
        for q, c in zip(chunks[1::2], chunks[2::2]):
            c = re.sub(r'\s+', ' ', c).strip()
            if len(c) > 40:
                found[(comp, int(q))] = (found.get((comp, int(q)), '') + ' ' + c).strip()
    return found


def main(code, key):
    lib = json.load(open(LIB, encoding='utf8'))
    qmap = json.load(open(os.path.join(ROOT, 'site', 'assets', 'qmap', key + '.json'), encoding='utf8'))
    papers = {(p[2], f'{p[5]}{p[6]}', p[4], p[3] % 100): p[0] for p in lib['papers']}
    by_topic, stats = collections.defaultdict(list), collections.Counter()
    for f in sorted(os.listdir(os.path.join(HERE, 'er'))):
        m = re.match(code + r'_([msw])(\d\d)_er\.pdf$', f)
        if not m:
            continue
        sess, yy = m[1], int(m[2])
        try:
            comments = split(text_of(os.path.join(HERE, 'er', f)), code)
        except Exception as e:
            print('unreadable', f, e)
            continue
        stats['comments'] += len(comments)
        for (comp, q), c in comments.items():
            pid = papers.get((code, comp, sess, yy))
            row = next((r for r in qmap.get(pid, []) if r[0] == q), None) if pid else None
            if not row:
                stats['no topic'] += 1
                continue
            src = f'{code}/{comp}/{SESS[sess]}/{yy:02d} Q{q}'
            for tid in row[2]:
                by_topic[tid].append([src, c])
            stats['linked'] += 1
    os.makedirs(os.path.join(HERE, 'er_comments'), exist_ok=True)
    json.dump(by_topic, open(os.path.join(HERE, 'er_comments', key + '.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=0)
    print(dict(stats), len(by_topic), 'topics')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
