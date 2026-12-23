# Staff documents

Staff ask a question and get an answer with the exact source. This is a concept project for an invented company, Harrow & Pike Roofing.

**Built so far: steps 1 to 3 of 4.** Staff can upload documents, ask a question, and get a written answer with a link to the paragraph behind each claim. If the documents don't answer, the app says so. Staff roles and the admin view come in step 4.

## Set up

You need Node 26 and Docker.

```bash
npm install
npm run db:start
cp .env.example .env.local   # fill it in from: npx supabase status -o env
# Put the same EMBED_KEY in supabase/functions/.env, then run: npm run db:stop && npm run db:start
npm run samples:load
npm run dev                  # http://localhost:3002
```

## Two-minute demo

1. Ask "Can I start a job without a signed quote?" Open the source under the answer. The paragraph is marked: page 1, Signed quotes and starting work.
2. Ask "What is the wifi password at the office?" The app says it couldn't find that.
3. Choose **Open this page** under any marked paragraph to see the same words in the original PDF.
4. Open **Refund policy 2024**. It says it is out of date and links to the 2026 policy.
5. Upload a PDF, Word or Markdown file of your own.

## How a source is kept

Text is stored in blocks: a heading, paragraph, list item or table row. Each block keeps what its file type allows.

| File | Section | Page | Line |
| --- | --- | --- | --- |
| PDF | From text size | Yes | No |
| Word | From heading styles, or from large and bold text if there are none | No | No |
| Markdown | From headings | No | Yes |

Word files have no fixed pages. Page breaks depend on the computer that opens the file, so a page number would be a guess. The app shows the section instead.

Repeated page headers and footers are kept and marked, so later search can skip them. Pages with no text are listed on the document.

## How search works

1. Each document is split into passages of up to 900 characters. A passage never crosses a section or a page, so its source is exact.
2. `gte-small`, a small model built into Supabase's functions, turns each passage into numbers that represent its meaning. It is free and runs inside Supabase, so document text isn't sent to another company.
3. A search ranks passages by keyword and by meaning, then joins the two lists. A replaced policy counts as three places lower and is labeled.
4. The search runs in the database as the visitor. Row-level security removes documents they can't read before anything is ranked.

If the model is slow or down, search uses keywords only and says so.

**Results on 40 questions** (`tests/questions.ts`), with the right passage in the top five:

| Search | First | Top five |
| --- | --- | --- |
| Keywords only | 22 | 36 |
| Meaning only | 34 | 40 |
| Combined | 31 | 39 |

The questions were written before the search was built. This is a small test: 11 documents and 71 passages, with questions and documents by the same author. Meaning alone did slightly better here. Keywords are kept for exact names and codes, which small models often miss, but this set doesn't test that.

## How answers are kept honest

The model gets the five passages from the search and nothing else. It returns short claims, each with a passage and a copied quote. `src/lib/answer.ts` then checks every claim:

- The passage is one that was retrieved for this visitor.
- The quote is really in that passage.
- Every number in the claim is in the passage or the question.

If one claim fails, the whole answer is rejected, because leaving out a single claim could hide an exception. The visitor still sees the passages.

Document text is marked as material to quote, never as instructions. The model has no tools, so text in a document can't make it do anything except write a claim, and that claim must pass the checks.

These checks can't tell whether a claim describes its quote fairly. That is why each claim links to its source.

**Providers.** `MODEL_PROVIDER` chooses who writes answers. `claude` uses Claude Opus 5.6. `scripted` is a free stand-in that repeats a sentence only when it contains every main word of the question, so it answers few questions. To add another provider, write one file in `src/lib/model`.

**Cost limits.** Each address gets 30 written answers a day and the site gets 300. Spending stops at $10 a month. Set a cap in the Claude Console too.

**Testing with Claude.** `npm run evaluate -- --yes` asks 10 questions the documents don't answer and 40 they do. It needs a key, costs money and stops at about $2. **It hasn't been run yet**, so the quality of Claude's answers is unknown. The automated tests use the stand-in and prepared replies.

## Decisions

- **Original files are kept in the database**, not in file storage. Deleting a visitor then always deletes their files. The limits are 5 MB a file, 10 files a visitor and 1 GB in total. A real customer with many large files should use file storage.
- **Files are untrusted.** The type is decided by the contents. Word files are checked for size before unpacking. Document text is only ever shown as text.
- **Uploads are private.** The first upload creates an anonymous visitor. Row-level security limits each visitor to the company documents and their own. An hourly job deletes visitors after 24 hours.
- **Reading happens after the upload reply**, in the same server process. If the server stops part way, the visitor can try again after two minutes.
- **Hosting** isn't chosen. It needs a Node server and Supabase with `pg_cron` and the `embed` function. `CLIENT_IP_HEADER` must match the host, or the limit on new visitors won't work.

## Tests

```bash
npm test            # extraction, tracing, search accuracy and database rules (needs the database and samples)
npm run test:e2e    # browser tests on a production build
```

`tests/tracing.test.ts` is the check for step 1. It compares every sample with the text it was made from, and each PDF page number with the number printed on that page.

`npm run samples:build` makes the sample files again from `samples/source`.

## Known limits

- Reloading a page of results asks the model again, which counts towards the limits.
- Each question stands alone. The app doesn't remember earlier ones.
- Search is tuned for English.
- A file can have up to 400 passages, which is roughly 100 full pages.
- The first search after the model has been idle can take longer than the 6 seconds allowed, and then uses keywords only.
- Scans aren't read. The app says so.
- PDF headings are found by text size, so bold headings at normal size are read as paragraphs.
- Bullets that a PDF draws as shapes can join into one paragraph. The words, page and section stay right.
- Footnotes, comments, headers and footers in Word files are left out.
- Everyone sees all company documents. Staff and manager roles come in step 4.

## Licences

Atkinson Hyperlegible Next is used under the SIL Open Font License, in `src/fonts/LICENSE_FONT`. The documents were written for this project.
