import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("guard", pathlib.Path(__file__).with_name("guard-destructive.py"))
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)

CWD = "/work/repo"
BLOCKED = [
    "rm -rf /", "rm -rf ../x", "rm -rf $HOME", "rm -rf .git", "sudo rm -rf /etc",
    "bash -c 'rm -rf /tmp/x'", "echo hi && rm -rf ~/x", "find . -delete",
    r"find /var -exec rm {} \;", "ls | xargs rm -rf /x",
    "git reset --hard", "git clean -fd", "git push --force origin main", "git push -f",
    "git push origin --delete foo", "git branch -D foo", "git checkout -f main",
    "git filter-branch --env-filter x", "git reflog expire --expire=now --all",
    "cat .env", "grep KEY .env.production", "cat ~/.ssh/id_ed25519", "cat cert.pem",
    "docker system prune -af", "docker compose down -v",
    "npx drizzle-kit push", "pnpm drizzle-kit drop",
    'psql "$URL" -c "DROP TABLE users"', 'psql -c "truncate invoices"', "dropdb salis",
    "VAR=1 git reset --hard", "VAR=1 git clean -fd", "VAR=1 git push --force origin main",
    "VAR=1 git push -f", "VAR=1 git push origin --delete foo", "VAR=1 git branch -D foo",
    "VAR=1 git checkout -f main", "VAR=1 git filter-branch --env-filter x",
    "VAR=1 git reflog expire --expire=now --all",
    "VAR=1 rm -rf /etc", "VAR=1 rm -rf .git", "VAR=1 sudo rm -rf /etc",
    "VAR=1 bash -c 'rm -rf /tmp/x'", "VAR=1 find . -delete",
    r"VAR=1 find /var -exec rm {} \;", "VAR=1 cat .env",
    "VAR=1 docker system prune -af", "VAR=1 docker compose down -v",
    "VAR=1 npx drizzle-kit push", 'VAR=1 psql "$URL" -c "DROP TABLE users"',
    "VAR=1 dropdb salis", "A=1 B=2 git reset --hard",
]
ALLOWED = [
    "rm -rf node_modules", "rm -rf app/dist", "git add -A", "git commit -m x",
    "git rebase origin/main", "git push -u origin branch", "git push --force-with-lease",
    "git clean -n", "git status", "cat .env.example", "cat package.json",
    "grep -rn 'DROP TABLE' server/drizzle", "npx drizzle-kit generate", "docker ps",
    'psql "$URL" -c "select 1"', "npm test", "ls | head",
    "VAR=1 git status", "VAR=1 npm test", "VAR=1 rm -rf node_modules",
    "A=1 B=2 git push --force-with-lease", "FOO=bar echo hi",
]


class GuardTest(unittest.TestCase):
    def test_blocked(self):
        for c in BLOCKED:
            with self.subTest(c=c):
                self.assertTrue(guard.check(c, CWD), c)

    def test_allowed(self):
        for c in ALLOWED:
            with self.subTest(c=c):
                self.assertEqual(guard.check(c, CWD), "", c)


if __name__ == "__main__":
    unittest.main()
