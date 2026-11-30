"""Find where questions that a topic's list has, but its built PDF lacks, already sit in other topicals of the group.
python find_missing.py <subject key> <group e.g. 'Paper 2'> <topic>  ->  parts/insert_<topic>.json"""
import json, os, re, sys, glob
import pikepdf
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
SES = {'M/J': 'May/June', 'O/N': 'Oct/Nov', 'F/M': 'Feb/March'}
LAB = re.compile(rb'Td \((Paper \d\d \xb7 [A-Za-z/]+ \d{4} \xb7 Q\d+)')


def stream(pg):
    c = pg.obj.get('/Contents')
    return b''.join(s.read_bytes() for s in c) if isinstance(c, pikepdf.Array) else (c.read_bytes() if c is not None else b'')


def sub(q):
    m = re.match(r'\d{4}/(\d\d)/(\w/\w)/(\d\d) Q(\d+)', q)
    return f'Paper {m[1]} \xb7 {SES[m[2]]} 20{m[3]} \xb7 Q{m[4]}'.encode('cp1252')


def labels(path):
    out = {}
    with pikepdf.open(path) as pdf:
        for i, pg in enumerate(pdf.pages):
            m = LAB.search(stream(pg))
            if m: out.setdefault(m[1], []).append(i)
    return out


def main(key, group, topic):
    lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    sys.path.insert(0, os.path.dirname(HERE)); import trends
    mine = [t for t in lib['topicals'] if t[1] == key and trends.group_of(t) == group and trends.topic_of(t) == topic]
    others = [t for t in lib['topicals'] if t[1] == key and trends.group_of(t) == group and trends.topic_of(t) != topic]
    final = json.load(open(os.path.join(os.path.dirname(HERE), 'als', 'final', key + '.json'), encoding='utf8'))
    want = final[group][topic]
    have = set()
    for t in mine:
        have |= set(labels(HOST + t[8].replace('/', os.sep)))
    yearfiles = [HOST + y[1].replace('/', os.sep) for t in others for y in lib.get('years', {}).get(t[0], [])]
    idx = {}
    for p in yearfiles:
        if os.path.exists(p):
            for s, pages in labels(p).items():
                idx.setdefault(s, (p, pages))
    out, missing = {}, []
    for q in want:
        s = sub(q)
        if s in have: continue
        if s in idx: out[q] = {'src': idx[s][0], 'pages': idx[s][1]}
        else: missing.append(q)
    print('topic', topic, '| in list', len(want), '| already in PDF', len(want) - len(out) - len(missing), '| to insert', len(out), '| nowhere to copy from', missing)
    for q, v in out.items(): print(' ', q, '<-', os.path.basename(v['src']), 'pages', [i + 1 for i in v['pages']])
    json.dump({'key': key, 'topic': topic, 'topicals': [t[0] for t in mine], 'insert': out},
              open(os.path.join(HERE, 'insert_' + re.sub(r'\W+', '_', topic) + '.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main(*sys.argv[1:4])
