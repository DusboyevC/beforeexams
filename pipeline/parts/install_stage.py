"""Install a checked staging folder: back up every live file it replaces (to E:\\BE-backup-before-fixes\\<time>),
check library.json only differs in the topicals the stage rebuilt, then copy PDFs and site assets into place.
python install_stage.py <stage dir>"""
import json, os, shutil, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
HOST = os.path.join(os.path.dirname(ROOT), 'BeforeExams'); ASSETS = os.path.join(ROOT, 'site', 'assets')


def main(stage):
    sa = os.path.join(stage, 'assets')
    live = json.load(open(os.path.join(ASSETS, 'library.json'), encoding='utf8'))
    new = json.load(open(os.path.join(sa, 'library.json'), encoding='utf8'))
    assert live['subjects'] == new['subjects'] and live['papers'] == new['papers'] and live['notes'] == new['notes'], 'library: unexpected change outside topicals'
    rebuilt = {f.split('.')[0].split('-')[0] for f in os.listdir(os.path.join(sa, 'pages'))}
    lt = {t[0]: t for t in live['topicals']}; nt = {t[0]: t for t in new['topicals']}
    assert lt.keys() == nt.keys(), 'topical list changed'
    odd = [k for k in lt if (lt[k] != nt[k] or live['years'].get(k) != new['years'].get(k)) and k not in rebuilt]
    assert not odd, f'topicals changed that were not rebuilt: {odd}'
    pdfs = [os.path.join(d, f) for d, _, fs in os.walk(stage) for f in fs if f.endswith('.pdf')]
    back = os.path.join(os.path.dirname(HOST), 'BE-backup-before-fixes', time.strftime('%Y%m%d-%H%M'))
    n_back = 0
    for f in pdfs:
        rel = os.path.relpath(f, stage); dst = os.path.join(HOST, rel)
        if os.path.exists(dst):
            os.makedirs(os.path.dirname(os.path.join(back, rel)), exist_ok=True); shutil.copy2(dst, os.path.join(back, rel)); n_back += 1
    for sub in ('jump', 'pages'):
        for f in os.listdir(os.path.join(sa, sub)):
            dst = os.path.join(ASSETS, sub, f)
            if os.path.exists(dst):
                os.makedirs(os.path.join(back, 'assets', sub), exist_ok=True); shutil.copy2(dst, os.path.join(back, 'assets', sub, f))
    shutil.copy2(os.path.join(ASSETS, 'library.json'), os.path.join(back, 'library.json'))
    for f in pdfs:
        dst = os.path.join(HOST, os.path.relpath(f, stage)); os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy2(f, dst)
    for sub in ('jump', 'pages'):
        for f in os.listdir(os.path.join(sa, sub)):
            shutil.copy2(os.path.join(sa, sub, f), os.path.join(ASSETS, sub, f))
    shutil.copy2(os.path.join(sa, 'library.json'), os.path.join(ASSETS, 'library.json'))
    print(f'installed {len(pdfs)} PDFs and {len(rebuilt)} topicals\' site data; backed up {n_back} replaced PDFs to {back}')


if __name__ == '__main__':
    main(sys.argv[1])
