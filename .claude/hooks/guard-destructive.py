#!/usr/bin/env python3
"""PreToolUse (Bash) guard: block destructive commands before they run.

Input : JSON on stdin {"tool_name": "Bash", "tool_input": {"command": "..."}}
Output: exit 0 = allow, exit 2 = block (stderr is shown to Claude)

Adapted from developer-kit-core's prevent-destructive-commands.py (MIT,
giuseppe-trisciuoglio/developer-kit), trimmed to what SALIS needs. Unlike the
upstream hook it does NOT block git add/commit/rebase or --force-with-lease,
so normal branch work is unaffected. Standard library only.
"""

import json
import os
import posixpath
import re
import shlex
import sys
from pathlib import PurePosixPath

OPERATORS = frozenset({"|", ";", "&&", "||", "&", "(", ")", ">", "<", ">>", "<<"})
WRAPPERS = frozenset({"sudo", "env", "nice", "nohup", "timeout", "time", "command"})
SHELLS = frozenset({"bash", "sh", "zsh", "dash", "ksh"})
READERS = frozenset(
    {"cat", "less", "more", "head", "tail", "grep", "awk", "sed", "cut", "sort",
     "xxd", "strings", "base64", "openssl", "jq", "bat", "tac", "nl", "od"}
)
SQL_DESTRUCTIVE = re.compile(r"\b(drop\s+(table|schema|database|index)|truncate)\b", re.I)
ASSIGNMENT_PREFIX = re.compile(r"[A-Za-z_][A-Za-z0-9_]*=.*")
SECRET_BASENAMES = frozenset(
    {".envrc", ".npmrc", ".pypirc", ".netrc", ".pgpass", ".my.cnf", ".htpasswd",
     "id_rsa", "id_dsa", "id_ecdsa", "id_ed25519", "authorized_keys"}
)
SECRET_SUFFIXES = (".pem", ".key", ".p12", ".pfx")
DEPTH_LIMIT = 5


def tokenize(command: str) -> list[str]:
    try:
        lexer = shlex.shlex(command, punctuation_chars=True, posix=True)
        lexer.whitespace_split = False
        return list(lexer)
    except ValueError:
        return command.split()


def is_secret_path(arg: str) -> bool:
    name = PurePosixPath(arg).name.lower()
    if name == ".env" or (name.startswith(".env.") and name not in (".env.example", ".env.sample")):
        return True
    return name in SECRET_BASENAMES or name.endswith(SECRET_SUFFIXES) or arg.lower().endswith(".aws/credentials")


def outside_cwd(path: str, cwd: str) -> bool:
    if re.search(r"[$*?\[`]", path) or path in ("{", "}", "{}"):  # find/xargs placeholder
        return True  # cannot be resolved statically: fail closed
    expanded = path
    if expanded.startswith("~"):
        home = os.environ.get("HOME")
        if not home:
            return True  # cannot expand ~ without HOME: fail closed
        expanded = home + expanded[1:]
    resolved = posixpath.normpath(posixpath.join(cwd, expanded))
    root = cwd.rstrip("/")
    return not (resolved == root or resolved.startswith(root + "/"))


def check_git(rest: list[str]) -> str:
    if not rest:
        return ""
    sub, args = rest[0], rest[1:]
    if sub == "reset" and "--hard" in args:
        return "git reset --hard discards local changes"
    if sub == "clean" and "-n" not in args and "--dry-run" not in args:
        return "git clean deletes untracked files (use -n first)"
    if sub == "push":
        if "--force" in args or "-f" in args:
            return "git push --force overwrites remote history (use --force-with-lease)"
        # Deleting a remote ref is permitted (`permissions.allow` in
        # .claude/settings.json). A branch whose pull request squash-merged is
        # not an ancestor of main, so `git branch -d` refuses it and the ref
        # lingers; blocking the delete here only moved that cleanup off-tool
        # without making it safer, since a deleted branch is recoverable from
        # the reflog and from the merged commit on main. `--force` above is a
        # different matter and stays blocked: it rewrites history others have.
        #
        # The old check here also misfired. It rejected any argument starting
        # with ":" to catch the `git push origin :branch` delete syntax, but
        # `tokenize` runs shlex with punctuation_chars=True, which splits
        # "HEAD:refs/heads/x" into ["HEAD", ":", "refs/heads/x"] — so the bare
        # ":" token matched and every ordinary `src:dst` push was refused as a
        # delete, `git push origin main:main` included.
    if sub == "branch" and "-D" in args:
        # Permitted for the reason above. `-d` still applies git's own merge
        # check, so the safe spelling stays the safe spelling.
        return ""
    if sub == "checkout" and ("-f" in args or "--force" in args):
        return "git checkout -f discards local changes"
    if sub in ("filter-branch", "filter-repo"):
        return f"git {sub} rewrites repository history"
    if sub == "reflog" and "expire" in args:
        return "git reflog expire deletes recovery references"
    return ""


