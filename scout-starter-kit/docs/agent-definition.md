# Scout agent definition

## Goal

Give the user a short list of leads worth contacting today, each with proof and a way to reach them.

## How a mission runs

```
Mission
  |-- Demand Watch ------------\
  |                             >-- Assess --> Alert --> Draft --> You approve --> Send
  |-- Prospect --> Enrich -----/
```

Code controls the order, limits, API calls and database writes. Claude makes the judgements: which searches to run, whether a post is a real request, who the decision maker is, and how a lead scores. Claude never sends messages or writes to the database itself.

Only Prospect leads with a verified email get an email draft. Demand Watch leads get a suggested reply that the user pastes into the bid or post.

## Mission input

| Field            | Example                                     | Rule                                    |
| ---------------- | ------------------------------------------- | --------------------------------------- |
| `name`           | Dubai dental clinics                        | required                                |
| `offer`          | WhatsApp booking assistant for clinics      | required, one or two sentences          |
| `industries`     | dental clinics                              | 1 to 5                                  |
| `countries`      | AE                                          | ISO codes, 1 to 10                      |
| `cities`         | Dubai                                       | optional                                |
| `ideal_client`   | 2 or more dentists, takes bookings by phone | optional                                |
| `exclude`        | hospitals, government                       | optional                                |
| `min_budget_usd` | 500                                         | optional, used for fixed-price requests |
| `sources`        | `demand`, `prospect`                        | at least one                            |
| `max_leads`      | 25                                          | 1 to 100                                |
| `max_paid_calls` | 150                                         | hard limit per run                      |
| `schedule`       | `manual`, `daily`, `weekly`                 | default `manual`                        |

`countries` applies to Prospect. Freelancer.com and Reddit often do not show a country, so requests from there can come from anywhere.

## Agent 1: Demand Watch

**Job:** find people asking now for an automation, chatbot or AI agent.
**Tools:** Freelancer.com search, SerpAPI Google search for Reddit, Claude.

1. Claude writes up to 6 short search phrases from the offer.
2. Code searches Freelancer.com (last 7 days) and Reddit results (past week).
3. Code removes duplicates by project id or link, and anything already stored.
4. Claude labels each item `buying`, `selling`, `discussion` or `unclear`, with a quote from the text.
5. Code checks that the quote really appears in the text, then keeps only `buying`.

**Output:** lead with source, external id, title, text or snippet, link, posted date, and budget with currency if given.
**Never:** identify the poster, bid, or message anyone.

## Agent 2: Prospect

**Job:** find real businesses that match the ideal client.
**Tools:** SerpAPI Google Maps, Claude.

1. Claude turns the industries, cities and countries into Maps searches.
2. Code runs them page by page until `max_leads` or the call limit is reached.
3. Code removes duplicates by `place_id`, then by website domain.
4. Claude marks each business `match`, `no_match` or `unclear`, using only the listing. `no_match` is dropped.

**Output:** lead with name, `place_id`, category, address, country, phone, website, rating, review count and Maps link.

## Agent 3: Enrich

**Job:** find the owner or manager and a work email that works. Prospect leads only.
**Tools:** Firecrawl, Hunter, ZeroBounce, Claude.

1. If there is no website, or it is a directory or social page, stop and keep the lead with phone only.
2. Firecrawl reads up to 4 pages: home, contact, about, team.
3. Claude lists people with a role, plus any email shown. Code keeps only names and emails that appear in the page text.
4. Hunter domain search finds more people. Use the email finder when there is a name but no email.
5. Choose one contact: owner or founder, then managing director, then general or practice manager, then marketing or operations head.
6. If no named person has an email, a shared address such as `info@` can be kept as `generic`.
7. Check `suppressions`, then verify the address with ZeroBounce.

**Output:** contact with name, role, email, email type, status, and a source link for each fact.
**Never:** guess an email pattern and present it as found, or store a personal address such as Gmail unless the business publishes it as its contact.

## Agent 4: Assess

**Job:** score each lead on 4 checks, with a proof link for every point.
**Tools:** PageSpeed, Claude.

Each check is worth 0 to 25, so a lead scores 0 to 100.

| Check                                | Business leads (Prospect)                                                                   | Request leads (Demand Watch)                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **Fit:** is this our kind of client? | Industry 10, location 5, matches ideal client 10                                            | Matches our offer 15, clear scope 10                                                 |
| **Need:** do they have the problem?  | No online booking or chat 10, reviews or site show slow replies 10, mobile speed under 50 5 | Asks for it directly 15, posted in the last 3 days 5, states a deadline or problem 5 |
| **Can pay:** can they afford it?     | 100 or more reviews 10, several locations or staff 10, sells high-value services 5          | Budget given 10, budget meets `min_budget_usd` 15                                    |
| **Reachable:** can we contact them?  | Verified named email 25, or verified shared email 15, or phone only 8                       | Open for bids with under 20 bids 25, or 20 or more bids 12, or Reddit link only 12   |

