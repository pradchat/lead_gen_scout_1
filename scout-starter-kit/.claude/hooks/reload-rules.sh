#!/usr/bin/env bash
# SessionStart hook (matcher: compact): puts the project rules back into context after /compact.
# Whatever this script prints is added to Claude's context.

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

echo "The conversation was just compacted. These project rules still apply in full."
echo
[ -f CLAUDE.md ] && cat CLAUDE.md
echo
echo "Before you touch an integration, read its section in docs/api-tests.md."
echo "Before you touch an agent, read its section in docs/agent-definition.md."

if command -v git >/dev/null 2>&1 && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo
  echo "Current branch: $(git branch --show-current)"
  echo "Uncommitted files:"
  git status --short | head -n 30
fi
exit 0
