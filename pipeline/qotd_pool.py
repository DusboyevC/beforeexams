"""Question of the Day pictures, so the snowman works without an account.
For every MCQ subject it picks POOL questions from the Paper 1 topical year files (seeded, so reruns give the same pool),
cuts each question out as a picture (exactly like practice.js draw: the area above its answer line, printed label hidden)
and writes site/assets/qotd/<subject>/<n>.webp plus site/assets/qotd/<subject>.json = [[file, answer, src, topic id, year, topic name], ...].
qotd.js shows pool[day number % length], so nobody sees a repeat for POOL days and no topical PDF is ever opened.
   python qotd_pool.py"""
import json, os, random, re
import pypdfium2 as pdfium
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'site'); PAPERS = r'E:\BeforeExams'
OUT = os.path.join(SITE, 'assets', 'qotd')
SUBJECTS = ['physics', 'chemistry', 'biology', 'ig-physics', 'ig-chemistry', 'ig-biology']
POOL, SCALE, WIDTH = 200, 2.0, 1100   # pictures are shrunk to WIDTH px: sharp on phones and laptops, ~30 KB each

lib = json.load(open(os.path.join(SITE, 'assets', 'library.json'), encoding='utf8'))
years = lib['years']

def base_name(name): return re.sub(r'\s*\(\d{4}(?:[–-]\d{4})?\)$', '', name)

def questions_of(meta):   # same rule as practice.js questionsOf
    out, k = [], 0
    for i, c in enumerate(meta.get('p', '')):
        if c != 'x': continue
        top = 830
        for y in meta.get('s', {}).get(str(i), []):
            a = meta['a'][k] if k < len(meta.get('a', [])) else None; k += 1; b = y + 15
            old = [l for l in meta.get('l', {}).get(str(i), []) if 'QUESTION' in l[1] and b < l[0] < top]
            if a and re.fullmatch('[A-D]', a[2]): out.append({'page': i, 'top': top, 'bottom': b, 'ly': old[0][0] if old else None, 'answer': a[2], 'src': a[1]})
            top = y - 3
    return out

def render(path, q):
    doc = pdfium.PdfDocument(path)
    try:
        img = doc[q['page']].render(scale=SCALE).to_pil().convert('RGB')
    finally:
        doc.close()
    y0, y1 = int((842 - q['top']) * SCALE), int((842 - q['bottom']) * SCALE)
    if y1 - y0 < 60: return None
    crop = img.crop((0, y0, img.width, y1))
    if q['ly'] is not None:   # hide the small printed QUESTION label, as the site does
        from PIL import ImageDraw
        ImageDraw.Draw(crop).rectangle([14 * SCALE, (q['top'] - q['ly'] - 12) * SCALE, 330 * SCALE, (q['top'] - q['ly']) * SCALE], fill='white')
    gray = crop.convert('L')   # trim the empty margins left and right so the question fills the card
    box = Image.eval(gray, lambda v: 255 if v < 235 else 0).getbbox()
    if not box: return None
    pad = int(14 * SCALE)
    crop = crop.crop((max(0, box[0] - pad), 0, min(crop.width, box[2] + pad), crop.height))
    if crop.width > WIDTH: crop = crop.resize((WIDTH, round(crop.height * WIDTH / crop.width)), Image.LANCZOS)
    return crop

def build(subject):
    rng = random.Random('qotd|' + subject)
    tops = [t for t in lib['topicals'] if t[1] == subject and str(t[3]) == '1']
    cands = []
    for t in tops:
        pm = os.path.join(SITE, 'assets', 'pages', t[0] + '.json')
        if not os.path.exists(pm): continue
        meta = json.load(open(pm, encoding='utf8'))
        for y in years.get(t[0], []):
            for q in questions_of(meta.get(str(y[0]), {})):
                q.update(tid=t[0], year=y[0], path=PAPERS + y[1].replace('/', os.sep), name=base_name(t[5]))
                cands.append(q)
    rng.shuffle(cands)
    d = os.path.join(OUT, subject); os.makedirs(d, exist_ok=True)
    for f in os.listdir(d): os.remove(os.path.join(d, f))
    pool, seen_topics = [], {}
    for q in cands:   # spread across topics: at most POOL/len(topics)+2 from one topic
        if len(pool) >= POOL: break
        if seen_topics.get(q['name'], 0) > POOL // max(1, len({c['name'] for c in cands})) + 2: continue
        if not os.path.exists(q['path']): continue
        img = render(q['path'], q)
        if img is None or img.height > 1500: continue   # skip blank or page-long questions
        n = len(pool); img.save(os.path.join(d, '%d.webp' % n), 'WEBP', quality=72, method=6)
        pool.append([n, q['answer'], q['src'], q['tid'], q['year'], q['name']])
        seen_topics[q['name']] = seen_topics.get(q['name'], 0) + 1
    json.dump(pool, open(os.path.join(OUT, subject + '.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    size = sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d))
    print(subject, len(cands), 'questions,', len(pool), 'pictures,', round(size / 1e6, 1), 'MB', flush=True)

if __name__ == '__main__':
    for s in SUBJECTS: build(s)
