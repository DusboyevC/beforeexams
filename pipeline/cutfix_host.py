"""Put the crop-fixed originals into the host folder.  python cutfix_host.py <cutfix result json> <list out> [earlier list]
Copies every original the fixer changed over its host copy (Downloads\\BeforeExams) and writes the host paths to
<list out>. Host files named in [earlier list] (an earlier attempt) get their original copied back too, fixed or not.
Run clean.py and relabel.py on <list out> afterwards: fresh copies carry no /BEClean mark, so nothing is skipped."""
import json, os, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from verify_clean import HOST, original

res = json.load(open(sys.argv[1], encoding='utf8'))
pairs = {}
for f, v in res.items():
    assert not v['error'], (f, v['error'])
    if v['changes']:
        src = os.path.abspath(os.path.join(HERE, f))
        top, rest = os.path.relpath(src, HERE).split(os.sep, 1)
        assert top in ('years', 'rebuilt'), src
        pairs[os.path.join(HOST, rest)] = src
if len(sys.argv) > 3:
    for h in open(sys.argv[3], encoding='utf8'):
        h = h.strip()
        if h and h not in pairs:
            o = original(h)
            assert o, h
            pairs[h] = o
for dst, src in pairs.items():
    assert os.path.exists(dst), dst   # every original has a live host copy
    shutil.copy2(src, dst)
open(sys.argv[2], 'w', encoding='utf8').write('\n'.join(sorted(pairs)) + '\n')
print(len(pairs), 'host files replaced')
