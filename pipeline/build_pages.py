"""Write real HTML pages that search engines and AI tools can read without running JavaScript.
python build_pages.py   creates site/about, site/subjects/*, site/revision-notes/*, sitemap.xml and robots.txt."""
import html, json, os, re, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'site')
URL = 'https://beforexams.netlify.app'
L = json.load(open(os.path.join(SITE, 'assets', 'library.json'), encoding='utf8'))
EXAMS = json.load(open(os.path.join(ROOT, 'pipeline', 'exams.json'), encoding='utf8'))
open(os.path.join(SITE, 'assets', 'exams.js'), 'w', encoding='utf8', newline='\n').write('window.BE_EXAMS=' + json.dumps(EXAMS, ensure_ascii=False, separators=(',', ':')) + ';\n')
AUTHORS = ['DusboyevC', 'Magnetars']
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
          + foot_col('BeforeExams', [('About and authors', '/about/', ''), ('All revision notes', '/revision-notes/', ''), ('My account', '/#/account', ''), ('Mock tests', '/#/account', '')])
          + '</div><p class="foot-note">Past papers and mark schemes © Cambridge University Press &amp; Assessment. BeforeExams is an independent study site, not affiliated with Cambridge.</p>'
          '<div class="foot-bar"><span>© 2026 BeforeExams v3.0. Made by <b>DusboyevC</b> and <b>Magnetars</b>.</span><nav class="foot-legal" aria-label="Policies"><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/security/">Security</a><a href="/cookies/">Cookies and storage</a></nav></div></div></footer>')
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


def page(path, title, description, body, data=None):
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
<link rel="canonical" href="{canon}">
<meta property="og:image" content="https://beforexams.netlify.app/assets/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://beforexams.netlify.app/assets/og.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#0b0f0d"><link rel="apple-touch-icon" href="/assets/icons/icon-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@500;600;700&display=swap">
<link rel="stylesheet" href="/assets/style.css">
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
    out = os.path.join(SITE, path.strip('/').replace('/', os.sep), 'index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf8', newline='\n').write(doc)
    return canon


def counts(key):
    return sum(r[1] == key for r in L['papers']), sum(r[1] == key for r in L['topicals']), [n for n in L['notes'] if n[0] == key]


urls = []
for d in ('subjects', 'revision-notes', 'about', 'privacy', 'terms', 'security', 'cookies'):
    shutil.rmtree(os.path.join(SITE, d), ignore_errors=True)

papers, topicals = len(L['papers']), len(L['topicals'])
subject_rows = ''.join(
    f'<tr><td><a href="{subject_path(s)}"><b>{e(level_name(s))} {e(s["name"])}</b></a></td><td class="font-code">{e(s["code"])}</td><td>{counts(s["key"])[1]}</td><td>{counts(s["key"])[0]}</td><td>{len(counts(s["key"])[2])}</td></tr>'
    for s in L['subjects'])
