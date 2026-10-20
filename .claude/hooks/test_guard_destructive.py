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
    "cat .env", "grep KEY .env.production", "cat ~/.ssh/id_ed25519", "cat cert.pem",
    "docker system prune -af", "docker compose down -v",
    "npx drizzle-kit push", "pnpm drizzle-kit drop",
    'psql "$URL" -c "DROP TABLE users"', 'psql -c "truncate invoices"', "dropdb salis",
]
ALLOWED = [
    "rm -rf node_modules", "rm -rf app/dist", "git add -A", "git commit -m x",
    "git rebase origin/main", "git push -u origin branch", "git push --force-with-lease",
    "git clean -n", "git status", "cat .env.example", "cat package.json",
    "grep -rn 'DROP TABLE' server/drizzle", "npx drizzle-kit generate", "docker ps",
    'psql "$URL" -c "select 1"', "npm test", "ls | head",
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
