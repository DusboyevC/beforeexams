"""Put the hand-checked topic changes (review_log.json) into the PDFs, in a staging folder first.
Multiple choice groups (Paper 1) are rebuilt with mcqbuild; structured groups get their added questions with insert.
Then every touched topic's question list is compared with the live one: the difference must be exactly the logged changes.
python run_fixes.py <stage dir> [key ...]"""
import json, os, re, sys, glob
HERE = os.path.dirname(os.path.abspath(__file__)); PIPE = os.path.dirname(HERE); ROOT = os.path.dirname(PIPE)
sys.path.insert(0, HERE); sys.path.insert(0, PIPE)
import mcqbuild, insert, find_missing, trends


def jump_labels(assets, tid, years):
    out = set()
    for y in years:
        f = os.path.join(assets, 'jump', f'{tid}-{y}.json')
        if not os.path.exists(f):   # a file the fixes didn't rebuild: the live one stands
            f = os.path.join(ROOT, 'site', 'assets', 'jump', f'{tid}-{y}.json')
        if os.path.exists(f): out |= {r[1] for r in json.load(open(f))}
    return out


def is_mcq(key, group):
    if key in ('maths', 'cs', 'ig-maths', 'ig-cs'):   # these subjects have no multiple choice papers
        return False
    lib = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    for t in lib['topicals']:
        if t[1] == key and trends.group_of(t) == group:
            f = os.path.join(ROOT, 'site', 'assets', 'pages', t[0] + '.json')
            if os.path.exists(f):
                return any('x' in v.get('p', '') for v in json.load(open(f)).values())
    return False


def main(stage, keys):
    log = json.load(open(os.path.join(HERE, 'review_log.json'), encoding='utf8'))
    touched = {}
    for d in log:
        if keys and d['key'] not in keys: continue
        for x in d['done']:
            touched.setdefault((d['key'], d['group'], x[1:]), []).append((x[0], d['q']))
    for k, ch in touched.items():   # a question removed and later put back nets out: keep only its last change
        last = {q: s for s, q in ch}
        touched[k] = [(s, q) for q, s in last.items()]
    for (key, group, topic), ch in sorted(touched.items()):
        if is_mcq(key, group):
            mcqbuild.main(key, group, topic, stage)
        else:
            find_missing.main(key, group, topic)
            spec = os.path.join(HERE, 'insert_' + re.sub(r'\W+', '_', topic) + '.json')
            sp = json.load(open(spec, encoding='utf8'))
            sp['remove'] = [q for s2, q in ch if s2 == '-']
            json.dump(sp, open(spec, 'w', encoding='utf8'), ensure_ascii=False)
            if sp['insert'] or sp['remove']:
                insert.main(spec, stage)
    # verify
    live = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    new = json.load(open(os.path.join(stage, 'assets', 'library.json'), encoding='utf8'))
    bad = 0
    for (key, group, topic), ch in sorted(touched.items()):
        code = mcqbuild.P.CODE[key]
        ents = [t for t in live['topicals'] if t[1] == key and trends.group_of(t) == group and trends.topic_of(t) == topic]
        before = set().union(*[jump_labels(os.path.join(ROOT, 'site', 'assets'), t[0], [y[0] for y in live['years'].get(t[0], [])]) for t in ents])
        after = set().union(*[jump_labels(os.path.join(stage, 'assets'), t[0], [y[0] for y in new['years'].get(t[0], [])]) for t in ents])
        want_add = {q for s, q in ch if s == '+'} - before; want_rm = {q for s, q in ch if s == '-'} & before
        ok = (after - before) == want_add and (before - after) == want_rm
        bad += not ok
        print('OK ' if ok else 'BAD', key, group, topic, '| +', len(after - before), '-', len(before - after), '' if ok else f'| expected +{sorted(want_add)} -{sorted(want_rm)}, got +{sorted(after - before)} -{sorted(before - after)}')
    print('topics', len(touched), 'problems', bad)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])
