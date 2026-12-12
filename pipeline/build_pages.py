"""Write real HTML pages that search engines and AI tools can read without running JavaScript.
python build_pages.py   creates site/about, site/subjects/*, site/revision-notes/*, sitemap.xml and robots.txt."""
import html, json, os, re, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'site')
URL = 'https://beforexams.com'
L = json.load(open(os.path.join(SITE, 'assets', 'library.json'), encoding='utf8'))
EXAMS = json.load(open(os.path.join(ROOT, 'pipeline', 'exams.json'), encoding='utf8'))
open(os.path.join(SITE, 'assets', 'exams.js'), 'w', encoding='utf8', newline='\n').write('window.BE_EXAMS=' + json.dumps(EXAMS, ensure_ascii=False, separators=(',', ':')) + ';\n')
TEAM = json.load(open(os.path.join(SITE, 'assets', 'team.json'), encoding='utf8'))
MEMBERS = [m for g in TEAM['groups'] for m in g['members']]
AUTHORS = [m['name'] for m in MEMBERS]
MADE_BY = ' and '.join(AUTHORS)
BRAND_SVG = '<svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="4" y="4" width="25" height="9" rx="3.2" fill="#F57C00"/><rect x="8" y="6.9" width="8" height="2.2" rx="1.1" fill="#1A1A18"/><rect x="7" y="15.5" width="29" height="9" rx="3.2" fill="#4FC79A"/><rect x="11" y="18.4" width="8" height="2.2" rx="1.1" fill="#fff" fill-opacity=".75"/><rect x="3" y="27" width="31" height="10" rx="3.2" fill="#0F5C46"/><rect x="7" y="30.4" width="9" height="2.2" rx="1.1" fill="#fff" fill-opacity=".75"/></svg>'
e = html.escape


def foot_col(title, links):
    return f'<nav class="foot-col" aria-label="{e(title)}"><h2>{e(title)}</h2>' + ''.join(f'<a href="{h}"{x}>{e(n)}</a>' for n, h, x in links) + '</nav>'


# one footer for the app and the static pages; the app reads it from assets/footer.js
FOOTER = ('<footer class="foot"><div class="wrap"><div class="foot-grid"><div class="foot-brand">'
          f'<a class="brand" href="/" aria-label="BeforeExams home">{BRAND_SVG}<span class="font-brand brand-word">Before<span>Exams</span></span></a>'
          '<p>Completely free revision for Cambridge IGCSE and AS &amp; A Level students. No subscription, no paywall.</p>'
          '<p class="foot-mail">Email: <a href="mailto:dusboyevc@gmail.com">dusboyevc@gmail.com</a></p></div>'
          + foot_col('Library', [(n, '/#/?mode=' + m, f' data-foot-mode="{m}"') for n, m in (('Topical questions', 'topicals'), ('Past papers', 'papers'), ('Revision notes', 'notes'), ('Exam guide', 'guide'), ('Topic trends', 'trends'))] + [('Multiple choice practice', '/#/practice', ''), ('Worksheet maker', '/#/worksheet', ''), ('Grade calculator', '/#/grades', '')])
          + foot_col('IGCSE', [(n, f'/subjects/igcse-{s}/', '') for n, s in (('Physics', 'physics-0625'), ('Chemistry', 'chemistry-0620'), ('Biology', 'biology-0610'), ('Mathematics', 'mathematics-0580'), ('Computer Science', 'computer-science-0478'))])
          + foot_col('AS & A Level', [(n, f'/subjects/a-level-{s}/', '') for n, s in (('Physics', 'physics-9702'), ('Chemistry', 'chemistry-9701'), ('Biology', 'biology-9700'), ('Mathematics', 'mathematics-9709'), ('Computer Science', 'computer-science-9618'))])
          + foot_col('BeforeExams', [('All features', '/features/', ''), ('Updates', '/updates/', ''), ('About and authors', '/about/', ''), ('All revision notes', '/revision-notes/', ''), ('My account', '/#/account', ''), ('Mock tests', '/#/account', ''), ('Help keep it free', '/#/support', '')])
          + '</div><p class="foot-note">Past papers and mark schemes © Cambridge University Press &amp; Assessment. BeforeExams is an independent study site, not affiliated with Cambridge.</p>'
          '<div class="foot-bar"><span>© 2026 BeforeExams v3.52. Made by ' + ' and '.join('<b>' + html.escape(a) + '</b>' for a in AUTHORS) + '.</span><nav class="foot-legal" aria-label="Policies"><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/security/">Security</a><a href="/cookies/">Cookies and storage</a></nav></div></div></footer>')
with open(os.path.join(SITE, 'assets', 'footer.js'), 'w', encoding='utf8', newline='\n') as f:
    f.write('window.BE_FOOTER=' + json.dumps(FOOTER, ensure_ascii=False) + ';\n')


def level_name(s):
    return 'IGCSE' if s.get('level') == 'ig' else 'AS & A Level'


def subject_title(s):
    return f"Cambridge {level_name(s)} {s['name']} {s['code']}"


def subject_path(s):
    slug = re.sub(r'[^a-z0-9]+', '-', f"{'igcse' if s.get('level') == 'ig' else 'a-level'} {s['name']} {s['code']}".lower()).strip('-')
    return f'/subjects/{slug}/'


def note_path(n):
    return f"/revision-notes/{n[0]}/{n[3].split('/')[-1][:-5]}/"


def glow_for(path):
    if path.startswith(('/privacy', '/terms', '/security', '/cookies')):
        return 'none'
    for word, name in (('physics', 'physics'), ('chemistry', 'chemistry'), ('biology', 'biology'), ('math', 'maths'), ('computer-science', 'cs'), ('/cs/', 'cs'), ('ig-cs', 'cs')):
        if word in path:
            return name
    return 'site'


