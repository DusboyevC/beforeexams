"""Find questions that look like they are in the wrong topic, or missing a topic.
Each question is scored by a model that never saw it (5-fold cross-validation over the subject's questions, one model
per paper group), so the check does not just repeat the old sorting's own opinion.
  wrong:   a filed topic the model gives under 3% and doesn't rank in its top 3
  missing: a topic the model gives over 70% that the question isn't filed under
python topic_check.py chemistry   ->  parts/check_<key>.json (for review) and a summary"""
import json, os, re, sys
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import KFold
HERE = os.path.dirname(os.path.abspath(__file__)); ALS = os.path.join(os.path.dirname(HERE), 'als')
sys.path.insert(0, HERE)
from classify_parts import CODE, SES, SRC, clean


def main(key):
    final = json.load(open(os.path.join(ALS, 'final', key + '.json'), encoding='utf8'))
    texts = {}
    for c in CODE[key]:
        f = os.path.join(ALS, c + '_text.json')
        if os.path.exists(f): texts.update(json.load(open(f, encoding='utf8')))
    alt = os.path.join(HERE, f'texts_{key}.json')   # text read back from the built PDFs (IGCSE: originals lost)
    alt = json.load(open(alt, encoding='utf8')) if os.path.exists(alt) else {}
    def txt(q):
        if q in alt: return clean(alt[q])
        c, comp, var, s, yy, n = SRC.search(q).groups()
        return clean(texts.get(f'{c}_{SES[s]}{yy}_qp_{comp}{var}', {}).get(n, ''))
    report = {'wrong': [], 'missing': []}
    for group, tps in final.items():
        labs = {}
        for tp, qs in tps.items():
            for q in qs: labs.setdefault(q, set()).add(tp)
        qs = [q for q in labs if len(txt(q)) > 60]
        if len(qs) < 50: continue
        topics = sorted(tps)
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
            order = list(np.argsort(-P[i]))
            for j, t in enumerate(topics):
                rank = order.index(j) + 1
                if Y[i, j] and P[i, j] < .03 and rank > 3:
                    report['wrong'].append({'q': q, 'group': group, 'topic': t, 'p': round(float(P[i, j]), 3), 'best': [(topics[k], round(float(P[i, k]), 2)) for k in order[:3]], 'text': X[i][:500]})
                if not Y[i, j] and P[i, j] > .7:
                    report['missing'].append({'q': q, 'group': group, 'topic': t, 'p': round(float(P[i, j]), 3), 'filed': sorted(labs[q]), 'text': X[i][:500]})
        print(f'{key} {group}: {len(qs)} questions, flagged wrong {sum(r["group"] == group for r in report["wrong"])}, missing {sum(r["group"] == group for r in report["missing"])}', flush=True)
    json.dump(report, open(os.path.join(HERE, f'check_{key}.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(key, 'TOTAL wrong', len(report['wrong']), 'missing', len(report['missing']))


if __name__ == '__main__':
    for k in sys.argv[1:]: main(k)
