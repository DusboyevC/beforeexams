"""Revision notes as ready-made PDF files, so "Download PDF" saves a file straight away instead of opening the print dialog.
python build_notes_pdf.py           builds what changed: one PDF per topic and one per subject (every topic), in site/notes-pdf/
python build_notes_pdf.py --all     rebuilds every PDF
Uses Chrome (headless) to print the same page the site used to send to the print dialog: the site's note styles, light colours."""
import json, os, subprocess, sys, tempfile, shutil, html
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'site')
OUT = os.path.join(SITE, 'notes-pdf')
CHROME = next((p for p in (r'C:\Program Files\Google\Chrome\Application\chrome.exe',
                           r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
                           os.path.expandvars(r'%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe')) if os.path.exists(p)), None)
LEVEL = {'ig': 'IGCSE', 'al': 'AS & A Level'}
STYLE = ('html,body{background:#fff!important;color:#1a1a18}body{margin:0;padding:0}main.page::before{display:none!important}'
         '.notes{font-size:11pt;line-height:1.55;color:#1a1a18}.notes h1{font-size:18pt;margin:0 0 8pt}'
         '.pn-topic{break-before:page}.pn-topic:first-of-type{break-before:auto}'
         '.pn-cover{margin:0 0 18pt;padding-bottom:10pt;border-bottom:1px solid #ccc;font:600 10pt/1.4 system-ui,sans-serif;color:#555}'
         '@page{margin:16mm 15mm}')


def page(title, cover, parts):
    css = 'file:///' + os.path.join(SITE, 'assets', 'style.css').replace('\\', '/')
    return ('<!doctype html><html><head><meta charset="utf-8"><title>' + html.escape(title) + '</title>'
            '<link rel="stylesheet" href="' + css + '"><style>' + STYLE + '</style></head><body>'
            '<div class="pn-cover">' + html.escape(cover) + '</div>'
            + ''.join('<section class="pn-topic notes">' + p + '</section>' for p in parts) + '</body></html>')


def jobs():
    lib = json.load(open(os.path.join(SITE, 'assets', 'library.json'), encoding='utf8'))
    subs = {s['key']: s for s in lib['subjects']}
    by = {}
    for n in lib['notes']:
        by.setdefault(n[0], []).append(n)
    for key, notes in by.items():
        s = subs.get(key)
        if not s:
            continue
        cover = f"{LEVEL['ig' if s.get('level') == 'ig' else 'al']} · {s['name']} {s['code']} · Revision notes · BeforeExams (free at beforexams.netlify.app)"
        srcs = [os.path.join(SITE, n[3].lstrip('/').replace('/', os.sep)) for n in notes]
        for n, src in zip(notes, srcs):
            slug = n[3].split('/')[-1][:-5]
            yield (os.path.join(OUT, key, slug + '.pdf'), f"{n[2]} · {s['name']} notes · BeforeExams", cover, [src])
        yield (os.path.join(OUT, key, 'all.pdf'), f"{s['name']} revision notes · BeforeExams", cover, srcs)


def build(job, force):
    out, title, cover, srcs = job
    if not force and os.path.exists(out) and os.path.getmtime(out) >= max(os.path.getmtime(p) for p in srcs):
        return 'kept'
    os.makedirs(os.path.dirname(out), exist_ok=True)
    tmp = tempfile.mkdtemp(prefix='benpdf-')
    try:
        src = os.path.join(tmp, 'n.html')
        open(src, 'w', encoding='utf8').write(page(title, cover, [open(p, encoding='utf8').read() for p in srcs]))
        r = subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-first-run', '--no-pdf-header-footer',
                            '--allow-file-access-from-files', '--user-data-dir=' + os.path.join(tmp, 'p'),
                            '--print-to-pdf=' + out, 'file:///' + src.replace('\\', '/')],
                           capture_output=True, timeout=120)
        if not os.path.exists(out) or os.path.getsize(out) < 1000:
            raise RuntimeError(f'{out}: Chrome made no PDF ({r.returncode})')
        return 'built'
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    if not CHROME:
        sys.exit('Chrome not found')
    force = '--all' in sys.argv
    js = list(jobs())
    with ThreadPoolExecutor(max(2, (os.cpu_count() or 4) // 2)) as ex:
        res = list(ex.map(lambda j: build(j, force), js))
    print(f"notes PDFs: {res.count('built')} built, {res.count('kept')} unchanged, {len(js)} in all")
