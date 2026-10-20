# Infrastructure as Code — Terraform, Environments, Drift, State

**Document type:** Engineering practice deep dive
**Audience:** DevOps engineers, SRE, platform architects, security architects, compliance auditors
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/23_operations_runbooks.md`

---

## Executive Summary

SalisAuto's infrastructure footprint — production primary database, two read replicas, Redis clusters for data cache and queue and realtime, the EKS cluster running the worker tier, the ALB and CloudFront distribution, the Meilisearch instance, the S3 buckets for static assets and backups, the IAM roles and policies binding it all together — would be a recipe for chaos if managed by clicking around in the AWS console. Infrastructure as code (IaC) is the discipline that makes the infrastructure reproducible, auditable, and evolvable. This document is the deep reference for SalisAuto's IaC practice: the Terraform vs Pulumi decision and why Terraform won, the module structure that keeps the codebase navigable, the environment-parity discipline that ensures staging behaves like production, the secrets-rotation patterns, the drift-detection workflow, the state management (S3 + DynamoDB with proper locking), and the CI integration that gates infrastructure changes through the same review discipline as application code. It is written for a DevOps engineer who will adopt and extend this stack.

---

## Table of Contents

1. Why Infrastructure as Code
2. Terraform vs Pulumi vs CDK
3. Repository and Module Structure
4. Environment Parity — Dev, Staging, Prod
5. State Management
6. Secrets and Rotation
7. Drift Detection
8. CI Integration for IaC Reviews
9. Common Modules in Detail
10. The Production-Change Workflow
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Why Infrastructure as Code

The argument for IaC is the same in 2026 as it was a decade ago, but the stakes are now higher. SalisAuto's compliance posture (NCA-ECC, PDPL, SAMA where payments touch) requires auditable infrastructure controls. SalisAuto's SLA (99.5% / 99.95% / 99.99% by tier) requires reproducible environments. SalisAuto's growth (currently 800 garages, projected 5,000 by 2027) requires automation.

The five concrete benefits SalisAuto has realised since adopting Terraform in mid-2024:

- **Reproducibility.** A fresh staging environment can be stood up in under two hours, identical to production modulo data.
- **Auditability.** Every infrastructure change is a PR with a reviewer, a CI run, and a state-change log. NCA-ECC change-management requirements are satisfied by reference.
- **Recovery.** When a misconfiguration broke staging in March 2026, the team rolled back to the previous Terraform state in twenty minutes. The same change applied to production would have been a much longer recovery.
- **Documentation.** The Terraform code is the documentation. A new engineer can read the modules and understand the topology in an afternoon.
- **Cost discipline.** Terraform's plan output surfaces "this change will provision a new RDS instance"; the cost is visible before the change is made.

## 2. Terraform vs Pulumi vs CDK

### 2.1 The Three Candidates

| Property | Terraform | Pulumi | AWS CDK |
|---|---|---|---|
| Language | HCL (DSL) | TypeScript, Python, Go, .NET | TypeScript, Python, Java |
| Multi-cloud | Yes (broad provider support) | Yes | AWS only (CDKTF for others) |
| State model | Explicit (.tfstate) | Explicit (managed) | CloudFormation (managed by AWS) |
| Maturity | Very mature (since 2014) | Mature (since 2018) | Mature (since 2018) |
| Community | Largest | Growing | AWS-specific |
| Modules ecosystem | Vast (Terraform Registry) | Growing | AWS Constructs Library |
| Drift detection | Built-in (`terraform plan`) | Built-in | Limited |
| State locking | S3 + DynamoDB pattern | Managed | CloudFormation handles |
| Learning curve | Low-moderate (HCL is small) | Low (familiar language) | Moderate |
| Multi-environment ergonomics | Workspaces or per-env directories | Stacks | App + environment per stage |
| Operational footprint | Single binary | Single binary | npm install + CDK CLI |
| Compliance-friendliness | High (explicit, declarative) | High | High but AWS-coupled |

### 2.2 The Decision — Terraform

SalisAuto chose Terraform for three reasons:

- **Multi-cloud optionality.** The platform's deployment targets include AWS Riyadh, STC Cloud, Oracle Cloud KSA, Replit, Railway, Render. Terraform supports all of these (the latter three through partial-coverage providers). CDK is AWS-only; Pulumi covers most but has thinner KSA-specific provider support.
- **Mature ecosystem.** Terraform Registry has tested modules for VPC, EKS, RDS, ALB, CloudFront, IAM, and a thousand other primitives. The team can adopt rather than build.
- **Compliance familiarity.** Auditors recognise Terraform; the declarative, source-controlled posture maps cleanly to NCA-ECC and SOC 2 expectations.

The reassessment trigger would be if the team gravitates strongly to TypeScript everywhere (Pulumi becomes attractive) or if AWS becomes the only target (CDK becomes attractive). Neither is imminent.

## 3. Repository and Module Structure

### 3.1 The Repository

Infrastructure lives in a separate repository (`salisauto-infra`) from the application code (`salisauto-app`). The separation exists because:

- Infrastructure changes have different review requirements (DevOps + SRE, not product engineers).
- Infrastructure changes deploy through a different pipeline.
- Infrastructure code's lifecycle is slower than application code.

### 3.2 The Top-Level Layout

```
salisauto-infra/
├── README.md
├── modules/                       # Reusable modules
│   ├── network/                   # VPC, subnets, NAT, IGW
│   ├── eks-cluster/               # EKS cluster + node groups
│   ├── rds-postgres/              # RDS with replication and PITR
│   ├── elasticache-redis/         # Redis cluster
│   ├── alb/                       # Application Load Balancer
│   ├── cloudfront-distribution/   # CDN
│   ├── s3-bucket-encrypted/       # Standard S3 bucket
│   ├── secrets-manager/           # AWS Secrets Manager + rotation
│   ├── meilisearch/               # Self-hosted Meilisearch
│   ├── observability-stack/       # Prometheus, Grafana, Loki, Jaeger
│   └── github-oidc/               # OIDC trust for GHA → AWS
├── environments/                  # Environment compositions
│   ├── dev/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   ├── outputs.tf
│   │   ├── terraform.tfvars
│   │   └── backend.tf
│   ├── staging/
│   │   └── (same)
│   └── prod/
│       └── (same)
├── shared/                        # Cross-environment resources
│   ├── route53/                   # DNS zones
│   ├── iam-organisation/          # AWS Org-level IAM
│   └── github-actions-state/      # S3 + DynamoDB for state
├── policies/                      # OPA / Sentinel policies for gating
│   ├── tagging.rego
│   ├── encryption-at-rest.rego
│   └── public-access.rego
├── scripts/
│   ├── plan.sh
│   ├── apply.sh
│   └── drift-check.sh
└── .github/
    └── workflows/
        ├── terraform-plan.yml
        ├── terraform-apply.yml
        └── terraform-drift-check.yml
