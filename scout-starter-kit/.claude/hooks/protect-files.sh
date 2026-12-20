#!/usr/bin/env bash
# PreToolUse hook: blocks access to real .env files and changes inside .git.
# Exit 0 = no objection. Exit 2 = blocked, and Claude sees the message.
# This is a guard against mistakes, not a security sandbox.

if ! command -v node >/dev/null 2>&1; then
  PATH="$PATH:/c/Program Files/nodejs:/usr/local/bin:/opt/homebrew/bin"
fi
if ! command -v node >/dev/null 2>&1; then
  echo "Blocked: the protect-files hook needs Node.js, and node is not on PATH. Install Node or restart your editor, then try again." >&2
  exit 2
fi

# The JavaScript is in single quotes on purpose: bash must not expand it.
# shellcheck disable=SC2016
node -e '
let raw = "";
process.stdin.on("data", (chunk) => (raw += chunk));
process.stdin.on("end", () => {
  const block = (why) => {
    console.error("Blocked: " + why);
    process.exit(2);
  };

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    block("the protect-files hook could not read its input.");
  }

  const tool = event.tool_name || "";
  const input = event.tool_input || {};
  const envHelp =
    " Real .env files hold secrets. Document new key names in .env.example and ask the user to add the value.";

  if (tool === "Bash" || tool === "PowerShell") {
    const command = String(input.command || "");
    // .env.example is safe, so remove it before looking for real env files.
    const rest = command.replace(/\.env\.example(?![.-]?[A-Za-z0-9])/gi, "");
    if (/(^|[^A-Za-z0-9_])\.env(?![A-Za-z0-9_])/i.test(rest)) {
      block("this command names a .env file." + envHelp);
    }
    const gitDir = /(^|[^A-Za-z0-9_])\.git(?![A-Za-z0-9_-]|\.[A-Za-z0-9])/i;
    const writes =
      /(^|\s)(rm|rmdir|mv|cp|tee|touch|truncate|dd|ln|chmod|sed\s+-i\S*|del|erase|rd|move|copy|ren|ni|sc|ac|clc|(remove|set|add|clear|move|copy|rename|new)-(item|content)|out-file)(\s|$)|>\s*\S*\.git(\/|\\)/i;
    for (const part of command.split(/&&|\|\||[;|\n]/)) {
      if (gitDir.test(part) && writes.test(part)) {
        block("this command changes files inside .git. Use normal git commands instead.");
      }
    }
    return;
  }

  const target = String(input.file_path || input.notebook_path || "");
  if (!target) return;
  const parts = target.replace(/\\/g, "/").toLowerCase().split("/").filter(Boolean);
  const name = (parts[parts.length - 1] || "").replace(/[. ]+$/, "");
  if (/^\.env($|[.:])/.test(name) && name !== ".env.example") {
    block(target + " is a protected file." + envHelp);
  }
  if (tool !== "Read" && parts.includes(".git")) {
    block(target + " is inside .git. Use normal git commands instead.");
  }
});
'
