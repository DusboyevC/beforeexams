"""Find multiple-choice questions filed under the wrong chapter, using two independent signals:
  1. the text: a model that never saw the question (5-fold cross-validation) scores every chapter;
  2. the position: Cambridge MCQ papers follow the syllabus order, so each chapter has a usual band of question numbers.
A question is flagged when the model gives its filed chapter little weight AND another chapter both scores high and fits
the question's position. python mcq_audit.py physics chemistry ...  ->  parts/mcq_audit_<key>.json and a summary"""
import json, os, sys
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import KFold
HERE = os.path.dirname(os.path.abspath(__file__)); ALS = os.path.join(os.path.dirname(HERE), 'als')
sys.path.insert(0, HERE)
from classify_parts import CODE, SES, SRC, clean

MCQ_GROUP = {'physics': ['Paper 1'], 'chemistry': ['Paper 1'], 'biology': ['Paper 1']}


def main(key):
    final = json.load(open(os.path.join(ALS, 'final', key + '.json'), encoding='utf8'))
    texts = {}
    for c in CODE[key]:
        f = os.path.join(ALS, c + '_text.json')
        if os.path.exists(f): texts.update(json.load(open(f, encoding='utf8')))
    alt = os.path.join(HERE, f'texts_{key}.json')
    alt = json.load(open(alt, encoding='utf8')) if os.path.exists(alt) else {}

    def txt(q):
        if q in alt: return clean(alt[q])
        c, comp, var, s, yy, n = SRC.search(q).groups()
        return clean(texts.get(f'{c}_{SES[s]}{yy}_qp_{comp}{var}', {}).get(n, ''))

    def pos(q): return int(SRC.search(q).groups()[5]) / 40
    groups = MCQ_GROUP.get(key) or [g for g in final if g.startswith('Paper 1') or g.startswith('Paper 2')]
    report = []
    for group in groups:
        if group not in final: continue
        tps = final[group]
        labs = {}
        for tp, qs in tps.items():
            for q in qs: labs.setdefault(q, set()).add(tp)
        qs = [q for q in labs if len(txt(q)) > 40]
        topics = sorted(tps)
        band = {}
        for t in topics:
            ps = sorted(pos(q) for q in qs if t in labs[q])
            if len(ps) >= 8: band[t] = (ps[len(ps) // 10] - .05, ps[(len(ps) * 9) // 10] + .05)
        X = [txt(q) for q in qs]
        Y = np.array([[t in labs[q] for t in topics] for q in qs], dtype=int)
        P = np.zeros(Y.shape)
        for tr, te in KFold(5, shuffle=True, random_state=0).split(X):
            vec = TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True, stop_words='english')
            Xtr = vec.fit_transform([X[i] for i in tr]); Xte = vec.transform([X[i] for i in te])
            for j in range(len(topics)):
                if Y[tr, j].sum() < 3: continue
                m = LogisticRegression(max_iter=2000, C=4, class_weight='balanced').fit(Xtr, Y[tr, j])
                P[te, j] = m.predict_proba(Xte)[:, 1]
        for i, q in enumerate(qs):
            best = int(np.argmax(P[i])); bt = topics[best]
            for j, t in enumerate(topics):
                if not Y[i, j] or t == bt: continue
                p_here, p_best = P[i, j], P[i, best]
                inside_own = t in band and band[t][0] <= pos(q) <= band[t][1]
                inside_best = bt in band and band[bt][0] <= pos(q) <= band[bt][1]
                strong_text = p_here < .1 and p_best > .6
                far = t in band and (pos(q) < band[t][0] - .08 or pos(q) > band[t][1] + .08)   # 3+ question numbers outside the chapter's band
                if (strong_text and inside_best) or (p_here < .25 and p_best > .5 and not inside_own and inside_best) or (far and inside_best and p_here < .6):
                    report.append({'q': q, 'group': group, 'filed': t, 'p_filed': round(float(p_here), 3), 'move_to': bt, 'p_best': round(float(p_best), 3),
                                   'also_filed': sorted(labs[q] - {t}), 'position_fits': inside_best, 'text': X[i][:400]})
        print(f'{key} {group}: {len(qs)} questions, {sum(r["group"] == group for r in report)} flagged', flush=True)
    json.dump(report, open(os.path.join(HERE, f'mcq_audit_{key}.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    return report


if __name__ == '__main__':
    for k in sys.argv[1:]:
        r = main(k)
        for x in r[:12]: print('  ', x['q'], '|', x['filed'], '->', x['move_to'], f"({x['p_filed']} vs {x['p_best']})", '|', x['text'][:110])
