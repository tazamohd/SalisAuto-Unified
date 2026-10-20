# SalisAuto Disaster Recovery Runbooks — Per-Scenario Playbooks

## Executive Summary

This document is the operational handbook for SalisAuto's senior on-call engineer at 03:00. It contains the step-by-step disaster recovery (DR) runbooks for the seven scenarios that the BIA and risk register identify as the most consequential failure modes of the platform: AWS region outage, database corruption requiring point-in-time recovery (PITR), key-person unavailability, ransomware, accidental mass delete, OpenAI outage with graceful AI degradation, and Twilio outage with alternative SMS path. Each runbook is structured identically: pre-conditions, detection, decision tree, declaration, containment, recovery commands (literal AWS CLI / `pg_restore` / `pulumi up` invocations), verification, communication checkpoints, post-incident review. Every runbook respects SalisAuto's headline SLOs — RTO 2 hours, RPO 15 minutes — and where a runbook cannot meet those targets the gap is explicitly named with the agreed risk acceptance. The runbooks are exercised quarterly under the tabletop programme (`03_tabletop_exercise_scenarios.md`) and live-drilled annually. Every runbook is referenced by a unique ID (RB-001 to RB-007) so a remediation register can be traced back to a specific runbook line. When a runbook is changed, the next exercise must include the changed section in its scope.

## Table of Contents

1. Runbook Conventions
2. RB-001 AWS Region Outage — Failover to Standby Region
3. RB-002 Database Corruption / Wrong-Delete — Point-in-Time Recovery
4. RB-003 Key-Person Unavailability — Succession Activation
5. RB-004 Ransomware — Containment, Recovery, Regulatory Notification
6. RB-005 Accidental Mass-Delete — Targeted Restore + Backfill
7. RB-006 OpenAI Outage — Graceful AI Degradation
8. RB-007 Twilio Outage — Alternative SMS Path
9. Cross-Runbook Verification Checklist
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. Runbook Conventions

### 1.1 Each runbook contains

| Section | Purpose |
|---------|---------|
| Pre-conditions | What must be true before execution |
| Detection | Signals that trigger the runbook |
| Decision tree | When to invoke versus alternative path |
| Declaration | Who declares, how, and to whom |
| Containment | Stop the bleeding |
| Recovery (commands) | Literal executable steps |
| Verification | Tests to confirm recovery is real |
| Communication checkpoints | T+15, T+60, T+120 messages |
| Stand-down | Conditions for marking incident closed |
| Post-incident review | Required artefacts and timelines |

### 1.2 Authority

Every runbook may be initiated by the on-call engineer; the Incident Commander must be paged within 15 minutes; only the IC may declare the runbook complete. The IC may pause the runbook to preserve evidence (especially for RB-004 ransomware).

### 1.3 Logging

Every runbook step is logged in the incident Slack channel with timestamp and operator initials. Commands and output are captured to `/var/log/incident/<inc-id>/` on the operator's workstation and uploaded to the incident folder in Notion at stand-down.

### 1.4 Conventions in command examples

- All commands assume the operator has `aws` CLI configured with the `salisauto-prod-ic` profile (a break-glass profile with elevated permissions, audited, expires in 24 hours)
- `$INC_ID` is the incident ID (e.g. `inc-20260530-region-out`)
- `$NOW` is the current timestamp in `YYYYMMDDHHMMSS` form
- Operators always run `--dry-run` first where supported

### 1.5 The break-glass profile

The `salisauto-prod-ic` AWS profile is a temporary credential issued via SSO with elevated permissions. It is:

- Issued only after PagerDuty confirms an active incident
- Logged to CloudTrail with a tagged session
- Expires after 24 hours regardless
- Requires MFA and is geofenced to KSA / EU / Manila ISPs
- Reviewed by the CISO weekly for issuance frequency

---

## 2. RB-001 AWS Region Outage — Failover to Standby Region

### 2.1 Pre-conditions

- Primary region: `me-south-1` (Bahrain)
- Standby region: `eu-central-1` (Frankfurt) — warm standby
- Pulumi IaC stacks exist for both regions and are kept in sync (CI verifies daily)
- Neon Postgres has a read replica in `eu-central-1` continuously replicated from `me-south-1`
- S3 buckets are cross-region-replicated
- Route 53 health check exists for primary; failover policy points to standby

### 2.2 Detection

| Signal | Source |
|--------|--------|
| AWS status page red for me-south-1 | Datadog AWS integration |
| Route 53 health check fails | PagerDuty |
| Datadog regional synthetic 3× consecutive fail | PagerDuty |
| Customer reports of inaccessibility from 3+ tenants | Support |
| AWS Personal Health Dashboard event | Email alert |

### 2.3 Decision tree