faq = [
    ('What is BeforeExams?', 'BeforeExams is a completely free revision platform for Cambridge IGCSE and AS & A Level students: past papers with mark schemes, topical questions by syllabus topic, revision notes, multiple choice practice, a worksheet maker, a grade calculator and timed mock tests.'),
    ('Is it really free?', 'Yes, completely. No subscription, no trial and no paywall.'),
    ('Do I need an account?', 'No. A free account saves your scores, the years you tick done, your starred questions and your marks per question on every device.'),
    ('What is marking question by question?', 'After a mock, or on any past paper, you type your mark for each question. Each question is matched to its topic, so you see which topics cost you marks, and the paper shows your marks from last time when you open it again.'),
    ('Can I keep track of what I have done?', 'Yes. Each topic page has a Done button for every year with a progress bar, and your account lists every topic you have started.'),
    ('Can I save questions for later?', 'Star any multiple choice question in practice or any question in a topical. Starred questions are listed in your account and open at the right page.'),
    ('Why is a question in a topic it does not seem to match?', 'Many Cambridge questions test more than one topic, so each question is placed in every topic it covers. If a question looks out of place, read all of its parts: at least one part is about that topic.'),
    ('Who made BeforeExams?', 'BeforeExams was made by DusboyevC and Magnetars.'),
    ('Which subjects are included?', 'Mathematics, Physics, Chemistry, Biology and Computer Science, at both IGCSE and AS & A Level.'),
    ('Which years are included?', 'Cambridge series from 2015 to 2026: Feb/March, May/June and Oct/Nov, wherever Cambridge published the paper.'),
    ('Is BeforeExams part of Cambridge?', 'No. BeforeExams is an independent study site. Past papers and mark schemes are © Cambridge University Press & Assessment.'),
]
about = f'''<h1 class="hero">About BeforeExams</h1>
<p class="free-note">Completely free: every paper, topical, worksheet and practice question. No subscription, no trial, no paywall.</p>
<p class="lede">BeforeExams is a free revision platform for Cambridge IGCSE and AS &amp; A Level students. It brings together {papers:,} past papers from 2015 to 2026, {topicals} topical question sets, {len(L['notes'])} revision notes, timed mock tests and score tracking.</p>
<div class="panel makers"><p class="label-caps eyebrow" style="margin:0">Made by</p><div class="makers-row"><div class="maker-person"><img class="maker-photo" src="/assets/dusboyevc.webp" alt="DusboyevC" width="112" height="112" loading="lazy"><h3 class="font-brand maker-name">DusboyevC</h3></div><div class="maker-person maker-lower"><img class="maker-photo" src="/assets/magnetars.webp" alt="Magnetars" width="92" height="92" loading="lazy"><h3 class="font-brand maker-name">Magnetars</h3></div></div><p class="makers-text">BeforeExams was made to make Cambridge revision faster: the right questions, grouped by topic, with the mark scheme one click away and your progress in one place.</p></div>
<h2 class="explain-title">What's inside</h2>
<div class="panel table-wrap"><table class="tbl"><thead><tr><th>Subject</th><th>Syllabus</th><th>Topicals</th><th>Past papers</th><th>Notes</th></tr></thead><tbody>{subject_rows}</tbody></table></div>
<h2 class="explain-title">Questions</h2><div class="faq-groups"><section class="faq-group"><div class="faq">{''.join(f'<details class="faq-item"{" open" if i < 2 else ""}><summary>{e(q)}</summary><p>{e(a)}</p></details>' for i, (q, a) in enumerate(faq))}</div></section></div>
<h2 class="explain-title">Contact</h2><p class="contact-links"><span>Instagram: <a href="https://www.instagram.com/dusboyevc" rel="noopener">@dusboyevc</a></span><span>Telegram: <a href="https://t.me/dusboyevc" rel="noopener">@dusboyevc</a></span><span>Email: <a href="mailto:dusboyevc@gmail.com">dusboyevc@gmail.com</a></span></p>'''
urls.append(page('/about/', 'About BeforeExams: who made it and what is inside',
                 f'BeforeExams was made by DusboyevC and Magnetars. A free Cambridge IGCSE and A Level revision platform with {papers:,} past papers, topical questions, notes and mock tests.', about,
                 {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faq]}))

