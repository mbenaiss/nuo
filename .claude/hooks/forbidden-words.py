#!/usr/bin/env python3
"""PreToolUse hook: refuses a tool call that would put a forbidden word in a branch name,
a commit message or a pull request (title, body, comment), before git or GitHub ever sees it.

The git hooks in .githooks and the « Forbidden words » workflow check the same things after
the fact; this one also covers what never goes through git, such as `gh api` and GitHub MCP tools.
"""
import json
import os
import re
import subprocess
import sys

WORDS = re.compile(os.environ.get("NUO_FORBIDDEN_WORDS", "claude"), re.IGNORECASE)

# Mentions that name a file or a variable, not an author: the tool's own folder and variables.
ALLOWED = re.compile(r"\.claude\b|\bCLAUDE\.md\b|\$\{?CLAUDE_\w+|\bCLAUDE_\w+=", re.IGNORECASE)

GIT_WRITE = re.compile(r"\bgit\b[^|;&\n]*?\b(commit|push|checkout|switch|branch|tag|merge|notes|rebase)\b")
GH_WRITE = re.compile(
    r"\bgh\s+(pr|issue|release)\s+(create|edit|comment|review|merge)\b"
    r"|\bgh\s+api\b.*(-X\s*|--method[ =])(POST|PATCH|PUT)\b"
    r"|\bgh\s+api\b.*\s(-f|-F|--field|--raw-field|--input)\b"
    r"|api\.github\.com"
)
BYPASS = re.compile(r"--no-verify\b|\bcore\.hooksPath\b|\bgit\b[^|;&\n]*\scommit\b[^|;&\n]*\s-n\b")

# GitHub MCP tools: only the fields that become a title, body, branch or commit message.
MCP_FIELDS = ("title", "body", "head", "branch", "ref", "new_branch", "message", "commit_message", "commit_title")


def deny(reason: str) -> None:
    print(
        f"Bloqué : {reason}. Les noms de branche, messages de commit (lignes d'attribution comprises) "
        "et titres, descriptions ou commentaires de PR ne doivent pas contenir ce mot : retire-le, "
        "sans ligne Co-Authored-By, de session ou « Generated with » qui le contienne.",
        file=sys.stderr,
    )
    sys.exit(2)


def has_word(text: str) -> bool:
    return bool(WORDS.search(ALLOWED.sub("", text)))


def current_branch(cwd: str) -> str:
    try:
        out = subprocess.run(
            ["git", "symbolic-ref", "--quiet", "--short", "HEAD"], cwd=cwd, capture_output=True, text=True, timeout=5
        )
        return out.stdout.strip()
    except Exception:
        return ""


def main() -> None:
    event = json.load(sys.stdin)
    tool = event.get("tool_name", "")
    data = event.get("tool_input") or {}

    if tool == "Bash":
        cmd = data.get("command", "")
        git_write, gh_write = GIT_WRITE.search(cmd), GH_WRITE.search(cmd)
        if git_write and BYPASS.search(cmd):
            deny("cette commande contourne les hooks git du dépôt")
        if (git_write or gh_write) and has_word(cmd):
            deny("la commande écrit un mot interdit vers git ou GitHub")
        if git_write and re.search(r"\bpush\b", cmd) and WORDS.search(current_branch(event.get("cwd") or ".")):
            deny("la branche courante porte un mot interdit, pousse sur une branche renommée")
    elif tool.startswith("mcp__") and "github" in tool.lower():
        text = "\n".join(str(data.get(k, "")) for k in MCP_FIELDS)
        if has_word(text):
            deny("l'appel GitHub écrit un mot interdit")


if __name__ == "__main__":
    main()