```

### 3.3 Module Conventions

Every module follows the convention:

```
modules/<name>/
├── README.md       # What this module does, inputs, outputs
├── main.tf         # Resources
├── variables.tf    # Inputs
├── outputs.tf      # Outputs
├── versions.tf     # Provider version constraints
└── examples/
    └── basic/
        └── main.tf # Minimal usage example
```

Modules are versioned via Git tags (`modules/rds-postgres@v1.2.0`). Production environments pin to a specific version; bumps require a PR and review.

### 3.4 An Example — The RDS Module

```hcl
# modules/rds-postgres/main.tf

resource "aws_db_subnet_group" "this" {
  name       = "${var.name}-subnets"
  subnet_ids = var.subnet_ids
  tags       = var.tags
}

resource "aws_kms_key" "rds" {
  description             = "KMS key for ${var.name} RDS at-rest encryption"
  deletion_window_in_days = 30
  enable_key_rotation     = true
  tags                    = var.tags
}

resource "aws_db_instance" "this" {
  identifier = var.name

  engine               = "postgres"
  engine_version       = var.engine_version
  instance_class       = var.instance_class
  allocated_storage    = var.allocated_storage
  max_allocated_storage = var.max_allocated_storage
  storage_type         = "gp3"
  storage_encrypted    = true
  kms_key_id           = aws_kms_key.rds.arn

  db_name  = var.db_name
  username = var.master_username
  password = random_password.master.result

  multi_az               = var.multi_az
  publicly_accessible    = false
  db_subnet_group_name   = aws_db_subnet_group.this.name
  vpc_security_group_ids = [aws_security_group.this.id]

  backup_retention_period   = var.backup_retention_days
  backup_window             = "02:00-04:00"  # KSA early morning
  maintenance_window        = "Fri:02:00-Fri:04:00"
  copy_tags_to_snapshot     = true
  delete_automated_backups  = false
  deletion_protection       = true

  enabled_cloudwatch_logs_exports = ["postgresql", "upgrade"]
  performance_insights_enabled    = true
  monitoring_interval             = 30
  monitoring_role_arn             = aws_iam_role.rds_monitoring.arn

  apply_immediately = false

  tags = merge(var.tags, {
    Name        = var.name
    Service     = "postgres"
    Environment = var.environment
  })

  lifecycle {
    prevent_destroy = true
    ignore_changes  = [password]  # Password is rotated externally
  }
}

