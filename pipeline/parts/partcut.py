"""Cut structured questions in a built topical / year PDF down to the parts that belong to its topic.
python partcut.py <subject key> <topic> <in.pdf> <out.pdf>

Each question keeps its opening lines (the stem) and only the parts (a), (b)... that are about the topic; its mark scheme
keeps the table header and only those parts' rows. Pieces are the original page clips, narrowed and stacked onto new
pages, so nothing is redrawn. Labels keep the relabel.py style and say which parts are shown. A question whose parts
can't be told apart, or where every part fits, is copied unchanged. Multiple choice and cover pages are copied as they are."""
import json, os, re, sys
import pikepdf, pdfplumber
from pikepdf import Array, Dictionary, Name, Pdf

HERE = os.path.dirname(os.path.abspath(__file__))
CODE = {'chemistry': '9701', 'biology': '9700', 'physics': '9702', 'maths': '9709', 'cs': '9618', 'ig-physics': '0625', 'ig-chemistry': '0620', 'ig-biology': '0610', 'ig-maths': '0580', 'ig-cs': '0478'}
SES = {'Feb/March': 'F/M', 'May/June': 'M/J', 'Oct/Nov': 'O/N'}
QLAB = re.compile(rb'\((Question (\d+)(?: \\\(continued\\\))?)\) Tj')
MLAB = re.compile(rb'\(Mark scheme \xb7 Question (\d+)(?: \\\(continued\\\))?\) Tj')
SUB = re.compile(rb'BT /F2 8 Tf [\d. ]+ rg [\d.]+ [\d.]+ Td \((Paper (\d\d) \xb7 ([A-Za-z/]+) (\d{4}) \xb7 Q(\d+))((?: \xb7 see (?:\\\([a-h]\\\)(?:, )?)+)?)\) Tj ET')   # group 6: an earlier " · see (c), (d)"
PLACE = re.compile(rb'^q (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re W n (.*?)\s*(/\w+) Do Q$')
GREEN = b'0.18 0.49 0.36'

# words that put a part in a topic whatever the classifier says (lower case, regex)
KEYWORDS = {
    'biology': {
        'Genetic Technology': r'pcr|polymerase chain reaction|electrophoresis|recombinant|restriction enzyme|plasmid|genetically modified|gene therapy|microarray|crispr|dna ligase|bioinformatics|gene editing',
        'Immunity': r'antibod|antigen|vaccin|lymphocyte|phagocyt|monoclonal|immun',
        'Inheritance': r'allele|genotype|phenotype|dihybrid|monohybrid|chi-squared|chi squared|epista|sex.linked|test cross|codominan|meiosis',
        'Control and Coordination': r'hormone|neurone|synapse|action potential|reflex|endocrine|auxin|gibberellin|abscisic|nerve impulse',
        'Cell Structure': r'magnification|microscope|organelle|ultrastructure|eyepiece graticule|stage micrometer|nucleus',
        'Photosynthesis': r'photosynth|chloroplast|calvin cycle|light.dependent|light.independent|rubisco|photosystem',
        'Energy and Respiration': r'respiration|glycolysis|krebs|link reaction|oxidative phosphorylation|respiratory quotient|ATP',
        'Enzymes': r'enzyme|active site|substrate|inhibitor|michaelis|Vmax|Km',
        'Transport in Plants': r'xylem|phloem|transpiration|translocation|stomata|mass flow|sieve tube',
        'Transport in Mammals': r'haemoglobin|cardiac cycle|blood vessel|artery|arteries|capillar|tissue fluid|heart',
        'Gas Exchange': r'alveol|trachea|bronch|ventilation|gas exchange',
    },
    'chemistry': {
        'An Introduction to AS Level Organic Chemistry': r'structural isomer|stereoisomer|optical isomer|cis.trans|chiral|homologous series|nucleophile|electrophile|free radical|hybridisation|functional group',
        'Analytical Techniques (A Level)': r'nmr|chemical shift|carbon.13|chromatograph|rf value|mass spectr|infrared|infra-red',
        'Analytical Techniques': r'mass spectr|infrared|infra-red|m ?/ ?e|molecular ion|absorption',
        'Reaction Kinetics': r'rate of reaction|activation energy|boltzmann|catalyst',
        'Reaction Kinetics (A Level)': r'rate equation|rate constant|order of reaction|half.life|initial rate|rate.determining',
        'Equilibria': r'equilibrium|le chatelier|kc|kp|br.nsted|conjugate',
        'Chemical Energetics': r'enthalpy|hess|bond energ|calorimetr',
        'Electrochemistry': r'electrolysis|electrode potential|e ?o|half.cell|half.equation|faraday',
        'States of Matter': r'ideal gas|pv ?= ?nrt|kinetic theory|real gas|(giant|simple) (ionic|covalent|molecular|metallic) (lattice|structure)|lattice structure|type of lattice|behaves? (as|like) an ideal|structure of the crystalline|crystalline solid|molar volume of (a )?gas|states? of matter|changes? of state|heating curve|cooling curve',
    },
}


