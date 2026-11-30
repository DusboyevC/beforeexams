@echo off
cd /d C:\Users\user\Downloads\BeforeExams-project\pipeline
..\.venv\Scripts\python.exe run_list.py clean cut_host_list.txt > cut_clean.log 2>&1
..\.venv\Scripts\python.exe run_list.py relabel cut_host_list.txt > cut_relabel.log 2>&1
type cut_host_list.txt cut_noorig_changed.txt > cut_upload_list.txt
..\.venv\Scripts\python.exe check_cutfix.py cut_upload_list.txt 150 > cut_check.log 2>&1
echo ALL DONE >> cut_check.log
