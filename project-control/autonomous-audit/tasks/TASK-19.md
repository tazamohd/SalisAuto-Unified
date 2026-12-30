TASK-19: TRANSACTION INTEGRITY AND IDEMPOTENCY

Audit operations that affect finance, inventory, purchases, sales, job cards, payments and approvals.

Implement atomic transactions where required.

Prevent duplicate submissions, duplicate postings, double payments and inconsistent stock movements.

Implement appropriate rollback, concurrency and idempotency controls.

Test repeated requests, interrupted transactions and concurrent updates.

Acceptance criteria: Critical transactions remain consistent during failure, retry and concurrent execution.
