# Version 2 integration notice
Read V2_INTEGRATION.md and IMPLEMENTATION_PACKAGE_REGISTER.csv before executing. The 60 task briefs and independent review/correction prompts supplement this file. Where progression rules differ, use the v2 precedence rules.

# Resume existing execution

Use this shorter prompt whenever Claude Code or another orchestrator loses its context, reaches a subscription limit, or restarts.

Resume the existing SalisAuto Autonomous Audit and Remediation Programme.

Read:

project-control/autonomous-audit/MASTER_PLAN.md

project-control/autonomous-audit/MASTER_TASK_REGISTER.md

project-control/autonomous-audit/EXECUTION_STATE.json

project-control/autonomous-audit/EXECUTION_LOG.md

project-control/autonomous-audit/NEGATIVE_IMPACT_REGISTER.md

project-control/autonomous-audit/REGRESSION_REGISTER.md

project-control/autonomous-audit/BLOCKED_TASKS.md

project-control/autonomous-audit/COMMIT_PUSH_REGISTER.md

The latest round report.

Reconcile actual local Git state, remote branches, commits, open PRs, CI status and incomplete provider sessions.

Do not restart the entire programme.

Do not repeat previously verified work without a reason.

Recover incomplete tasks and identify the next dependency-ready work.

Use delegate-skills to distribute work among available Claude, Kimi, GLM and MiniMax models.

Use review-skills for independent review and PR remediation.

Continue the mandatory execution cycle:

CHECK → REPRODUCE → ANALYSE → DELEGATE → FIX → REVIEW → TEST → CHECK NEGATIVE IMPACT → COMMIT → PUSH → VERIFY CI → RECORD → NEXT.

After completing the primary task queue, return to the unresolved negative-impact and regression registers.

Continue until all achievable tasks satisfy their acceptance criteria.

Maintain durable Markdown records and accurate execution state throughout the process.

Do not report completion without evidence.