```
Is the issue isolated to one AZ?
   YES -> AZ failover (automatic; do not invoke RB-001)
   NO  -> Is the issue likely > 30 min recovery?
            UNCLEAR -> Wait 15 min; reassess
            LIKELY  -> Invoke RB-001
            CONFIRMED (AWS ETA > 1h) -> Invoke RB-001 immediately
```

### 2.4 Declaration

The on-call SRE pages the CTO (IC). The CTO declares the regional failover. The customer status page is updated within 15 minutes.

### 2.5 Containment

```bash
# Disable writes to primary region (if reachable)
aws --profile salisauto-prod-ic --region me-south-1 \
  elbv2 modify-rule --rule-arn $RULE_ARN \
  --actions Type=fixed-response,FixedResponseConfig='{StatusCode=503,ContentType="text/plain",MessageBody="Maintenance in progress"}'

# Force DNS health check to fail (accelerates failover)
aws --profile salisauto-prod-ic --region us-east-1 \
  route53 update-health-check --health-check-id $HC_ID --disabled
```

### 2.6 Recovery

```bash
# 1. Promote Neon read replica in eu-central-1 to primary
neon branches promote --project salisauto-prod \
  --branch eu-central-replica --to-primary

# 2. Update Pulumi stack to eu-central-1 as active
cd infra/
pulumi stack select prod-eu-central-1
pulumi config set salisauto:databaseUrl $(neon branches list \
  --project salisauto-prod --output json | jq -r '.[] | select(.name=="primary") | .connection_uris[0].connection_uri')
pulumi up --yes

# 3. Update Route 53 to direct traffic to eu-central-1
aws --profile salisauto-prod-ic --region us-east-1 \
  route53 change-resource-record-sets \
  --hosted-zone-id $HZ_ID \
  --change-batch file://failover-to-eu.json

# 4. Warm up application instances (scale to production size)
aws --profile salisauto-prod-ic --region eu-central-1 \
  ecs update-service --cluster salisauto-prod \
  --service salisauto-api --desired-count 12

# 5. Re-enable signing service with eu-central-1 KMS key
aws --profile salisauto-prod-ic --region eu-central-1 \
  ssm put-parameter --name /salisauto/signing-kms-key \
  --value $EU_KMS_KEY_ARN --overwrite

# 6. Cache warm: replay last 1000 requests
salisauto-cli cache-warm --source datadog --window 1h --target eu-central-1
```

### 2.7 Verification

| Check | Command / URL | Expected |
|-------|---------------|----------|
| API reachable | `curl https://api.salisauto.com/health` | 200 OK, region=eu-central-1 |
| Auth flow | Login as test tenant | Token issued |
| Write path | Create work order via API | 201 + DB row |
| ZATCA clearance | Submit sandbox invoice | Cleared |
| Mobile app | iOS/Android open + login | Loads dashboard |
| Background workers | Inspect Sidekiq queue | Processing within 5s lag |
| Replica lag | `psql -c "SELECT pg_last_wal_replay_lag()"` | < 30s |

### 2.8 Communication checkpoints

| Time | Audience | Channel | Content |
|------|----------|---------|---------|
| T+15min | All customers | Status page | "Investigating connectivity issue" |
| T+30min | Tenant admins | Email | "Failover in progress; service expected within 90 min" |
| T+60min | All customers | Status page | "Service restored on standby infrastructure; minor latency expected" |
| T+120min | Affected customers | Email | Post-recovery summary |
| T+24h | All customers | Email | Post-mortem summary |

### 2.9 Stand-down

- Verification checklist 100% green
- 30 minutes of clean traffic on standby
- Replica lag normalised
- CEO and COO notified

### 2.10 Post-incident review (within 72 hours)

- Runbook timing vs RTO (target 2h)
- RPO actual (target 15min)
- Cost of failover (eu-central-1 burn rate)
- Gaps identified
- Remediation items filed

### 2.11 Failback (to be planned, not executed under pressure)

Failback to me-south-1 occurs after AWS declares full regional recovery + 24 hours of clean monitoring. Failback is treated as a planned change: change request raised, board notified, executed in maintenance window.

---

## 3. RB-002 Database Corruption / Wrong-Delete — Point-in-Time Recovery

### 3.1 Pre-conditions

- Neon Postgres continuous PITR with 30-day window
- Daily logical backup via `pg_dump` to S3 (`s3://salisauto-backups/postgres/daily/`)
- Weekly full physical backup
- All backups verified by automated restore test on Wednesdays

### 3.2 Detection

| Signal | Source |
|--------|--------|
| App errors referencing missing rows or constraint violations | Datadog |
| User report of "all my customers disappeared" | Support |
| Audit log spike in DELETEs from one operator | SIEM |
| Datadog DB metric: row-count anomaly | Datadog Watchdog |
| Replication paused / lag exploded | Neon alerts |

