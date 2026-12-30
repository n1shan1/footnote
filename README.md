# Footnote

Staff ask a question and get an answer with the exact source. This is a concept project for an invented company, Harrow & Pike Roofing.

Staff can upload documents, ask a question, and get a written answer with a link to the paragraph behind each claim. If the documents don't answer, the app says so. Some documents are for managers only, and managers get a page that shows unanswered questions and unreadable files.

All four planned steps are built. A model on NVIDIA NIM writes the answers, and was measured with a real key. A small free model inside Supabase reads the documents for search. NVIDIA can do that too, but its search models were out of service and haven't been measured: see [Testing with a real model](#testing-with-a-real-model). A small demo is live at [footnote.nishantdev.online](https://footnote.nishantdev.online), on NVIDIA's free testing key. [Go live](#go-live) has the steps for your own copy.

## Set up

You need Docker and Node 24 or later. It was tested with Node 26.

```bash
npm install
npm run db:start
cp .env.example .env.local   # fill it in from: npx supabase status -o env
# Add your NVIDIA_API_KEY from https://build.nvidia.com
# Put any long random EMBED_KEY in .env.local and in supabase/functions/.env, then run: npm run db:stop && npm run db:start
npm run samples:load
npm run dev                  # http://localhost:3002
```

`.env.local` is ignored by git. The key is only read on the server.

To use the app without an NVIDIA key, set `MODEL_PROVIDER=scripted`. The tests never need the key.

## Three-minute demo

The start page explains the app to a visitor. Choose **Ask the sample documents** to open the app itself, at `/library`.

1. Ask "Can I start a job without a signed quote?" Open the source under the answer. The paragraph is marked: page 1, Signed quotes and starting work.
2. Ask "What is the wifi password at the office?" The app says it couldn't find that.
3. As staff, ask "What is the starting hourly wage for a technician?" There is no answer. Choose **Switch to manager** and ask again: the answer comes from the manager guide. The **Admin** page lists the questions staff got no answer to.
4. Choose **Open this page** under any marked paragraph to see the same words in the original PDF.
5. Open **Refund policy 2024**. It says it is out of date and links to the 2026 policy.
6. Upload a PDF, Word or Markdown file of your own.

## How it fits together

![A question goes from the visitor to search in the database, which removes documents the visitor can't read. The five best passages go to the model. Its claims are checked in code before the visitor sees them.](docs/architecture.svg)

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
2. A model turns each passage into 384 numbers that represent its meaning. `EMBED_PROVIDER` chooses it:
   - `supabase` (the default): `gte-small`, a small model built into Supabase's functions. It is free, and reading a document sends no text to another company. The tests use it too.
   - `nim`: `nvidia/nemotron-3.5-embed-8b` on NVIDIA NIM. It is told whether a text is a passage or a question. Its full size is 4,096 numbers, and the app asks for 384.
3. A search ranks passages by keyword and by meaning, then joins the two lists. A replaced policy counts as three places lower and is labeled.
4. The search runs in the database as the visitor. Row-level security removes documents they can't read before anything is ranked.

If the model is slow or down, search uses keywords only and says so.

**Changing the model.** Numbers from two models can't be compared, so `passage_meaning` stores the model's name with them, and a search only uses rows from its own model. After changing `EMBED_PROVIDER` or `NVIDIA_EMBED_MODEL`, run `npm run index`. It adds the new model's numbers for every stored passage and leaves the old ones. Until then, search uses keywords only and `/api/health` returns `"meaning":false`. When you no longer need the old numbers, run `npm run index -- --remove-others`.

**Results on 40 questions** (`tests/questions.ts`) with `gte-small`, with the right passage in the top five:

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

**Providers.** `MODEL_PROVIDER` chooses who writes answers. `nim` uses `nvidia/nemotron-3.5-lightning-30b-a3b`, or the model in `NVIDIA_CHAT_MODEL`. `claude` uses Claude Opus 5.6. `scripted` is a free stand-in that repeats a sentence only when it contains every main word of the question, so it answers few questions. To add another provider, write one file in `src/lib/model`.

The app asks NVIDIA to enforce the form of the answer (`response_format` with a JSON schema). Not every model does, so the form is also in the instructions, and nothing is shown that doesn't pass the checks above. The model may think for up to 600 tokens first.

**When NVIDIA doesn't answer.** `src/lib/nim.ts` tries again up to twice after too many requests (429) or a fault on their side, and waits as long as it's asked to, up to 10 seconds. After that, the visitor reads what happened: the key is missing or refused, the model isn't available, too many requests, no reply in time, or no connection. The closest passages are shown in every case. The server log has the status, without the key or the text that was sent.

**Cost limits.** Each address gets 30 written answers a day and the site gets 300. With Claude, spending stops at $10 a month. Set a cap in the Claude Console too. NVIDIA counts requests, not dollars, and doesn't publish its limit. Users of the free service report 40 a minute. A question uses one request. With `EMBED_PROVIDER=nim` it uses two, and an upload uses one for every 32 passages.

### Testing with a real model

`npm run evaluate -- --yes` asks 10 questions the documents don't answer and 40 they do, with the providers in `.env.local`. It also counts how often search finds the right passage. With NVIDIA it uses about 50 requests and takes at least 72 seconds, to stay under the limit. With Claude it costs money and stops at about $2. The automated tests use the stand-in, prepared replies and a pretend NVIDIA, and never need a key.

**Measured on 30 December 2026** with the default models: `nvidia/nemotron-3.5-lightning-30b-a3b` for the answers and `gte-small` for search. Each row is one run of the 50 questions:

| | Unanswerable questions that got an answer, of 10 | Right passage cited, of 40 | No answer shown, of 40 | Half of the replies within | Nine in ten within |
| --- | --- | --- | --- | --- | --- |
| Without thinking | 2 | 37 | 0 | 1.2 s | 2.0 s |
| Thinking up to 600 tokens (used now) | 0 | 37 | 3 | 7.7 s | 11.7 s |

Without thinking, one answer said "The starting hourly wage is $1.50 an hour", which is the size of a raise. That is why the app waits longer. Of the three questions without an answer, the model found nothing for one, the check refused one, and one got no reply within 45 seconds. These are small, single runs on invented documents. The instructions were adjusted on the same questions, so expect somewhat worse results on others.

**Two other models weren't usable that day.** Try them again before you choose them:

- `z-ai/glm-5.3-flash` took 44 seconds to say hello and 51 seconds for a real question. The other requests got no reply in 45 to 52 seconds, and the app stops waiting at 45.
- `nvidia/nemotron-3.5-embed-8b` answered every request with "DEGRADED function cannot be invoked", and so did the 1B version. With `EMBED_PROVIDER=nim` in such a case, search uses keywords only and uploads fail with a message.

## How roles work

One database rule decides who can read a document. Files, text, search passages and answers all go through it, so a manager document is removed before search ranks anything and before any text reaches the model. `tests/roles.db.test.ts` tries ten routes to a manager document as staff, as a visitor with no role and signed out. All of them return nothing.

In the demo, a visitor can try both roles. A real account can't change its own role: only the server's secret key can write to `member`. For a real company, add sign-in, remove `choose_demo_role` and set each person's role in `member`.

## Decisions

- **Original files are kept in the database**, not in file storage. Deleting a visitor then always deletes their files. The limits are 4 MB a file (Vercel refuses requests over 4.5 MB), 10 files a visitor and 1 GB in total. A real customer with many large files should use file storage.
- **Files are untrusted.** The type is decided by the contents. Word files are checked for size before unpacking. Document text is only ever shown as text.
- **NVIDIA receives some text.** With `MODEL_PROVIDER=nim`, that is each question and the passages found for it. With `EMBED_PROVIDER=nim`, it is also the text of every upload. Its [trial terms](https://assets.ngc.nvidia.com/products/api-catalog/legal/NVIDIA%20API%20Trial%20Terms%20of%20Service.pdf) let it use that text to improve its products and forbid personal or confidential data. The app says so at the bottom of every page, and beside the upload button if uploads are sent. The note follows the settings (`src/lib/data-use.ts`).
- **Uploads are private.** The first upload creates an anonymous visitor. Row-level security limits each visitor to the company documents and their own. An hourly job deletes visitors after 24 hours, so everything is gone within 25.
- **Reading happens after the upload reply**, in the same server process. If the server stops part way, the visitor can try again after two minutes.

## Go live

You need a Supabase project, a host that runs Next.js on Node (for example Vercel), and a way to run the models. Check each provider's current prices first.

**NVIDIA's free key doesn't cover a public site.** Its [trial terms](https://assets.ngc.nvidia.com/products/api-catalog/legal/NVIDIA%20API%20Trial%20Terms%20of%20Service.pdf) (sections 1.2 and 1.4, read on 30 December 2026) allow "internal testing and evaluation purposes, not in production". For a public site, choose one:

- A subscription from NVIDIA or one of its partners, or a NIM you run yourself. Set `NVIDIA_BASE_URL` if the address is different.
- `EMBED_PROVIDER=supabase` with `MODEL_PROVIDER=claude` (paid) or `scripted` (free, no AI). This needs step 3.

1. **Connect Supabase.** This asks which project to use:

   ```bash
   npx supabase login
   npx supabase link
   ```
2. **Create the tables.** Read the list of changes before you accept:

   ```bash
   npx supabase db push
   ```
3. **Only with `EMBED_PROVIDER=supabase`: add the model for meaning search.** Make a new random `EMBED_KEY` for production, for example with `openssl rand -hex 24`. Put it in `supabase/functions/.env.live` as `EMBED_KEY=...`, then:

   ```bash
   npx supabase secrets set --env-file supabase/functions/.env.live
   npx supabase functions deploy embed --no-verify-jwt
   ```
4. **Change two settings in the Supabase dashboard**, under Authentication. Turn on anonymous sign-ins. Raise their hourly limit to about 300, because all visitors reach Supabase from your server's address. Don't use `supabase config push`, because this project's file has local addresses in it.
5. **Load the documents.** Copy `.env.example` to `.env.live` and fill in the production values. Keep that name: Next.js would load `.env.production.local` by itself, and your local tests would then use the live database. Then:

   ```bash
   node --env-file=.env.live scripts/load-samples.ts
   ```
6. **With Claude, set a spending cap** in the Claude Console.
7. **Deploy the app.** On Vercel, import the repository, keep the default build settings and choose a function region close to your Supabase project. Add the same values as environment variables for **Production** only, so preview copies can't reach the live database. `CONTACT_URL` is optional: it sets where the landing page's contact button goes. `CLIENT_IP_HEADER` can stay empty, because [Vercel overwrites `x-forwarded-for`](https://vercel.com/docs/headers/request-headers). On another host, set it to the header in which that host puts the visitor's address. If it is wrong, visitors can avoid the limits or all share one. If a required value is missing, every page returns an error and the server log names the value.
8. **Check it.** `/api/health` should return `{"documents":true,"meaning":true}`. Run the demo above once, then point an uptime monitor at that address.

**If something goes wrong:** to stop spending at once, set `ANSWERS_PER_DAY=0` and redeploy. Questions still show the closest passages. To undo a release, redeploy the previous one. Migrations only go forward, so back up the database before a new one.

**Hosted speed isn't known.** Reading a long file took about 0.12 seconds per passage on a laptop. If long files stop part way on your host, lower `MAX_PASSAGES` in `src/lib/passages.ts`.

## Tests

```bash
npm test            # extraction, tracing, search accuracy and database rules (needs the database and samples, not a key)
npm run test:e2e    # browser tests on a production build, one copy of it connected to a pretend NVIDIA
npm run assets      # screenshots and a recording for the portfolio, in docs/ (first start the built app with DEMO_START_LIMIT, SEARCH_LIMIT, ANSWERS_PER_VISITOR and ANSWERS_PER_DAY all set to 100000)
```

`tests/tracing.test.ts` is the check for step 1. It compares every sample with the text it was made from, and each PDF page number with the number printed on that page.

`npm run samples:build` makes the sample files again from `samples/source`.

**Portfolio files** are in `docs/`: a [case study](docs/case-study.md), a diagram, screenshots and a recording of about a minute.

## Known limits

- Reloading a page of results asks the model again, which counts towards the limits.
- Each question stands alone. The app doesn't remember earlier ones.
- Search is tuned for English.
- A file can have up to 400 passages, which is roughly 100 full pages.
- With `gte-small`, the first search after the model has been idle can take longer than the 6 seconds allowed, and then uses keywords only.
- Scans aren't read. The app says so.
- PDF headings are found by text size, so bold headings at normal size are read as paragraphs.
- Bullets that a PDF draws as shapes can join into one paragraph. The words, page and section stay right.
- Footnotes, comments, headers and footers in Word files are left out.
- The demo has no sign-in for real staff, and company documents are added with a script, not on screen.

## Licences

Atkinson Hyperlegible Next is used under the SIL Open Font License, in `src/fonts/LICENSE_FONT`. The documents were written for this project.
