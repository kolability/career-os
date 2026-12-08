# Career OS

A private career workspace for creatives: discover remote design jobs, save opportunities, track applications, and turn portfolio evidence into an improvement plan.

## Run locally

Requires Node.js 22 or newer. There are no dependencies to install.

```sh
npm run dev
```

Open http://127.0.0.1:4173. The preview uses a local-only identity and stores data in the ignored `.local-data/` directory. Never deploy this development server to a public host.

```sh
npm test
npm run build
npm run validate
```

## Project structure

- `web/index.html`: responsive UI, styles, and browser interactions.
- `worker/index.js`: authenticated API routes, live feed integration, evidence checker.
- `scripts/build.mjs`: bundles the frontend into the deployable Worker.
- `scripts/dev.mjs`: dependency-free local server and file storage adapter.
- `tests/backend.test.mjs`: authentication, isolation, storage, evidence, and feed tests.
- `.openai/hosting.json`: private hosted project and storage binding declaration.

## What works

- Overview, job feed, search and filters, role details, and bookmarks.
- Eight creative discipline preferences.
- On-demand Remotive job discovery, source attribution, six-hour cached feed.
- Application tracker with manual additions, statuses, and notes.
- Portfolio evidence input and TXT/Markdown imports.
- Transparent keyword-based evidence review with observed requirement counts from retrieved job descriptions.
- Improvement checklist, saved profile preferences, and JSON export.
- Authenticated user-scoped workspace persistence in an R2 bucket.

Sample jobs are explicitly labeled; they are fictional and cannot be applied to. They disappear once a live search succeeds, including when the feed is empty. No invented match percentages or market statistics are shown.

## Production environment

The Worker runs behind ChatGPT Sites private access. The platform injects `oai-authenticated-user-id`. APIs reject requests without this identity. `BUCKET` is the R2 binding used for user records and a shared six-hour job feed cache. Requests must remain behind a trusted gateway that strips untrusted identity headers.

For independent Cloudflare or another host, replace the platform identity integration with verified authentication and provision an R2-compatible storage adapter. Do not expose this Worker publicly while trusting arbitrary identity headers. The local Node server is a development tool, not a production backend.

## Verification status

Nine automated backend and source checks pass. Local preview was blocked by the execution environment (EPERM opening a local port). Publishing was blocked by DNS/network access to the hosting source remote. Browser rendering, live job retrieval, and hosted R2 provisioning remain unverified. No public or private live URL has been confirmed.

## Current limits / next milestones

- Evidence review is a keyword check, not an LLM analysis or a visual design evaluation.
- Portfolio URLs are stored for reference; website crawling and PDF parsing are not implemented.
- Job discovery uses Remotive remote design listings, not a general web search. Location eligibility, salary, work mode, and target seniority are not automatically verified or ranked.
- Automatic background search, email notifications, and richer matching are not connected yet.
- Workspace saves use last-write-wins semantics; simultaneous tabs can overwrite edits.
- The production API integration requires live hosted verification; automated feed tests use a fixture.

## Job source

Remotive public API: https://remotive.com/remote-jobs/api

Links to original listings and Remotive source attribution are preserved. Listings can be delayed by 24 hours. The feed is cached for six hours to respect the provider's recommended request frequency. This personal workspace does not collect signups or emails to display third-party jobs. Reassess the provider's terms before turning this into a multi-user commercial service.

## Design references

Original Career OS direction informed by the following inspected web references:

- Contra workspace: https://mobbin.com/screens/59aab3a4-e814-483a-ab27-cf073d4428e8
- Dribbble job list: https://mobbin.com/screens/8325a445-cc7e-42e9-9e4a-058d6e514701
- folk task list (structural reference): https://mobbin.com/screens/d04818db-6f67-4b1d-801e-2a035637ae3e

## GitHub

This directory is the standalone project root. Keep runtime data, environment files, and deploy archives out of Git. Source is ready to push to a private `career-os` repository. The hosting source remote, if configured, is separate from your GitHub remote; use `github` as an additional remote to preserve both.