### 3.3 Decision tree

```
What's the scope of the corruption?
   Single rows (<100)    -> Use audit log + INSERT to restore inline
   Table (one)           -> PITR to branch + targeted COPY back
   Multiple tables       -> PITR to branch + targeted COPY back
   Whole database        -> PITR to branch + repoint app
   Catalog / structural  -> Restore full pg_dump to clean DB; reconcile
```

### 3.4 Declaration

On-call SRE pages the database SME. The Database SME or CTO is IC for data incidents.

### 3.5 Containment

```bash
# Identify the exact time of corruption from audit log
psql $DATABASE_URL -c "
  SELECT created_at, operator_id, action, entity_type, COUNT(*)
  FROM activity_logs
  WHERE created_at > NOW() - INTERVAL '6 hours'
    AND action IN ('delete', 'bulk_delete', 'truncate')
  GROUP BY 1,2,3,4
  ORDER BY 1 DESC LIMIT 100;
"

# Revoke the offending operator's session if relevant
psql $DATABASE_URL -c "
  UPDATE users SET session_revoked_at = NOW()
  WHERE id = '$OPERATOR_ID';
"

# If still in flight: pause background workers
salisauto-cli workers pause --reason "RB-002 in flight: $INC_ID"
```

### 3.6 Recovery — PITR to branch (preferred)

```bash
# 1. Determine restore point: 5 min before corruption
RESTORE_POINT="2026-05-30T14:25:00Z"

# 2. Create recovery branch from PITR
neon branches create --project salisauto-prod \
  --name "recover-$INC_ID" \
  --parent-timestamp "$RESTORE_POINT"

# 3. Extract pre-corruption row set
psql $(neon branches uri --project salisauto-prod --name "recover-$INC_ID") \
  -c "\COPY (
    SELECT * FROM customers
    WHERE id IN (SELECT entity_id FROM activity_logs
                 WHERE created_at > '$RESTORE_POINT'
                   AND action = 'delete' AND entity_type='customer')
  ) TO '/tmp/restore_$INC_ID.csv' WITH (FORMAT csv, HEADER true);"

# 4. Inspect the extract
head /tmp/restore_$INC_ID.csv
wc -l /tmp/restore_$INC_ID.csv

# 5. Apply to production (transactional)
psql $DATABASE_URL <<SQL
BEGIN;
CREATE TEMP TABLE restore_buffer (LIKE customers INCLUDING ALL);
\COPY restore_buffer FROM '/tmp/restore_$INC_ID.csv' WITH (FORMAT csv, HEADER true);
INSERT INTO customers
SELECT * FROM restore_buffer rb
WHERE NOT EXISTS (SELECT 1 FROM customers c WHERE c.id = rb.id);
COMMIT;
SQL

# 6. Resume workers
salisauto-cli workers resume
```

### 3.7 Recovery — full pg_restore (fallback)

```bash
# 1. Identify the most recent verified daily backup
aws s3 ls s3://salisauto-backups/postgres/daily/ --recursive \
  | tail -10

LATEST_BACKUP="s3://salisauto-backups/postgres/daily/2026-05-29.dump"

# 2. Download to a staging instance
aws s3 cp $LATEST_BACKUP /tmp/restore.dump

# 3. Restore to a fresh Neon branch
neon branches create --project salisauto-prod --name "fresh-restore-$INC_ID"
RESTORE_URL=$(neon branches uri --project salisauto-prod --name "fresh-restore-$INC_ID")

pg_restore --no-owner --no-privileges --clean --if-exists \
  --dbname="$RESTORE_URL" \
  --jobs=8 \
  /tmp/restore.dump

# 4. Validate row counts against expected baseline
psql $RESTORE_URL -c "
  SELECT 'customers' tbl, COUNT(*) FROM customers UNION ALL
  SELECT 'work_orders', COUNT(*) FROM work_orders UNION ALL
  SELECT 'invoices', COUNT(*) FROM invoices UNION ALL
  SELECT 'parts', COUNT(*) FROM parts;
"

# 5. Cutover app to the restored branch (touchy — requires IC approval)
pulumi config set salisauto:databaseUrl "$RESTORE_URL"
pulumi up --yes
```

### 3.8 Verification

- Row counts within 0.5% of pre-incident snapshot
- Spot-check 20 customer records by ID against support reports
- Re-run last 2 hours of WAL traffic if available
- Customer-facing read paths returning sane data

### 3.9 Communication checkpoints

| Time | Audience | Channel | Content |
|------|----------|---------|---------|
| T+15min | Internal | Slack | Containment status |
| T+30min | Affected tenants | Email | "Data integrity incident under investigation" |
| T+RTO | Affected tenants | Email | "Recovery complete; data restored to <timestamp>; anomalies report attached" |
| T+72h | All customers | Email | Post-mortem (sanitised) |

