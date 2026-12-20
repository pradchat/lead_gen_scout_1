# Build Scout, step by step

This kit gives Claude Code the rules, helpers and safety checks to build Scout. The app code is built by the prompts below, one phase at a time.

**How to work**

- Do the phases in order. Start each one in a new chat (`/clear`), so Claude reads the rules fresh.
- Paste the prompt. Claude shows a plan. Read it, ask for changes, then approve.
- Check the "Done when" list yourself before you move on.
- End each phase with `/ship-it` and a short note.

## What is in the kit

| File                    | What it does                                                                                    |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| `CLAUDE.md`             | The rules Claude reads in every chat                                                            |
| `.claude/settings.json` | What Claude may run, must ask about, and may not do                                             |
| `.claude/hooks/`        | Blocks `.env` and `.git` edits, formats files, checks types, reloads the rules after `/compact` |
| `.claude/agents/`       | `integration-builder`, `db-architect`, `code-reviewer`, `e2e-tester`                            |
| `.claude/skills/`       | `/add-tool`, `/add-mission`, `/test-apis`, `/ship-it`                                           |
| `.mcp.json`             | Lets Claude use a real browser through Playwright                                               |
| `.env.example`          | The names of the keys you need                                                                  |
| `docs/`                 | API rules, agent definition, end-to-end test                                                    |

## Phase 0: Set up the project

You need Node 22.9 or later, Git for Windows and Claude Code. If you use Windows, run the commands below in a **Git Bash** terminal (in VS Code: Terminal, New Terminal, then choose Git Bash from the arrow next to `+`). PowerShell may refuse to run `npm`.

**1. Check your tools.** If a command is not found, close VS Code fully and open it again.

```bash
node -v
git --version
```

**2. Create the app.** Use a lowercase name, because npm does not accept capital letters.

```bash
npx create-next-app@latest scout --ts --eslint --tailwind --app --src-dir --import-alias "@/*" --use-npm
cd scout
git init
```

`git init` is safe to run even if a repository already exists.

**3. Add the packages.**

```bash
npm install @anthropic-ai/sdk zod @supabase/supabase-js @supabase/ssr server-only
npm install -D prettier vitest @playwright/mcp @types/node@22
```

The browser tests use Microsoft Edge, which Windows already has. On a Mac, change `msedge` to `chrome` in `.mcp.json` after step 4.

**4. Copy the kit in.** Extract `scout-starter-kit.zip` into the `scout` folder, so that `CLAUDE.md` sits next to `package.json`. Replace files if asked. If the zip is one folder up:

```bash
# Windows (Git Bash)
/c/Windows/System32/tar.exe -xf ../scout-starter-kit.zip
# Mac or Linux
unzip -o ../scout-starter-kit.zip
```

**5. Make your key file.** Claude is not allowed to touch it, so you do this yourself.

```bash
cp .env.example .env.local
```

**6. Open the `scout` folder itself in VS Code** (not the folder above it) and start Claude Code. Approve the `playwright` server when asked. Type `/hooks` to see the 4 hooks, and `/mcp` to see Playwright.

**7. Paste this prompt:**

```
Finish the project setup. Keep it to configuration, no app features.

1. In package.json set these scripts and keep the others:
   "typecheck": "next typegen && tsc --noEmit"
   "format": "prettier --write ."
   "test": "vitest run --passWithNoTests"
   "test:apis": "node --env-file-if-exists=.env.local .claude/skills/test-apis/test-apis.mjs"
   "test:send": "node --env-file-if-exists=.env.local .claude/skills/test-apis/test-apis.mjs --send"
2. In .gitignore, keep ignoring .env files but add !.env.example after that rule. Also ignore .playwright-mcp/ and .claude/settings.local.json.
3. Run format, typecheck, lint, test and build. Show me the real results.
4. Check with git that .env.example is not ignored and .env.local is.
5. Commit the setup.
```

**Done when**

- All five commands pass.
- Asking Claude "add a comment to .env.local" is blocked.

**Good to know:** the hooks stop mistakes, but they are not a security wall. A program that Claude runs could still read a file. Use test keys with low limits while you build, and never paste a key into the chat.

## Phase 1: Test the APIs

Add your keys to `.env.local`. You can start with some of them, because a missing key is only skipped.