def page(path, title, description, body, data=None, noindex=False, file=None):
    canon = URL + path
    ld = f'<script type="application/ld+json">{json.dumps(data, ensure_ascii=False)}</script>' if data else ''
    doc = f'''<!doctype html>
<html lang="en" class="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(description)}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(description)}">
<meta property="og:url" content="{canon}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="BeforeExams">
<link rel="canonical" href="{canon}">{'<meta name="robots" content="noindex, follow">' if noindex else ''}
<meta property="og:image" content="https://beforexams.com/assets/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://beforexams.com/assets/og.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#0b0f0d"><link rel="apple-touch-icon" href="/assets/icons/icon-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/fonts/fonts.css">
<link rel="stylesheet" href="/assets/style.css">
<link rel="stylesheet" href="/assets/manga-auto.css">
<link rel="stylesheet" href="/assets/manga.css">
<script src="/assets/theme-boot.js"></script>

{ld}
</head>
<body data-view="static" data-glow="{glow_for(path)}">
<header class="topbar"><div class="wrap topbar-inner">
<a href="/" class="brand" aria-label="BeforeExams home">{BRAND_SVG}<span class="font-brand brand-word">Before<span>Exams</span></span></a>
<nav class="topbar-actions" aria-label="Main"><a href="/#library" class="nav-link">Library</a><a href="/revision-notes/" class="nav-link">Notes</a><a href="/about/" class="nav-link">About</a></nav>
</div></header>
<main class="page"><div class="wrap static-page">{body}</div></main>
{FOOTER}
</body>
</html>
'''
    out = os.path.join(SITE, file) if file else os.path.join(SITE, path.strip('/').replace('/', os.sep), 'index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf8', newline='\n').write(doc)
    return canon


