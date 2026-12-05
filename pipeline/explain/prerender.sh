# render the pictures of every batch that has no pics folder yet, newest batches first
cd /e/BeforeExams-project/pipeline/explain
for f in batches/b*.json; do b=$(basename $f .json); [ -d pics/$b ] && continue
  PYTHONIOENCODING=utf8 ../../.venv/Scripts/python.exe - "$b" <<'PY'
import json,sys,tools
b=sys.argv[1]; rows=json.load(open('batches/%s.json'%b,encoding='utf8'))
lab={r['src'] for r in rows if r.get('diagram')}
import os; os.makedirs('pics/'+b,exist_ok=True)
if lab: tools.render(b,lab)
PY
done > /dev/null 2>&1; echo done
