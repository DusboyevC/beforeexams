"""Apply hand-checked topic decisions to als/final/<key>.json and keep a log (parts/review_log.json) of every change.
Each decision: {key, group, q, remove: [topics], add: [topics], why}. Re-running is safe (already-applied changes are skipped).
python apply_review.py decisions_<name>.json"""
import json, os, sys, datetime
HERE = os.path.dirname(os.path.abspath(__file__)); ALS = os.path.join(os.path.dirname(HERE), 'als')


def main(path):
    decs = json.load(open(os.path.join(HERE, path), encoding='utf8'))
    logp = os.path.join(HERE, 'review_log.json')
    log = json.load(open(logp, encoding='utf8')) if os.path.exists(logp) else []
    finals, changed = {}, 0
    for d in decs:
        k = d['key']
        if k not in finals:
            finals[k] = json.load(open(os.path.join(ALS, 'final', k + '.json'), encoding='utf8'))
        g = finals[k][d['group']]
        for t in d.get('remove', []) + d.get('add', []):
            if t not in g:
                raise SystemExit(f'unknown topic {t!r} in {k} {d["group"]}')
        did = []
        for t in d.get('remove', []):
            if d['q'] in g[t]: g[t].remove(d['q']); did.append('-' + t)
        for t in d.get('add', []):
            if d['q'] not in g[t]: g[t].append(d['q']); did.append('+' + t)
        if did:
            changed += 1
            log.append(dict(d, done=did, date=datetime.date.today().isoformat()))
    for k, f in finals.items():
        json.dump(f, open(os.path.join(ALS, 'final', k + '.json'), 'w', encoding='utf8'), ensure_ascii=False)
    json.dump(log, open(logp, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(changed, 'questions changed;', len(log), 'changes in the log')


if __name__ == '__main__':
    main(sys.argv[1])