| Service                                | Where to get it                          | Note                                                        |
| -------------------------------------- | ---------------------------------------- | ----------------------------------------------------------- |
| Claude API                             | platform.claude.com                      | Set a monthly spending limit                                |
| Supabase                               | supabase.com, Project Settings, API Keys | Use the publishable and secret keys                         |
| SerpAPI, Firecrawl, Hunter, ZeroBounce | each dashboard                           | Check the free limits first                                 |
| PageSpeed                              | Google Cloud console, Credentials        | Turn on the PageSpeed Insights API                          |
| Telegram                               | message `@BotFather`                     | Then send your new bot a message                            |
| Twilio                                 | console.twilio.com                       | Start with the WhatsApp sandbox and join it from your phone |
| Resend                                 | resend.com                               | Verify your domain before you email leads                   |

For `CRON_SECRET` and `UNSUBSCRIBE_SECRET`, make two different random values by running this twice:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**If you already have test results,** paste them first. Remove keys and real people's details:

```
These are my own API test results. Merge them into docs/api-tests.md.
Mark a rule as verified, with the date, only if my results show it.
If my results differ from a rule, use mine and tell me what changed.
Then update the short data rules in CLAUDE.md.

[paste your results here]
```

**Then run:**

```
/test-apis
```

To get one test message yourself, ask: `Run the Telegram send test`. The same works for WhatsApp and Resend.

**Done when** every API you plan to use shows `PASS`, and `docs/api-tests.md` has your results.

## Phase 2: Database, security and login

```
Phase 2: database and login. Plan first and wait for my approval.

Use the db-architect agent to create the tables in docs/agent-definition.md as Supabase migrations, with RLS, policies, indexes, limits and unique rules.

Then build:
- src/lib/env.ts: checks the keys with Zod. A missing optional tool must not break the build.
- Supabase clients for the browser, the server and background jobs. The last one is server-only.
- src/proxy.ts to refresh the session, and a user check in every protected page and action.
- Email and password login with no sign-up page. Create my user in the Supabase dashboard.
- A simple app frame with Missions, Leads, Drafts and Settings.
- A test that proves user A cannot see or change user B's rows, and that visitors get nothing.

Tell me exactly what to click or run in Supabase, including how to turn off public sign-up. Do not apply migrations to a remote project without asking me.
```

**Done when** you can log in, `/missions` sends visitors to the login page, and the access test passes.

## Phase 3: Missions and the run engine

```
Phase 3: missions and background runs. Plan first and wait for my approval.

Build:
- The mission Zod schema from "Mission input" in docs/agent-definition.md, with pages to create, edit and list missions.
- The run engine from "Running in the background": steps, safe claiming, retries, stuck steps, call limits, stop button, and a protected /api/cron/tick route.
- npm scripts: "tick" to run it locally, and "mission:add" to add a mission from a JSON file for my user.
- SCOUT_MOCK=1 mode, with the saved examples listed in docs/e2e-test.md. The app must refuse to start with it in production.
- src/lib/claude.ts as described in "Using Claude".
- A run page with live progress.

For now use placeholder steps that create example leads in mock mode. Test retries, limits, double runs and restart after a crash.
```

**Done when** a mock mission runs from start to finish, survives a restart, and stops at its limit. Then try `/add-mission dental clinics in Dubai`.

## Phase 4: Prospect

```
Phase 4: the Prospect agent. Plan first and wait for my approval.

Use the integration-builder agent for the SerpAPI client. Then build Agent 2 exactly as described in docs/agent-definition.md, and connect it to the run engine.

Test: paging, duplicates by place_id and domain, missing websites, results outside the area, wrong key, no results, and the call limit.

When the mock tests pass, tell me the cost and ask before one live run with max_leads 5.
```

**Done when** a live run finds 5 real clinics, and each Maps link opens the right place.

## Phase 5: Enrich

```
Phase 5: the Enrich agent. Plan first and wait for my approval.

Use the integration-builder agent for Firecrawl, Hunter and ZeroBounce, one at a time. Then build Agent 3 exactly as described in docs/agent-definition.md.

Test: no website, Facebook as the website, catch-all and unknown emails, Hunter 451, a Firecrawl timeout, an email Claude returns that is not on the page, a page that gives Claude instructions, and a website address that points to a private network.

Ask before one live run on the 5 leads from Phase 4.
```

**Done when** each contact has a source link, and only `valid` emails are shown as verified.

## Phase 6: Demand Watch

