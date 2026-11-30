@echo off
cd /d C:\Users\user\Downloads\BeforeExams-project\pipeline
..\.venv\Scripts\python.exe cutfix.py cutfix_applied.json dry_candidates.txt > cutfix_applied.log 2>&1
..\.venv\Scripts\python.exe cutfix.py cutfix_noorig.json cut_noorig.txt >> cutfix_applied.log 2>&1
echo ALL DONE >> cutfix_applied.log