def faq_html(qa):
    return '' if not qa else ('<h2 class="explain-title">Questions</h2><div class="faq">'
                              + ''.join(f'<details class="faq-item" open><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in qa) + '</div>')


def faq_ld(qa):
    return {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in qa]}


def counts(key):
    return sum(r[1] == key for r in L['papers']), sum(r[1] == key for r in L['topicals']), [n for n in L['notes'] if n[0] == key]


urls = []
for d in ('subjects', 'topics', 'revision-notes', 'about', 'privacy', 'terms', 'security', 'cookies'):
    shutil.rmtree(os.path.join(SITE, d), ignore_errors=True)

papers, topicals = len(L['papers']), len(L['topicals'])
subject_rows = ''.join(
    f'<tr><td><a href="{subject_path(s)}"><b>{e(level_name(s))} {e(s["name"])}</b></a></td><td class="font-code">{e(s["code"])}</td><td>{counts(s["key"])[1]}</td><td>{counts(s["key"])[0]}</td><td>{len(counts(s["key"])[2])}</td></tr>'
    for s in L['subjects'])
faq = [
    ('What is BeforeExams?', 'BeforeExams is a completely free revision platform for Cambridge IGCSE and AS & A Level students: past papers with mark schemes, topical questions by syllabus topic, revision notes, multiple choice practice online with instant marking, a worksheet maker, a grade calculator, timed mock tests, and offline downloads.'),
    ('Can I practise multiple choice questions online?', 'Yes. For Physics, Chemistry and Biology at IGCSE and A Level, every real multiple choice question can be practised online, one at a time, marked the moment you answer. Wrong answers are saved so you can try them again.'),
    ('Can I use BeforeExams without internet?', 'Yes. Save a whole subject, only some papers or years, or just the revision notes on your phone or computer, and they open with no internet. You see the download size before you save.'),
    ('Can I download the revision notes?', 'Yes. Every topic note can be downloaded as a PDF, and each subject has one PDF with all of its notes.'),
    ('How do I find questions on one topic?', 'Open a subject and pick a topic. Its questions come year by year, each with its mark scheme, and you can join any years into one PDF.'),
    ('Is it really free?', 'Yes, completely. No subscription, no trial and no paywall.'),
    ('Do I need an account?', 'No. A free account saves your scores, the years you tick done, your starred questions and your marks per question on every device.'),
    ('What is marking question by question?', 'After a mock, or on any past paper, you type your mark for each question. Each question is matched to its topic, so you see which topics cost you marks, and the paper shows your marks from last time when you open it again.'),
    ('Can I keep track of what I have done?', 'Yes. Each topic page has a Done button for every year with a progress bar, and your account lists every topic you have started.'),
    ('Can I save questions for later?', 'Star any multiple choice question in practice or any question in a topical. Starred questions are listed in your account and open at the right page.'),
    ('Why is a question in a topic it does not seem to match?', 'Many Cambridge questions test more than one topic, so each question is placed in every topic it covers. If a question looks out of place, read all of its parts: at least one part is about that topic.'),
    ('Who made BeforeExams?', 'BeforeExams was made by ' + MADE_BY + ', two students who wanted faster Cambridge revision.'),
    ('Which subjects are included?', 'Mathematics, Physics, Chemistry, Biology and Computer Science, at both IGCSE and AS & A Level.'),
    ('Which years are included?', 'Cambridge series from 2015 to 2026: Feb/March, May/June and Oct/Nov, wherever Cambridge published the paper.'),
    ('Is BeforeExams the same as the "Before Exam" app?', 'No. BeforeExams (beforexams.com) is a free website for Cambridge IGCSE and AS & A Level students. It is not connected to the "Before Exam" app on Google Play, the "Before Exam" game, or any other app or site with a similar name. Our only official places are this website and our GitHub page.'),
    ('Is BeforeExams part of Cambridge?','No. BeforeExams is an independent study site. Past papers and mark schemes are © Cambridge University Press & Assessment.'),
]

TEAM_ICONS = {
    'telegram': ('Telegram', 'https://t.me/', '<path d="M21 4 3 11l6 2 2 6 3-4 5 4z"/><path d="m9 13 8-6"/>'),
    'instagram': ('Instagram', 'https://instagram.com/', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/>'),
    'linkedin': ('LinkedIn', 'https://www.linkedin.com/in/', '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>'),
    'github': ('GitHub', 'https://github.com/', '<path d="M9 19c-4 1.5-4-2-6-2.5M15 21v-3.5a3 3 0 0 0-.9-2.4c3-.3 6-1.4 6-6.6a5 5 0 0 0-1.4-3.6 4.7 4.7 0 0 0-.1-3.5s-1.1-.3-3.6 1.4a12.5 12.5 0 0 0-6.5 0C6 1.1 4.9 1.4 4.9 1.4a4.7 4.7 0 0 0-.1 3.5A5 5 0 0 0 3.4 8.5c0 5.2 3 6.3 6 6.6a3 3 0 0 0-.9 2.4V21"/>'),
    'email': ('Email', 'mailto:', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
}
def team_card(m):
    """the same card app.js teamCards() draws: round photo (or initials), name, role, filled-in links"""
    from urllib.parse import quote
    ini = ''.join(w[0] for w in m['name'].split()[:2]).upper()
    links = ''
    for k, (label, base, svg) in TEAM_ICONS.items():
        v = str(m.get(k) or '').lstrip('@')
        if not v: continue
        href = v if v.startswith('http') else base + (v if k == 'email' else quote(v))
        links += f'<a href="{e(href)}"' + ('' if k == 'email' else ' target="_blank" rel="noopener"') + f' aria-label="{label}: {e(m["name"])}" title="{label}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{svg}</svg></a>'
    pic = f'<img class="tm-avatar tm-avatar-img" src="{e(m["photo"])}" alt="" loading="lazy" decoding="async">' if m.get('photo') else f'<span class="tm-avatar" aria-hidden="true">{e(ini)}</span>'
    return (f'<li><article class="tm-card tm-round">{pic}<h4 class="tm-name-plain">{e(m["name"])}</h4>' + (f'<p class="tm-role">{e(m["role"])}</p>' if m.get('role') else '')
            + (f'<div class="tm-foot"><div class="tm-links">{links}</div></div>' if links else '') + '</article></li>')
team_html = ('<section class="tm-section" id="team" aria-labelledby="tmTitle"><p class="label-caps tm-eyebrow">The creators</p><h2 class="tm-head" id="tmTitle">Made by two students, for students</h2>'
             '<p class="tm-lede">We built BeforeExams to make Cambridge revision faster: the right questions grouped by topic, the mark scheme one click away, and your progress in one place.</p>'
             '<div id="teamBox"><section class="tm-group"><ul class="tm-grid">' + ''.join(team_card(m) for m in MEMBERS) + '</ul></section></div></section>')
about = f'''<h1 class="hero">About BeforeExams</h1>
<p class="free-note">Completely free: every paper, topical, worksheet and practice question. No subscription, no trial, no paywall.</p>
<p class="lede">BeforeExams is a free revision platform for Cambridge IGCSE and AS &amp; A Level students. It brings together {papers:,} past papers from 2015 to 2026, {topicals} topical question sets, {len(L['notes'])} revision notes, timed mock tests and score tracking.</p>

<h2 class="explain-title">What's inside</h2>
<div class="panel table-wrap"><table class="tbl"><thead><tr><th>Subject</th><th>Syllabus</th><th>Topicals</th><th>Past papers</th><th>Notes</th></tr></thead><tbody>{subject_rows}</tbody></table></div>
<h2 class="explain-title">Questions</h2><div class="faq-groups"><section class="faq-group"><div class="faq">{''.join(f'<details class="faq-item"{" open" if i < 2 else ""}><summary>{e(q)}</summary><p>{e(a)}</p></details>' for i, (q, a) in enumerate(faq))}</div></section></div>
{team_html}
<h2 class="explain-title">Contact</h2><p class="contact-links"><b>Chingizxon</b><span>Instagram: <a href="https://www.instagram.com/dusboyevc" rel="noopener">@dusboyevc</a></span><span>Telegram: <a href="https://t.me/dusboyevc" rel="noopener">@dusboyevc</a></span><span>Email: <a href="mailto:dusboyevc@gmail.com">dusboyevc@gmail.com</a></span></p>
<p class="contact-links"><b>Ramziddin</b><span>Instagram: <a href="https://www.instagram.com/magnetarsfr8" rel="noopener">@magnetarsfr8</a></span><span>Telegram: <a href="https://t.me/ramziddin_fr" rel="noopener">@ramziddin_fr</a></span><span>LinkedIn: <a href="https://www.linkedin.com/in/ramziddin-fayzullayev-9b756531a/" rel="noopener">Ramziddin Fayzullayev</a></span><span>Email: <a href="mailto:ramziddinfayzullayev9@gmail.com">ramziddinfayzullayev9@gmail.com</a></span></p>'''
urls.append(page('/about/', 'About BeforeExams: who made it and what is inside',
                 f'BeforeExams was made by {MADE_BY}. A free Cambridge IGCSE and A Level revision platform with {papers:,} past papers, topical questions, notes and mock tests.', about,
                 {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faq]}))

# One real page per topic (per paper), so search engines and AI tools can find "9709 Paper 1 differentiation questions":
# the app's #/topic/ links are invisible to them. Every number on these pages comes from library.json, and the examiner
# points from assets/tips/<subject>.json (BeforeExams' own summaries of the Cambridge examiner reports). No paper text.
MCQ_KEYS = ('physics', 'chemistry', 'biology', 'ig-physics', 'ig-chemistry', 'ig-biology')
TIPS = {}
for s in L['subjects']:
    try:
        TIPS[s['key']] = json.load(open(os.path.join(SITE, 'assets', 'tips', s['key'] + '.json'), encoding='utf8'))
    except OSError:
        TIPS[s['key']] = {}


def slug(x):
    return re.sub(r'[^a-z0-9]+', '-', x.lower().replace('&', 'and')).strip('-')


def base_name(n):
    return re.sub(r'\s*\(\d{4}(?:[–-]\d{4})?\)$', '', n)


def group_name(s, n):
    tg = (s.get('topicalGroups') or {}).get(str(n))
    if tg:
        return tg
    comp = next((c['title'] for c in s.get('components', []) if c['number'] == n), '')
    return f'Paper {n}' + (f' ({comp})' if comp else '')


def topic_groups(s):
    """the app's topicGroup(): one topic in one paper, joined across its year-range files, in syllabus order"""
    groups = {}
    for t in L['topicals']:
        if t[1] == s['key']:
            groups.setdefault((t[3], base_name(t[5])), []).append(t)
    out = []
    for (comp, name), ts in groups.items():
        rows = {}
        for t in ts:
            for y in L['years'].get(t[0], []):
                r = rows.setdefault(y[0], [0, 0]); r[0] += y[2] or 0; r[1] += y[3] or 0
        total = sum(r[0] for r in rows.values()) or sum(t[6] or 0 for t in ts)
        ys = [int(x) for t in ts for x in re.findall(r'\d{4}', t[7] or '')] or list(rows)
        out.append({'comp': comp, 'plural': group_name(s, comp).startswith('Papers'), 'name': name, 'code': ts[0][4], 'id': ts[0][0], 'rows': dict(sorted(rows.items())), 'total': total,
                    'first': min(ys) if ys else None, 'last': max(ys) if ys else None,
                    'path': f"/topics/{subject_path(s).split('/')[2]}/{slug(group_name(s, comp).split(' (')[0])}-{slug(name)}/"})
    return sorted(out, key=lambda g: (g['comp'], [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', str(g['code']))], g['name']))


def how_often(g):
    rows, first, last = g['rows'], g['first'], g['last']
    if not rows or not first:
        return f"{g['total']} questions on {g['name']} from {first}–{last}." if first else ''
    hit = [y for y, r in rows.items() if r[0]]
    span = last - first + 1
    per = g['total'] / max(len(hit), 1)
    top = max(rows.items(), key=lambda kv: kv[1][0])
    lead = 'every year' if len(hit) == span else f'{len(hit)} of the {span} years'
    return (f"{g['name']} came up in {lead} from {first} to {last}: {g['total']} questions in all, about {per:.0f} a year"
            f", counting every version of {'these papers' if g['plural'] else 'this paper'}. The most in one year was {top[1][0]}, in {top[0]}.")


TOPIC_INDEX = {s['key']: topic_groups(s) for s in L['subjects']}

for s in L['subjects']:
    np_, nt, notes = counts(s['key'])
    t = subject_title(s)
    links = ''.join(f'<li><a href="{note_path(n)}">{e(n[2])}</a></li>' for n in notes)
    by_paper = {}
    for g in TOPIC_INDEX[s['key']]:
        by_paper.setdefault(g['comp'], []).append(g)
    topics = ''.join(f'<h3 class="st-sub">{e(group_name(s, c))}</h3><ul class="static-list topic-links">'
                     + ''.join(f'<li><a href="{g["path"]}">{e(g["name"])}</a> <small>{g["total"]} questions</small></li>' for g in gs) + '</ul>'
                     for c, gs in sorted(by_paper.items()))
    g = EXAMS.get(s['key'])
    alevel = g and 'as' in g['papers'][0]
    guide = '' if not g else ('<h2 class="explain-title">Exam structure</h2><ul class="static-list">' + ''.join(f'<li>{e(r)}</li>' for r in g['routes']) + '</ul><div class="panel table-wrap" style="margin-top:14px"><table class="tbl"><thead><tr><th>Paper</th><th>Time</th><th>Marks</th>'
        + ('<th>AS weight</th><th>A Level weight</th>' if alevel else '<th>Weight</th>') + '<th>Covers</th></tr></thead><tbody>'
        + ''.join(f'<tr><td><b>Paper {p["n"]}</b><small>{e(p["name"])}</small></td><td>{e(p["time"])}</td><td>{p["marks"]}</td>' + (f'<td>{e(p["as"]) or "–"}</td><td>{e(p["a"]) or "–"}</td>' if alevel else f'<td>{e(p["weight"])}</td>') + f'<td>{e(p["covers"])}</td></tr>' for p in g['papers'])
        + f'</tbody></table></div><p class="st-note">From the Cambridge syllabus for {e(g["syllabus"])}.</p>')
    sums = {}
    for g in TOPIC_INDEX[s['key']]:
        sums[g['name']] = sums.get(g['name'], 0) + g['total']
    common = [n for n, _ in sorted(sums.items(), key=lambda kv: -kv[1])[:3]]
    sfaq = [(f'Where can I find free {s["code"]} past papers by topic?',
             f'BeforeExams has {nt} topical question sets for {t}: every past paper question from 2015 to 2026 sorted into its syllabus topic, '
             f'each with its mark scheme, plus {np_} full past papers. It is free, with no account needed.'),
            (f'Which topics come up most in {s["code"]}?',
             f'Counting every question in the topical sets from 2015 to 2026, the topics with the most questions are {", ".join(common[:-1])} and {common[-1]}.' if len(common) == 3 else ''),
            (f'How do I revise {s["name"]} {s["code"]} with past papers?',
             'Start with one topic at a time: do its questions year by year, then mark them with the mark scheme. When a topic feels easy, '
             'sit a full past paper as a timed mock and mark it question by question to see which topics still cost you marks.')]
    sfaq = [(q, a) for q, a in sfaq if a]
    body = f'''<p class="label-caps eyebrow">{e(level_name(s))}</p><h1 class="hero">{e(t)}</h1>
<p class="lede">{np_} past papers with mark schemes, {nt} topical question sets and {len(notes)} revision notes for {e(t)}, from 2015 to 2026.</p>
<p><a class="mini primary" href="/#/?subject={s['key']}">Open topical questions</a> <a class="mini" href="/#/?subject={s['key']}&amp;mode=papers">Open past papers</a></p>
<h2 class="explain-title">What you can do here, free</h2><ul class="static-list">
<li><b>Topical past papers</b>: every question sorted by syllabus topic, year by year, each with its mark scheme. Join any years into one PDF.</li>
<li><b>Full past papers</b> with mark schemes, 2015 to 2026, Feb/March, May/June and Oct/Nov.</li>
{'<li><b>Multiple choice practice online</b>: answer real past questions one at a time and see straight away if you are right.</li>' if s['key'] in ('physics', 'chemistry', 'biology', 'ig-physics', 'ig-chemistry', 'ig-biology') else ''}
<li><b>Revision notes</b> for every topic, downloadable as PDF.</li>
<li><b>Examiner tips and topic trends</b>: what examiners say students get wrong, and which topics come up most.</li>
<li><b>Worksheet maker, grade calculator and timed mock tests</b> with score tracking.</li>
<li><b>Save offline</b>: keep the whole subject, or only the papers and years you need, on your phone or computer.</li></ul>
{guide}
{f'<h2 class="explain-title">Revision notes</h2><ul class="static-list">{links}</ul>' if notes else ''}
{f'<h2 class="explain-title">Topical questions by topic</h2>{topics}' if topics else ''}
{faq_html(sfaq)}'''
    mcq = s['key'] in MCQ_KEYS
    desc = (f'Free {t} past papers 2015 to 2026 with mark schemes, sorted by topic. '
            + ('Practise multiple choice online with instant marking, ' if mcq else 'Make worksheets, ')
            + 'read revision notes and examiner tips, and save it all for offline.')
    urls.append(page(subject_path(s), f'{t} Past Papers by Topic, with Mark Schemes | BeforeExams',
                     desc, body,
                     [{'@context': 'https://schema.org', '@type': 'Course', 'name': t, 'description': desc, 'educationalLevel': level_name(s), 'isAccessibleForFree': True, 'inLanguage': 'en',
                       'provider': {'@type': 'Organization', 'name': 'BeforeExams', 'url': URL}},
                      {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
                          {'@type': 'ListItem', 'position': 1, 'name': 'BeforeExams', 'item': URL + '/'},
                          {'@type': 'ListItem', 'position': 2, 'name': level_name(s), 'item': URL + '/#/?level=' + ('ig' if s['key'].startswith('ig-') else 'al')},
                          {'@type': 'ListItem', 'position': 3, 'name': t, 'item': URL + subject_path(s)}]},
                      faq_ld(sfaq)]))

    # the topic pages of this subject
    for g in TOPIC_INDEX[s['key']]:
        gname = group_name(s, g['comp'])
        short = f"{level_name(s)} {s['name']} {s['code']}"
        often = how_often(g)
        same = [x for x in TOPIC_INDEX[s['key']] if x['comp'] == g['comp'] and x is not g]
        rows = g['rows']
        marks = any(r[1] and r[1] != r[0] for r in rows.values())   # 1-mark multiple choice: the column would only repeat the count
        table = ('' if not rows else '<div class="panel table-wrap"><table class="tbl"><thead><tr><th>Year</th><th>Questions</th>' + ('<th>Marks</th>' if marks else '')
                 + '</tr></thead><tbody>' + ''.join(f'<tr><td>{y}</td><td>{r[0]}</td>' + (f'<td>{r[1] or "–"}</td>' if marks else '') + '</tr>' for y, r in sorted(rows.items(), reverse=True))
                 + '</tbody></table></div>')
        tp = TIPS[s['key']]
        tips = (tp.get('tips') or {}).get(g['name']) or []
        tips_html = ('' if not tips else '<h2 class="explain-title">What examiners say about this topic</h2><ul class="static-list">' + ''.join(f'<li>{e(x)}</li>' for x in tips)
                     + f'</ul><p class="st-note">Summarised by BeforeExams from {tp.get("reports", "the")} Cambridge examiner reports, {e(str(tp.get("years", "")))}.</p>')
        span = f"{g['first']}–{g['last']}" if g['first'] else '2015–2026'
        lede = (f"{g['total']} {g['name']} questions from Cambridge {short} {gname}, {span}, sorted year by year, each with its mark scheme. "
                'Free, with no account needed.')
        tfaq = [(f'How often does {g["name"]} come up in {s["code"]} {gname.split(" (")[0]}?', often),
                (f'Where can I practise {g["name"]} past paper questions with mark schemes?',
                 f'On BeforeExams, free: open {g["name"]} in {s["code"]} {gname.split(" (")[0]} to get every question year by year with its mark scheme, '
                 'join any years into one PDF, and tick each year as done.')]
        tfaq = [(q, a) for q, a in tfaq if a]
        body = (f'<p class="label-caps eyebrow"><a href="{subject_path(s)}">{e(short)}</a> · {e(gname)}</p>'
                f'<h1 class="hero">{e(g["name"])}: {e(s["code"])} {e(gname.split(" (")[0])} past paper questions</h1>'
                f'<p class="lede">{e(lede)}</p>' + (f'<p class="lede">{e(often)}</p>' if often else '')
                + f'<p><a class="mini primary" href="/#/topic/{g["id"]}">Open the questions</a>'
                + (f' <a class="mini" href="/#/practice?subject={s["key"]}">Practise multiple choice</a>' if s['key'] in MCQ_KEYS else '')
                + f' <a class="mini" href="/#/worksheet">Make a worksheet</a></p>'
                + (f'<h2 class="explain-title">Questions per year</h2>{table}' if table else '')
                + tips_html
                + (f'<h2 class="explain-title">Other topics in {e(gname)}</h2><ul class="static-list topic-links">' + ''.join(f'<li><a href="{x["path"]}">{e(x["name"])}</a></li>' for x in same) + '</ul>' if same else '')
                + faq_html(tfaq))
        urls.append(page(g['path'], f'{g["name"]} – {s["code"]} {gname.split(" (")[0]} past paper questions with mark schemes | BeforeExams',
                         lede, body,
                         [{'@context': 'https://schema.org', '@type': 'LearningResource', 'name': f'{g["name"]}: {short} {gname} topical questions', 'description': lede,
                           'learningResourceType': 'Practice questions', 'educationalLevel': level_name(s), 'about': g['name'], 'isAccessibleForFree': True, 'inLanguage': 'en',
                           'url': URL + g['path'], 'provider': {'@type': 'Organization', 'name': 'BeforeExams', 'url': URL}},
                          {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
                              {'@type': 'ListItem', 'position': 1, 'name': 'BeforeExams', 'item': URL + '/'},
                              {'@type': 'ListItem', 'position': 2, 'name': t, 'item': URL + subject_path(s)},
                              {'@type': 'ListItem', 'position': 3, 'name': g['name'], 'item': URL + g['path']}]},
                          faq_ld(tfaq)]))

hub = ''
for s in L['subjects']:
    _, _, notes = counts(s['key'])
    if not notes:
        continue
    hub += f'<h2 class="explain-title"><a href="{subject_path(s)}">{e(level_name(s))} {e(s["name"])}</a></h2><ul class="static-list">' + ''.join(f'<li><a href="{note_path(n)}">{e(n[2])}</a></li>' for n in notes) + '</ul>'
urls.append(page('/revision-notes/', 'Cambridge IGCSE and A Level revision notes | BeforeExams',
                 f'{len(L["notes"])} free revision notes for Cambridge IGCSE and AS & A Level Mathematics, Physics, Chemistry, Biology and Computer Science.',
                 f'<h1 class="hero">Revision notes</h1>{hub}'))

for s in L['subjects']:
    _, _, notes = counts(s['key'])
    for i, n in enumerate(notes):
        src = os.path.join(SITE, n[3].lstrip('/').replace('/', os.sep))
        content = open(src, encoding='utf8').read()
        words = re.sub(r'<[^>]+>', ' ', content)
        words = re.sub(r'\s+', ' ', html.unescape(words)).strip()
        words = re.sub(rf'^{re.escape(n[1])}\s+{re.escape(n[2])}\s*', '', words)
        title = f"{n[2]}: {level_name(s)} {s['name']} {s['code']} revision notes"
        prev = f'<a class="mini" href="{note_path(notes[i - 1])}">← {e(notes[i - 1][2])}</a>' if i else '<span></span>'
        nxt = f'<a class="mini" href="{note_path(notes[i + 1])}">{e(notes[i + 1][2])} →</a>' if i + 1 < len(notes) else '<span></span>'
        body = f'<p class="label-caps eyebrow"><a href="{subject_path(s)}">{e(level_name(s))} {e(s["name"])} {e(s["code"])}</a></p><article class="notes">{content}</article><nav class="notes-nav">{prev}{nxt}</nav>'
        urls.append(page(note_path(n), f'{title} | BeforeExams', (words[:150].rsplit(' ', 1)[0] + '…') if len(words) > 150 else words, body,
                         {'@context': 'https://schema.org', '@type': 'LearningResource', 'name': n[2], 'educationalLevel': level_name(s), 'about': s['name'], 'author': [{'@type': 'Person', 'name': a} for a in AUTHORS], 'url': URL + note_path(n)}))

privacy = '''<h1 class="hero">Privacy policy</h1>
<p class="lede">BeforeExams is a free study site. This page says what we keep, why, and how to remove it. Last updated 5 December 2026.</p>
<h2 class="explain-title">Without an account</h2>
<p class="lede">You can use the library, revision notes, practice, worksheets and the grade calculator without giving us anything. We count visits and actions (for example questions answered, mocks started and worksheets made) as daily totals only. We also count which country visits come from, worked out from your device&rsquo;s time zone (and only when the zone says nothing, its language), never from your IP address. When a search on the site finds nothing, we count the search words (cut to plain letters and numbers) so we know what to add. When you answer practice questions, we count right and wrong answers per topic as totals, to find the hardest topics. No names, emails or IP addresses go into those totals.</p>
<h2 class="explain-title">If you make an account</h2>
<ul class="static-list"><li>Your email address, your name and a protected form of your password, if you set one.</li><li>A profile photo, if you add one.</li><li>The level, subjects, exam dates and target you choose to add.</li><li>The scores and mock results you log, including your marks for each question if you mark a paper question by question.</li><li>The years you tick as done, the questions you star, the multiple choice questions you answered wrong (so you can retry them) and the days you used the site (for your Activity squares).</li><li>Optional answers to a few short questions, only if you choose to answer: where you would like to study, your school year, how you found BeforeExams and your school or city. You can skip any of them, turn them off, and change or clear your answers on your account page. We only ever look at totals, never at who said what.</li></ul>
<p class="lede">We use these only to run your account and show your own progress. Other students can&rsquo;t see them. The people who run BeforeExams can see account emails, names, chosen subjects and sign-up dates, to look after the site. We don&rsquo;t sell your data or show adverts.</p>
<h2 class="explain-title">Optional questions and research</h2>
<p class="lede">Signed-in students may be asked a few optional questions (where they want to study, their school year, how they found us, their school or city). Answers are saved on your account; you can change or clear them on your account page. We only ever look at totals, and a school or city is shown only when at least 5 students named it.</p>
<p class="lede">On your account page you can also tick <b>Help us study whether practice works</b>. It is off unless you tick it. If you do, your practice scores are included, without your name or email, in totals that show whether students improve over time. Nothing is shown until at least 5 students have agreed. Untick it any time and your scores stop being used.</p>
<h2 class="explain-title">Profile photos</h2>
<p class="lede">If you add a photo, it is shrunk to a small square in your browser before upload and stored at a web address that isn&rsquo;t listed anywhere. Anyone who has that exact address could open it, so only add a photo you are happy for others to see. You can remove or replace it at any time.</p>
<h2 class="explain-title">Mistake reports</h2>
<p class="lede">If you report a mistake, we keep what you wrote and which paper it was about. The report isn&rsquo;t linked to your account, so please don&rsquo;t put personal details in it. Your browser keeps a random code for each report you send, so the site can tell you when it&rsquo;s been fixed; the code says nothing about who you are, and clearing your browser data removes it.</p>
<h2 class="explain-title">Saved on your device</h2>
<p class="lede">The site saves some things in your browser: your login, theme, last subject, a running mock test, recently opened papers, your ticks, stars and marks so they work without an account, and any subjects or papers you save to use offline. The full list is on the <a href="/cookies/">cookies and storage</a> page. You can clear them in your browser settings. We don&rsquo;t use advertising or tracking cookies.</p>
<h2 class="explain-title">Keeping it safe</h2>
<p class="lede">Passwords are stored only in protected form by our account provider, and each student can read and change only their own data. The <a href="/security/">security</a> page explains how, and how to report a problem.</p>
<h2 class="explain-title">Services we use</h2>
<ul class="static-list"><li>Supabase stores accounts, scores, saved marks and profile photos.</li><li>Netlify hosts the website.</li><li>If you sign in with Google, Google&rsquo;s sign-in button loads from Google, and Google tells us your email address and name.</li><li>Cloudflare hosts the past paper files and the home page pictures.</li><li>The fonts are served by BeforeExams itself, apart from one tiny Google Fonts file for the &amp; sign, so your browser makes one small request to Google.</li><li>jsDelivr and cdnjs deliver two open-source code libraries (for accounts and for showing PDFs), so your browser connects to them too.</li></ul>
<p class="lede">These services handle data only so the site can work, and they may process it outside your country.</p>
<h2 class="explain-title">Deleting your data</h2>
<p class="lede">Email us from your account&rsquo;s address and we&rsquo;ll delete your account, scores, saved marks and photo. If you are under the age where your country requires a parent&rsquo;s permission, please ask a parent or guardian before making an account.</p>
<h2 class="explain-title">Contact</h2>
<p class="lede">Email: <a href="mailto:dusboyevc@gmail.com">dusboyevc@gmail.com</a></p>'''
# the 404 page Netlify shows for any wrong web address (sink404.js draws the tank; it is not in the sitemap)
page('/404.html', 'Page not found | BeforeExams', 'This page does not exist. Go back to the BeforeExams library of IGCSE and A Level past papers.',
     '<div id="nfSinkStatic"></div><script src="/assets/sink404.js"></script>', noindex=True, file='404.html')
page('/privacy/', 'Privacy policy | BeforeExams', 'What BeforeExams keeps, why, and how to delete your account and data.', privacy, noindex=True)

terms = '''<h1 class="hero">Terms of use</h1>
<p class="lede">These are the simple rules for using BeforeExams. By using the site you agree to them. Last updated 3 December 2026.</p>
<h2 class="explain-title">What BeforeExams is</h2>
<p class="lede">A free study site for Cambridge IGCSE and AS &amp; A Level students. Everything on it is free to use for your own revision. We may change, add or remove features at any time.</p>
<h2 class="explain-title">Past papers and mark schemes</h2>
<p class="lede">Past papers and mark schemes are &copy; Cambridge University Press &amp; Assessment. BeforeExams is an independent study site and is not part of or approved by Cambridge. Use the papers for personal study. Please don&rsquo;t download the library in bulk, copy it to another website or sell it.</p>
<h2 class="explain-title">Explanations and saving offline</h2>
<p class="lede">Practice questions come with short explanations written by BeforeExams and, where available, what the examiners said. They are study help, not official answers. You can install BeforeExams as an app and save subjects or papers to use offline; those files stay on your own device for your own study, so please don&rsquo;t pass them on in bulk.</p>
<h2 class="explain-title">Your account</h2>
<ul class="static-list"><li>One account per person. Keep your password to yourself.</li><li>You are responsible for what happens on your account. If you think someone else has used it, change your password and tell us.</li><li>If you are under the age where your country requires a parent&rsquo;s permission, ask a parent or guardian before making an account.</li><li>You can ask us to delete your account at any time.</li></ul>
<h2 class="explain-title">Fair use</h2>
<p class="lede">Don&rsquo;t try to break, overload or get around the site&rsquo;s protections, open other students&rsquo; data, send automated traffic or spam the mistake reports. We may close accounts that do. Found a security problem? Please tell us instead, as described on the <a href="/security/">security</a> page.</p>
<h2 class="explain-title">Mistakes</h2>
<p class="lede">We check our topic sorting, labels, notes and tips carefully, but mistakes can happen. The site is provided as it is, without guarantees, and we can&rsquo;t be responsible for exam results. If you spot a mistake, use <b>Report a mistake</b> on any paper.</p>
<h2 class="explain-title">Contact</h2>
<p class="lede">Email: <a href="mailto:dusboyevc@gmail.com">dusboyevc@gmail.com</a></p>'''
page('/terms/', 'Terms of use | BeforeExams', 'The simple rules for using BeforeExams, the free Cambridge past paper site.', terms, noindex=True)

security = '''<h1 class="hero">Security</h1>
<p class="lede">How BeforeExams protects your account and data, and how to tell us about a problem. Last updated 3 December 2026.</p>
<h2 class="explain-title">How we protect you</h2>
<ul class="static-list"><li><b>Encrypted connection.</b> Every page loads over HTTPS, and browsers are told never to use an unencrypted connection to this site.</li>
<li><b>Passwords.</b> Accounts are run by Supabase. Your password is stored only in protected (hashed) form, so nobody at BeforeExams can see it.</li>
<li><b>Only your own data.</b> Database rules let each student read and change only their own profile, scores, marks and photo.</li>
<li><b>Locked PDFs.</b> Paper files open only through links that our server signs and that expire after one hour, so the files can&rsquo;t be listed or copied in bulk.</li>
<li><b>Strict browser rules.</b> The site tells your browser exactly which code it may load, blocks other sites from embedding it, keeps other sites&rsquo; windows separate from it, and turns off the camera, microphone, location and payment features for it.</li>
<li><b>Less data to lose.</b> No adverts, no tracking cookies, and no IP addresses in our visit counts. See the <a href="/privacy/">privacy policy</a>.</li></ul>
<h2 class="explain-title">What you can do</h2>
<ul class="static-list"><li>Use a password you don&rsquo;t use anywhere else.</li><li>Log out when you use a shared or school computer.</li><li>We will never ask for your password by email or message.</li></ul>
<h2 class="explain-title">Report a security problem</h2>
<p class="lede">If you find a weakness, email <a href="mailto:dusboyevc@gmail.com">dusboyevc@gmail.com</a> with what you found and how to see it. Please don&rsquo;t open or change other students&rsquo; data, don&rsquo;t slow the site down, and give us time to fix it before telling anyone else. We reply within a few days and will thank you on this page if you like. Our contact details are also in <a href="/.well-known/security.txt">security.txt</a>.</p>'''
page('/security/', 'Security | BeforeExams', 'How BeforeExams protects your account and data, and how to report a security problem.', security, noindex=True)

cookies = '''<h1 class="hero">Cookies and storage</h1>
<p class="lede">BeforeExams uses no advertising or tracking cookies. To work, it saves a few things in your own browser (local storage). Nothing here is sold or shared. Last updated 3 December 2026.</p>
<h2 class="explain-title">What is saved in your browser</h2>
<div class="table-wrap"><table class="tbl"><thead><tr><th>What</th><th>Why</th></tr></thead><tbody>
<tr><td>Your login</td><td>Keeps you signed in while you use the site. Removed when you log out, or after 50 days without a visit.</td></tr>
<tr><td>Sign-in time</td><td>Remembers when you last used the site on this device, so after 50 days without a visit you are asked to sign in again. Your password itself is never saved.</td></tr>
<tr><td>Theme</td><td>Light, dark or your device&rsquo;s setting, so the site looks the way you chose.</td></tr>
<tr><td>Level, last subject and library view</td><td>Opens the library where you left it.</td></tr>
<tr><td>Subjects you chose</td><td>Shows your own subjects first, and remembers if you asked to be reminded later.</td></tr>
<tr><td>Ticks, stars, wrong answers and marks</td><td>Your progress, so it works without an account. With an account it is also saved to your account.</td></tr>
<tr><td>Recently opened papers and last PDF page</td><td>The &ldquo;Continue where you left off&rdquo; row, and opening a PDF on the page you stopped.</td></tr>
<tr><td>A running mock test</td><td>So a timed mock survives a reload.</td></tr>
<tr><td>Question of the day</td><td>Today&rsquo;s question, your answer and your streak.</td></tr>
<tr><td>Snow on or off</td><td>Your choice for the winter snow.</td></tr>
<tr><td>Hidden banners, tips and version notes</td><td>So a banner you closed, or the &ldquo;what&rsquo;s new&rdquo; note you have read, stays closed.</td></tr>
<tr><td>Files saved for offline use</td><td>The app itself, revision notes you opened, and any subject or paper you chose to save, kept in your browser&rsquo;s app storage so they open without internet. Remove them from <b>Saved offline</b> or by clearing the site&rsquo;s data.</td></tr>
<tr><td>Visit counter</td><td>Lets us count one visitor per day, without knowing who you are.</td></tr>
</tbody></table></div>
<h2 class="explain-title">Other services</h2>
<p class="lede">Your browser also connects to Google Fonts (one tiny file), jsDelivr and cdnjs (two code libraries), and to Supabase and Cloudflare for accounts and paper files. They may log basic technical details, as any website does. See the <a href="/privacy/">privacy policy</a>.</p>
<h2 class="explain-title">Clearing it</h2>
<p class="lede">Log out to remove your login. Saved offline files can be removed one by one from <b>Saved offline</b>. To remove everything, clear this site&rsquo;s data in your browser settings. Your ticks and marks stay in your account if you have one.</p>'''
page('/cookies/', 'Cookies and storage | BeforeExams', 'BeforeExams uses no tracking cookies. What the site saves in your browser and why.', cookies, noindex=True)


# One real page per feature, so search engines can list the features (the app itself lives behind #/ links they can't index).
MCQS = 27162
FEATURES = [
    ('topical-questions', 'Topical questions', 'Cambridge topical past paper questions, sorted by topic',
     f'Every past paper question from 2015 to 2026, sorted into the topics of your syllabus: {topicals} topical sets for IGCSE and AS & A Level Physics, Chemistry, Biology, Mathematics and Computer Science, each with its mark scheme.',
     ['Pick a subject and a topic, and you get every question Cambridge has asked on it, newest first, with the mark scheme for each one.',
      'Tick the topics you have finished, star the questions you want to come back to, and download a topic as one PDF.'],
     '/#/?mode=topicals', 'Open topical questions'),
    ('past-papers', 'Past papers', 'Cambridge IGCSE and A Level past papers with mark schemes',
     f'{papers:,} Cambridge IGCSE and AS & A Level past papers from 2015 to 2026, Feb/March, May/June and Oct/Nov, each with its mark scheme, and examiner comments and grade thresholds where available.',
     ['Open a paper and its mark scheme side by side, mark yourself question by question, and see your score and grade straight away.',
      'Papers you opened stay in “Continue where you left off”, and you can save whole subjects to use offline.'],
     '/#/?mode=papers', 'Open past papers'),
    ('practice', 'Multiple choice practice', 'Cambridge multiple choice practice with explanations',
     f'Practise {MCQS:,} real Cambridge multiple choice questions by subject, topic and year. Every answer is marked straight away, with an explanation and what the examiners said wherever we have them.',
     ['Choose your subject, topics and years, then answer one question at a time. After each answer you see the right option and, for more questions every week, why it is right.',
      'Questions you get wrong are saved so you can retry them later, and your results feed your progress.'],
     '/#/practice', 'Start practising'),
    ('mock-tests', 'Mock tests', 'Timed Cambridge mock tests from real past papers',
     'Sit a real past paper as a timed mock test, then mark it question by question with the mark scheme and see which topics cost you marks.',
     ['The timer keeps running even if you reload the page. When time is up, mark each question against the mark scheme.',
      'Your mock results are saved to your free account, so you can watch your scores rise up to exam day.'],
     '/#/account', 'Start a mock test'),
    ('worksheet-maker', 'Worksheet maker', 'Make Cambridge topic worksheets from past paper questions',
     'Build a printable worksheet from real past paper questions: choose the topics and years, and download the questions with their mark scheme as one PDF.',
     ['Good for homework, revision lessons or a quick self-test on the topics you find hardest.',
      'Questions are numbered continuously, with a cover page for the topic.'],
     '/#/worksheet', 'Make a worksheet'),
    ('grade-calculator', 'Grade calculator', 'Cambridge grade calculator with real grade thresholds',
     'Type your marks for each paper and see the grade you would get, using the real Cambridge grade thresholds for that series.',
     ['Works for IGCSE and AS & A Level subjects and every series that has published thresholds.',
      'Use it after a mock to see how close you are to the next grade.'],
     '/#/grades', 'Check a grade'),
]
def feature_page(slug, name, title, lede, paras, href, cta):
    others = ''.join(f'<li><a href="/{s2}/">{e(n2)}</a></li>' for s2, n2, *_ in FEATURES if s2 != slug)
    body = (f'<p class="label-caps eyebrow">BeforeExams feature</p><h1 class="hero">{e(name)}</h1>'
            '<p class="free-note">Completely free. No subscription, no trial, no paywall.</p>'
            f'<p class="lede">{e(lede)}</p>' + ''.join(f'<p class="lede">{e(t)}</p>' for t in paras) +
            f'<p style="margin:28px 0"><a class="mini primary" href="{href}">{e(cta)}</a></p>'
            f'<h2 class="explain-title">More features</h2><ul class="static-list">{others}<li><a href="/revision-notes/">Revision notes</a></li></ul>')
    return page(f'/{slug}/', f'{title} | BeforeExams', lede, body,
                {'@context': 'https://schema.org', '@type': 'WebPage', 'name': name, 'description': lede, 'url': f'{URL}/{slug}/', 'isPartOf': {'@type': 'WebSite', 'name': 'BeforeExams', 'url': URL + '/'}})
feature_urls = [feature_page(*f) for f in FEATURES]
hub = ('<h1 class="hero">Everything BeforeExams does</h1><p class="free-note">Completely free. No subscription, no trial, no paywall.</p>'
       '<p class="lede">A free Cambridge IGCSE and AS &amp; A Level revision site. Here is what you can do with it.</p><div class="feat-hub">' +
       ''.join(f'<a class="panel feat-hub-item" href="/{sl}/"><h2>{e(n)}</h2><p>{e(ld)}</p></a>' for sl, n, t, ld, *_ in FEATURES) +
       '<a class="panel feat-hub-item" href="/revision-notes/"><h2>Revision notes</h2><p>Revision notes for every subject, topic by topic.</p></a></div>')
feature_urls.insert(0, page('/features/', 'Features: topical questions, past papers, practice and mock tests | BeforeExams',
                            'Everything BeforeExams does for free: topical questions, past papers with mark schemes, multiple choice practice with explanations, mock tests, worksheets and a grade calculator.', hub))
# updates since 3.0 (Winter), in the short general wording students see (versions.json "public"); only versions that went live
import datetime
VERS = [v for v in json.load(open(os.path.join(SITE, 'assets', 'versions.json'), encoding='utf8'))['versions']
        if v.get('date') and v.get('public') and tuple(int(x) for x in v['v'].split('.')) >= (3, 0)]
def nice_day(d):
    t = datetime.date.fromisoformat(d); return f'{t.day} {t.strftime("%B %Y")}'
upd = ('<p class="label-caps eyebrow">What changed</p><h1 class="hero">Updates</h1>'
       '<p class="lede">Every BeforeExams update since the Winter update (3.0), newest first.</p><div class="upd-list">' +
       ''.join(f'<section class="panel upd"><div class="upd-head"><h2>{e(v.get("name") or "Version " + v["v"])}</h2><time datetime="{v["date"]}">{nice_day(v["date"])}</time></div>'
               f'<ul>{"".join(f"<li>{e(x)}</li>" for x in v["public"])}</ul></section>' for v in VERS) + '</div>')
urls.append(page('/updates/', 'Updates: what is new on BeforeExams', 'Every BeforeExams update since the Winter update (3.0): new features, fixes and improvements.', upd))
urls = feature_urls + urls   # features first in the sitemap

with open(os.path.join(SITE, 'sitemap.xml'), 'w', encoding='utf8', newline='\n') as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
    for u in [URL + '/'] + urls:
        f.write(f'  <url><loc>{e(u)}</loc></url>\n')
    f.write('</urlset>\n')
with open(os.path.join(SITE, 'robots.txt'), 'w', encoding='utf8', newline='\n') as f:
    f.write(f'User-agent: *\nAllow: /\nDisallow: /notes/\nSitemap: {URL}/sitemap.xml\n')
print(len(urls), 'pages')
