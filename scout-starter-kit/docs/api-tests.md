# API tests and data rules

This file records how each API really behaves. Integrations follow it.

| Status       | Meaning                                                            |
| ------------ | ------------------------------------------------------------------ |
| `verified`   | Seen in a real response. The date says when.                       |
| `documented` | Taken from the provider's docs. Not yet tested with your key.      |
| `untested`   | Our assumption or general knowledge. Test it before relying on it. |

Run `/test-apis` to check the APIs with your keys and update this file. The "Your result" lines are empty until then.

**Checked on 2026-12-20 without any of your keys.** Only the facts marked `verified` below come from that check.

## Freelancer.com

- **Call:** `GET https://www.freelancer.com/api/projects/0.1/projects/active/`
- **Useful parameters:** `query`, `limit`, `full_description=true`, `job_details=true`, `sort_field=time_updated`, `from_time` (Unix seconds)
- **Token:** optional `freelancer-oauth-v1` header (untested)

| Rule                                                                                                              | Status              |
| ----------------------------------------------------------------------------------------------------------------- | ------------------- |
| Search returns 200 without a token                                                                                | verified 2026-12-20 |
| `owner_id` is null without a token, so the poster is unknown                                                      | verified 2026-12-20 |
| Projects are in `result.projects`. No match gives an empty list, not an error                                     | verified 2026-12-20 |
| `time_submitted` is in Unix seconds                                                                               | verified 2026-12-20 |
| `budget.minimum` and `budget.maximum` use `currency.code`. `currency.exchange_rate` is also returned (USD is 1.0) | verified 2026-12-20 |
| `type` can be `fixed` or `hourly`. Never compare the two budgets directly                                         | verified 2026-12-20 |
| `location` fields can all be null, so a country filter cannot rely on them                                        | verified 2026-12-20 |
| Project link is `https://www.freelancer.com/projects/` plus `seo_url`                                             | untested            |
| A token returns the project owner                                                                                 | untested            |

Posters can be sellers advertising themselves. Claude must check that the post asks to buy a service.
Read the Freelancer.com API terms for your use before launch. The developer docs could not be opened during this check.

**Your result:**

## Reddit, through SerpAPI Google search

- **Call:** `GET https://serpapi.com/search.json` with `engine=google`, `q=site:reddit.com ...`, `tbs=qdr:w` (past week)

| Rule                                                                                  | Status                                                              |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Reddit returns 403 to requests without a login                                        | verified 2026-12-20                                                 |
| Reddit's own API needs approval, and commercial use needs a contract                  | reported by several sites; Reddit's policy page could not be opened |
| Results are in `organic_results` with `title`, `link`, `snippet` and sometimes `date` | untested                                                            |
| `tbs=qdr:w` limits results to the past week                                           | untested                                                            |
| Only links that contain `/comments/` are posts                                        | untested                                                            |

The snippet is not the full post. Claude judges from the title and snippet only, and the user opens the link to read the rest.

**Your result:**

## SerpAPI Google Maps

- **Call:** `GET https://serpapi.com/search.json` with `engine=google_maps`, `type=search`, `q=dental clinics in Dubai`
- **Next pages:** `start=20`, `40`, up to 100. `ll=@latitude,longitude,14z` is required with `start`

| Rule                                                                                           | Status              |
| ---------------------------------------------------------------------------------------------- | ------------------- |
| A missing key returns 401 with an `error` field                                                | verified 2026-12-20 |
| Results are in `local_results`: `place_id`, `data_id`, `website`, `phone`, `rating`, `reviews` | documented          |
| Results can fall outside the area you asked for, so check the address                          | documented          |
| Identical searches are cached for 1 hour, and cached searches are free                         | documented          |
| A 200 response can still hold an `error` field, for example when nothing was found             | untested            |

**Your result:**

## Firecrawl

- **Call:** `POST https://api.firecrawl.dev/v2/scrape` with `url` and `formats`
- **Auth:** `Authorization: Bearer <key>`

| Rule                                                                       | Status              |
| -------------------------------------------------------------------------- | ------------------- |
| Page content is in `data.markdown`                                         | verified 2026-12-20 |
| A wrong key returns 401                                                    | verified 2026-12-20 |
| 402 means no credits, 408 means timeout, 429 means rate limit              | documented          |
| `data.metadata.statusCode` is the status of the page itself                | documented          |
| Results can be up to 2 days old by default. Set `maxAge` for fresher pages | documented          |
| PDFs cost 1 credit per page, so leave them out                             | documented          |

Scrape at most 4 pages per company: home, contact, about, team. Use `links` from the home page to find them.

**Your result:**

## Hunter

- **Calls:** `GET https://api.hunter.io/v2/domain-search` and `/v2/email-finder`
- **Auth:** `X-API-KEY` header. Keep the key out of URLs
- **Free practice key:** `test-api-key` returns a fixed example

