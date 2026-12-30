# Answers from company documents, with the source one click away

**Concept project** | AI

I built this for companies whose staff search scattered PDFs and policies. Ask a question and get an answer that shows exactly where it came from.

Live demo: [footnote.nishantdev.online](https://footnote.nishantdev.online) | [60-second video](demo.webm) | Source code: private

![An answer to "Can I start a job without a signed quote?", with its source and the closest passages](images/desktop-answer.png)

## The problem

Company rules are spread over PDFs, Word files and notes. Staff ask a colleague or guess. An AI tool that sounds sure but is wrong makes this worse.

## What I built

- Upload PDF, Word and Markdown files
- Ask a question and open the exact paragraph behind each claim
- Get "I couldn't find that" when the documents don't answer
- Keep some documents for managers only
- See unanswered questions and unreadable files on an admin page

## Try it

1. As staff, ask "What is the starting hourly wage for a technician?" There is no answer.
2. Choose **Switch to manager** and ask again.
3. The answer appears, with a link to the manager guide.

## Key decisions

**Access rules live in the database.** Search removes documents a person can't read before it ranks anything, so that text never reaches the AI model.

**Code checks every claim.** The model must copy a quote for each claim. If the quote isn't in the passage, or a number doesn't match, no answer is shown. Some correct answers may be lost this way.

## What went wrong

The AI model first answered a question about wages with the size of a raise. The quote was real and the number was in it, so the checks in code passed. Letting the model think briefly before it answers fixed this in my test, and made answers take about 8 seconds instead of 1.

The refund policy has a 2024 version and a 2026 one that replaced it. I first ranked replaced documents last, but then a search for the old policy couldn't find it. Now they drop three places and are labeled.

## Results I measured

| Check | Result | How it was tested |
|---|---|---|
| Right passage in the top five | 39 of 40 questions | My own questions on invented documents, with the small search model inside Supabase, Dec 23, 2026 |
| Staff reaching a manager document | 0 of 10 database routes | Automated test, Dec 30, 2026 |
| Accessibility problems found | 0 on 12 page views | axe-core scan at 360 and 1440 px, Dec 23, 2026 |
| Answers that cite the right passage | 37 of 40 questions. The other 3 got no answer | `npm run evaluate`, one run with Nemotron 3.5 Lightning on NVIDIA NIM, Dec 30, 2026 |
| Answers made up for questions the documents don't cover | 0 of 10 questions | The same run |
| Search with NVIDIA's model | Not tested yet | It was out of service on Dec 30, 2026 |

The recording uses a stand-in that quotes matching sentences. No AI model wrote those answers.

## What a client version would add

- Sign-in with the company's own accounts, such as Google or Microsoft
- Text recognition for scanned files
- A connection to the place where documents already live

## Built with

Next.js, TypeScript, Supabase, NVIDIA NIM, Vitest and Playwright

## Need something similar?

[LinkedIn](https://www.linkedin.com/in/nishantdev/) | [GitHub](https://github.com/n1shan1) | [Portfolio and email](https://www.nishantdev.online/#contact)