### 3.10 Stand-down

Row-count reconciled, audit-log gap analysis complete, customer notifications issued, remediation items filed for the root cause (e.g. missing migration safety, missing dual-control on bulk deletes).

---

## 4. RB-003 Key-Person Unavailability — Succession Activation

### 4.1 Pre-conditions

- Key-personnel matrix in `01_business_continuity_plan.md` §3 is current
- Externalised tribal-knowledge documents are current
- 1Password emergency-access kit is sealed and held by CEO, COO, Board Chair
- Bereavement/incapacity protocol exists in HR

### 4.2 Detection

| Signal | Source |
|--------|--------|
| Resignation — sudden or expected | HR |
| Medical emergency | HR / family contact |
| Travel disappearance / unreachable > 24h | Manager escalation |
| Death | Family contact / emergency services |
| Loss of trust (suspected misconduct) | Board / CISO |

### 4.3 Declaration

The CEO declares activation. For CEO incapacity, the COO acts under the board-pre-authorised CEO continuity resolution.

### 4.4 Containment — credentials and access

```bash
# 1. Revoke active sessions (Identity Provider)
okta-cli user sessions delete --user-id $USER_ID

# 2. Revoke AWS access
aws --profile salisauto-prod-ic iam delete-login-profile --user-name $USER_NAME
aws --profile salisauto-prod-ic iam list-access-keys --user-name $USER_NAME \
  | jq -r '.AccessKeyMetadata[].AccessKeyId' \
  | xargs -I {} aws iam update-access-key --user-name $USER_NAME --access-key-id {} --status Inactive

# 3. Revoke 1Password access (CEO action)
op user suspend $USER_EMAIL

# 4. Revoke GitHub access
gh api -X PUT /orgs/salisauto/members/$GH_USERNAME --field role=member  # downgrade
gh api -X DELETE /orgs/salisauto/members/$GH_USERNAME  # remove

# 5. Revoke Slack
slack-cli user deactivate --email $USER_EMAIL

# 6. Forward email
gcloud workspace email forwarding set $USER_EMAIL \
  --forward-to $SECONDARY_EMAIL --keep-original

# 7. Notify all tier-1 vendors of contact change
salisauto-cli vendors notify-contact-change --departing $USER_EMAIL --new $SECONDARY_EMAIL
```

### 4.5 Knowledge transfer activation

1. The named secondary is briefed by the COO (or CEO for executive succession) within 4 hours.
2. The externalised tribal-knowledge document is reviewed; gaps are time-boxed for filling.
3. The departing person (if available and amicable) holds a 90-minute handover call.
4. Open commitments (in-flight negotiations, customer promises, code reviews) are inventoried in a single Notion page and assigned.
5. A 30-day shadow period begins: the secondary acts; the tertiary observes; the COO (or board) reviews weekly.

### 4.6 External communications

- **Internal announcement** — within 24 hours of declaration; CEO co-signs.
- **Customer-impacting roles only** — affected customers notified by the new owner within 7 days.
- **Vendor contact updates** — within 7 days.
- **Press / public** — only if the person is publicly named (CEO, founders); CMO drafts; CEO and board chair approve.

### 4.7 Verification

| Check | Owner | Evidence |
|-------|-------|----------|
| Credentials revoked | CISO | CloudTrail entries, IdP audit log |
| Secondary in role | COO | Calendar shows them in standing meetings |
| Vendor contacts updated | Procurement | Confirmation emails filed |
| Tribal-knowledge gaps closed | Successor | Notion document refresh date |
| Customer trust preserved | CSM | NPS / quarterly review feedback |

### 4.8 Stand-down

Stand-down is gradual: declared after the secondary has held the role for 30 days without escalation, the matrix is updated with the new primary/secondary/tertiary, the post-mortem identifies any process gaps (e.g. credentials that took too long to revoke), and the resilience programme calendar accounts for re-running the relevant tabletop within 6 months.

### 4.9 Special case — sudden death

In the case of sudden death of a key person, the resilience runbook is paused for the first 24 hours for the human dimension. HR leads the bereavement response (family liaison, support for colleagues, funeral logistics). The COO ensures only credential revocation and the most urgent operational continuity steps happen during this window; full succession is activated after the immediate human response.

---

## 5. RB-004 Ransomware — Containment, Recovery, Regulatory Notification

### 5.1 Pre-conditions

- Immutable backups (S3 Object Lock, 30-day retention)
- Offline backup copy refreshed weekly
- EDR (CrowdStrike) on every endpoint and server
- Network segmentation: production isolated; admin VLAN MFA-gated
- Cyber-insurance policy with 24-hour notification clause
- Pre-engaged DFIR firm (Mandiant or equivalent) on retainer

### 5.2 Detection