resource "aws_db_instance" "replica" {
  for_each = toset(var.read_replicas)

  identifier             = "${var.name}-replica-${each.value}"
  replicate_source_db    = aws_db_instance.this.identifier
  instance_class         = var.replica_instance_class
  storage_encrypted      = true
  kms_key_id             = aws_kms_key.rds.arn
  publicly_accessible    = false
  vpc_security_group_ids = [aws_security_group.this.id]

  performance_insights_enabled = true
  monitoring_interval          = 30
  monitoring_role_arn          = aws_iam_role.rds_monitoring.arn

  tags = merge(var.tags, {
    Name        = "${var.name}-replica-${each.value}"
    Service     = "postgres-replica"
    Environment = var.environment
  })
}
```

This module abstracts the RDS provisioning detail; the environment composition just declares "I need a RDS Postgres instance with two replicas" without re-specifying the encryption and backup detail.

### 3.5 Environment Composition

```hcl
# environments/prod/main.tf

module "network" {
  source       = "../../modules/network"
  vpc_cidr     = "10.10.0.0/16"
  environment  = "prod"
  tags         = local.common_tags
}

module "rds_primary" {
  source = "../../modules/rds-postgres"

  name                  = "salisauto-prod"
  environment           = "prod"
  engine_version        = "16.4"
  instance_class        = "db.r6g.4xlarge"
  allocated_storage     = 500
  max_allocated_storage = 2000
  multi_az              = true
  subnet_ids            = module.network.private_subnet_ids
  read_replicas         = ["a", "b"]
  replica_instance_class = "db.r6g.2xlarge"
  backup_retention_days = 30

  tags = local.common_tags
}

module "redis_data_cache" {
  source = "../../modules/elasticache-redis"

  name              = "salisauto-prod-data"
  environment       = "prod"
  node_type         = "cache.r7g.large"
  num_shards        = 4
  replicas_per_shard = 2
  subnet_ids        = module.network.private_subnet_ids

  tags = local.common_tags
}

module "eks" {
  source = "../../modules/eks-cluster"

  name        = "salisauto-prod"
  environment = "prod"
  k8s_version = "1.29"

  subnet_ids = module.network.private_subnet_ids

  node_groups = {
    application = {
      instance_types = ["m6i.xlarge"]
      min_size       = 6
      max_size       = 30
      desired_size   = 8
    }
    workers = {
      instance_types = ["c6i.large"]
      min_size       = 4
      max_size       = 20
      desired_size   = 6
    }
  }

  tags = local.common_tags
}

