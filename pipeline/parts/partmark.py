"""Mark, in a built topical / year PDF, which parts of each structured question belong to its topic. Nothing is cut.
python partmark.py <subject key> <topic> <in.pdf> <out.pdf>      (out may equal in)

For every question whose parts can be told apart and where only some parts fit the topic:
 - a coloured bar is drawn in the left margin beside each relevant part, and beside its rows in the mark scheme;
 - the label's source text gets " · see (c), (d)".
Pages, their order and the question crops do not change, so the site's page maps stay valid. Marked files get /BEParts."""
import os, re, sys
import pikepdf, pdfplumber
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import partcut as P

OLD_BAR = re.compile(rb'\nq (?:0\.96 0\.49 0\.0|0\.78 0\.27 0\.04) rg [\d.]+ [\d.]+ [\d.]+ [\d.]+ re f Q|\nq 0 0 0 rg 1\.5 [\d.]+ m 11 [\d.]+ l 1\.5 [\d.]+ l h f Q')
OLD_SEE = re.compile(rb' \xb7 see (?:\\\([a-h]\\\)(?:, )?)+')
BAR = b'0.78 0.27 0.04'   # dark orange: still orange on screen, prints as solid dark grey in black and white


def mark(key, topic, src, dst, report=None):
    if key not in P.PARTS:
        P.PARTS[key] = P.load_json(key + '.json')
    code = P.CODE[key]
    plumb = pdfplumber.open(src)
    pdf = pikepdf.Pdf.open(src, allow_overwriting_input=True)
    if '/BEParts' in pdf.Root:   # marked before: take the old marks off first, then mark again
        for pg in pdf.pages:
            b = P.stream(pg)
            nb = OLD_BAR.sub(b'', b); nb = OLD_SEE.sub(b'', nb)
            if nb != b:
                pg.obj.Contents = pdf.make_stream(nb)
    infos = [P.page_info(pdf, plumb, i) for i in range(len(pdf.pages))]
    plumb.close()
    groups, seq = {}, []
    for inf in infos:
        if inf['kind']:
            if inf['n'] not in groups:
                groups[inf['n']] = {'q': [], 'ms': []}; seq.append(inf['n'])
            groups[inf['n']][inf['kind']].append(inf)
    marked = 0
    for n in seq:
        g = groups[n]
        first = (g['q'] or g['ms'])[0]
        if not first['src']:
            continue
        pap, ses, yr, qn = first['src']
        label = P.resolve(key, pap, P.SES.get(ses, '?'), yr[2:], qn)
        qreg, owner = [], 'stem'
        for inf in g['q']:
            r, owner = P.regions(inf, owner, False); qreg.append((inf, r))
        mreg, owner = [], 'hdr'
        for inf in g['ms']:
            r, owner = P.regions(inf, owner, True); mreg.append((inf, r))
        letters = sorted({o for _, r in qreg for _, _, o in r if o not in ('stem', 'hdr')})
        keep = P.decide(key, topic, label, letters) if letters else None
        if report is not None:
            report.append((label, letters, sorted(keep) if keep else 'all'))
        if not keep:
            continue
        marked += 1
        see = ' \xb7 see ' + ', '.join('(%s)' % l for l in sorted(keep))
        for inf, r in qreg + mreg:
            pg = pdf.pages[inf['i']]
            ops = []
            ys = [inf['H'] - w['bottom'] for w in inf['words'] if not re.match(r'^(©|UCLES|Page|\[Turn|over)', w['text'])]
            for top, bot, o in r:
                if o in keep:
                    inside = [y for y in ys if bot <= y <= top]
                    low = max(bot, min(inside) - 3) if inside else bot   # the bar ends where the part's text ends
                    ops.append(b'q %s rg 2.5 %.2f 5.5 %.2f re f Q' % (BAR, low + 2, top - low - 4))
                    ty = top - 9   # a black arrowhead at the top of the bar, pointing at the part label
                    ops.append(b'q 0 0 0 rg 1.5 %.2f m 11 %.2f l 1.5 %.2f l h f Q' % (ty + 5, ty, ty - 5))
            b = P.stream(pg)
            nb = P.SUB.sub(lambda m: m.group(0).replace(b'(' + m.group(1) + m.group(6) + b')', b'(' + m.group(1) + P.pdf_str(see) + b')'), b, count=1)
            if ops or nb != b:
                pg.obj.Contents = pdf.make_stream(nb + b'\n' + b'\n'.join(ops))
    pdf.Root['/BEParts'] = True
    pdf.save(dst, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    return marked


if __name__ == '__main__':
    rep = []
    k = mark(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], rep)
    for r in rep:
        print(r)
    print('marked', k, 'questions')
