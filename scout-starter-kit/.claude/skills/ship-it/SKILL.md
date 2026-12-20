---
name: ship-it
description: Run every check on the current work, then commit it. Pushes only after approval.
argument-hint: "[short note about the change]"
disable-model-invocation: true
---

Get the current work ready to ship. Note from me: $ARGUMENTS

Stop at the first step that fails, fix the cause, and start again from step 2. Never skip a check or weaken a test to make it pass.

1. Look at `git status` and `git diff HEAD`. Tell me in a few lines what changed. If unrelated work is mixed in, ask what to include.
2. Run `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build`.
3. Check for secrets: only `.env.example` is tracked by git, it has no values, and the diff holds no keys.
4. If a migration changed, confirm that every new table has RLS and policies, and that the access test passes.
5. Run the `code-reviewer` agent. Fix every must-fix problem.
6. If a screen or flow changed, run the `e2e-tester` agent on the matching parts of `docs/e2e-test.md`.
7. Update the docs if behaviour changed.
8. If we are on the main branch, create a branch. Add files by name, not with `git add .`, and commit with a clear message.
9. Ask me before you push, apply a migration to the live database, or deploy. Each needs its own yes.

Finish with each check and its real result, the commit, and anything not tested.