# ... and so on for ALB, CloudFront, S3 buckets, Secrets Manager
```

## 4. Environment Parity — Dev, Staging, Prod

### 4.1 Why Parity

A staging environment that differs structurally from production cannot validate production changes. Many of the SalisAuto team's hardest-to-debug incidents in 2024–2025 traced back to environment differences — staging used a single Postgres instance instead of replicas; staging had no PgBouncer; staging used the development Stripe account. Issues that would have been caught in staging shipped to production.

The team's 2026 commitment: structural parity. Staging differs from production only in size (smaller instances, smaller buckets, lower limits) and data (synthetic or anonymised). Every architectural component present in production is present in staging.

### 4.2 The Size Differences (Production vs Staging)

| Component | Production | Staging | Dev |
|---|---|---|---|
| RDS primary | r6g.4xlarge | r6g.xlarge | t4g.medium |
| RDS replicas | 2 × r6g.2xlarge | 1 × r6g.xlarge | 0 |
| Redis nodes | 4 shards × 3 nodes | 2 shards × 2 nodes | 1 node |
| EKS nodes (app) | 8 × m6i.xlarge | 3 × m6i.large | 2 × t4g.medium |
| EKS nodes (worker) | 6 × c6i.large | 2 × c6i.large | 1 × t4g.small |
| Meilisearch | 1 × m6i.xlarge | 1 × m6i.large | 1 × t4g.small |
| ALB | provisioned for 50k req/s | provisioned for 5k req/s | provisioned for 100 req/s |
| Monthly cost | ~$24,000 | ~$3,200 | ~$300 |

### 4.3 The Structural Parities (Production = Staging)

| Property | Both prod and staging have |
|---|---|
| Multi-AZ RDS | Yes |
| Read replicas | Yes (proportional count) |
| Redis cluster mode | Yes |
| PgBouncer | Yes |
| EKS with same K8s version | Yes |
| Meilisearch | Yes |
| Backups and PITR | Yes |
| TLS everywhere | Yes |
| Same IAM and security groups | Yes |
| Same network topology | Yes (just smaller) |

### 4.4 Data Parity

Staging carries a "production-shaped" dataset: a real-rate sample of production load, with PII anonymised. The anonymisation pipeline runs weekly:

- Customer names replaced with synthetic Saudi names from a curated pool.
- Phone numbers replaced with `+966500000xxx` (xxx is a hash of the original).
- Email addresses replaced with `customer_<hash>@example.invalid`.
- VINs replaced with structurally-valid synthetic VINs.
- Iqama numbers and national IDs replaced with sentinel patterns.
- Vehicle plate numbers replaced.
- Free-text fields (notes, descriptions) passed through a redaction pass.

The anonymised dataset is restored to staging weekly, giving staging a realistic operational profile without leaking real customer data.

### 4.5 Dev — Per-Engineer Isolation

Developers run a local stack (embedded Postgres, Redis on Docker) for routine work. For integration work, each engineer can spin up an ephemeral cloud-dev environment via:

```bash
make ephemeral-env NAME=alice-feature-xyz
```

The ephemeral environment uses smaller instances and is automatically torn down after 48 hours of inactivity.

## 5. State Management

### 5.1 The Remote Backend

Terraform state lives in S3 with DynamoDB for locking:

```hcl
# environments/prod/backend.tf
terraform {
  backend "s3" {
    bucket         = "salisauto-tf-state-prod"
    key            = "prod/terraform.tfstate"
    region         = "me-south-1"
    encrypt        = true
    kms_key_id     = "arn:aws:kms:me-south-1:..."
    dynamodb_table = "salisauto-tf-locks-prod"
  }
}
```

The S3 bucket has versioning enabled (every state change is preserved), encryption at rest with a dedicated KMS key, and access logging to a separate bucket. The DynamoDB table provides distributed locking — two simultaneous `terraform apply` runs cannot corrupt state.

### 5.2 State per Environment

Each environment has its own state file. There is no shared state across environments — this is a deliberate isolation choice. A staging change cannot accidentally modify production resources because staging's state cannot see production's resources.

### 5.3 State per Stack

Within an environment, the team splits state across logical stacks:

- `network` — VPC, subnets, IGW, NAT.
- `data` — RDS, Redis, Meilisearch, S3 backups.
- `compute` — EKS, ALB, CloudFront.
- `observability` — Prometheus, Grafana, Loki, Jaeger.
- `iam` — Roles, policies, OIDC trust.

Splitting the state reduces blast radius. A misapplied change to the compute stack cannot affect the data stack. Each stack has its own backend configuration.

### 5.4 State Access

Terraform state contains secrets (database passwords, API keys) in plain form. Access to the state bucket is tightly controlled:

- Engineers may read state via federated AWS access (Okta SSO → AWS IAM Identity Center).
- Only the CI runner role can write state.
- Local `terraform apply` against production is forbidden (and technically gated by the state-bucket write policy).

### 5.5 State Recovery

If state is corrupted (rare; the team has not experienced it but plans for it):

- S3 versioning provides any previous state version.
- The DynamoDB lock can be force-released via the AWS CLI.
- `terraform import` can re-attach existing resources to a fresh state.

## 6. Secrets and Rotation

### 6.1 Secrets Generation

Secrets generated within Terraform use the `random_password` resource:

```hcl
resource "random_password" "rds_master" {
  length  = 32
  special = false  # avoid escaping nightmares
  upper   = true
  lower   = true
  numeric = true
}

