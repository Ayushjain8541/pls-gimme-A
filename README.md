<div align="center">

# GimmeA

**Practise past papers one question at a time. Come back to the ones you missed.**

[Run locally](#run-locally) · [Try the sample paper](#try-the-sample-paper) · [Import your own](#import-your-own-paper) · [Optional AI](#optional-ai) · [Development](#development)

</div>

![GimmeA library with four module folders and a clipped Computer Organisation paper ready to resume at question 03](docs/images/library.png)

Each module gets a folder. The paper on top opens at your last question, even if you stopped halfway through a written answer. GimmeA saves your papers, drafts and attempts on your computer. **No API key is needed to practise.**

## Inside a paper

The answer sheet shows where you stand. Here, **01** is correct, **02** needs another look and **03** has a saved draft. GimmeA keeps the reference answer and worked explanation hidden until you submit.

![Question 03 of Memory and Representation with a saved choice, a green tick for 01 and a red cross for 02](docs/images/practice.png)

### A second shot at question 02

Open the **Mistake book** to find incorrect and partly correct answers across modules. Select a question, read the explanation and choose **Try again**. A correct answer clears the entry while preserving your earlier attempt.

<p align="center">
  <a href="docs/images/module.png"><img src="docs/images/module.png" width="32%" alt="Module folder with one paper in progress and two ready to start"></a>
  <a href="docs/images/mistake-book.png"><img src="docs/images/mistake-book.png" width="32%" alt="Mistake book linking to question 02 in Memory and Representation"></a>
  <a href="docs/images/feedback.png"><img src="docs/images/feedback.png" width="32%" alt="Question 02 marked incorrect, with the selected answer, correct answer and worked calculation"></a>
</p>

> [!TIP]
> Press <kbd>⌘</kbd> + <kbd>K</kbd> or <kbd>Ctrl</kbd> + <kbd>K</kbd> to find a paper by module code, title or year. On smaller screens, tap **Answer sheet** to jump between questions.

## Run locally

You need **Node.js 26** and **npm**. The sample works without Python or an AI account.

```sh
git clone --branch main https://github.com/Ayushjain8541/pls-gimme-A.git
cd pls-gimme-A
npm ci
npm run build
npm start
```

Open [GimmeA at 127.0.0.1:3000](http://127.0.0.1:3000). The app creates its SQLite database on first use.

## Try the sample paper

[**Memory & Representation**](docs/sample-paper.json) is the six-question paper shown above. It includes single-choice, multiple-select and written questions. Its generated answer key is labelled **unverified**.

1. Choose **New module**. Enter `CS2100` and `Computer Organisation`, then choose **Create module**.
2. Open the folder and choose **Import JSON**. Select the [sample file](docs/sample-paper.json) from your checkout, or paste its raw contents.
3. Choose **Validate JSON** → **Import paper** → **Start practice**.
4. To recreate the progress shown above, submit **B** for both **01** and **02**. Move to **03**, select **C** and wait for **Saved**. Return to **Library** to see your resume sheet.
5. Open **Mistake book** → **Question 02** → **Try again**. Use the explanation to correct your answer and watch the entry disappear.

## Import your own paper

| What you have | Where to start | What you need |
| --- | --- | --- |
| A prepared JSON paper | **Import JSON** → **Validate JSON** | Matching PDFs only if it uses page images |
| An exam PDF and access to an AI chat | **Import JSON** → **Copy conversion prompt** | Your own chat and the original paper, plus the answer key if available |
| A batch of PDFs to convert in GimmeA | **Upload papers** | [PDF support](#pdf-support), an [Anthropic API key and worker](#optional-ai) |

For the chat workflow, send the copied prompt and original PDFs to your chat. Import the returned `paper.json` or paste the complete JSON. Keep any `conversion-report.txt` separate. Check question wording, subparts, equations, diagrams and answer mappings against the originals.

If validation fails, choose **Copy repair prompt** and send it with the previous JSON to the same chat. You can correct and revalidate the file in place. A rejected import creates no paper. Importing identical content with the same sources in the same module returns the existing paper.

<details>
<summary><strong>How marking, skips and retries work</strong></summary>

- **Multiple choice** is marked locally against the supplied key. Feedback includes an explanation for each choice you selected.
- **Written responses** in JSON papers reveal a worked answer for self-review. Self-review awards no marks. **Assess with AI (optional)** requests a provisional grade.
- **Skip for now** leaves the question incomplete. Drawing and unsupported items are excluded from scoring.
- **Try again** retries one question. **Start a new attempt** starts a fresh sitting and keeps the previous one. The mistake book uses the latest answer to each included question in the most recent sitting.

</details>

<details>
<summary><strong>JSON format, answer sources and diagrams</strong></summary>

The import dialog offers **Example JSON** and **JSON schema**. The [format and conversion prompt](src/features/json-import/contract.ts) define all four question types. Use `formatVersion: 1` and preserve each independently answerable part, such as `19(a)(ii)`, with its full shared setup and original options.

Use `official` for a supplied course key and `external_ai` for generated solutions. Validation checks structure and source references. It cannot establish that a solution is correct or detect a diagram omitted from otherwise valid text.

A page block points to a **whole physical PDF page**, counting from 1. It contains no image data.

```json
{ "kind": "page", "document": "question", "page": 3, "alt": "Cache layout diagram" }
```

Attach the corresponding PDF under **Source PDFs** before validation. Check that question pages reveal no solutions. Answer-key pages are restricted to answers and explanations. Plain `questionPages` and `answerPages` citations can link to attached sources but do not display images. Without the required visual, mark a diagram-dependent item as `unsupported`.

</details>

### PDF support

For page images, source transcripts or PDF conversion, install **Python 3.11+** and the PDF dependencies. Substitute your Python executable if needed.

```sh
python3.13 -m venv .venv
.venv/bin/python -m pip install -r scripts/pdf/requirements.txt
```

To extract text locally before conversion, select the PDFs under **Source PDFs** and choose **Download question Markdown** or **Download answer Markdown**. Give the page-marked transcripts to your chat alongside the originals. Check scanned pages, reading order and mathematical symbols against the PDFs.

## Optional AI

GimmeA can use the Claude API for PDF conversion, written assessment and follow-up questions. A Claude chat subscription does not include API credentials.

1. If you do not already have `.env.local`, copy [`.env.example`](.env.example) to `.env.local`. Set `ANTHROPIC_API_KEY` there.
2. Restart the web app. In another terminal, run `npm run worker` from the repository root. Restart both processes after changing the environment.
3. For batch conversion, choose **Upload papers**, add the papers and solutions, review their pairings and confirm preparation. Use **Add solutions** later if a key is missing. You can supply a file or paste solutions and specify their origin.

<details>
<summary><strong>Model settings</strong></summary>

The default model is `claude-haiku-5-5`. Override `ANTHROPIC_MODEL_INGEST`, `ANTHROPIC_MODEL_FEEDBACK` or `ANTHROPIC_MODEL_CHAT` separately. Figure-based questions require models that support image inputs and structured outputs.

</details>

## Storage and privacy

> [!IMPORTANT]
> GimmeA is a single-user app. Keep it bound to the loopback address. It has no authentication for public access.

By default, uploaded files and the SQLite database live in `.data/`, outside version control. Stop the app and worker before backing up the entire directory. If you customised `DATA_DIR` or `DATABASE_PATH`, include both locations.

JSON validation, local marking, self-review and Markdown extraction run on your computer. App-hosted AI operations send the relevant content and responses to Anthropic and can incur API charges. Files you share with a separate chat follow that provider’s privacy terms.

| Input | Limit |
| --- | --- |
| JSON paper | 4 MiB and 500 questions |
| Question or solution PDF | 25 MiB and 100 pages per file |
| Text or Markdown solution | 1 MiB per file |
| Batch upload | 40 files total |

## Development

GimmeA uses Next.js, React, TypeScript, Base UI and SQLite. Run `npm run dev` for live editing. Stop the development server before running the browser suite.

<details>
<summary><strong>Run the checks</strong></summary>

Install the [PDF dependencies](#pdf-support) first. The browser tests run the app and a worker against `.data/e2e/` with a simulated AI provider. They use no API credits.

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

For a live conversion check with your own PDFs and API credentials, follow the [real-paper checklist](docs/verification/real-paper-checklist.md). This command uses the configured provider and can incur charges.

```sh
npm run verify:paper -- --question /absolute/path/paper.pdf --solution /absolute/path/solutions.pdf --origin official --module CS2100
```

</details>

[Implementation notes](docs/implementation-notes.md) · [Design specs](docs/superpowers/specs/) · [Implementation plans](docs/superpowers/plans/)
