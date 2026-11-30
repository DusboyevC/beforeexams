"""Difficulty for each question, from what Cambridge examiners wrote about it (pipeline/er_comments/<subject>.json).
"Few candidates...", "proved challenging", "a large proportion chose the wrong option" -> hard;
"well answered", "most candidates answered correctly", "straightforward" -> easy; a comment that says neither -> medium.
Questions with no examiner comment get no label (never a guess).
Writes site/assets/diff/<subject>.json = { "9702/11/M/J/26 Q1": "e" | "m" | "h" } and prints coverage per subject.
Run from pipeline/:  ..\\.venv\\Scripts\\python.exe difficulty.py"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "er_comments")
OUT = os.path.join(os.path.dirname(HERE), "site", "assets", "diff")

HARD = [r"\bfew candidates\b", r"\bonly a (small )?minority\b", r"\ba minority of candidates\b", r"\bmany candidates (were unable|did not|could not|failed|struggled|found)",
        r"\bmost candidates (did not|were unable|could not)", r"\b(large|high|significant) (proportion|number) of (the )?candidates (chose|selected|gave|opted|were unable|did not)",
        r"\bproved (to be )?(very |particularly |quite )?(challenging|difficult|demanding)", r"\bfound (this|it|the question) (very |particularly |quite )?(difficult|challenging|demanding|hard)",
        r"\bpoorly answered\b", r"\bmost demanding\b", r"\bleast (well|successfully) answered\b", r"\bincorrect (options?|answers?|responses?) (were|was) (popular|common|frequently)",
        r"\bmore candidates (chose|selected) (option )?[a-d]\b", r"\bdiscriminat", r"\bonly the (strongest|most able|best)",
        r"\bfound (this|the)( question| part| item)? (very |particularly |quite )?(challenging|difficult|demanding|hard)", r"\bchallenging\b",
        r"\b(incorrect|wrong) (answer|option|response)s? ([a-d] )?(was|were) (commonly|often|frequently|widely) (chosen|selected|given)",
        r"\bfewer than half\b", r"\bless than half\b",
        r"\bmany candidates (chose|selected|gave|opted for) (the )?(incorrect|wrong)", r"\bonly (the )?(stronger|strongest|more able|most able|better|best) candidates",
        r"\bfound (this|the|it)( question| part| item)? to be (very |particularly |quite )?(difficult|challenging|demanding|hard)",
        r"\bfound (this|it) (a |an )?(very |particularly |quite )?(difficult|challenging|demanding|hard)",
        r"\b(over|more than) half (of )?(the )?candidates (chose|selected|gave|opted for) (the )?(an )?(incorrect|wrong)", r"\bmany (of the )?candidates (selected|chose) (option |answer )?[A-D]\b"]
EASY = [r"\bwell answered\b", r"\banswered (well|correctly) by (most|the majority|nearly all|almost all)", r"\b(most|the majority of|nearly all|almost all) (of the )?candidates (answered|got|chose|selected|gave|identified) (this )?(correctly|the correct|well|option)",
        r"\b(was|proved|is) (a )?(very |fairly |relatively |quite )?(straightforward|accessible)\b", r"\b(high|large) proportion of candidates (answered|chose|selected) (correctly|the correct)", r"\bvery few (errors|problems|difficulties)\b",
        r"\bmost candidates (were able|could|knew|recognised|realised)", r"\bwas (very )?(easy|simple) for\b", r"\bcaused (few|little) (problems|difficulty)",
        r"\b(almost|nearly) all (of )?(the )?candidates (could|were able|gave|stated|knew|answered|chose|selected|identified|recognised)",
        r"\bthe correct (answer|option|response) was (chosen|selected|given) by (most|the majority|nearly all|almost all)", r"\bmost candidates gave the correct",
        r"\b(the )?majority of (the )?candidates (calculated|answered|chose|selected|identified|recognised|gave|realised|knew|could|were able)",
        r"\bmost candidates answered (this|the) (question|item) correctly",
        r"\b(most|the majority|nearly all|almost all)( of)?( the)? candidates (answered|got) (this |the )?(question |item )?correctly"]   # listed twice on purpose: it outweighs a note about the wrong answer some chose
HARD_RE = [re.compile(p, re.I) for p in HARD]
EASY_RE = [re.compile(p, re.I) for p in EASY]


PCT = re.compile(r"(\d{1,3}(?:\.\d)?) ?(?:per ?cent|%) of (?:the |all )?candidates (?:chose|selected|gave|answered|identified|got)(?: this)?(?: question)? (?:the )?(?:correct|correctly|right)", re.I)
FRAC = {"four fifths": 80, "three quarters": 75, "two thirds": 67, "three fifths": 60, "half": 50, "two fifths": 40, "a third": 33, "one third": 33, "a quarter": 25, "one fifth": 20}
FRAC_RE = re.compile(r"\b(?:over |almost |nearly |about |around |just over |under |fewer than )?(" + "|".join(FRAC) + r") of (?:the |all )?candidates (?:chose|selected|gave|answered)(?: this question)? (?:the )?(?:correct|correctly)", re.I)


FRAC_BAD = re.compile(r"\b(?:over |almost |nearly |about |around |just over |more than )?(" + "|".join(FRAC) + r") of (?:all |the )?candidates (?:incorrectly|wrongly|chose (?:the )?(?:an )?incorrect|choosing this|selected (?:an )?incorrect)", re.I)


def level(text):
    m = PCT.search(text)   # the examiner gave the share who got it right: that decides
    pct = float(m.group(1)) if m else None
    if pct is None:
        f = FRAC_RE.search(text); pct = FRAC[f.group(1).lower()] if f else None
    if pct is None:   # the share who got it WRONG ("almost two thirds of all candidates incorrectly ..."), not just the weaker ones
        b = FRAC_BAD.search(text); pct = 100 - FRAC[b.group(1).lower()] if b else None
    if pct is not None:
        return "e" if pct >= 70 else "h" if pct < 40 else "m"
    if re.search(r"\bno candidates? (answered|chose|selected|got)", text, re.I): return "h"
    h = sum(1 for r in HARD_RE if r.search(text))
    e = sum(1 for r in EASY_RE if r.search(text)) + (1 if re.search(r"\bmost candidates answered (this|the) (question|item) correctly", text, re.I) else 0)
    if h > e: return "h"
    if e > h: return "e"
    return "m"


def main():
    os.makedirs(OUT, exist_ok=True)
    total = {}
    for name in sorted(os.listdir(SRC)):
        if not name.endswith(".json"): continue
        subject = name[:-5]
        data = json.load(open(os.path.join(SRC, name), encoding="utf8"))
        out = {}
        for topic, rows in data.items():
            for label, text in rows:
                lv = level(text)
                old = out.get(label)
                out[label] = max([old, lv], key=lambda x: {"h": 2, "e": 1, "m": 0, None: -1}[x]) if old else lv   # a question in several topics keeps its strongest signal
        json.dump(out, open(os.path.join(OUT, subject + ".json"), "w", encoding="utf8"), separators=(",", ":"), sort_keys=True)
        c = {k: sum(1 for v in out.values() if v == k) for k in "emh"}
        total[subject] = c
        print(f"{subject:14} {len(out):6} questions   easy {c['e']:5}  medium {c['m']:5}  hard {c['h']:5}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