resource "aws_secretsmanager_secret" "rds_master" {
  name        = "${var.name}/rds/master-password"
  kms_key_id  = aws_kms_key.secrets.arn
  description = "Master password for ${var.name} RDS instance"
}

resource "aws_secretsmanager_secret_version" "rds_master" {
  secret_id     = aws_secretsmanager_secret.rds_master.id
  secret_string = random_password.rds_master.result

  lifecycle {
    ignore_changes = [secret_string]  # Rotation handled externally
  }
}
```

The `ignore_changes` lifecycle directive prevents Terraform from overwriting a rotated password.

### 6.2 Secrets Rotation

For supported services (RDS), Secrets Manager handles automatic rotation:

```hcl
resource "aws_secretsmanager_secret_rotation" "rds_master" {
  secret_id           = aws_secretsmanager_secret.rds_master.id
  rotation_lambda_arn = aws_serverlessapplicationrepository_cloudformation_stack.rds_rotation.outputs[0].value

  rotation_rules {
    automatically_after_days = 30
  }
}
```

The AWS-provided RDS rotation Lambda handles the dual-credential rotation pattern (generate new password, update the RDS user with the new password, verify the new password works, update the secret) atomically.

### 6.3 Third-Party API Keys

Third-party API keys (Stripe, Twilio, OpenAI) cannot be rotated automatically by AWS. The team's process:

- Quarterly cadence for routine rotation.
- Immediate rotation on incident or staff departure.
- The rotation runbook documents: where to generate the new key, how to update Secrets Manager, how to verify the rotation, how to deactivate the old key.

### 6.4 Secret Scanning in the Repository

A pre-commit hook (gitleaks) plus CI scanning catch accidental secret commits. A leaked secret triggers:

- Immediate rotation.
- Git history rewrite if the leak is recent enough.
- Audit of access patterns since the leak.

## 7. Drift Detection

### 7.1 What Drift Is

Drift is the difference between the declared infrastructure (in Terraform code) and the actual deployed infrastructure (in AWS). It happens when:

- Someone makes a manual change in the console.
- An automated process modifies resources outside Terraform.
- An AWS-side change (auto-applied security update, billing change) modifies resource attributes.

Undetected drift erodes IaC's guarantees.

### 7.2 The Drift-Check Workflow

A scheduled GitHub Actions workflow runs `terraform plan` against every environment daily, posting the plan as a comment on the latest commit:

```yaml
name: Terraform Drift Check

on:
  schedule:
    - cron: '0 4 * * *'  # 07:00 KSA daily
  workflow_dispatch:

jobs:
  drift-check:
    strategy:
      matrix:
        environment: [dev, staging, prod]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: hashicorp/setup-terraform@v3
      - name: Configure AWS
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: ${{ secrets.AWS_DRIFT_CHECK_ROLE }}
          aws-region: me-south-1
      - name: Init
        working-directory: environments/${{ matrix.environment }}
        run: terraform init -backend-config=backend.conf
      - name: Plan
        working-directory: environments/${{ matrix.environment }}
        id: plan
        run: |
          terraform plan -detailed-exitcode -no-color -out=plan.tfplan > plan.txt
          echo "exitcode=$?" >> $GITHUB_OUTPUT
        continue-on-error: true
      - name: Notify on drift
        if: steps.plan.outputs.exitcode == '2'
        uses: slackapi/slack-github-action@v1
        with:
          payload: |
            {
              "text": "Drift detected in ${{ matrix.environment }}: see plan.txt"
            }
