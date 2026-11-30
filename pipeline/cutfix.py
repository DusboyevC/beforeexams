"""Fix question crops whose edge cuts through text.  python cutfix.py [--dry] <out.json> <pdf or folder>...
Each question is a Cambridge page drawn through a clip whose top sits 3pt above the question number, so maths stacked
higher than the number (vector tops, fraction numerators) was cut, and its top showed at the bottom of the question
before. On question and mark scheme pages:
  top edge cut:    the clip grows upward to take in the whole glyphs (and rows touching them); the content moves
                   down by the same amount so the clip top and the label stay where they were;
  bottom edge cut: the clip shrinks to just above the glyphs, which belong to the next question.
Multiple choice pages are only reported. Files are rewritten in place only when something changed."""
import ctypes, glob, io, json, math, os, re, shutil, sys, multiprocessing
import pikepdf, pypdfium2 as pdfium, pypdfium2.raw as raw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import recompose as R

PLACE = re.compile(rb'q ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) re W n ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) cm(\s+)/(\w+) Do Q')
ANSWER = re.compile(rb'\((Answer: [A-D]|No published answer)')
CONT = re.compile(rb'\(cont\.\)\) Tj|\\\(continued\\\)\) Tj')   # label of a page that carries on the question before
CAP = 25.0      # most an edge may move; more than that is reported, not changed
GAP = 1.5       # rows closer than this to a grown top count as part of the same stacked expression
PAD = 1.5       # white space kept between the glyphs and the new edge
BOTTOM_MARGIN = 14.0
BACKUP = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cutfix_backup')   # pipeline/cutfix_backup/<path from pipeline>


MARKER = b'AllAndNone'   # newer papers' invisible edge-marker font: size 5 text with 29pt-tall boxes, never question text


def boxes(page):
    tp = page.get_textpage(); out = []
    buf = ctypes.create_string_buffer(128); flags = ctypes.c_int()
    for k in range(tp.count_chars()):
        ch = tp.get_text_range(k, 1)
        if ch.strip():
            raw.FPDFText_GetFontInfo(tp.raw, k, buf, 128, ctypes.byref(flags))
            if MARKER in buf.value:
                continue
            a = raw.FPDFText_GetCharAngle(tp.raw, k)   # radians; the margin's "DO NOT WRITE IN THIS MARGIN" runs upright
            if 0.05 < a < 2 * math.pi - 0.05:
                continue
            out.append(tp.get_charbox(k) + (ch,))
    return out


def isolated(pk, i, op):
    """Glyph boxes of one placement alone (other placements on the page draw other whole pages)."""
    tmp = pikepdf.Pdf.new()
    tmp.pages.append(pk.pages[i])
    tmp.pages[0].obj[pikepdf.Name.Contents] = tmp.make_stream(op)
    bio = io.BytesIO(); tmp.save(bio)
    doc = pdfium.PdfDocument(bio.getvalue())
    try:
        return boxes(doc[0])
    finally:
        doc.close()


EDGE = 70.0     # Cambridge page headers and footers (page number, codes, (c) UCLES) sit this close to the paper's edge
TAIL = re.compile(r'\[Total:?\s*\d+\]|\[\d+\]\s*$')   # the last line of the question before
HEADFOOT = re.compile(r'UCLES|©|Turn over|\d{4}/\d{2}/|Cambridge|BLANK PAGE|^\d{1,2}$', re.I)   # a bare page number, never "[4]"


def grow_up(inx, start):
    """Highest top of the glyphs straddling start and of rows stacked on them (vector tops, numerators)."""
    nt = start
    while True:
        more = [c for c in inx if c[3] > nt and c[1] < nt + GAP]
        if not more or nt - start > CAP:
            return nt
        nt = max(c[3] for c in more)


def grow_down(inx, start):
    nb = start
    while True:
        more = [c for c in inx if c[1] < nb and c[3] > nb - GAP]
        if not more or start - nb > CAP:
            return nb
        nb = min(c[1] for c in more)


def clear_above(inx, start):
    """Lowest edge at or above start that crosses no glyph."""
    nb = start
    while True:
        more = [c for c in inx if c[1] < nb < c[3]]
        if not more:
            return nb
        nb = max(c[3] for c in more) + PAD


def clear_below(inx, start):
    nt = start
    while True:
        more = [c for c in inx if c[1] < nt < c[3]]
        if not more:
            return nt
        nt = min(c[1] for c in more) - PAD