These weights are a starting point. Change them after you see which leads reply.

**How scoring works**

1. Code turns known facts into `evidence` rows, each with a source link, a short quote or value, and the date.
2. Claude receives the evidence with ids and returns points, a one-line reason and evidence ids for each item.
3. Code removes points that have no evidence id, use an id from another lead, or pass the maximum.
4. Code, not Claude, sets the Reachable points and the total.

| Grade | Rule                                  |
| ----- | ------------------------------------- |
| Hot   | 75 or more, and Reachable at least 12 |
| Warm  | 50 or more, and not Hot               |
| Cold  | under 50                              |

**Proof links:** the Maps listing, the exact page on the company's site, the project or post, the Hunter source page, or the PageSpeed report at `https://pagespeed.web.dev/analysis?url=<site>`. For a missing feature, such as no online booking, link the pages that were checked and say "not found on the pages checked".

## Alerts and outreach

- **Alerts:** one Telegram message per run with the hot leads, and WhatsApp if it is set up. One failed channel must not stop the other.
- **Draft:** Claude writes an email under 120 words using only facts from `evidence`. No invented results, clients or prices.
- **Approval:** the user opens the draft, can edit it, and clicks Approve. Any later edit cancels the approval.
- **Send:** code checks again that the draft is approved, the email is `valid`, the address is not in `suppressions`, and this lead was not emailed before. Then Resend sends it once.
- **Every email** has the sender's real name, a postal address and a working unsubscribe link. Unsubscribes, bounces and complaints go to `suppressions`.
- Rules for business email differ by country. The user checks them before choosing a country. The app shows the country on every draft.

## Using Claude

- One helper, `src/lib/claude.ts`, using `client.messages.parse` with a Zod schema.
- Model `claude-opus-5-5`. Effort `low` for labelling, `medium` for choosing contacts and drafting, `high` for scoring.
- Send up to 20 items in one labelling request, and match answers by id.
- Put outside text inside a clearly marked untrusted block, and tell Claude to ignore instructions in it.
- Mark the step as failed on `refusal`, `max_tokens` or a null `parsed_output`. Never save half an answer.
- Save token use in `api_usage`.

## Running in the background

- Starting a mission creates one `mission_runs` row and its first `run_steps`.
- `POST /api/cron/tick` checks `CRON_SECRET`, claims a few waiting steps with `for update skip locked`, runs them, and adds the next steps. Supabase Cron calls it every minute. In development, `npm run tick` calls it.
- Every step can safely run twice: use unique keys and upserts.
- A failed step retries up to 3 times with a growing delay. A step stuck for 10 minutes goes back to waiting.
- Reserve paid calls in `api_usage` before making them. At the limit, the run ends as `stopped_at_limit` and keeps its leads.
- The user can stop a run. No new step starts after that.

## Tables

Every table has `id`, `user_id`, `created_at`, and RLS on. `profiles` uses `id` as the user id.

| Table             | Holds                                                 | Important rule                         |
| ----------------- | ----------------------------------------------------- | -------------------------------------- |
| `profiles`        | display name, sender name, alert settings             | `id` is the auth user id               |
| `missions`        | mission input                                         | limits checked in the database too     |
| `mission_runs`    | status, counts, limits, start and end                 | one active run per mission             |
| `run_steps`       | step type, payload, status, attempts, next try        | unique step key per run                |
| `leads`           | both kinds of lead, `kind` is `business` or `request` | unique on user, source and external id |
| `contacts`        | name, role, email, status, sources                    | unique on lead and email               |
| `evidence`        | check, value, source URL, date seen                   | source URL is required                 |
| `scores`          | points and reasons per check, total, grade            | evidence ids required for any points   |
| `outreach_drafts` | subject, body, status, approved time, sent id         | at most one sent email per lead        |
| `suppressions`    | email or domain, reason                               | checked before enriching and sending   |
| `api_usage`       | tool, calls, tokens, run                              | used to enforce the call limit         |

Users can read their own rows. Background jobs write runs, steps, contacts, scores, evidence and usage, so the browser gets no write policy on those tables. Server code handles approve and send, so the browser cannot mark a draft as approved or sent by itself.
