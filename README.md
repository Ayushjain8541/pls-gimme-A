<div align="center">

# GimmeA

**Practise past papers one question at a time. Fold a corner to come back later.**

[Run locally](#run-locally) · [Deploy on Vercel](#deploy-on-vercel) · [Try the sample paper](#try-the-sample-paper) · [Import your own](#import-your-own-paper) · [Optional AI](#optional-ai) · [Development](#development)

</div>

<picture>
  <source media="(prefers-reduced-motion: no-preference)" srcset="docs/images/library.webp">
  <img src="docs/images/library.png" alt="Four module folders with three papers fanned out of Computer Organisation. A paperclip marks Memory &amp; Representation, ready to resume at question 03.">
</picture>

The clipped paper opens where you left off, even halfway through a written answer. Keep your library on your computer or host a private copy on Vercel. **No API key is needed to practise.**

Hover over a folder or tap its paper count to fan out the papers. Only the sheet under your pointer lifts. If the folder holds more than three papers, swipe through the stack or use <kbd>←</kbd> and <kbd>→</kbd>. Select the module name for the full list or the palette to change the folder colour.

## A question worth keeping

You got **01** right, missed **02** and picked **C** for **03**. But was it a guess? Click or drag the top-right corner of **03** to fold it. Even if you get it right, you can find it again.

![Question 03 with a gold fold and a saved choice. The answer sheet shows a tick on 01, a cross on 02 and a folded corner on 03.](docs/images/practice.png)

### Back to question 02

Open the **Mistake book** from any module. **Mistakes** collects incorrect and partly correct answers, **Folded** keeps the questions you marked, and **Drafts** holds answers you saved without submitting. A question can appear in more than one tab.

<p align="center">
  <a href="docs/images/module.png"><img src="docs/images/module.png" width="32%" alt="Module folder with one paper in progress and two ready to start"></a>
  <a href="docs/images/mistake-book.png"><img src="docs/images/mistake-book.png" width="32%" alt="Mistake book with one mistake, one folded question and one draft. The mistake links to question 02."></a>
  <a href="docs/images/feedback.png"><img src="docs/images/feedback.png" width="32%" alt="Question 02 with a red cross beside 8 bits, a green tick beside 32 bits and the calculation below."></a>
</p>

Choose **Question 02** to see where you went wrong. Select **Try again** and submit a correct answer to clear the mistake. Your previous attempt stays in your history.

### Check your working

After submitting a written answer, choose **Compare on tracing paper**. Drag the crease to reveal more of either answer, or choose **Side by side** to read both in full.

<p align="center">
  <a href="docs/images/tracing-paper.png"><img src="docs/images/tracing-paper.png" width="49%" alt="A draggable crease separates the reference answer about zero-based addresses from the student's working."></a>
  <a href="docs/images/completion.png"><img src="docs/images/completion.png" width="49%" alt="Completed paper stamped in red, with 6 of 6 answered, 4 of 5 correct, one mistake and one folded question."></a>
</p>

The **Completed** stamp means you finished the paper. Here, **6/6** questions were answered and **4/5** graded answers were correct. The written response was for self-review, so it stays out of the score. The sample key is unverified, which makes the score provisional.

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

## Deploy on Vercel

This repository is connected to the `gimmea` project on Vercel. Pushing to `main` starts a production build of both services. Vercel updates the live site when the build succeeds.

### Set up your own deployment

[vercel.json](vercel.json) defines two [Vercel services](https://vercel.com/docs/services). Next.js handles the website and every public API route. It sends PDF bytes to a private Python service that streams back text and page images. Vercel injects `PDF_SERVICE_URL` into the Next.js function through a [service binding](https://vercel.com/docs/services/bindings). Leave that variable unset.

1. From the repository root, run `npx vercel@latest link` and select your project.
2. Connect a **private** Vercel Blob store to Production. This supplies `BLOB_READ_WRITE_TOKEN`. Use a dedicated store for this library.
3. Run `npx vercel@latest env add GIMMEA_PASSWORD --environment production --sensitive` and enter a unique, randomly generated password. Keep it in a password manager.
4. Run `npx vercel@latest deploy --prod`. Sign in with the username `gimmea` and your password. Import the [sample paper](#try-the-sample-paper) to get started.

The hosted library starts empty. Private Blob storage holds source files, rendered pages and a compressed SQLite snapshot. Each request opens a temporary copy. A conflicting save asks you to reload. This design suits a small, single-user library. Everyone with the password shares the same papers and results. Use separate credentials and storage for previews.

To test both services locally, run `npx vercel@latest dev --local --listen 127.0.0.1:3000` with the port free. Local development uses the on-disk library. The standalone `npm run dev` workflow uses the [local Python interpreter](#pdf-support).

Vercel's [function payload limits](https://vercel.com/docs/functions/limitations) apply before the local file limits below. Keep uploads under 4.5 MB with the default settings. Optional Claude features require a separate `ANTHROPIC_API_KEY` in Vercel. The hosted app processes one queued job after a request and checks for more work on subsequent requests. While a job runs, the library is read-only. Use the local worker for long conversions.

## Try the sample paper

[**Memory & Representation**](docs/sample-paper.json) is the six-question paper shown above. It includes single-choice, multiple-select and written questions. Its generated answer key is labelled **unverified**.

1. Choose **New module**. Enter `CS2100` and `Computer Organisation`, then choose **Create module**.
2. Open the folder and choose **Import JSON**. Select the [sample file](docs/sample-paper.json) from your checkout, or paste its raw contents.
3. Choose **Validate JSON** → **Import paper** → **Start practice**.
4. Answer a question and choose **Submit answer** to reveal the explanation. Fold a corner, return to **Library** and open **Mistake book** → **Folded** to jump back in.

<details>
<summary><strong>Recreate the screenshots with the sample paper</strong> (contains answers)</summary>

Start with **Memory &amp; Representation** and no folded corners. You only need the CS2100 module. The other folders in the library are examples.

1. Submit **B** for both **01** and **02**. The answer sheet shows a tick, then a cross.
2. On **03**, select **C**, wait for **Saved** and fold the corner. Open **Mistake book** to see **02** under **Mistakes** and **03** under both **Folded** and **Drafts**.
3. Submit **C** for **03**, then **B** and **C** together for **04**.
4. On **05**, explain why the last address is 65,535. Submit your answer and choose **Compare on tracing paper**.
5. Submit **D** for **06** and choose **View summary**. Try **Replay stamp** or turn on **Stamp sound**.
6. Go to **Mistake book** → **Question 02** → **Try again** and submit **C**. The mistake clears and **03** stays folded.

</details>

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
- **Folded corners** carry over to new attempts on the same paper revision. Select **Unfold corner** to remove one.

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
> Keep the standalone server bound to the loopback address. It has no login. The Vercel deployment requires a password and has one shared library.

By default, uploaded files and the SQLite database live in `.data/`, outside version control. Stop the app and worker before backing up the entire directory. If you customised `DATA_DIR` or `DATABASE_PATH`, include both locations.

JSON validation, marking, self-review and Markdown extraction run where you host GimmeA. App-hosted AI operations send the relevant content and responses to Anthropic and can incur API charges. Files you share with a separate chat follow that provider’s privacy terms.

| Input | Limit |
| --- | --- |
| JSON paper | 4 MiB and 500 questions |
| Question or solution PDF | 25 MiB and 100 pages per file |
| Text or Markdown solution | 1 MiB per file |
| Batch upload | 40 files total |

## Development

GimmeA uses Next.js, React, TypeScript, Base UI, Motion and SQLite. Folio’s [shared timing](src/components/folio/timing.ts) keeps the folder, page and stamp animations in sync. Run `npm run dev` for live editing. Stop the development server before running the browser suite.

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