def plan(cs, x, w, top, bot, cm, cont_before, cont_after):
    """New (top, bottom) for a clip spanning x..x+w and bot..top, from the glyph boxes cs; problem text or None.
    cont_before / cont_after: the same question goes on from the crop before / to the crop after (another page of
    the paper), so text cut at that edge is this question's own; otherwise it belongs to the question next to it."""
    inx = [c for c in cs if x <= (c[0] + c[2]) / 2 <= x + w]
    paper_y = lambda v: (v - cm[5]) / (cm[3] or 1)   # height on the Cambridge page

    def row_text(c):   # the whole printed line a glyph sits on: everything overlapping its middle height
        mid = (c[1] + c[3]) / 2
        return ''.join(o[4] for o in sorted(cs, key=lambda o: o[0]) if o[1] - 0.5 < mid < o[3] + 0.5)

    def paper_edge(group, near_top):   # the paper's own header or footer line, not question text
        return any((paper_y(c[1]) > 842 - EDGE if near_top else paper_y(c[3]) < EDGE) and HEADFOOT.search(row_text(c))
                   for c in group)

    def same_row(group):   # every glyph on the printed lines of group
        mids = [(c[1] + c[3]) / 2 for c in group]
        return [o for o in inx if any(o[1] - 0.5 < m < o[3] + 0.5 for m in mids)]

    def crosses(v, skip=()):
        return [c for c in inx if c[1] < v - 0.5 and c[3] > v + 0.5 and c not in skip]

    nt, nb, why = top, bot, None
    T = [c for c in inx if c[3] > top + 1 and c[1] < top - 1]
    if T:
        # lines that are not this question's: the paper's header, or the end of the question before ([Total: 7], [2])
        # (marks sit at the right margin, so only glyphs there count as such an ending)
        foreign = [c for c in T if paper_edge([c], True) or (c[0] > x + 0.6 * w and TAIL.search(row_text(c)))]
        own = [c for c in T if c not in foreign]
        ex = same_row(foreign); rest = [c for c in inx if c not in ex]
        if own:                                                  # the question's own maths: take it in
            nt = grow_up(rest, max(c[3] for c in own)) + PAD
        else:                                                    # trim the foreign line off
            nt = min(c[1] for c in ex) - PAD
        if abs(nt - top) > CAP or crosses(nt) or any(c[1] < nt for c in ex):
            why = 'top moves %.1f' % (nt - top); nt = top
    B = [c for c in inx if c[3] > bot + 1 and c[1] < bot - 1]
    if B:
        foot = [c for c in B if paper_edge([c], False)]
        ex = same_row(foot); rest = [c for c in inx if c not in ex]
        own = [c for c in B if c not in ex]
        # a footer just below means the crop ends at the paper's page end: what is cut above it is this question's
        page_end = bool(ex) or any(paper_edge([c], False) for c in inx if bot - 25 < c[3] and c[1] < bot + 2)
        nb = bot
        if own and (cont_after or page_end):                     # this question's own text going on: take it in
            nb = grow_down(rest, min(c[1] for c in own)) - PAD
        elif own:                                                # the next question's maths: trim it off
            nb = clear_above(rest, max(c[3] for c in own) + PAD)
        if ex:                                                   # never show the footer
            nb = max(nb, max(c[3] for c in ex) + PAD)
        if abs(nb - bot) > CAP or nb >= nt - 10 or crosses(nb) or any(c[3] > nb for c in ex if c[1] < nb):
            why = (why + '; ' if why else '') + 'bottom moves %.1f' % (nb - bot); nb = bot
    return nt, nb, why


