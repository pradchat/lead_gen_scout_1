---
name: add-mission
description: Turn a plain-language target such as "dental clinics in Dubai" into a Scout mission.
argument-hint: "[who to find and where]"
disable-model-invocation: true
---

Create a mission for: $ARGUMENTS

1. Read "Mission input" in `docs/agent-definition.md`, the Zod schema for missions in `src/`, and one existing file in `missions/` if there is one. If the schema or the `mission:add` script does not exist yet, stop and tell me that Phase 3 of `START-HERE.md` comes first.
2. Work out each field from my words. Ask about the offer if you do not know what I sell. Do not guess it. Ask at most 3 questions, all at once.
3. Use safe limits for a first run: `max_leads` 10, `max_paid_calls` 60, `schedule` `manual`.
4. Show me the mission as a short table, with the searches it is likely to run and an estimate of paid calls for each tool. Say that it is an estimate.
5. If the countries are new, remind me to check the rules for business email there.
6. After I approve, write `missions/<short-name>.json` and run `npm run mission:add -- missions/<short-name>.json`. The script checks the file against the schema and saves it.
7. Do not start the run. Tell me where to press Start, and what to check first in the results.
