"""Download sizes for "Save a subject for offline": bytes per subject, paper and year, for past papers (question paper +
mark scheme) and topical year files, read from the files in E:\\BeforeExams.  python build_sizes.py  ->  site/assets/sizes.json
{ "p": {key: {component: {year: bytes}}}, "t": {key: {group: {year: bytes}}}, "g": {key: {group: [name, [components]]}} }"""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams')
LIB = os.path.join(ROOT, 'site', 'assets', 'library.json')


def size(p):
    f = HOST + p.replace('/', os.sep)
    return os.path.getsize(f) if os.path.exists(f) else 0


def main():
    lib = json.load(open(LIB, encoding='utf8'))
    out = {'p': {}, 't': {}, 'g': {}, 'n': {}}
    for r in lib['papers']:
        key, year, comp = r[1], str(r[3]), str(r[5])
        b = size(r[7]) + (size(r[8]) if r[8] else 0)
        d = out['p'].setdefault(key, {}).setdefault(comp, {})
        d[year] = d.get(year, 0) + b
    for t in lib['topicals']:
        key, grp = t[1], str(t[3])
        parts = t[8].strip('/').split('/')
        name = parts[2] if len(parts) > 3 else 'Paper %s' % t[3]
        comps = [int(x) for x in re.findall(r'\d', re.search(r'\(([^)]*)\)', name).group(1))] if '(' in name else [int(t[3])]
        out['g'].setdefault(key, {})[grp] = [name, comps]
        for y in lib['years'].get(t[0], []):
            d = out['t'].setdefault(key, {}).setdefault(grp, {})
            d[str(y[0])] = d.get(str(y[0]), 0) + size(y[1])
    for n in lib.get('notes', []):   # revision notes live on the site itself
        f = os.path.join(ROOT, 'site', n[3].lstrip('/').replace('/', os.sep))
        if os.path.exists(f): out['n'][n[0]] = out['n'].get(n[0], 0) + os.path.getsize(f)
    json.dump(out, open(os.path.join(ROOT, 'site', 'assets', 'sizes.json'), 'w', encoding='utf8'), separators=(',', ':'))
    tot = sum(v for k in out['p'].values() for c in k.values() for v in c.values()) + sum(v for k in out['t'].values() for c in k.values() for v in c.values())
    print('sizes.json written, total %.1f GB' % (tot / 1e9))
    for key, g in out['g'].items(): print(key, g)


if __name__ == '__main__':
    main()