| Signal | Source |
|--------|--------|
| EDR alert: ransomware behaviour | CrowdStrike |
| Encrypted files appearing | File-integrity monitoring |
| Ransom note dropped | EDR + manual report |
| Mass outbound to unknown domains | Network DLP |
| Backup catalog modification | AWS Backup audit |
| Domain Controller unusual activity | SIEM |

### 5.3 Declaration

CISO declares incident; CEO is paged within 15 minutes; insurance broker is paged within 30 minutes; DFIR firm engaged within 1 hour.

### 5.4 Containment — DO THIS FIRST

```bash
# 1. ISOLATE — disconnect affected hosts from network
# Via CrowdStrike Falcon Containment
crowdstrike-cli host contain --host-ids $AFFECTED_HOSTS

# 2. SUSPEND lateral movement: kill cross-account assumed roles
aws --profile salisauto-prod-ic iam list-roles \
  | jq -r '.Roles[] | select(.RoleName | startswith("Cross")) | .RoleName' \
  | xargs -I {} aws iam delete-role-policy --role-name {} --policy-name AllowCrossAccount

# 3. ROTATE all production credentials
salisauto-cli secrets rotate --scope production --emergency

# 4. PRESERVE forensic state — DO NOT REBOOT, DO NOT POWER OFF affected hosts
# Snapshot every EBS volume of any potentially-affected host
for INSTANCE in $AFFECTED_INSTANCES; do
  for VOL in $(aws ec2 describe-instances --instance-ids $INSTANCE \
    --query 'Reservations[].Instances[].BlockDeviceMappings[].Ebs.VolumeId' --output text); do
    aws ec2 create-snapshot --volume-id $VOL \
      --description "Forensic snapshot $INC_ID $VOL" \
      --tag-specifications "ResourceType=snapshot,Tags=[{Key=incident,Value=$INC_ID},{Key=preserve,Value=true}]"
  done
done

# 5. ISOLATE backup catalog — make S3 Object Lock backup buckets read-only
aws s3api put-bucket-policy --bucket salisauto-backups \
  --policy file://emergency-readonly-policy.json
```

### 5.5 The four parallel workstreams

After containment, four streams run in parallel under the IC:

**Stream A — Forensics (DFIR firm + CISO)**
- Identify initial vector, dwell time, lateral path
- Identify exfiltration scope (this drives PDPL/NDMO notification scope)
- Identify ransomware family and known TTPs

**Stream B — Recovery (CTO + engineering)**
- Rebuild clean infrastructure from IaC into fresh AWS account
- Restore data from offline backup (most recent verified-clean)
- Validate against pre-incident integrity baselines
- Cut over once forensics gives clean signal

**Stream C — Communications (CMO + GC)**
- Customer notifications (24-hour and 72-hour cadence)
- Regulator notifications (NDMO, CITC, SAMA)
- Press strategy
- Internal staff communications

**Stream D — Legal + insurance (GC + CFO)**
- Notify cyber-insurance broker within 24-hour policy window
- Establish privilege over forensic work via outside counsel
- Track all incident costs for claim
- Coordinate with law enforcement (CITC, NCA if escalated)

### 5.6 Recovery commands (clean rebuild)

```bash
# 1. Provision fresh AWS account (or use the pre-staged DR account)
aws --profile salisauto-clean-account organizations describe-account --account-id $CLEAN_ACCT

# 2. Deploy infrastructure from IaC (Pulumi)
cd infra/
pulumi stack init clean-rebuild-$INC_ID
pulumi config copy --to clean-rebuild-$INC_ID prod-eu-central-1
pulumi up --yes

# 3. Restore data from immutable offline backup (this is the slow part)
# Identify most recent backup that PRE-DATES the earliest indicator of compromise
EARLIEST_IOC="2026-05-29T03:14:00Z"
# Choose backup BEFORE this
CHOSEN_BACKUP="s3://salisauto-backups-offline/postgres/2026-05-28-full.dump"

aws s3 cp $CHOSEN_BACKUP /tmp/clean-restore.dump --request-payer requester

pg_restore --no-owner --no-privileges --clean --if-exists \
  --dbname="$CLEAN_DB_URL" --jobs=16 /tmp/clean-restore.dump

# 4. Apply WAL replay only up to the IoC timestamp (if confidence high)
# OR accept the data loss and notify customers

# 5. Reset every credential
# - Force password reset for every user
psql $CLEAN_DB_URL -c "UPDATE users SET password_hash = NULL, must_reset_password = true, session_revoked_at = NOW();"
# - Rotate every API key
psql $CLEAN_DB_URL -c "UPDATE api_keys SET revoked_at = NOW();"
# - Rotate every signing key
salisauto-cli keys rotate --scope all --emergency

# 6. Customer notification + cutover (planned)
```

### 5.7 Regulatory notifications

