@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\user\Downloads\BeforeExams-project\pipeline\upload_list.ps1 C:\Users\user\Downloads\BeforeExams-project\pipeline\cut_upload_list.txt > C:\Users\user\Downloads\BeforeExams-project\pipeline\cut_upload.log 2>&1