def stream(pg):
    c = pg.obj.get('/Contents')
    parts = list(c) if isinstance(c, Array) else [c] if c is not None else []
    return b'\n'.join(p.read_bytes() for p in parts)


def pdf_str(s):
    return s.encode('cp1252').replace(b'\\', b'\\\\').replace(b'(', b'\\(').replace(b')', b'\\)')


def label_ops(y, text, sub):
    from reportlab.pdfbase.pdfmetrics import stringWidth
    w = stringWidth(text, 'Helvetica-Bold', 8) + 10
    out = b'q %s rg 14 %.2f %.2f 12 re f Q\nBT /F1 8 Tf 1 1 1 rg 19 %.2f Td (' % (GREEN, y, w, y + 3.4) + pdf_str(text) + b') Tj ET'
    if sub:
        out += b'\nBT /F2 8 Tf 0.2 0.2 0.2 rg %.2f %.2f Td (' % (14 + w + 7, y + 3.4) + pdf_str(sub) + b') Tj ET'
    return out


def decide(key, topic, label, letters):
    """letters of this question to keep for the topic, or None to keep the whole question"""
    data = PARTS.get(key, {}).get(label)
    over = OVERRIDES.get(key, {}).get(topic, {}).get(label)
    if over is not None:
        return None if over == 'all' else set(over)
    if not data:
        return None
    if len(topics_of(key, label)) < 2:   # a question filed in one topic only: every part belongs to it
        return None
    if PRACTICAL.search(label):   # practical papers: every part of a question belongs to its topic
        return None
    kw = KEYWORDS.get(key, {}).get(topic)
    base = lambda t: re.sub(r'\s*\((A|AS) Level\)$', '', t).strip().lower()
    filed = {base(t) for t in topics_of(key, label)}
    keep = set()
    for l, text, probs in data['parts']:
        # each part belongs to at least one topic the question is filed under: compare only among those, and keep the
        # part for this topic unless another filed topic clearly fits it better (leaning towards showing a part)
        among = {}
        for k, v in probs.items():
            if base(k) in filed: among[base(k)] = max(among.get(base(k), 0), v)
        best = max(among.values()) if among else 0
        mine = among.get(base(topic), 0)
        if best < .05 or mine >= .5 * best or (kw and re.search(kw, text.lower())):
            keep.add(l)
    keep &= set(letters)
    if not keep or keep >= set(letters):
        return None
    return keep


_LABELS = {}


def resolve(key, pap, ses_code, yy, qn):
    """The question's real label. CS ran two syllabus codes (9608 and 9618, both in 2021), so the code is looked up
    in the topic lists, which hold the correct one; other subjects have one code."""
    if key != 'cs':
        return f'{CODE[key]}/{pap}/{ses_code}/{yy} Q{qn}'
    if key not in _LABELS:
        f = json.load(open(os.path.join(os.path.dirname(HERE), 'als', 'final', key + '.json'), encoding='utf8'))
        _LABELS[key] = {q for g in f.values() for qs in g.values() for q in qs}
    for code in ('9618', '9608'):
        lab = f'{code}/{pap}/{ses_code}/{yy} Q{qn}'
        if lab in _LABELS[key]:
            return lab
    return f'{"9608" if int(yy) < 21 else "9618"}/{pap}/{ses_code}/{yy} Q{qn}'


PRACTICAL = re.compile(r'^((9701|9700|9702)/[35]\d|(0625|0620|0610)/[56]\d)/')   # practical / planning papers


def load_json(name):
    p = os.path.join(HERE, name)
    return json.load(open(p, encoding='utf8')) if os.path.exists(p) else {}