| Regulator | Trigger | Deadline | Template |
|-----------|---------|----------|----------|
| NDMO (PDPL) | Personal data accessed | 72h from detection | `04_crisis_communications_plan.md` §6.1 |
| CITC | Material cyber incident | 24h | §6.2 |
| SAMA (if scope) | Financial services affected | 1h ack, 24h report | §6.3 |
| Affected data subjects | High-risk PD breach | Without undue delay | §6.4 |
| Law enforcement (NCA) | Where required by NCA-ECC | As soon as practicable | §6.5 |

### 5.8 Decision: pay or not pay

SalisAuto's standing policy, board-approved, is **do not pay**. The policy is reviewed every 6 months; the rationale (encourages further crime; no guarantee of recovery; OFAC/sanctions risk for many ransomware groups) is documented and held in the board minutes. Any deviation requires a board vote in session.

### 5.9 Verification

- DFIR firm signs off "no persistence in clean rebuild"
- Two independent integrity scans on restored data
- Full credential rotation evidenced
- Network segmentation re-verified
- All staff retrained on incident causes before reopening normal admin paths

### 5.10 Post-incident (within 30 days)

- Full forensic report
- Root cause and corrective action plan
- Lessons-learned tabletop run within 60 days
- Board update
- Customer post-mortem published
- Insurance claim filed and substantiated

---

## 6. RB-005 Accidental Mass-Delete — Targeted Restore + Backfill

### 6.1 Pre-conditions

- Activity log captures every delete with operator, timestamp, primary key, full row payload
- PITR available
- Soft-delete is the platform default; hard delete requires elevated privilege

### 6.2 Detection

| Signal | Source |
|--------|--------|
| User reports "everything is gone" | Support |
| Audit log spike: same operator, same entity type, > 100 deletes in 5 min | SIEM |
| Row count for a table drops > X% | Datadog |

### 6.3 Decision tree

```
Was the delete a soft-delete (recoverable in-app)?
   YES -> Restore in-app via "Recover Deleted" UI for the operator
   NO  -> Hard delete:
            Activity-log payload includes the deleted row?
                YES -> Backfill from activity log (preferred)
                NO  -> PITR to branch + targeted COPY back (RB-002 §6)
```

### 6.4 Recovery — from activity log (preferred)

```bash
# Identify the operator + window + entity_type
OPERATOR=u123
WINDOW_START="2026-05-30T10:00:00Z"
WINDOW_END="2026-05-30T10:14:00Z"
ENTITY=work_orders

psql $DATABASE_URL <<SQL
BEGIN;

WITH deleted_rows AS (
  SELECT
    entity_id,
    (payload->>'id')::uuid AS id,
    payload
  FROM activity_logs
  WHERE operator_id = '$OPERATOR'
    AND entity_type = '$ENTITY'
    AND action = 'delete'
    AND created_at BETWEEN '$WINDOW_START' AND '$WINDOW_END'
)
INSERT INTO $ENTITY
SELECT * FROM jsonb_populate_recordset(NULL::$ENTITY, jsonb_agg(payload))
FROM deleted_rows
ON CONFLICT (id) DO NOTHING;

-- Inspect before commit
SELECT 'restored', COUNT(*) FROM $ENTITY
WHERE id IN (SELECT (payload->>'id')::uuid FROM activity_logs
             WHERE operator_id = '$OPERATOR' AND entity_type = '$ENTITY'
               AND action='delete'
               AND created_at BETWEEN '$WINDOW_START' AND '$WINDOW_END');

COMMIT;
SQL
```

### 6.5 Recovery — PITR fallback

See RB-002 §3.6.

### 6.6 Verification

- Restored count = deleted count
- Foreign key constraints valid
- Affected users can see their data in the UI
- Reports reconcile

### 6.7 Communication

- Affected tenants notified within 1 hour
- Anomaly report (which records were restored, with audit trail) within 24 hours
- Post-mortem within 14 days
- Operator (if internal staff) supported under no-blame culture; root cause is usually a process gap (e.g. bulk-delete tool with no dual-control)

### 6.8 Remediation patterns

After every RB-005 invocation, evaluate:

- Adding dual-control to the offending operation
- Reducing the scope of the operator's privilege
- Adding a confirmation modal with the number of affected rows
- Adding a 5-minute soft-delete grace before hard-delete
- Adding a circuit breaker that pauses after N deletes in M seconds

---

## 7. RB-006 OpenAI Outage — Graceful AI Degradation

### 7.1 Pre-conditions

- All AI-dependent features are feature-flagged
- Each feature has a graceful-degradation behaviour designed in
- Anthropic Claude is provisioned as a parity-tested fallback for chat/completions
- Cohere is provisioned as a fallback for embeddings (with reindex tooling)
- Customer-facing UX never says "OpenAI is down" — it says "AI features temporarily unavailable"