def check_segment(tokens: list[str], cwd: str, depth: int) -> str:
    while tokens and ASSIGNMENT_PREFIX.fullmatch(tokens[0]):
        tokens = tokens[1:]
    if not tokens:
        return ""
    cmd, rest = tokens[0], tokens[1:]
    if cmd in WRAPPERS:
        return check_segment([t for t in rest if not t.startswith("-")], cwd, depth)
    if cmd in SHELLS and "-c" in rest and rest.index("-c") + 1 < len(rest):
        return check(rest[rest.index("-c") + 1], cwd, depth + 1)
    if cmd == "xargs":
        return check_segment([t for t in rest if not t.startswith("-")], cwd, depth)
    if cmd == "find":
        for flag in ("-exec", "-execdir", "-ok", "-okdir"):
            if flag in rest:
                inner = rest[rest.index(flag) + 1:]
                for end in (r"\;", ";", "+"):
                    if end in inner:
                        inner = inner[:inner.index(end)]
                return check_segment(inner, cwd, depth)
        if "-delete" in rest:
            return "find -delete removes files"
    if cmd == "git":
        return check_git(rest)
    if cmd in ("rm", "unlink", "rmdir", "shred"):
        for arg in (a for a in rest if not a.startswith("-")):
            if PurePosixPath(arg).name == ".git":
                return "removing .git destroys repository history"
            if outside_cwd(arg, cwd):
                return f"{cmd} targets {arg!r}, which is outside the working directory or unresolvable"
    if cmd in READERS:
        for arg in (a for a in rest if not a.startswith("-")):
            if is_secret_path(arg):
                return f"reading secret file {arg!r}"
    if cmd == "docker":
        joined = " ".join(rest[:2])
        if rest[:1] in (["rm"], ["rmi"]) or re.match(r"(container|image|volume|network|system|builder) (rm|prune)", joined):
            return f"docker {joined} deletes containers, images or volumes"
        if rest[:2] == ["compose", "down"] and "-v" in rest:
            return "docker compose down -v deletes volumes"
    if cmd in ("drizzle-kit", "npx", "pnpm", "npm", "yarn") and "drizzle-kit" in tokens:
        after = tokens[tokens.index("drizzle-kit") + 1:]
        if after[:1] in (["push"], ["drop"]):
            return f"drizzle-kit {after[0]} changes the live schema; use a reviewed migration"
    if cmd in ("psql", "pg_restore", "dropdb", "dropuser"):
        if cmd != "psql":
            return f"{cmd} is destructive"
        if SQL_DESTRUCTIVE.search(" ".join(rest)):
            return "psql command contains DROP/TRUNCATE"
    return ""


def check(command: str, cwd: str, depth: int = 0) -> str:
    if depth > DEPTH_LIMIT:
        return "command nesting too deep to analyse"
    segment: list[str] = []
    for tok in tokenize(command) + [";"]:
        if tok in OPERATORS:
            reason = check_segment(segment, cwd, depth)
            if reason:
                return reason
            segment = []
        else:
            segment.append(tok)
    return ""


def main() -> None:
    try:
        data = json.load(sys.stdin)
    except ValueError:
        sys.exit(0)
    if data.get("tool_name") != "Bash":
        sys.exit(0)
    command = (data.get("tool_input") or {}).get("command", "")
    cwd = os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
    reason = check(command, cwd) if command else ""
    if reason:
        print(f"BLOCKED by .claude/hooks/guard-destructive.py: {reason}\nCommand: {command}", file=sys.stderr)
        sys.exit(2)
    sys.exit(0)


if __name__ == "__main__":
    main()
