@echo off
cd /d C:\Users\user\Downloads\BeforeExams-project\pipeline
..\.venv\Scripts\python.exe cutscan.py cut_unexplained.json cut_unexplained_scan.txt > cut_unexplained.log 2>&1
echo ALL DONE >> cut_unexplained.log