### 7.2 Detection

| Signal | Source |
|--------|--------|
| OpenAI status page red | Datadog |
| OpenAI API latency > 30s sustained | Datadog |
| OpenAI API error rate > 5% | Datadog |
| Customer reports of AI feature failure | Support |

### 7.3 Decision tree

```
Is OpenAI down completely or degraded?
   Degraded (intermittent)   -> Increase retry budget; alert on-call; do not fail over
   Down (full outage)        -> Activate Anthropic fallback if available
                                Activate graceful degradation banner
   ETA < 30 min from OpenAI  -> Wait
   ETA > 30 min              -> Failover
```

### 7.4 Recovery — failover to Anthropic

```bash
# 1. Flip the feature flag (Unleash / LaunchDarkly)
salisauto-cli flags set ai.llm.provider --value=anthropic --reason "OpenAI outage $INC_ID"

# 2. Increase Anthropic rate limit (pre-negotiated with Anthropic)
# Anthropic on-call hotline notified
curl -X POST https://api.anthropic.com/v1/account/burst-request \
  -H "x-api-key: $ANTHROPIC_KEY" \
  -d '{"tokens_per_minute": 600000, "duration_hours": 4}'

# 3. Re-warm cached embeddings via Anthropic-equivalent model
# (Note: dimension mismatch — only used if outage > 24h)
salisauto-cli embeddings re-index --target cohere-embed-multilingual-v3 \
  --scope active-tenants --dry-run
```

### 7.5 Recovery — graceful degradation

```bash
# 1. Show "AI temporarily unavailable" banner in app
salisauto-cli flags set ui.ai.banner --value=true

# 2. Hide AI-dependent buttons (Service Advisor, Smart Replies)
salisauto-cli flags set features.ai.advisor --value=false
salisauto-cli flags set features.ai.smartreply --value=false

# 3. Disable AI background workers (so queue doesn't build)
salisauto-cli workers pause --queue ai_inference

# 4. Customer status page update
```

### 7.6 Verification

- Banner visible to all tenants
- AI-dependent endpoints return 503 with helpful payload, not 500
- Anthropic path: parity test passes (golden set of 50 prompts)
- Non-AI features unaffected

### 7.7 Communication

- Status page update within 15 minutes
- Internal Slack channel
- No customer email (graceful degradation = non-event for most tenants)
- If outage > 4 hours: targeted email to AI-feature heavy tenants

### 7.8 Stand-down

- OpenAI status page green for 30 minutes
- Feature flag flipped back gradually (10% → 50% → 100% over 30 min)
- Background queues drained
- Post-mortem if outage > 4 hours

---

## 8. RB-007 Twilio Outage — Alternative SMS Path

### 8.1 Pre-conditions

- Twilio is primary SMS provider for KSA
- Unifonic is provisioned as secondary; account active; sender IDs registered with CITC
- All outbound SMS goes via an internal `sms-gateway` service with provider abstraction
- Failover is a configuration flag

### 8.2 Detection

| Signal | Source |
|--------|--------|
| Twilio status page red | Datadog |
| SMS delivery rate < 95% sustained | Datadog |
| Twilio API errors > 5% | Datadog |
| Customer reports of "no SMS received" | Support |

### 8.3 Decision tree

```
Twilio fully down?
   YES -> Switch to Unifonic immediately
Twilio partially degraded?
   YES -> Switch high-priority traffic (OTP, payment) to Unifonic
          Keep notifications on Twilio with retry
```

### 8.4 Recovery — failover to Unifonic

```bash
# 1. Flip provider (gradual rollout to avoid Unifonic rate limits)
salisauto-cli flags set sms.provider --value=unifonic --percentage=25
sleep 60
salisauto-cli flags set sms.provider --value=unifonic --percentage=100

# 2. Drain Twilio queue (or fail-over the queue)
salisauto-cli sms-queue drain --to unifonic --priority high

# 3. Update SMS templates if sender ID differs
# (Unifonic sender ID for SalisAuto: "SalisAuto"; Twilio: "+966 XX XXX XXX")

# 4. Notify Unifonic on-call for traffic surge
curl -X POST https://api.unifonic.com/account/burst \
  -H "Authorization: Bearer $UNIFONIC_TOKEN" \
  -d '{"sms_per_minute": 5000, "duration_hours": 6}'

# 5. Verify deliverability
salisauto-cli sms test --provider unifonic --to "+966 5XXXXXXXX" --tracking
```

### 8.5 Verification

- Test SMS delivered within 30 seconds to known KSA numbers (Mobily, STC, Zain)
- OTP flows complete end-to-end
- Customer-facing notifications delivered

### 8.6 Communication

- Internal Slack only unless outage > 4 hours
- If > 4 hours: status page note about "SMS may be delayed"