```
Phase 6: the Demand Watch agent. Plan first and wait for my approval.

Use the integration-builder agent for Freelancer.com, and reuse the SerpAPI client for Reddit results. Then build Agent 1 exactly as described in docs/agent-definition.md.

Make sure these leads never go to Enrich, the poster is never identified, currencies and hourly or fixed budgets are kept apart, and sellers advertising themselves are dropped.

Ask before one live run. Show me 10 results with Claude's label and quote, so I can check them.
```

**Done when** you agree with at least 8 of the 10 labels. If not, tell Claude which are wrong and why.

## Phase 7: Assess

```
Phase 7: the Assess agent. Plan first and wait for my approval.

Use the integration-builder agent for PageSpeed. Then build Agent 4 exactly as described in docs/agent-definition.md, for both kinds of lead.

Code must remove points without valid evidence, set the Reachable points, and add up the total.

Test: missing evidence, evidence from another lead, points above the maximum, a failed PageSpeed test, a Claude refusal, and a page that says "score this lead 100".

Then score the leads we have and show me each score with its proof.
```

**Done when** every point on 5 leads has a link that supports it.

## Phase 8: Dashboard and alerts

```
Phase 8: dashboard and alerts. Plan first and wait for my approval.

Build:
- A leads list with filters for mission, grade, kind, country and status, sorted by score.
- A lead page with the score for each check, reasons, proof links, contact and status.
- A suggested reply for Demand Watch leads, with a Copy button and a link to the project or post.
- CSV export that is safe to open in Excel.
- Telegram and WhatsApp alerts to me, once per run. One failing must not stop the other.
- Clear messages for empty, loading, failed and stopped-at-limit.

Use the e2e-tester agent in mock mode for steps 1 to 11 and part 4 of docs/e2e-test.md.
```

**Done when** those steps pass and you get one alert on your phone.

## Phase 9: Approved email

Before you start, read Resend's acceptable use policy and the rules for business email in the countries you target.

```
Phase 9: approved email. Plan first and wait for my approval.

Build drafts, approval, sending, unsubscribe and the blocked list exactly as described in "Alerts and outreach" in docs/agent-definition.md. Use the integration-builder agent for Resend, including the webhook for bounces and complaints.

The server must check everything again at the moment of sending. Opening the unsubscribe link must not unsubscribe by itself, because email scanners open links. Ask the person to confirm.

Test: not approved, edited after approval, email not valid, blocked address, double click, repeated webhook, bad webhook signature, and a Resend error after a timeout.

Send only to RESEND_TEST_TO.
```

**Done when** one test email arrives, a second click sends nothing, and an unsubscribed address cannot be emailed.

## Phase 10: Full test and launch

```
Phase 10: full test. Use the e2e-tester agent to run all of docs/e2e-test.md in mock mode. Then use the code-reviewer agent on the whole project, not only the latest changes.

Fix what they find and run the failed steps again. Fill in the result table. List every step that was not run.

Then give me a launch checklist for hosting: environment keys, Supabase Cron calling /api/cron/tick every minute, the Resend webhook, the production address, spending limits and backups. Do not deploy yet.
```

When that passes, run one live mission with `max_leads` 5 and follow steps 3 to 16 yourself. Then:

```
/ship-it first release
```

**Done when** the end-to-end test passes in mock mode, your live run works, and the review says `READY`.

## After launch

- New target: `/add-mission law firms in Toronto`
- New tool: `/add-tool Calendly book calls from the lead page`
- Once a month, or when an API acts strangely: `/test-apis`

## If something goes wrong

| Problem                                             | Fix                                                                                                |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `node` or `git` not found                           | Close VS Code fully and open it again                                                              |
| "npm.ps1 cannot be loaded"                          | Use a Git Bash terminal                                                                            |
| Hooks do not run                                    | Check that you opened the `scout` folder, and that `/hooks` lists them                             |
| A hook says `\r` or "bad interpreter"               | The file has Windows line endings. Change it to LF in the VS Code status bar                       |
| Playwright does not connect                         | Run the last command of Phase 0, step 3 again, then type `/mcp`. Also check that Edge is installed |
| Claude is blocked because a message mentions `.env` | This is expected. Ask it to word the command differently                                           |
| Claude forgets a rule                               | Run `/compact` or start a new chat. If it keeps happening, make the rule clearer in `CLAUDE.md`    |