PARTS = {}
OVERRIDES = load_json('overrides.json')
_TOPICS = {}


def topics_of(key, label):
    """every topic a question is filed under (from als/final/<key>.json)"""
    if key not in _TOPICS:
        f = json.load(open(os.path.join(os.path.dirname(HERE), 'als', 'final', key + '.json'), encoding='utf8'))
        m = {}
        for g, tps in f.items():
            for tp, qs in tps.items():
                for q in qs: m.setdefault(q, set()).add(tp)
        _TOPICS[key] = m
    return _TOPICS[key].get(label, set())


class Writer:
    def __init__(self, pdf):
        self.pdf, self.ops, self.xo, self.size = pdf, [], {}, None

    def page(self, size):
        self.flush(); self.size = size; self.cursor = size[1] - 22

    def flush(self):
        if self.ops:
            w, h = self.size
            pg = Dictionary(Type=Name.Page, MediaBox=Array([0, 0, w, h]), Resources=Dictionary(Font=FONTS[0], XObject=Dictionary(self.xo)), Contents=self.pdf.make_stream(b'\n'.join(self.ops)))
            self.pdf.pages.append(pikepdf.Page(pg))
        self.ops, self.xo = [], {}

    def label(self, text, sub):
        y = self.cursor - 12
        self.ops.append(label_ops(y, text, sub))
        self.cursor = y - 8

    def piece(self, place, top, bot, name, xobj):
        """place = (X, Y, W, H, middle) of the source clip; top/bot = PDF y range kept (bot < top)"""
        X, Y, W, H, mid = place
        h = top - bot
        dy = self.cursor - top
        key = '/P%d' % len(self.xo)
        self.xo[key] = xobj
        self.ops.append(b'q 1 0 0 1 0 %.3f cm %.2f %.2f %.2f %.2f re W n %s %s Do Q' % (dy, X, bot, W, h, mid, key.encode()))
        self.cursor -= h + 4


FONTS = []


def page_info(pdf, plumb, i):
    pg = pdf.pages[i]; b = stream(pg)
    q, m, s = QLAB.search(b), MLAB.search(b), SUB.search(b)
    kind = 'q' if q else 'ms' if m else None
    n = int(q.group(2) if q else m.group(1)) if kind else None
    places = []
    for line in b.split(b'\n'):
        pm = PLACE.match(line.strip())
        if pm:
            places.append((float(pm[1]), float(pm[2]), float(pm[3]), float(pm[4]), pm[5], pm[6].decode()))
    words = plumb.pages[i].extract_words(use_text_flow=True) if kind else []
    H = float(pg.MediaBox[3])
    return dict(i=i, kind=kind, n=n, sub=s.group(1).decode('cp1252') if s else '', src=tuple(x.decode('cp1252') for x in s.groups()[1:5]) if s else None, places=places, words=words, H=H,
                size=(float(pg.MediaBox[2]), H))


def regions(info, prev_owner, ms):
    """split this page's clip into [(top_y, bot_y, owner)] in PDF coordinates; owner = 'stem' | 'hdr' | letter"""
    if not info['places']:
        return [], prev_owner
    X, Y, W, Hc, mid, name = info['places'][0]
    H = info['H']; ctop, cbot = Y + Hc, Y
    marks = []
    for w in info['words']:
        yt = H - w['top']
        if not (cbot <= yt <= ctop + 2 and X <= w['x0'] <= X + W):
            continue
        if ms:
            mm = re.match(r'^\d{1,2}\(([a-h])\)', w['text'])
            if mm and w['x0'] < X + 110:
                marks.append((yt + 6, mm.group(1)))
            elif w['text'] == 'Question' and w['x0'] < X + 110:
                marks.append((yt + 6, 'hdr'))
        else:
            mm = re.match(r'^\(([a-h])\)$', w['text'])
            if mm and X + 25 <= w['x0'] <= X + 100:   # A Level papers put part letters ~70 pt in, IGCSE 32-45
                marks.append((yt + 6, mm.group(1)))
    marks.sort(key=lambda z: -z[0])
    out, top, owner = [], ctop, prev_owner
    for y, o in marks:
        y = min(y, ctop)
        if top - y > 3:
            out.append((top, y, owner))
        top, owner = y, o
    if top - cbot > 3:
        out.append((top, cbot, owner))
    return out, owner


