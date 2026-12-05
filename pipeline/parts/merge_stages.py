"""Combine per-subject staging folders (rebuild_mcq.py run once per subject) into one staging folder for install_stage.py.
PDFs and assets/jump, assets/pages are copied across; library.json is the live one with each subject's topicals and year
lists taken from that subject's stage.   python merge_stages.py <out dir> <stage dir> ...   (one stage per subject)"""
import json, os, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))


def main(out, stages):
    live = json.load(open(os.path.join(ROOT, 'site', 'assets', 'library.json'), encoding='utf8'))
    lib = json.loads(json.dumps(live))
    for st in stages:
        sl = json.load(open(os.path.join(st, 'assets', 'library.json'), encoding='utf8'))
        rebuilt = {f.split('.')[0].split('-')[0] for f in os.listdir(os.path.join(st, 'assets', 'pages'))}
        S = {t[0]: t for t in sl['topicals']}
        for i, t in enumerate(lib['topicals']):
            if t[0] in rebuilt:
                lib['topicals'][i] = S[t[0]]
                lib['years'][t[0]] = sl['years'].get(t[0], [])
        n = 0
        for d, _, fs in os.walk(st):
            for f in fs:
                src = os.path.join(d, f); rel = os.path.relpath(src, st)
                if rel == os.path.join('assets', 'library.json'): continue
                dst = os.path.join(out, rel); os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy2(src, dst); n += 1
        print(st, len(rebuilt), 'topicals,', n, 'files')
    os.makedirs(os.path.join(out, 'assets'), exist_ok=True)
    json.dump(lib, open(os.path.join(out, 'assets', 'library.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print('merged into', out)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])
