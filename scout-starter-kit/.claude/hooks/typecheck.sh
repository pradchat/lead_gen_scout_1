#!/usr/bin/env bash
# Stop hook: type-checks the project before Claude finishes.
# First failure: exit 2 sends the errors back so Claude fixes them.
# Second failure in a row: Claude may stop, but you get a warning. This avoids a loop.

input="$(cat)"

if ! command -v node >/dev/null 2>&1; then
  PATH="$PATH:/c/Program Files/nodejs:/usr/local/bin:/opt/homebrew/bin"
fi
if ! command -v node >/dev/null 2>&1; then
  echo '{"systemMessage":"Type check skipped: node is not on PATH."}'
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
tsc="node_modules/typescript/bin/tsc"
next="node_modules/next/dist/bin/next"
[ -f tsconfig.json ] && [ -f "$tsc" ] || exit 0

# Next.js generates route types such as PageProps. Refresh them first.
if [ -f "$next" ]; then
  node "$next" typegen >/dev/null 2>&1 || true
fi

if errors="$(node "$tsc" --noEmit --pretty false 2>&1)"; then
  exit 0
fi

if printf '%s' "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  echo '{"systemMessage":"Claude stopped, but type errors remain. Run: npm run typecheck"}'
  exit 0
fi

{
  echo "Type check failed. Fix these errors before you finish. Do not hide them with any or @ts-ignore."
  echo "$errors" | head -n 40
} >&2
exit 2
