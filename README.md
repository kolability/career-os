# Career OS

A personal career workspace for creatives: discover remote design jobs, save opportunities, track applications, and turn portfolio evidence into an improvement plan.

## Run locally

Requires Node.js 24. There are no dependencies to install.

```sh
npm run dev
```

Open http://127.0.0.1:4173. The preview uses a local-only identity and stores data in the ignored `.local-data/` directory. Never deploy this development server to a public host.

```sh
npm test
npm run build
npm run validate
npm run build:vercel
```

## Project structure

- `web/index.html`: responsive UI, styles, and browser interactions.
- `worker/index.js`: authenticated API routes, live feed integration, evidence checker.
- `scripts/build.mjs`: builds the original Worker deployment.
- `scripts/build-vercel.mjs`: emits `public/index.html` for Vercel.
- `vercel.json`: Vercel build settings, function limits, and response headers.
- `api/*.js`: Vercel Functions for live jobs, reviews, and storage-mode discovery.
- `server/vercel-app.js`: stateless Vercel API adapter.
- `server/vercel-handler.js`: Node request/response bridge.
- `scripts/dev.mjs`: dependency-free local server and file storage adapter.
- `tests/*.test.mjs`: Worker and Vercel integration, build, isolation, evidence, and feed tests.
- `.openai/hosting.json`: private hosted project and storage binding declaration.

## What works

- Overview, job feed, search and filters, role details, and bookmarks.
- Eight creative discipline preferences.
- On-demand Remotive job discovery, source attribution, six-hour cached feed.
- Application tracker with manual additions, statuses, and notes.
- Portfolio evidence input and PDF/TXT/Markdown imports.
- Transparent keyword-based evidence review with observed requirement counts from retrieved job descriptions.
- Improvement checklist, saved profile preferences, and JSON export.
- Vercel: browser-local persistence and JSON export.
- Original Sites hosting: authenticated user-scoped persistence when an R2 bucket is provisioned.

Sample jobs are explicitly labeled; they are fictional and cannot be applied to. They disappear once a live search succeeds, including when the feed is empty. No invented match percentages or market statistics are shown.

## Deploy on Vercel

Connect this repository in Vercel. The tracked `vercel.json` configures:

| Setting | Value |
| --- | --- |
| Framework preset | Other |
| Build command | `npm run build:vercel` |
| Output directory | `public` |
| Node.js version | 24.x |
| Root directory | Repository root |

Do not deploy the Worker `dist/server/index.js` output as a static Vercel site. Vercel builds the root `api/` functions separately from the static `public/` output. No API keys or database credentials are needed for this first version.

### Vercel data behavior

Workspace data (profile, evidence, saved roles, and checklist) is stored in this browser's localStorage, not shared server storage. Clearing site data removes it. The UI labels this behavior and offers JSON export. Use the same browser and domain to access the same workspace. Cloud sync and account authentication are not implemented on Vercel yet.

The Vercel adapter exposes only public-feed discovery and stateless evidence review. It never trusts visitor-supplied Sites identity headers to read or write personal records. Review text is processed in memory and not saved on the server. The job response is cached at Vercel's CDN for six hours, with a per-instance cache for the source feed. This reduces repeated source requests but does not guarantee a global upstream rate cap across cold instances, query variants, or deployments.

### Original Worker hosting

The original Worker remains compatible with private ChatGPT Sites hosting. Sites provides verified identity headers and an R2 binding named `BUCKET`. Those credentials and identity do not exist automatically on Vercel. The Node development server is local-only and is not a production backend.

## Verification status

Automated backend, import-boundary, and build checks pass, including Vercel output generation, function exports, Node request handling, stateless review, browser-storage mode, identity-header isolation, and feed caching. Both build targets validate locally. PDF extraction boundary tests use injected parser responses; CI additionally installs the pinned PDF.js package to check real two-page and empty PDF fixtures. Those two parser checks are skipped locally when the optional package is absent. Browser rendering, live source availability, and the Vercel deployment still need live verification; mocked source data is used in automated tests.

## PDF import

Upload a text-based PDF CV or case study from the portfolio review page. Limits: 10 MB, 50 pages, and 80,000 extracted characters. Text and Markdown retain the 1 MB limit. The app shows extraction progress and asks before replacing existing evidence. Failed imports preserve the existing text, and partially unreadable files are flagged.

PDF.js 6.5.438 is loaded lazily from jsDelivr with a matching worker version. The PDF bytes remain in the browser; only the extracted text is sent to the app server when Review my evidence is submitted. Internet access to jsDelivr is needed on first import. Scanned documents require OCR, and password-protected documents require an unlocked copy. Imported layouts can differ from the original, so review the text before submitting.

## Current limits / next milestones

- Evidence review is a keyword check, not an LLM analysis or a visual design evaluation.
- Portfolio URLs are stored for reference; website crawling is not implemented. Scanned PDFs need OCR before importing.
- Job discovery uses Remotive remote design listings, not a general web search. Location eligibility, salary, work mode, and target seniority are not automatically verified or ranked.
- Automatic background search, email notifications, and richer matching are not connected yet.
- Workspace saves use last-write-wins semantics; simultaneous tabs can overwrite edits. Vercel data is browser-local until cloud sync is connected.
- The production API integration requires live hosted verification; automated feed tests use a fixture.

## Job source

Remotive public API: https://remotive.com/remote-jobs/api

Links to original listings and Remotive source attribution are preserved. Listings can be delayed by 24 hours. The feed and Vercel job responses are cached for six hours to reduce requests. A global cache is needed before scaling beyond personal use. This personal workspace does not collect signups or emails to display third-party jobs. Reassess the provider's terms before turning this into a multi-user commercial service.

## Design references

Original Career OS direction informed by the following inspected web references:

- Contra workspace: https://mobbin.com/screens/59aab3a4-e814-483a-ab27-cf073d4428e8
- Dribbble job list: https://mobbin.com/screens/8325a445-cc7e-42e9-9e4a-058d6e514701
- folk task list (structural reference): https://mobbin.com/screens/d04818db-6f67-4b1d-801e-2a035637ae3e

## GitHub

This directory is the standalone project root. Keep runtime data, environment files, and deploy archives out of Git. Source is maintained in https://github.com/kolability/career-os. The hosting source remote, if configured, is separate from your GitHub remote; use `github` as an additional remote to preserve both.
