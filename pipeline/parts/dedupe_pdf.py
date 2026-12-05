"""Shrink a PDF without changing how it looks: identical streams (the same font, image or drawing copied in from several
source pages) are stored once and every reference points at that one copy. Cloudflare Pages refuses files over 25 MiB.
python dedupe_pdf.py <pdf>...   (in place; prints sizes before and after)"""
import hashlib, os, sys
import pikepdf


def ser(v):
    """a description that tells objects apart exactly: references by their object number, never by how they print"""
    if isinstance(v, pikepdf.Object) and v.is_indirect:
        return 'R%d_%d' % v.objgen
    if isinstance(v, (pikepdf.Dictionary, pikepdf.Stream)):
        return '{' + ','.join(str(k) + ':' + ser(v[k]) for k in sorted(v.keys()) if k != '/Length') + '}'
    if isinstance(v, pikepdf.Array):
        return '[' + ','.join(ser(x) for x in v) + ']'
    return repr(v)


def key(o):
    d = ','.join(str(k) + ':' + ser(o[k]) for k in sorted(o.keys()) if k != '/Length')
    return hashlib.sha1(o.read_raw_bytes() + b'|' + d.encode()).hexdigest()


def fix(container, canon):
    """point references inside a dictionary or array at the kept copy"""
    items = container.items() if isinstance(container, (pikepdf.Dictionary, pikepdf.Stream)) else enumerate(container)
    for k, v in list(items):
        if isinstance(v, pikepdf.Object) and v.is_indirect:
            c = canon.get(v.objgen)
            if c is not None: container[k] = c
        elif isinstance(v, (pikepdf.Dictionary, pikepdf.Array)):
            fix(v, canon)


def dedupe(path):
    before = os.path.getsize(path)
    pdf = pikepdf.open(path, allow_overwriting_input=True)
    total = 0
    for _ in range(8):   # inside out: fonts and images first, then the drawings that use them, until nothing changes
        first, canon = {}, {}
        for o in pdf.objects:
            if isinstance(o, pikepdf.Stream):
                k = key(o)
                if k in first: canon[o.objgen] = first[k]
                else: first[k] = o
        if not canon: break
        total += len(canon)
        for o in pdf.objects:
            if isinstance(o, (pikepdf.Dictionary, pikepdf.Array, pikepdf.Stream)): fix(o, canon)
        for p in pdf.pages: fix(p.obj, canon)
        for og in canon:   # drop the copies so the next pass does not count them again
            try: pdf.get_object(og).write(b'')
            except Exception: pass
    # no remove_unreferenced_resources(): it dropped fonts used inside shared page drawings
    pdf.save(path, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    pdf.close()
    return before, os.path.getsize(path), total


if __name__ == '__main__':
    for f in sys.argv[1:]:
        b, a, n = dedupe(f)
        print('%.1f MB -> %.1f MB (%d duplicates)  %s' % (b / 1e6, a / 1e6, n, f))
