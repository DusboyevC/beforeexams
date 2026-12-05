# Checking written multiple choice explanations

You review explanations another helper wrote, and fix the wrong ones. Read `HELPER.md` (same folder) first: the same
writing rules apply.

## For each batch you are given
1. Read `batches/<BATCH>.json` (the questions; `ans` is the OFFICIAL letter and always correct) and `out/<BATCH>.json`
   (the explanations). Also read `out/<BATCH>.flags.json` if it exists: those are questions the writer was unsure of.
2. Pictures: `pics/<BATCH>/` already holds a PNG for every diagram question (if any is missing, run
   `cd /e/BeforeExams-project/pipeline/explain && PYTHONIOENCODING=utf8 ../../.venv/Scripts/python.exe tools.py render <BATCH>`).
   Look at the picture of every diagram question and every flagged question.
3. Check every explanation: the science is right, every number and fact belongs to the official option, the working
   reaches the official letter, it ends with "so the answer is X." with the official letter, and it is clear to a
   15–18 year old. Rewrite any that are wrong, vague, or describe a different option. Leave good ones exactly as they are.
4. Write the corrected `out/<BATCH>.json` (Write tool, UTF-8, all questions). If you settled a flagged question, remove
   it from the flags file; delete the flags file if it becomes empty. Keep in the flags file only questions that are
   truly broken (picture cut off, options missing), with a short reason.
5. Run `../../.venv/Scripts/python.exe tools.py check <BATCH>`; it must report 0 problems.
6. Append the batch id on its own line to `verified.txt`.

Reply with one line per batch: the batch id, how many explanations you rewrote, and what was wrong most often.