### 8.7 Stand-down

- Twilio status green for 1 hour
- Gradual failback (100% → 50% → 0% Unifonic over 60 min)
- Post-mortem if customer-facing impact occurred

### 8.8 Special considerations for KSA

- CITC requires sender ID registration; both Twilio and Unifonic IDs must be kept current
- Marketing SMS requires explicit consent under CITC anti-spam rules; transactional SMS rules differ
- Some carriers in KSA throttle Twilio sender IDs differently from Unifonic; verify after every failover

---

## 9. Cross-Runbook Verification Checklist

After any runbook invocation, the IC must confirm:

| Item | Owner |
|------|-------|
| Incident log complete and uploaded to Notion | Scribe |
| All commands and outputs archived | Operator |
| Customer status page returned to "all systems operational" | Comms |
| All customer notifications sent | Comms |
| All regulator notifications sent (where applicable) | GC |
| Insurance broker notified (where applicable) | CFO |
| Remediation items filed in `RESILIENCE-IMPROVE` Linear project | IC |
| Post-mortem scheduled (≤ 72 hours) | IC |
| Lessons-learned tabletop scheduled (≤ 60 days for P0) | CISO |
| Runbook updated with new learnings | Owner |

---

## 10. Use Cases

**Use case 1 — Saturday-morning Riyadh region outage.** On-call SRE pages CTO at 09:14; CTO invokes RB-001 at 09:21; region failover completes at 10:53; customer status page updated 4 times; total RTO 99 minutes (within 2-hour SLO); RPO 8 minutes (within 15-min SLO); failback executed 36 hours later in maintenance window.

**Use case 2 — Misconfigured migration drops 12,000 work-order rows.** Database SME invokes RB-002 at 14:32; PITR branch created at 14:38; targeted COPY back of affected rows complete at 15:14; verification passes at 15:21; affected tenants notified at 15:30. RTO 49 minutes; RPO 0 (no data lost, only recovered).

**Use case 3 — CEO succession activated due to medical emergency.** COO assumes acting-CEO under board resolution within 4 hours; credentials revoked over 24 hours; senior team briefed; press statement issued day 3; full continuity preserved; succession review completed at day 30 with the board.

**Use case 4 — Ransomware encrypts analytics warehouse and reaches backup catalog.** CISO declares at 02:47; CrowdStrike isolates affected hosts by 02:51; insurance broker engaged 03:15; DFIR firm onsite remotely by 04:00; NDMO notified within 48 hours after forensics confirms personal data access; clean rebuild complete at 96 hours; customer post-mortem published at 14 days.

**Use case 5 — OpenAI 4-hour outage during business hours.** Graceful degradation activated within 12 minutes; AI Service Advisor button hidden; Anthropic failover for live chat at 25-min mark; zero customer escalations; post-mortem identifies improvement in failover automation; remediation closes within 30 days.

---

## 11. Related Topics

- `00_theme_overview.md` — programme context and RTO/RPO targets
- `01_business_continuity_plan.md` — operational continuity surrounding the technical runbooks
- `03_tabletop_exercise_scenarios.md` — exercises the runbooks
- `04_crisis_communications_plan.md` — comms templates used inside each runbook
- `05_insurance_coverage.md` — claim process referenced in RB-004
- `_ORGANIZED/operations/backup_and_recovery.md` — backup substrate
- `_TOPIC_FULL/12_security_and_hardening.md` — incident-response framework
- `_TOPIC_FULL/23_operations_runbooks.md` — operational runbook style reference

## 12. Sources

- ISO 22301:2019 Clause 8.4 — Procedures
- ISO/IEC 27031:2011 — ICT readiness for business continuity
- NIST SP 800-61 Rev. 2 — Computer Security Incident Handling Guide
- NIST SP 800-184 — Guide for Cybersecurity Event Recovery
- AWS Well-Architected — Reliability Pillar (disaster recovery patterns)
- Neon Postgres documentation — branches, PITR
- CrowdStrike Falcon documentation — containment APIs
- `_ORGANIZED/operations/backup_and_recovery.md`
- `_ORGANIZED/security_compliance/security_audit_and_hardening.md`

## 13. Audiences

- **On-call SRE** — first reader; runbooks must be executable at 03:00
- **CTO** — IC for technical incidents; owns runbook quality
- **CISO** — IC for cyber incidents; owns RB-004
- **Database SME** — primary executor of RB-002 and RB-005
- **COO** — invoked for RB-003 succession
- **CMO + GC** — invoked across most runbooks for comms and regulators
- **CFO** — insurance activation across RB-001, RB-004
- **Auditors** — evidence for ISO 22301 §8.4 and ISO 27001 A.5.30
- **Enterprise customers' vendor-risk teams** — sanitised reference on request
