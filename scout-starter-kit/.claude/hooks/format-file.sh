#!/usr/bin/env bash
# PostToolUse hook: formats the file Claude just edited with the project's Prettier.
# Does nothing when Prettier is not installed or the file is outside the project.

if ! command -v node >/dev/null 2>&1; then
  PATH="$PATH:/c/Program Files/nodejs:/usr/local/bin:/opt/homebrew/bin"
fi
command -v node >/dev/null 2>&1 || exit 0

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
prettier="node_modules/prettier/bin/prettier.cjs"
[ -f "$prettier" ] || exit 0

# Prints the path relative to the project, or nothing if it should be skipped.
# shellcheck disable=SC2016
file="$(node -e '
const path = require("path");
let raw = "";
process.stdin.on("data", (chunk) => (raw += chunk));
process.stdin.on("end", () => {
  let target = "";
  try {
    const input = JSON.parse(raw).tool_input || {};
    target = input.file_path || input.notebook_path || "";
  } catch {}
  if (!target) return;
  const relative = path.relative(process.cwd(), path.resolve(target)).replace(/\\/g, "/");
  if (!relative || relative.startsWith("../") || path.isAbsolute(relative)) return;
  if (/(^|\/)(node_modules|\.next|\.git)\//.test(relative)) return;
  process.stdout.write(relative);
});
')"

[ -n "$file" ] && [ -f "$file" ] || exit 0

if ! result="$(node "$prettier" --write --ignore-unknown --log-level warn -- "$file" 2>&1)"; then
  # Exit 2 shows this to Claude. The edit itself is kept.
  echo "Prettier could not format $file. This usually means a syntax error:" >&2
  echo "$result" | head -n 20 >&2
  exit 2
fi
exit 0