for s in L['subjects']:
    np_, nt, notes = counts(s['key'])
    t = subject_title(s)
    links = ''.join(f'<li><a href="{note_path(n)}">{e(n[2])}</a></li>' for n in notes)
    topics = ''.join(f'<li>{e(x["name"])}</li>' for x in s.get('topics', []))
    g = EXAMS.get(s['key'])
    alevel = g and 'as' in g['papers'][0]
    guide = '' if not g else ('<h2 class="explain-title">Exam structure</h2><ul class="static-list">' + ''.join(f'<li>{e(r)}</li>' for r in g['routes']) + '</ul><div class="panel table-wrap" style="margin-top:14px"><table class="tbl"><thead><tr><th>Paper</th><th>Time</th><th>Marks</th>'
        + ('<th>AS weight</th><th>A Level weight</th>' if alevel else '<th>Weight</th>') + '<th>Covers</th></tr></thead><tbody>'
        + ''.join(f'<tr><td><b>Paper {p["n"]}</b><small>{e(p["name"])}</small></td><td>{e(p["time"])}</td><td>{p["marks"]}</td>' + (f'<td>{e(p["as"]) or "–"}</td><td>{e(p["a"]) or "–"}</td>' if alevel else f'<td>{e(p["weight"])}</td>') + f'<td>{e(p["covers"])}</td></tr>' for p in g['papers'])
        + f'</tbody></table></div><p class="st-note">From the Cambridge syllabus for {e(g["syllabus"])}.</p>')
    body = f'''<p class="label-caps eyebrow">{e(level_name(s))}</p><h1 class="hero">{e(t)}</h1>
<p class="lede">{np_} past papers with mark schemes, {nt} topical question sets and {len(notes)} revision notes for {e(t)}, from 2015 to 2026.</p>
<p><a class="mini primary" href="/#/?subject={s['key']}">Open topical questions</a> <a class="mini" href="/#/?subject={s['key']}&amp;mode=papers">Open past papers</a></p>
{guide}
{f'<h2 class="explain-title">Revision notes</h2><ul class="static-list">{links}</ul>' if notes else ''}
{f'<h2 class="explain-title">Topics</h2><ul class="static-list">{topics}</ul>' if topics else ''}'''
    urls.append(page(subject_path(s), f'{t}: past papers, topicals and notes | BeforeExams',
                     f'{t} past papers with mark schemes, topical questions and revision notes from 2015 to 2026.', body,
                     {'@context': 'https://schema.org', '@type': 'Course', 'name': t, 'description': f'Revision resources for {t}.', 'provider': {'@type': 'Organization', 'name': 'BeforeExams', 'url': URL}}))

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
<p class="lede">BeforeExams is a free study site. This page says what we keep, why, and how to remove it. Last updated 13 November 2026.</p>
<h2 class="explain-title">Without an account</h2>
<p class="lede">You can use the library, revision notes, practice, worksheets and the grade calculator without giving us anything. We count visits and actions (for example questions answered, mocks started and worksheets made) as daily totals only. We also count which country visits come from, worked out from your browser&rsquo;s language and time zone, never from your IP address. No names, emails or IP addresses go into those totals.</p>
<h2 class="explain-title">If you make an account</h2>
<ul class="static-list"><li>Your email address, your name and a protected form of your password, if you set one.</li><li>A profile photo, if you add one.</li><li>The level, subjects, exam dates and target you choose to add.</li><li>The scores and mock results you log, including your marks for each question if you mark a paper question by question.</li><li>The years you tick as done, the questions you star, the multiple choice questions you answered wrong (so you can retry them) and the days you used the site (for your Activity squares).</li></ul>
<p class="lede">We use these only to run your account and show your own progress. Other students can&rsquo;t see them. The people who run BeforeExams can see account emails, names, chosen subjects and sign-up dates, to look after the site. We don&rsquo;t sell your data or show adverts.</p>
<h2 class="explain-title">Profile photos</h2>
<p class="lede">If you add a photo, it is shrunk to a small square in your browser before upload and stored at a web address that isn&rsquo;t listed anywhere. Anyone who has that exact address could open it, so only add a photo you are happy for others to see. You can remove or replace it at any time.</p>
<h2 class="explain-title">Mistake reports</h2>
<p class="lede">If you report a mistake, we keep what you wrote and which paper it was about. The report isn&rsquo;t linked to your account, so please don&rsquo;t put personal details in it.</p>
<h2 class="explain-title">Saved on your device</h2>
<p class="lede">The site saves some things in your browser: your login, last subject, a running mock test, recently opened papers, whether snow is on, and your ticks, stars and marks so they work without an account. The full list is on the <a href="/cookies/">cookies and storage</a> page. You can clear them in your browser settings. We don&rsquo;t use advertising or tracking cookies.</p>
<h2 class="explain-title">Keeping it safe</h2>
<p class="lede">Passwords are stored only in protected form by our account provider, and each student can read and change only their own data. The <a href="/security/">security</a> page explains how, and how to report a problem.</p>
<h2 class="explain-title">Services we use</h2>
<ul class="static-list"><li>Supabase stores accounts, scores, saved marks and profile photos.</li><li>Netlify hosts the website.</li><li>Cloudflare hosts the past paper files and the home page pictures.</li><li>Google Fonts supplies the fonts, so your browser connects to Google when a page loads.</li><li>jsDelivr and cdnjs deliver two open-source code libraries (for accounts and for showing PDFs), so your browser connects to them too.</li></ul>
<p class="lede">These services handle data only so the site can work, and they may process it outside your country.</p>
<h2 class="explain-title">Deleting your data</h2>
<p class="lede">Email us from your account&rsquo;s address and we&rsquo;ll delete your account, scores, saved marks and photo. If you are under the age where your country requires a parent&rsquo;s permission, please ask a parent or guardian before making an account.</p>
<h2 class="explain-title">Contact</h2>
<p class="lede">Email: <a href="mailto:dusboyevc@gmail.com">dusboyevc@gmail.com</a></p>'''
urls.append(page('/privacy/', 'Privacy policy | BeforeExams', 'What BeforeExams keeps, why, and how to delete your account and data.', privacy))

terms = '''<h1 class="hero">Terms of use</h1>
<p class="lede">These are the simple rules for using BeforeExams. By using the site you agree to them. Last updated 13 November 2026.</p>
<h2 class="explain-title">What BeforeExams is</h2>
<p class="lede">A free study site for Cambridge IGCSE and AS &amp; A Level students. Everything on it is free to use for your own revision. We may change, add or remove features at any time.</p>
<h2 class="explain-title">Past papers and mark schemes</h2>
<p class="lede">Past papers and mark schemes are &copy; Cambridge University Press &amp; Assessment. BeforeExams is an independent study site and is not part of or approved by Cambridge. Use the papers for personal study. Please don&rsquo;t download the library in bulk, copy it to another website or sell it.</p>
<h2 class="explain-title">The site password</h2>
<p class="lede">Papers and topical PDFs ask for a site password. Please don&rsquo;t post it publicly. Share the site instead, and your friends can ask for it the same way you did.</p>
<h2 class="explain-title">Your account</h2>
<ul class="static-list"><li>One account per person. Keep your password to yourself.</li><li>You are responsible for what happens on your account. If you think someone else has used it, change your password and tell us.</li><li>If you are under the age where your country requires a parent&rsquo;s permission, ask a parent or guardian before making an account.</li><li>You can ask us to delete your account at any time.</li></ul>
<h2 class="explain-title">Fair use</h2>
<p class="lede">Don&rsquo;t try to break, overload or get around the site&rsquo;s protections, open other students&rsquo; data, send automated traffic or spam the mistake reports. We may close accounts that do. Found a security problem? Please tell us instead, as described on the <a href="/security/">security</a> page.</p>
<h2 class="explain-title">Mistakes</h2>
<p class="lede">We check our topic sorting, labels, notes and tips carefully, but mistakes can happen. The site is provided as it is, without guarantees, and we can&rsquo;t be responsible for exam results. If you spot a mistake, use <b>Report a mistake</b> on any paper.</p>
<h2 class="explain-title">Contact</h2>
<p class="lede">Email: <a href="mailto:dusboyevc@gmail.com">dusboyevc@gmail.com</a></p>'''
urls.append(page('/terms/', 'Terms of use | BeforeExams', 'The simple rules for using BeforeExams, the free Cambridge past paper site.', terms))

security = '''<h1 class="hero">Security</h1>
<p class="lede">How BeforeExams protects your account and data, and how to tell us about a problem. Last updated 13 November 2026.</p>
<h2 class="explain-title">How we protect you</h2>
<ul class="static-list"><li><b>Encrypted connection.</b> Every page loads over HTTPS, and browsers are told never to use an unencrypted connection to this site.</li>
<li><b>Passwords.</b> Accounts are run by Supabase. Your password is stored only in protected (hashed) form, so nobody at BeforeExams can see it.</li>
<li><b>Only your own data.</b> Database rules let each student read and change only their own profile, scores, marks and photo.</li>
<li><b>Locked PDFs.</b> Paper files open only through links that are signed for you and expire after one hour. The site password is checked on our server, not in the website&rsquo;s code.</li>
<li><b>Strict browser rules.</b> The site tells your browser exactly which code it may load, blocks other sites from embedding it, and turns off the camera, microphone and location for it.</li>
<li><b>Less data to lose.</b> No adverts, no tracking cookies, and no IP addresses in our visit counts. See the <a href="/privacy/">privacy policy</a>.</li></ul>
<h2 class="explain-title">What you can do</h2>
<ul class="static-list"><li>Use a password you don&rsquo;t use anywhere else.</li><li>Log out when you use a shared or school computer.</li><li>We will never ask for your password by email or message.</li></ul>
<h2 class="explain-title">Report a security problem</h2>
<p class="lede">If you find a weakness, email <a href="mailto:dusboyevc@gmail.com">dusboyevc@gmail.com</a> with what you found and how to see it. Please don&rsquo;t open or change other students&rsquo; data, don&rsquo;t slow the site down, and give us time to fix it before telling anyone else. We reply within a few days and will thank you on this page if you like. Our contact details are also in <a href="/.well-known/security.txt">security.txt</a>.</p>'''
urls.append(page('/security/', 'Security | BeforeExams', 'How BeforeExams protects your account and data, and how to report a security problem.', security))

cookies = '''<h1 class="hero">Cookies and storage</h1>
<p class="lede">BeforeExams uses no advertising or tracking cookies. To work, it saves a few things in your own browser (local storage). Nothing here is sold or shared. Last updated 13 November 2026.</p>
<h2 class="explain-title">What is saved in your browser</h2>
<div class="table-wrap"><table class="tbl"><thead><tr><th>What</th><th>Why</th></tr></thead><tbody>
<tr><td>Your login</td><td>Keeps you signed in, for up to 10 days. Removed when you log out.</td></tr>
<tr><td>Site password time</td><td>Remembers when you last entered the site password, so an account asks only once every 15 days. The password itself is not saved.</td></tr>
<tr><td>Level, last subject and library view</td><td>Opens the library where you left it.</td></tr>
<tr><td>Ticks, stars, wrong answers and marks</td><td>Your progress, so it works without an account. With an account it is also saved to your account.</td></tr>
<tr><td>Recently opened papers and last PDF page</td><td>The &ldquo;Continue where you left off&rdquo; row, and opening a PDF on the page you stopped.</td></tr>
<tr><td>A running mock test</td><td>So a timed mock survives a reload.</td></tr>
<tr><td>Snow on or off</td><td>Your choice for the winter snow.</td></tr>
<tr><td>Hidden banners and tips</td><td>So a banner you closed stays closed.</td></tr>
<tr><td>Visit counter</td><td>Lets us count one visitor per day, without knowing who you are.</td></tr>
</tbody></table></div>
<h2 class="explain-title">Other services</h2>
<p class="lede">Your browser also connects to Google Fonts, jsDelivr and cdnjs to load fonts and two code libraries, and to Supabase and Cloudflare for accounts and paper files. They may log basic technical details, as any website does. See the <a href="/privacy/">privacy policy</a>.</p>
<h2 class="explain-title">Clearing it</h2>
<p class="lede">Log out to remove your login. To remove everything, clear this site&rsquo;s data in your browser settings. Your ticks and marks stay in your account if you have one.</p>'''
urls.append(page('/cookies/', 'Cookies and storage | BeforeExams', 'BeforeExams uses no tracking cookies. What the site saves in your browser and why.', cookies))

with open(os.path.join(SITE, 'sitemap.xml'), 'w', encoding='utf8', newline='\n') as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
    for u in [URL + '/'] + urls:
        f.write(f'  <url><loc>{e(u)}</loc></url>\n')
    f.write('</urlset>\n')
with open(os.path.join(SITE, 'robots.txt'), 'w', encoding='utf8', newline='\n') as f:
    f.write(f'User-agent: *\nAllow: /\nDisallow: /notes/\nSitemap: {URL}/sitemap.xml\n')
print(len(urls), 'pages')