| Rule                                                                                                                         | Status                                    |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Domain search: `data.emails[]` with `value`, `type`, `confidence`, `position`, `seniority`, `verification.status`, `sources` | verified 2026-12-20 with the practice key |
| Email finder calls the number `score`, not `confidence`, and the address `email`, not `value`                                | verified 2026-12-20 with the practice key |
| `department` and `sources` can be empty                                                                                      | verified 2026-12-20 with the practice key |
| Statuses are `valid`, `accept_all`, `unknown`                                                                                | documented                                |
| 451: the person asked not to be processed. Save nothing                                                                      | documented                                |
| 403 is the rate limit (15 a second, 500 a minute). 429 is the usage limit                                                    | documented                                |
| On the free plan `limit` plus `offset` cannot pass 10                                                                        | documented                                |

**Your result:**

## ZeroBounce

- **Call:** `GET https://api.zerobounce.net/v2/validate` with `api_key` and `email`
- **Free test addresses:** `valid@example.com`, `invalid@example.com`, `catch_all@example.com`, `unknown@example.com`, `role_based@example.com`

| Rule                                                                                        | Status              |
| ------------------------------------------------------------------------------------------- | ------------------- |
| Statuses are `valid`, `invalid`, `catch-all`, `unknown`, `spamtrap`, `abuse`, `do_not_mail` | documented          |
| `unknown` does not use a credit                                                             | documented          |
| A check can take up to 30 seconds                                                           | documented          |
| 200 requests with a bad key in an hour cause a 1-hour block                                 | documented          |
| A refused request can return plain text, not JSON (seen: 403, code 1020)                    | verified 2026-12-20 |
| A bad key or no credits returns 200 with an `error` field                                   | untested            |

The status is `catch-all` with a hyphen, but the test address uses an underscore.

**Your result:**

## Google PageSpeed

- **Call:** `GET https://www.googleapis.com/pagespeedonline/v5/runPagespeed` with `url`, `strategy=mobile`, `category=performance`, `key`

| Rule                                                                                                          | Status              |
| ------------------------------------------------------------------------------------------------------------- | ------------------- |
| Without a key it returned 429 (daily quota 0), so use a key                                                   | verified 2026-12-20 |
| Score is at `lighthouseResult.categories.performance.score`. The docs example is 0.96, so the scale is 0 to 1 | documented          |
| A test can take more than 30 seconds. Use a 120-second timeout                                                | untested            |

**Your result:**

## Claude API

- **SDK:** `@anthropic-ai/sdk`, `client.messages.parse` with `zodOutputFormat` from `@anthropic-ai/sdk/helpers/zod`

| Rule                                                                                                      | Status     |
| --------------------------------------------------------------------------------------------------------- | ---------- |
| Model `claude-opus-5-5`: omit `thinking` and set `output_config.effort` yourself. The default is `medium` | documented |
| `temperature`, `budget_tokens` and forced `tool_choice` return 400                                        | documented |
| `parsed_output` can be null. Check `stop_reason` for `refusal` and `max_tokens` first                     | documented |
| The SDK already retries failed calls. Do not add a second retry loop                                      | documented |

**Your result:**

## Supabase

| Rule                                                                                 | Status     |
| ------------------------------------------------------------------------------------ | ---------- |
| Use the new keys: `sb_publishable_...` in the browser, `sb_secret_...` on the server | documented |
| The older `anon` and `service_role` keys are due to be deprecated in early 2027      | documented |
| The secret key bypasses RLS                                                          | documented |
| `/auth/v1/settings` returns `disable_signup`, which must be `true` for Scout         | untested   |

**Your result:**

## Telegram Bot API

- **Call:** `POST https://api.telegram.org/bot<token>/sendMessage` with `chat_id` and `text`

| Rule                                                         | Status              |
| ------------------------------------------------------------ | ------------------- |
| A bad token returns 401 with `ok: false` and a `description` | verified 2026-12-20 |
| You must message the bot first, or it cannot write to you    | untested            |
| A message holds at most 4096 characters                      | untested            |

The token is part of the URL, so never log the URL.

**Your result:**

## Twilio WhatsApp

- **Call:** `POST https://api.twilio.com/2010-04-01/Accounts/<SID>/Messages.json` with `From`, `To`, and `Body` or `ContentSid`
- **Numbers:** written as `whatsapp:` plus the full number with `+` (untested)

| Rule                                                                                                        | Status              |
| ----------------------------------------------------------------------------------------------------------- | ------------------- |
| Missing login returns 401 with code 20003                                                                   | verified 2026-12-20 |
| Free text works only within 24 hours of your last message to the number. Otherwise use an approved template | documented          |
| In the sandbox you must send the join code first, and again every 3 days                                    | documented          |
| Error 63015: the recipient has not joined the sandbox                                                       | documented          |
| `queued` is not delivered. Read the final status later                                                      | untested            |

**Your result:**

## Resend

- **Call:** `POST https://api.resend.com/emails` with `from`, `to`, `subject`, `text`
- **Auth:** `Authorization: Bearer <key>`

| Rule                                                              | Status              |
| ----------------------------------------------------------------- | ------------------- |
| A missing key returns 401 with `name: missing_api_key`            | verified 2026-12-20 |
| No `User-Agent` header returns 403. The Resend SDK adds it        | documented          |
| Limit is 10 requests a second for the team                        | documented          |
| You can email leads only from a domain you have verified          | untested            |
| An `Idempotency-Key` header stops the same draft being sent twice | untested            |

Before Phase 9, check that Resend's current acceptable use policy allows your kind of outreach. Many email services restrict cold email.

**Your result:**