def cut(key, topic, src_path, dst_path, report=None):
    global PARTS
    if key not in PARTS:
        PARTS[key] = load_json(key + '.json')
    code = CODE[key]
    pdf = Pdf.open(src_path)
    plumb = pdfplumber.open(src_path)
    out = Pdf.new()
    FONTS[:] = [out.make_indirect(Dictionary(
        F1=Dictionary(Type=Name.Font, Subtype=Name.Type1, BaseFont=Name('/Helvetica-Bold'), Encoding=Name.WinAnsiEncoding),
        F2=Dictionary(Type=Name.Font, Subtype=Name.Type1, BaseFont=Name('/Helvetica'), Encoding=Name.WinAnsiEncoding)))]
    infos = [page_info(pdf, plumb, i) for i in range(len(pdf.pages))]
    groups, order = {}, []   # question n -> {'q': [infos], 'ms': [infos]}
    for inf in infos:
        if inf['kind']:
            if inf['n'] not in groups:
                groups[inf['n']] = {'q': [], 'ms': []}; order.append(('g', inf['n']))
            groups[inf['n']][inf['kind']].append(inf)
        else:
            order.append(('raw', inf['i']))
    w = Writer(out)
    done, cutn = set(), 0
    for kind, v in order:
        if kind == 'raw':
            w.flush(); out.pages.append(out.copy_foreign(pdf.pages[v])) if False else out.pages.append(pdf.pages[v]); continue
        if v in done:
            continue
        done.add(v); g = groups[v]
        first = (g['q'] or g['ms'])[0]
        pap, ses, yr, qn = first['src'] if first['src'] else (None,) * 4
        label = f'{code}/{pap}/{SES.get(ses, "?")}/{str(yr)[2:]} Q{qn}' if pap else None
        if key == 'cs' and pap and int(yr) < 2021:
            label = label.replace('9618', '9608')
        qreg, owner = [], 'stem'
        for inf in g['q']:
            r, owner = regions(inf, owner, False); qreg.append((inf, r))
        letters = sorted({o for _, r in qreg for _, _, o in r if o not in ('stem', 'hdr')})
        keep = decide(key, topic, label, letters) if label and letters else None
        if report is not None:
            report.append((label, letters, sorted(keep) if keep else 'all'))
        if keep is None:
            w.flush()
            for inf in g['q'] + g['ms']:
                out.pages.append(pdf.pages[inf['i']])
            continue
        cutn += 1
        shown = ', '.join('(%s)' % l for l in sorted(keep))
        sub = first['sub'] + ' \xb7 part' + ('s ' if len(keep) > 1 else ' ') + shown
        # question pieces
        w.page(first['size']); w.label('Question %d' % v, sub)
        for inf, r in qreg:
            X, Y, W, Hc, mid, name = inf['places'][0]
            xobj = out.copy_foreign(pdf.pages[inf['i']].obj['/Resources']['/XObject'][name])
            for top, bot, o in r:
                if o == 'stem' or o in keep:
                    if w.cursor - (top - bot) < 16:
                        w.page(inf['size']); w.label('Question %d (continued)' % v, sub)
                    w.piece((X, Y, W, Hc, mid), top, bot, name, xobj)
        # mark scheme pieces
        owner = 'hdr'; started = False
        for inf in g['ms']:
            r, owner = regions(inf, owner, True)
            X, Y, W, Hc, mid, name = inf['places'][0]
            xobj = out.copy_foreign(pdf.pages[inf['i']].obj['/Resources']['/XObject'][name])
            for top, bot, o in r:
                if (o == 'hdr' and not started) or o in keep:
                    if not started:
                        w.page(inf['size']); w.label('Mark scheme \xb7 Question %d' % v, sub); started = True
                    elif w.cursor - (top - bot) < 16:
                        w.page(inf['size']); w.label('Mark scheme \xb7 Question %d (continued)' % v, sub)
                    w.piece((X, Y, W, Hc, mid), top, bot, name, xobj)
        w.flush()
    w.flush()
    for k in ('/BEClean', '/BELabels', '/BEBold', '/BEFonts2'):
        if k in pdf.Root:
            out.Root[k] = pdf.Root[k]
    out.Root['/BEParts'] = True
    out.save(dst_path, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    plumb.close()
    return cutn


if __name__ == '__main__':
    rep = []
    n = cut(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], rep)
    for r in rep:
        print(r)
    print('cut', n, 'questions')
