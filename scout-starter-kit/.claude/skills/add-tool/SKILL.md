---
name: add-tool
description: Add a new outside API to Scout, from first test to working integration.
argument-hint: "[tool name] [what it is for]"
disable-model-invocation: true
---

Add this tool to Scout: $ARGUMENTS

If the tool or its purpose is missing, ask for it first.

1. **Check the need.** Read `CLAUDE.md` and `docs/agent-definition.md`. Say which agent will use the tool. Stop and tell me if an existing tool already does this, or if it is listed under "Out of scope".
2. **Read the official docs.** Find the endpoint, login method, limits, price, error codes and the terms for commercial use. Give me the links.
3. **Show a plan and wait for my approval.** Include the cost per lead and what happens when the tool fails.
4. **Add the key name** to `.env.example` and `src/lib/env.ts`, with no value. Ask me to add the value to `.env.local`. Do not open that file.
5. **Test before building.** Add a check to `.claude/skills/test-apis/test-apis.mjs`, following the others, and add the key name to `secretNames`. Run `npm run test:apis -- <tool>`.
6. **Write down what you saw** in `docs/api-tests.md`, using the same layout. Mark only what the test showed as `verified`.
7. **Build it** with the `integration-builder` agent. Use the `db-architect` agent if tables change.
8. **Connect it** to the agent that needs it, including the call limit and the evidence links.
9. **Update** `docs/agent-definition.md` and the data rules in `CLAUDE.md`.
10. **Check** with typecheck, lint, test and build, then the `code-reviewer` agent.

Finish with what was added, the test result, the cost per lead, and anything untested.