def fix_file(f, dry=False):
    changes, problems, mcq = [], [], []
    pk = pikepdf.open(f, allow_overwriting_input=True)
    doc = pdfium.PdfDocument(f)
    dirty = False
    try:
        streams = [R.stream(p) for p in pk.pages]
        # multiple choice topicals print an answer note under every question; their crops sit in stacks whose
        # positions the worksheet maker and practice depend on, so they are only reported
        struct = not any(ANSWER.search(b) for b in streams)
        for i in range(len(pk.pages)):
            b = streams[i]; pl = list(PLACE.finditer(b))
            if not pl:
                continue
            shared = boxes(doc[i])   # every glyph of every placement: a superset, so no cut here means no cut at all
            new = []; shift = 0.0; lowest = 1e9
            # does the question on this page go on to the next page? (one question per page here)
            goes_on = i + 1 < len(streams) and bool(CONT.search(streams[i + 1].split(b' Do Q')[0]))
            order = sorted(pl, key=lambda m: -(float(m[2]) + float(m[4])))
            for j, m in enumerate(order):
                x, y, w, h = map(float, m.groups()[:4]); cm = [float(v) for v in m.groups()[4:10]]
                after = j + 1 < len(order) or goes_on   # a crop below on this page is the same question's next paper page
                nt, nb, why = plan(shared, x, w, y + h, y, cm, j > 0, after)
                if len(pl) > 1 and ((nt, nb) != (y + h, y) or why):   # other placements' text may be the cause
                    nt, nb, why = plan(isolated(pk, i, m.group(0)), x, w, y + h, y, cm, j > 0, after)
                if why:
                    problems.append(dict(page=i + 1, n=j, why=why))
                if not struct:
                    if (nt, nb) != (y + h, y):
                        mcq.append(dict(page=i + 1, n=j, up=round(nt - y - h, 1), down=round(nb - y, 1)))
                    nt, nb = y + h, y
                up = nt - (y + h)   # content moves down by up (and by whatever the crops above moved)
                shift += up
                ny = nb - shift; nh = (nt - nb)
                ncm = cm[:5] + [cm[5] - shift]
                if abs(shift) > 1e-6 or abs(nb - y) > 1e-6:
                    changes.append(dict(page=i + 1, n=j, up=round(up, 1), down=round(nb - y, 1)))
                lowest = min(lowest, ny)
                # only y, h and the vertical shift change; every other number keeps its original spelling
                new.append((m, b'q %s %.2f %s %.2f re W n %s %s %s %s %s %.3f cm%s/%s Do Q' % (
                    m[1], ny, m[3], nh, m[5], m[6], m[7], m[8], m[9], ncm[5], m[11], m[12])))
                if nb < y:   # a bottom that grew pushes the crops below it down too
                    shift += y - nb
            if lowest < BOTTOM_MARGIN:
                problems.append(dict(page=i + 1, why='runs off the page bottom (%.1f)' % lowest))
                changes = [c for c in changes if c['page'] != i + 1]
                continue
            nb_ = b
            for m, rep in sorted(new, key=lambda t: -t[0].start()):
                if rep != m.group(0) and any(c['page'] == i + 1 for c in changes):
                    nb_ = nb_[:m.start()] + rep + nb_[m.end():]
            if nb_ != b:
                pk.pages[i].obj[pikepdf.Name.Contents] = pk.make_stream(nb_)
                dirty = True
        doc.close()
        if dirty and not dry:
            keep = os.path.join(BACKUP, os.path.relpath(os.path.abspath(f), os.path.dirname(BACKUP)).replace('..' + os.sep, ''))
            if not os.path.exists(keep):   # the file as it was before its first fix
                os.makedirs(os.path.dirname(keep), exist_ok=True); shutil.copy2(f, keep)
            pk.save(f, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
        return f, changes, problems, mcq, None
    except Exception as e:
        return f, changes, problems, mcq, repr(e)
    finally:
        pk.close()


def _run(a):
    return fix_file(*a)


if __name__ == '__main__':
    args = sys.argv[1:]; dry = '--dry' in args; args = [a for a in args if a != '--dry']
    out, files = args[0], []
    for d in args[1:]:
        if d.endswith('.txt'):   # a list of files, one per line
            files += [l.strip() for l in open(d, encoding='utf8') if l.strip()]
        else:
            files += sorted(glob.glob(os.path.join(d, '**', '*.pdf'), recursive=True)) if os.path.isdir(d) else [d]
    res = {}
    with multiprocessing.Pool(3) as pool:
        for k, (f, ch, pr, mc, err) in enumerate(pool.imap_unordered(_run, [(f, dry) for f in files], chunksize=2)):
            if ch or pr or mc or err:
                res[f] = dict(changes=ch, problems=pr, mcq=mc, error=err)
            if k % 250 == 0:
                print(k, len(files), flush=True)
    json.dump(res, open(out, 'w'), indent=0)
    print('files', len(files), 'changed', sum(1 for v in res.values() if v['changes']),
          'crops', sum(len(v['changes']) for v in res.values()), 'problems', sum(len(v['problems']) for v in res.values()),
          'mcq cuts', sum(len(v['mcq']) for v in res.values()), 'errors', sum(1 for v in res.values() if v['error']))