```

`terraform plan -detailed-exitcode` returns 0 for no changes, 2 for changes — the workflow uses this to detect drift.

### 7.3 Drift Triage

Detected drift is triaged:

- **False positive** — Terraform sees a change that's actually benign (e.g., a tag added by AWS's automated tagging service). Solution: update the Terraform code to match, or add an `ignore_changes`.
- **Authorised change** — Someone made a console change with a documented justification. Solution: backport the change to Terraform code; close out the drift.
- **Unauthorised change** — Someone changed infrastructure without going through the IaC process. Solution: revert the change, document the incident, train the engineer.

The team has zero tolerance for unauthorised production changes. The drift-detection workflow is the primary control.

### 7.4 The "Reverse Plan" Tool

For complex drift, the team uses `driftctl` (now `cloudblock`) and the `terraform import` workflow to reconcile. The reverse approach: scan actual AWS state for any resources Terraform doesn't manage; either bring them into Terraform or delete them.

## 8. CI Integration for IaC Reviews

### 8.1 The PR Workflow

Every PR to the infra repository triggers:

1. `terraform fmt -check` — formatting consistency.
2. `terraform validate` — syntactic validity.
3. `tflint` — style and best-practice checks.
4. `tfsec` and `checkov` — security scans.
5. `opa eval` against policies — policy gates (tagging, encryption, no public access).
6. `terraform plan` for each affected environment — posts the plan as a PR comment.
7. Cost estimate via `infracost` — posts the cost delta as a PR comment.

### 8.2 Policy Gates

Open Policy Agent (OPA) policies enforce:

- **Tagging** — every resource has `Environment`, `Service`, `Owner`, `CostCenter` tags.
- **Encryption** — every storage resource (S3, RDS, EBS, ElastiCache) has encryption at rest enabled with a customer-managed KMS key.
- **Public access** — S3 buckets cannot have public-read or public-write ACLs.
- **Production safety** — production resources have `prevent_destroy` lifecycle and deletion protection where supported.
- **Network** — security groups cannot have `0.0.0.0/0` ingress on database or Redis ports.

A policy violation blocks the PR.

### 8.3 The Apply Workflow

Apply is gated behind manual approval:

```yaml
name: Terraform Apply

on:
  workflow_dispatch:
    inputs:
      environment:
        required: true
        type: choice
        options: [dev, staging, prod]
      stack:
        required: true
        type: choice
        options: [network, data, compute, observability, iam]

jobs:
  apply:
    runs-on: ubuntu-latest
    environment: ${{ inputs.environment }}-${{ inputs.stack }}  # GitHub Environments for protected approval
    steps:
      - uses: actions/checkout@v4
      - uses: hashicorp/setup-terraform@v3
      - name: Configure AWS
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: ${{ secrets.AWS_APPLY_ROLE }}
          aws-region: me-south-1
      - name: Init
        working-directory: environments/${{ inputs.environment }}/${{ inputs.stack }}
        run: terraform init
      - name: Apply
        working-directory: environments/${{ inputs.environment }}/${{ inputs.stack }}
        run: terraform apply -auto-approve
```

GitHub Environments provide:

- Required reviewer approval for prod-* environments.
- Wait timer before apply (5 minutes for prod, to allow last-minute cancellation).
- Secret scoping per environment.

### 8.4 The Apply Audit Log

Every apply is recorded:

- The actor (GitHub user).
- The Terraform plan that was applied.
- The state diff (before/after).
- The CloudTrail events generated.

This audit trail is the evidence for compliance audits.

## 9. Common Modules in Detail

### 9.1 The Network Module

Encapsulates VPC, public/private subnets across three AZs, IGW for public, NAT for private egress, route tables. Inputs: CIDR, environment. Outputs: VPC ID, subnet IDs, security group defaults.

### 9.2 The EKS Module

Encapsulates EKS cluster, OIDC provider, managed node groups, core add-ons (CoreDNS, kube-proxy, VPC CNI, EBS CSI). Inputs: name, version, node group specs. Outputs: cluster name, kubeconfig data, OIDC issuer URL.

The OIDC issuer enables IAM Roles for Service Accounts (IRSA), which is the pattern SalisAuto uses for pod-level AWS permissions (the application pods can read from S3 and Secrets Manager via IRSA, not via embedded credentials).

### 9.3 The RDS Module

Encapsulates RDS Postgres with multi-AZ, parameter groups, read replicas, IAM authentication, encryption, backups, performance insights. Already detailed above.

### 9.4 The Observability Stack

Encapsulates Prometheus (deployed via Prometheus Operator on EKS), Grafana (with SSO integration), Loki, Jaeger, AlertManager. Inputs: EKS cluster, retention parameters. Outputs: Grafana URL, Prometheus endpoint.

### 9.5 The GitHub OIDC Module

Sets up the OIDC trust relationship between GitHub Actions and AWS, allowing the CI to assume roles without long-lived credentials. Inputs: list of GitHub repositories. Outputs: trust role ARNs.

## 10. The Production-Change Workflow

```
Engineer drafts change in feature branch
       │
       ▼
