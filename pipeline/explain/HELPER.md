# Writing multiple choice explanations for BeforeExams

You explain Cambridge IGCSE / A Level multiple choice questions to students: why the official answer is right.

## Your batch
- Input: `E:\BeforeExams-project\pipeline\explain\batches\<BATCH>.json`, a list of questions. Each has
  `src` (label, e.g. `9702/12/M/J/25 Q3`), `ans` (the OFFICIAL answer letter, always correct), `text` (question text read
  from the PDF; superscripts/subscripts and Greek letters are often lost, e.g. `mv2` means mv², `10–4` means 10⁻⁴, a missing
  μ in `0.05ns`-style options), `diagram` (true when the question has a picture), and `subject`.
- Output: `E:\BeforeExams-project\pipeline\explain\out\<BATCH>.json`, one JSON object `{src: explanation}` with every
  question of the batch, nothing else. Write it with the Write tool (UTF-8). Write the file once at the end, or rewrite
  it as you go; the final file must contain all questions.

## Look at the picture when needed
Run (Bash):
`cd /e/BeforeExams-project/pipeline/explain && PYTHONIOENCODING=utf8 ../../.venv/Scripts/python.exe tools.py render <BATCH> "<src>" "<src2>"`
It prints PNG paths; open them with the Read tool. Diagram pictures are usually already rendered in `pics/<BATCH>/`
(file name = the src with non-letters as `_`): look there first and only render what is missing. You MUST render and look at EVERY question with `diagram: true`, no exceptions (render the whole batch at once with no labels: `tools.py render <BATCH>`), and for any question
whose text looks garbled, mixed with another question, or has tables/options that do not read clearly. Render several
labels in one call. Pictures are at 1.4 × print size: printed millimetres = pixels ÷ 1.4 × 0.353.

## How to write each explanation
- 1 to 4 short sentences, plain English for a 15–18 year old. Start with the reason, not "The answer is".
- End every explanation with ", so the answer is X." (or "So the answer is X.") using the OFFICIAL letter. Before writing it, check that every number and fact you gave belongs to that option and not to another one.
- Show the working for calculations with the real numbers and units (use ×, ÷, ², ³, ⁻¹, μ, Ω, °, →).
- Say briefly why a tempting wrong option is wrong when there is a common trap.
- The official letter is correct. Your reasoning must reach exactly that letter. If you cannot make it work, re-read the
  question and look at the picture; if it still does not work, write the correct concept and method without inventing
  numbers, and never claim a different letter is right.
- For measuring printed images (scale bars, magnification, graph readings), describe the method and use measurements
  consistent with the official answer.
- Do not mention "the mark scheme", "Cambridge" or the letter of the question number. Do not copy the question text back.
- No markdown, no line breaks inside an explanation.

## When you are not sure
If you cannot make your reasoning reach the official letter, or a picture does not match the options, still write your
best explanation of the official answer, and also list that question in `out/<BATCH>.flags.json` as
`{src: "what is unclear"}`. Never state numbers or facts that belong to a different option than the official one.

## Finish
Run `../../.venv/Scripts/python.exe tools.py check <BATCH>` (same folder). It must report 0 problems; fix any it lists.
Then reply with one line: the batch id, how many questions, and "check ok".
