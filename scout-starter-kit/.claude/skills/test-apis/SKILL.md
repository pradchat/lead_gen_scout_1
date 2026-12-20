---
name: test-apis
description: Call Scout's APIs with the real keys and update the data rules in docs/api-tests.md.
argument-hint: "[api names, or empty for all]"
disable-model-invocation: true
---

Test these APIs: $ARGUMENTS

If no names are given, test all of them. Names: freelancer, serpapi, firecrawl, hunter, zerobounce, pagespeed, claude, supabase, telegram, whatsapp, resend.

1. A full run uses about 2 SerpAPI searches, 1 Firecrawl scrape and up to 1 Hunter credit. Tell me, then run `npm run test:apis` or `npm run test:apis -- <names>`. The script loads the keys itself. Never open `.env.local`.
2. If the script is missing from `package.json`, tell me to finish the setup in `START-HERE.md`.
3. Explain the result in plain words: `PASS`, `FAIL` or `SKIP` (a key is missing). For a failure, give the likely cause and the fix. A wrong key, no credits and a rate limit are different problems.
4. Update `docs/api-tests.md`:
   - Fill in "Your result" with the date and the facts that matter. Never add keys or people's details.
   - Change a rule to `verified <date>` only if this output shows it. Leave the others as they are.
   - If the result differs from a rule, correct the rule and tell me.
5. If a data rule changed, update the short version in `CLAUDE.md` and list the code that depends on it.
6. `npm run test:send -- telegram`, `whatsapp` or `resend` sends one real message to me. Run it only if I ask for it in this conversation.

Finish with a table of each API, its result and what I need to do.