Opens PR to main
       │
       ▼
CI runs: fmt, validate, tflint, tfsec, OPA, plan, infracost
       │
       ▼
Reviewer approves (DevOps team)
       │
       ▼
PR merges to main
       │
       ▼
Engineer triggers `Terraform Apply` workflow with environment + stack
       │
       ▼
GitHub Environment requests approver
       │
       ▼
Approver reviews; approves OR rejects
       │
       ▼
5-minute wait timer (prod only)
       │
       ▼
Terraform apply executes
       │
       ▼
Slack notification of outcome; state diff archived
       │
       ▼
Drift-check workflow validates next morning
```

## 11. Use Cases

### Use Case 1 — Adding a New Read Replica

The DB load profile is shifting; the team needs a third read replica. The engineer adds `"c"` to the `read_replicas` list in `environments/prod/main.tf`, opens a PR. The plan shows one new `aws_db_instance` resource. The infracost comment shows $580/mo additional cost. The PR is reviewed, merged. The engineer triggers apply on the `data` stack of `prod`. After approval and the 5-minute timer, the replica provisions over the next 25 minutes. The application's DATABASE_URL_REPORTING configuration is updated separately to include the new replica.

### Use Case 2 — Standing Up a New Region

The team plans expansion to a UAE customer requiring data residency in the Emirates. The engineer creates `environments/prod-uae/` mirroring `environments/prod/` with `me-central-1` region. The shared modules work as-is. The plan stands up VPC, RDS, Redis, EKS, observability — about 80 resources. The apply runs in batches, taking roughly two hours. The new region is operational the same day.

### Use Case 3 — Drift Detected and Reverted

The morning drift-check reports a change to a production security group — an additional ingress rule that's not in Terraform. Investigation reveals a contractor added the rule for a one-off database lookup. The contractor's access is revoked, the rule is removed, the incident is documented. The drift check goes green the following morning.

### Use Case 4 — Compliance Audit Evidence

An NCA-ECC auditor requests evidence of change-management discipline for the cloud infrastructure. The team provides: the infra repository (with full Git history of every change), the CI logs for each apply (with the actor and approver), the CloudTrail events showing the API calls, and the drift-check history showing daily verification. The auditor signs off ECC-IAM-3 (change management) and ECC-DSS-1 (data security in storage, by reference to the encryption policy gates).

### Use Case 5 — Disaster Recovery Drill

The team runs an annual DR drill in which the entire `prod` environment is rebuilt in a different AWS region from scratch. The Terraform code is the recovery plan. The drill stands up VPC, RDS, EKS, applications, restores data from the cross-region backup, and validates end-to-end. The drill takes 4 hours; the RTO target is 8 hours. The team uses the drill to validate that the IaC remains executable from scratch — that no manual state has accumulated outside Terraform.

## 12. Related Topics

- `00_theme_overview.md` — Strategic context.
- `01_cicd_pipeline.md` — How Terraform interacts with application CI.
- `02_observability_architecture.md` — Observability stack is provisioned via Terraform.
- `03_database_performance_operations.md` — Database operations.
- `10_sre_oncall.md` — On-call ownership of the infra.
- `_TOPIC_EXPANSION_FULL/theme_12_dr_bcp_tabletop/` — DR drills.

## 13. Sources

- *Terraform: Up & Running.* Yevgeniy Brikman. O'Reilly, 3rd ed. 2022.
- *Infrastructure as Code.* Kief Morris. O'Reilly, 2nd ed. 2020.
- HashiCorp Terraform documentation (2025).
- AWS Architecture Center (2025).
- Open Policy Agent documentation (2025).
- Infracost documentation (2025).
- Internal: `_TOPIC_FULL/23_operations_runbooks.md`.

## 14. Audiences

- **DevOps engineers** — primary owners.
- **SRE engineers** — operational interfaces.
- **Platform architects** — topology decisions.
- **Security architects** — encryption and policy gates.
- **Compliance auditors** — change-management evidence.
- **Engineering leadership** — capacity and cost planning.
