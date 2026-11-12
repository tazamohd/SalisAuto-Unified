# SALIS AUTO — 数据库层审计（LANE 2）

**审计对象：** 树 A（`C:\Users\Salisco\SalisAuto-Fix-Integration`，分支 `fix/local-integration`）
**日期：** 2026-11-10 · **方式：** 只读静态分析（未连接、未修改任何数据库）
**口径：** 所有数字来自对 `server/drizzle/` 的命令/脚本统计；每条表级断言附 `文件:行号`。

---

## 0. 结论摘要

1. **迁移账本本身是干净的（确定）：** 150 个 `.sql`、150 条 journal、41 个快照；编号 0–149 连续，无重号、无重 tag、无孤儿文件，`0149_opening_balance_single_entry` 确为 tip。
2. **tip 快照"在步"只对 `schema.ts` 成立，对 SQL 不成立（确定）：** `0149` 在 SQL 里创建了 `journal_entries_opening_balance_uniq`（`0149_opening_balance_single_entry.sql:30`），但该索引在 `0149_snapshot.json` 与 `src/db/schema.ts` 中**都不存在**。因为 `db:snapshot` 序列化的是 `schema.ts` 而不是 SQL，`check-migrations` 两边比的是同一个缺失，所以照样绿。
3. **RLS 覆盖没有洞（高置信）：** 295 张表中 284 张有 `org_id`，其中 239 张静态 `ENABLE`+`FORCE`，另 49 张由三条 `DO` 循环的数组覆盖（43+3+3），**0 张租户表缺 RLS**；`ENABLE`/`FORCE` 完全成对（239/239）。7 张表完全在 RLS 之外，其中 4 张 ADR-010 没有列。
4. **ADR-009 的强制集合已落地，但规则没有延伸到新表（高置信）：** 测试枚举的 30 条 Tier 1/2 复合外键 **30/30 存在且为 composite**；但全库仍有 **116 条 tenant→tenant 外键不是 composite**，包括资金语义的 `commission_lines`，且 0141 之后仍有 10 个迁移在加单列键。
5. **最高运行风险不在 schema 而在"未被证明的断言"：** 34 条 `NOT VALID` 约束没有任何一条在迁移中被 `VALIDATE`（唯一出现处是注释 `0141:46`）；542 条索引语句中 **0 条** `CONCURRENTLY`；最近的 RLS 运行时证据停在 2026-10-25，早于 0143–0149 七个迁移。

---

## 1. Ledger（迁移账本）

### 1.1 三向计数

| 项 | 数量 | 证据 |
|---|---|---|
| `server/drizzle/*.sql` | **150** | `Get-ChildItem -Filter *.sql` |
| `meta/_journal.json` entries | **150**（idx 0–149） | journal 解析 |
| `meta/*_snapshot.json` | **41** | 文件名匹配 `^\d{4}_snapshot\.json$` |

### 1.2 一致性检查（独立于 `npm run check-migrations`）

脚本对 150 个文件名与 150 条 journal 做双向集合比对，结果：

- 编号：min 0 / max 149，**缺号 0 个**，**重号 0 个**；
- journal `idx` 与 tag 前缀逐条相等（`idx === Number(tag.slice(0,4))`）**全部通过**；
- **有文件无 journal：0**；**有 journal 无文件：0**；
- **重复 tag：0**；
- tip：`0149_opening_balance_single_entry`（journal idx 149，`when` = `2026-11-09T22:21:37.874Z`）。

这与已知的 `check-migrations OK（150 migrations, tip 0149）` 独立吻合。**账本没有"空位"问题。**

### 1.3 稀疏快照约定（实际约定，从脚本反推）

`scripts/snapshot-tip.ts` 的行为决定了约定：

- 快照是**按 tip 的 idx 命名**、由 `generateDrizzleJson(schema)` 序列化 **`schema.ts`** 写出（`snapshot-tip.ts:38-47`），不是从 SQL 生成；
- 因此快照只存在于"有人跑过 `npm run db:snapshot`"的迁移上，编号必然稀疏；
- 已存在的 41 个：`0000, 0090, 0103–0115, 0118–0130, 0136–0140, 0142–0149`；缺 `0001–0089, 0091–0102, 0116–0117, 0131–0135, 0141`。

### 1.4 快照链有一处断链（`check-migrations` 不查这个）

`check-migrations.mjs` 只验证：tip 有快照、没有两个快照共享同一 `prevId`、快照编号不超过 journal 长度。它**不验证 `prevId` 能否解析**。实测：

| 快照 | `prevId` | 是否存在该 `id` 的快照 |
|---|---|---|
| `0090_snapshot.json` | `8d8ab01e-2f44-4acf-9482-d43d0c694d76` | **否**（41 个快照里没有） |
| `0103_snapshot.json` | `759d5b9d-…`（= `0000` 的 id） | 是 |

即真实链是 `0000 → 0103 → … → 0149`，**`0090` 是一个悬空分支**（无人以其为父）。这是合并遗留，不影响 `generate`（它只看 tip），但意味着"快照历史"不可回溯，且现有闸门对这类断链是盲的。

### 1.5 tip 快照与 SQL 是否同步 —— **不同步，至少 1 处（确定）**

| 对象 | SQL | `0149_snapshot.json` | `schema.ts` |
|---|---|---|---|
| `journal_entries_opening_balance_uniq` | 存在：`0149:30`（`ON journal_entries (org_id) WHERE source='opening_balance' AND deleted_at IS NULL`） | **0 命中**（全文件 grep `opening_balance`） | **0 命中** |

链条：`db:snapshot` 写 `schema.ts` → `check-migrations` 用 `drizzle-kit generate` 比 `schema.ts` 与快照 → 两边都没有这个索引 → "no schema changes" → 绿。**所以 `check-migrations OK` 不能证明"手写 SQL 与 `schema.ts` 一致"**，这一点脚本头部自己也写明由 `tests/schema-parity.test.ts` 负责（`check-migrations.mjs` 文件头注释）。而该 parity 测试只比**表与列**（`schema-parity.test.ts:74-77`、`:82-117`），**不比索引**。两处闸门都漏。

同类"候选"共 **23 / 184** 个唯一索引名在 `schema.ts` 中找不到（名称不同也可能是 drizzle 自动命名，故除 0149 外仅算候选）：

`invoices_estimate_once_idx`（`0016:30`）、`job_cards_appointment_once_idx`（`0016:36`）、`org_settings_single_default_idx`（`0035:73`）、`org_settings_branch_override_idx`（`0035:76`）、`supplier_bills_org_supplier_bill_number_idx`（`0038:120`）、`tyres_set_position_idx`（`0042:556`）、`stored_items_one_per_slot_idx`（`0042:815`）、`stored_items_vehicle_once_idx`（`0042:820`）、`stored_items_tyre_set_once_idx`（`0042:823`）、`loyalty_entries_reverses_idx`（`0044:145`）、`loyalty_entries_org_invoice_idx`（`0044:149`）、`referral_codes_org_customer_idx`（`0044:252`）、`referrals_org_referred_idx`（`0044:297`）、`referrals_reward_entry_idx`（`0044:300`）、`appointment_reminders_org_slot_idx`（`0044:423`）、`reorder_rules_org_part_idx`（`0055:30`）、`shipments_org_code_idx`（`0055:60`）、`tenant_feature_flags_org_key_unique`（`0098:63`）、`drivers_org_licence_idx`（`0102:69`）、`workshop_tool_requests_pending_idx`（`0117:127`）、`workflow_builder_active_subject_idx`（`0124:45`）、`workflow_runs_live_subject_idx`（`0124:108`）、`journal_entries_opening_balance_uniq`（`0149:30`）。

> 影响：用 `drizzle-kit push/pull` 或按 `schema.ts` 重建的库会缺这些唯一约束；`0149` 那条是**防重复开账**的最后一道闸（`0149` 注释第 20–28 行），缺失即两个开账分录同时成立、现金/应收/存货/权益翻倍。

### 1.6 其他账本事实

- **7 个表名被创建两次**（两条合并支线各自建同名表）：`budgets`、`reorder_rules`、`safety_incidents`、`quality_control`、`emerging_technologies`、`next_gen_technologies`、`workflow_builder`。`0064_retire_ns_overlap.sql:36` 用 42 项数组把 NS 表**先改名**为 `*_ns_retired`，再让 wave-2 的 `CREATE TABLE IF NOT EXISTS` 生效；顺序是正确性前提，属于脆弱设计（改错顺序会静默保留旧列形状）。
- **journal 时间戳有两段是人工的：** `0143–0148` 全部落在 `HH:20:00.000`，每小时一条，且 `0148` 恰为 `0147 + 1ms`（`2026-10-30T09:20:00.000Z` / `.001Z`），而 `0142`、`0149` 是真实时间。不能用这些 `when` 推断 SQL 编写时间。

---

## 2. RLS coverage

### 2.1 口径与总量

口径：`CREATE TABLE` 去重后的表名（295）；租户表 = 有 `org_id` 列（284）。"有效 RLS" = 静态 `ALTER TABLE … ENABLE` **或** 被下列循环数组覆盖。

| 指标 | 数量 | 说明 |
|---|---|---|
| `CREATE TABLE` 语句 / 去重表名 | **302 / 295** | 7 个名字出现两次（见 1.6） |
| 有 `org_id` 列的表 | **284** | |
| 静态 `ENABLE ROW LEVEL SECURITY` | **239** | |
| 静态 `FORCE ROW LEVEL SECURITY` | **239** | `ENABLE` 无 `FORCE` 的表：**0**（无 owner 绕过缺口） |
| 仅由循环覆盖的租户表 | **49** | `0001:63` 数组 43 张；`0114:433` 3 张；`0128:183` 3 张 |
| **有效 RLS 的表** | **288 / 295** | 239 + 49 |
| **有 `org_id` 却无任何 RLS 的表** | **0** | ✅ 房屋规则满足 |
| 有 policy 但无有效 RLS 的表 | **0** | 之前担心的 10 张全部落在 `0001` 数组内 |
| 完全在 RLS 之外的表 | **7** | 见 2.2 |
| 承载静态 `CREATE POLICY` 的表 / 策略数 | **249 / 883** | 另有 39 张表的策略只在循环里创建，静态不可见 |

`0001_rls.sql:63` 的数组是 43 张（`ai_agents … support_tickets`）；`0001:123` 同时为这 43 张循环创建 `*_bump_version` 触发器。

### 2.2 完全无 RLS 的 7 张表

| 表 | 创建位置 | ADR-010 是否列出 | 备注 |
|---|---|---|---|
| `otp_challenges` | `0000_init.sql:691` | 是 | 另有列级授权收窄（ADR-010 记载） |
| `supplier_applications` | `0000_init.sql:844` | 是 | 无读取方（ADR-010 断言） |
| `system_health` | `0000_init.sql:878` | 是 | 平台指标 |
| `webhook_events` | `0065_integrations_h5.sql:145` | **否** | provider/event_id/outcome |
| `message_deliveries` | `0065_integrations_h5.sql:156` | **否** | 含 `recipient_hash`、`recipient_masked`、`campaign_id` |
| `auth_challenges` | `0065_integrations_h5.sql:176` | **否** | 含 `user_id`、`challenge`、`payload` |
| `plans` | `0098_plan_catalogue.sql:29` | **否** | 全局价目表，语义上合理 |

**ADR-010 与实际双向不一致：**

- ADR-010 写"恰好这四张"（`otp_challenges`、`garage_applications`、`supplier_applications`、`system_health`），但 `garage_applications` 现在**已有** RLS：`0114_business_registration.sql:191`（ENABLE）、`:193`（FORCE）、策略 `:195/:200/:205`。ADR 未更新。
- 反向，上面 4 张未列出的表在 RLS 之外，ADR 没有记录；其中 `message_deliveries` 与 `auth_challenges` 持有跨租户可读的标识/凭据类字段，且 `server/src` 有引用（`message_deliveries` 8 处、`webhook_events` 6 处、`auth_challenges` 3 处、`plans` 17 处）。

### 2.3 仅由循环覆盖的 49 张租户表（复核用）

| 表 | 覆盖循环 | 创建位置 |
|---|---|---|
| ai_agents | 0001 | `0000_init.sql:1` |
| appointments | 0001 | `0000_init.sql:20` |
| approval_lines | 0001 | `0000_init.sql:46` |
| branches | 0001 | `0000_init.sql:86` |
| campaigns | 0001 | `0000_init.sql:102` |
| chart_of_accounts | 0001 | `0000_init.sql:123` |
| conversations | 0001 | `0000_init.sql:141` |
| crm_tasks | 0001 | `0000_init.sql:158` |
| customers | 0001 | `0000_init.sql:176` |
| departments | 0001 | `0000_init.sql:198` |
| diag_copies | 0001 | `0000_init.sql:216` |
| diag_findings | 0001 | `0000_init.sql:233` |
| diag_labour | 0001 | `0000_init.sql:252` |
| diag_parts | 0001 | `0000_init.sql:268` |
| diag_stages | 0001 | `0000_init.sql:287` |
| dtc_codes | 0001 | `0000_init.sql:310` |
| estimate_lines | 0001 | `0000_init.sql:328` |
| estimates | 0001 | `0000_init.sql:348` |
| expenses | 0001 | `0000_init.sql:376` |
| fleets | 0001 | `0000_init.sql:394` |
| integrations | 0001 | `0000_init.sql:439` |
| inventory_movements | 0001 | `0000_init.sql:458` |
| invoice_lines | 0001 | `0000_init.sql:477` |
| invoices | 0001 | `0000_init.sql:497` |
| job_cards | 0001 | `0000_init.sql:528` |
| journal_entries | 0001 | `0000_init.sql:552` |
| kb_procedures | 0001 | `0000_init.sql:571` |
| leads | 0001 | `0000_init.sql:595` |
| obd_devices | 0001 | `0000_init.sql:614` |
| oem_tools | 0001 | `0000_init.sql:637` |
| opportunities | 0001 | `0000_init.sql:657` |
| parts | 0001 | `0000_init.sql:702` |
| payments | 0001 | `0000_init.sql:722` |
| purchase_order_lines | 0001 | `0000_init.sql:741` |
| purchase_orders | 0001 | `0000_init.sql:759` |
| receipts | 0001 | `0000_init.sql:780` |
| segments | 0001 | `0000_init.sql:799` |
| services | 0001 | `0000_init.sql:815` |
| support_tickets | 0001 | `0000_init.sql:860` |
| technicians | 0001 | `0000_init.sql:889` |
| user_sessions | 0001 | `0000_init.sql:906` |
| users | 0001 | `0000_init.sql:926` |
| vehicles | 0001 | `0000_init.sql:945` |
| organization_activities | 0114 | `0114_business_registration.sql:251` |
| organization_licences | 0114 | `0114_business_registration.sql:289` |
| organization_representatives | 0114 | `0114_business_registration.sql:350` |
| brand_profiles | 0128 | `0128_brand_profiles.sql:31` |
| brand_branch_details | 0128 | `0128_brand_profiles.sql:94` |
| branded_documents | 0128 | `0128_brand_profiles.sql:120` |

**时间性缺口：** 最后一条运行时证据是 `docs/salis/RLS_COVERAGE.json`（`at = 2026-10-25T10:39:23.960Z`，`ok = true`，286 张表，0 failure）。它早于 `0143–0149` 共 7 个迁移，**因此 tip 之后没有任何 RLS 运行时证明**。

---

## 3. FK / invariant inventory

### 3.1 外键总量与分布

| 指标 | 数量 |
|---|---|
| 外键总数 | **453**（`ALTER TABLE … ADD CONSTRAINT … FOREIGN KEY` 386 + 列级 `REFERENCES` 67） |
| 添加外键的迁移数 | **99** |
| tenant → tenant | **164** |
| 其中 composite（子表列含 `org_id`） | **48**（0025:1、0026:2、0039:2、0040:3、0046:6、0051:3、0070:1、**0141:20**、**0142:10**） |
| 其中**非** composite | **116** |

分布最集中的迁移：`0000:44`、`0042:33`、`0044:23`、`0141:20`、`0046:12`、`0057:12`、`0058:12`、`0056:11`、`0070:11`、`0142:10`。

### 3.2 ADR-009 的强制集合：**30/30 已满足**（确定）

`tests/fk-tenant-references.test.ts` 以 `EXPECTED_FKS` 逐条钉住 30 条 Tier 1/2 外键（`invoice_lines_invoice_fk` … `leave_requests_approver_fk`）。我把这 30 条逐条回查 SQL：**30 条全部存在，且列均为 `(org_id, <ref>) → parent(org_id, id)`，无一条退化为单列**。`ON DELETE RESTRICT` 与 `NOT VALID` 亦一致。

> 文档漂移一处：该测试头部写"Until `drizzle/0137` and `drizzle/0138`"，而 ADR-009 与实现都在 **0141/0142**。属注释过时，不影响约束本身。

### 3.3 ADR-009 的规则没有覆盖到新表（116 条非 composite）

按表统计最严重的（`file:line` 为第一条）：

| 子表 | 条数 | 外键（子列 → 父表）与位置 |
|---|---|---|
| `commission_lines` | 5 | `commission_rule_id→commission_rules` `0095:154`；`invoice_id→invoices` `0095:159`；`credit_note_id→credit_notes` `0095:164`；`reverses_line_id→commission_lines` `0095:169`；`employee_id→employees` `0095:174` |
| `stored_items` | 4 | `slot_id→storage_slots` `0042:777`；`vehicle_id→vehicles` `0042:782`；`tyre_set_id→tyre_sets` `0042:787`；`customer_id→customers` `0042:792` |
| `referrals` | 4 | `referral_code_id→referral_codes` `0044:285`；`referrer_customer_id→customers` `0044:288`；`referred_customer_id→customers` `0044:291`；`reward_entry_id→loyalty_entries` `0044:294` |
| `workshop_photos` | 3 | `job_card_id→job_cards` `0042:240`；`walkaround_id→vehicle_walkarounds` `0042:245`；`part_warranty_id→customer_part_warranties` `0136:193` |
| `vehicle_checklists` | 3 | `0042:380/385/390` |
| `tyre_measurements` | 3 | `0042:614/619/624` |
| `loaner_agreements` | 3 | `0042:954/959/964` |
| `loyalty_entries` | 3 | `0044:133/136/139` |

**"0141 之后仍在新增"的证据**（按迁移计非 composite 条数）：`0120:3, 0124:2, 0133:2, 0134:3, 0135:1, 0136:5, 0137:3, 0138:1, 0139:1, 0143:2`。

判断：ADR-009 的措辞是"携带 money/stock/ownership 的引用**必须** composite"。`commission_lines`（佣金计提，指向发票/贷记单）属于 money，却 5 条全为单列 —— 这是**规则与实现的真实分歧**，不是文档问题。其余多为作业现场对象（照片、胎纹、寄存），可按 ADR 的"soft link"降级处理，但需要显式记录，当前没有。

### 3.4 CHECK / UNIQUE / partial index

| 不变量类型 | 数量 | 说明 |
|---|---|---|
| `CHECK` 约束（建表内联 + `ALTER … ADD CONSTRAINT`） | **609** | 覆盖金额非负、状态枚举、数量范围等 |
| 索引语句 | **542**（唯一索引 **184**） | 另有表级/ALTER `UNIQUE` 29 条 |
| **部分索引**（带 `WHERE`） | **121** | 唯一性主要靠这一层表达 |

关键部分唯一索引（软删除感知的"唯一"）：

- `journal_entries_source_uniq` — `0048_journal_source_unique.sql:57-59`，`(org_id, source, source_id) WHERE source IS NOT NULL AND deleted_at IS NULL`：一张单据只能记一次账。
- `journal_entries_opening_balance_uniq` — `0149:30`，`(org_id) WHERE source='opening_balance' AND deleted_at IS NULL`：每租户只能开账一次（**见 1.5，未进 schema.ts**）。
- `invoices_estimate_once_idx` — `0016:30`；`job_cards_appointment_once_idx` — `0016:36`：单据链一次性。
- `org_settings_single_default_idx` — `0035:73`：每组织唯一默认设置。
- `time_clock_entries_one_open_idx` — `0039`（唯一未闭合打卡）。
- `daily_closes_branch_day_idx` — `0148:61`：每店每日唯一日结。

### 3.5 触发器与核心不变量

| 不变量 | 实现 | 位置 |
|---|---|---|
| **借贷平衡** | `journal_entry_balanced()` + `CONSTRAINT TRIGGER journal_lines_balanced … DEFERRABLE INITIALLY DEFERRED`（按整张分录在 COMMIT 校验） | `0031_ledger_invariants.sql:131`、`:182-184` |
| **分录/分录行已过账不可改** | `journal_entries_no_update_posted` / `_no_delete_posted` / `journal_lines_no_insert/update/delete_posted` + 两个 `BEFORE TRUNCATE` | `0106_ledger_immutability.sql:124,127,190,193,196,220,223` |
| **审计日志只增** | `audit_log_no_update/no_delete`（0001）+ 重声明并加 `no_truncate`（0011） | `0001_rls.sql:153,156`；`0011:22,25,32` |
| **ZATCA 文档签发后不可改** | `invoices_zatca_immutable`、`credit_notes_zatca_immutable`、`debit_notes_zatca_immutable`、`zatca_egs_units_key_immutable` | `0047:216,219,224,316`；`0049:224` |
| **贷记单引用不可漂移** | `credit_notes_reference_immutable` | `0051:122` |
| **乐观并发（version 自增）** | `bump_version()` | `0001:39`（函数）、`0001:123`（43 张循环）、`0001:138`（organizations）、`0046:500`（5 张循环） |
| 触发器总数 | **302**（BEFORE UPDATE 243、BEFORE DELETE 23、BEFORE TRUNCATE 20、其余 16） | |

**应有而没有（可证缺口）：**

1. **25 张表有 `version` 列却没有任何 `*_bump_version` 触发器**（279 张有 version；254 张被 207 条静态 + 43 + 5 覆盖）。缺的表：

| 表 | 位置 | 表 | 位置 |
|---|---|---|---|
| ai_outputs | `0041:126` | fleet_contract_versions | `0100:55` |
| automation_runs | `0041:196` | fleet_contract_version_tiers | `0100:139` |
| loyalty_entries | `0044:99` | fleet_sla_targets | `0100:220` |
| marketing_automation_runs | `0044:343` | fleet_contract_version_decisions | `0100:291` |
| chat_messages | `0044:461` | retention_erasures | `0104:106` |
| backup_drill_results | `0045:183` | admin_ip_allowlist | `0110:25` |
| workshop_tool_checkouts | `0046:246` | organization_activities | `0114:251` |
| zatca_egs_units | `0047:227` | organization_licences | `0114:289` |
| rbac_matrix | `0079:1` | organization_representatives | `0114:350` |
| org_access_policy | `0087:1` | registration_form_definitions | `0114:636` |
| user_access_grants | `0087:15` | branded_documents | `0128:120` |
| appointment_series | `0090:29` | appointment_series_exceptions | `0090:67` |
| tenant_feature_flags | `0098:40` | | |

其中 `rbac_matrix`、`org_access_policy`、`user_access_grants`、`admin_ip_allowlist` 是**授权相关**表：DB 不递增 `version`，乐观并发完全依赖应用层。`workshop_tool_checkouts` 是**有意**不设（`0046` 注释：该表不可更新）。
2. **库存数量没有触发器保证**：`0137_part_branch_stock.sql` 只有一条 `parts_opening_branch_stock AFTER INSERT ON parts`（`:178`），数量靠 `part_branch_stock_apply()`（`:118`）由写入方调用；`inventory_movements` 上没有触发器。即"在手库存 = 流水之和"是应用约定，不是数据库不变量。
3. `daily_closes` 有 4 条 CHECK（`0148:44-50`）与唯一索引（`0148:61`），但**没有触发器**把已结账日锁定；锁定与否取决于路由。

---

## 4. Risks（按严重度排序）

### R1 — `0149` 的唯一索引只存在于 SQL（严重）
`journal_entries_opening_balance_uniq`（`0149:30`）在 `0149_snapshot.json` 与 `schema.ts` 均缺失；`check-migrations` 与 `schema-parity.test.ts`（只比表/列）都抓不到。后果：任何以 `schema.ts` 为准重建的库（`drizzle-kit push`、新环境 bootstrap、"从 schema 生成"）**没有开账唯一性**，两笔开账可同时成立，试算表无法分辨。修法方向：在 `schema.ts` 的 `journalEntries` 加 `uniqueIndex(...).where(sql\`source='opening_balance' and deleted_at is null\`)`，再 `npm run db:snapshot`；并把索引纳入 parity 断言。

### R2 — 34 条约束从未被 VALIDATE（严重，运维）
`0141` 有 **23** 处 `NOT VALID`、`0142` 有 **11** 处；全仓 `VALIDATE CONSTRAINT` 的**唯一**出现是注释里的示例（`0141:46`）。`NOT VALID` 只约束新写入，**历史行从未被检查**；ADR-009 明确把孤儿报告与 VALIDATE 列为"operator's follow-up"。在完成前，"现网没有跨租户/孤儿引用"这句话没有证据。

### R3 — 全部索引非并发构建，且迁移单事务（严重，部署）
542 条索引语句、**0** 条 `CONCURRENTLY`。`check-migrations.mjs` 头部说明 drizzle 在**一个事务**里跑待应用迁移，索引的 `ACCESS EXCLUSIVE` 锁会持到提交。对已有数据的库（`journal_lines`、`inventory_movements`、`audit_log` 这类大表）新增索引等于停机窗口。目前之所以没出事，是因为多数索引随建表一起创建。

### R4 — ADR-010 双向过期，4 张表在 RLS 之外且未记录（中高）
见 2.2：`garage_applications` 已加 RLS（`0114:191-205`）但 ADR 仍列为"四张之外"；`webhook_events`、`message_deliveries`、`auth_challenges`、`plans` 不在 ADR 里却在 RLS 外。其中 `message_deliveries` 存 `recipient_hash`/`campaign_id`、`auth_challenges` 存 `user_id`/`challenge`，`server/src` 有读取方。ADR-010 的论证是"没有代码路径读这三张表"——这个前提对新增的四张不成立。

### R5 — 116 条租户外键非 composite，含资金表（中）
见 3.3。`commission_lines` 5 条全单列：数据库允许一行佣金指向**别的租户**的发票/贷记单/员工，且 FK 校验会暴露该 id 是否存在（ADR-009 所述 existence oracle）。0141 之后仍有 10 个迁移在加单列键，说明这不是历史包袱而是现行习惯。

### R6 — 25 张表 `version` 不自增（中）
见 3.5。授权相关四张（`rbac_matrix`、`org_access_policy`、`user_access_grants`、`admin_ip_allowlist`）最值得修：并发改权限时后写覆盖先写，DB 不拦。

### R7 — 两处类型收窄（低中）
`estimate_lines.qty`/`invoice_lines.qty`/`canned_job_lines.qty → numeric(12,3)`（`0030:85,88,91`）：若历史值有 >3 位小数，`ALTER TYPE` 会失败或取决于 `USING`；`invoices.status → varchar(20)`（`0047:44`）：若有超长历史值会报错。两者都会在部署时中止整批迁移（单事务）。

### R8 — `0064` 的"先改名再建表"依赖顺序（低）
42 张 NS 表靠 `0064:36` 动态改名让位给 wave-2 的同名表；7 个名字在 0055–0058 与 0067/0068/0080–0083 各定义一次。顺序正确则无害，但任何重排/部分应用都会静默保留旧列形状（`CREATE TABLE IF NOT EXISTS` 不校验列）。

### R9 — 闸门盲区本身（信息）
`check-migrations` 不验证 `prevId` 可解析（1.4 的 `0090` 悬空通过）、不比对 SQL 与 `schema.ts` 的索引（R1）；`schema-parity` 只比表/列。三处盲区叠加，正好让 R1 这类问题全绿。

### 已核查为"安全"的破坏性操作（排除项，避免误报）
- **`DROP TABLE` 0 处、`DROP COLUMN` 0 处、`DROP TYPE` 0 处、`DISABLE RLS` 0 处、`NO FORCE RLS` 0 处。**
- **27 处 `DROP CONSTRAINT`：24 处在同文件内以同名重建**；余 3 处是等价替换：`0051:91` 删除 `debit_notes_paid_within_total`，随即加更严的 `debit_notes_settled_within_total`（`0051:93`，含 `credit_applied_halalas`）与 `debit_notes_credited_within_total`（`0051:95`）；`0141:220/227` 是 0024 两条单列外键改名为复合外键。
- **2 处 `SET NOT NULL` 都先回填**：`0076:15-25`（coalesce 回填后加约束）、`0147:171`（`chart_of_accounts_default_type()` 回填后加约束）。
- **7 处 `ALTER COLUMN TYPE` 中 3 处是 `→ text` 放宽**（`0113:75,77,79`，加密列）。

---

## 5. Open questions（只能由运维/负责人回答）

1. **保留窗口（retention）：** `0104_retention.sql` 定义 `retention_policies`/`retention_runs`/`retention_erasures`（`:48/:67/:88/:106`），但**没有任何 `INSERT`**——窗口值全靠运行时配置。生产上各实体（审计、发票、会话、OTP）当前的值是多少？谁批准？
2. **法定归档：** ZATCA 发票/贷记单/借记单的保存年限、以及归档是否包含已签名的 XML（`signed_xml` 列）？PDPL 删除请求（`0105`、`0104` 的 erasure）与法定保存义务冲突时，以哪个为准、由哪段代码裁决？
3. **PITR：** 仓库有 `ops:backup`、`ops:restore-drill`、`deploy-migrate` 脚本，但**没有** WAL 归档/`archive_command`/恢复目标（RPO/RTO）的证据。生产是否具备时间点恢复？最近一次恢复演练的成功记录在哪？
4. **应用连接角色：** `salis_app` 是否是表 owner 或具备 `BYPASSRLS`？若是，`FORCE RLS` 是唯一屏障，`0001:123` 的注释（owner 会绕过）就是关键前提。ADR-010 提到 `scripts/migrate.ts` 有 blanket grant —— 现在是否仍在？
5. **34 条 `NOT VALID` 约束**是否已在生产执行过孤儿报告与 `VALIDATE`？若否，"现网无孤儿/无跨租户引用"应视为未证明。
6. **4 张无 RLS 表**（`webhook_events`、`message_deliveries`、`auth_challenges`、`plans`）是否已有"全局表"的正式决定？如果没有，ADR-010 需要修订；`message_deliveries` 的读取路径是否按 `campaign_id` 过滤（无 RLS 时任何漏过滤即跨租户）。
7. **DDL 窗口：** 下一次含索引的迁移是否安排在维护窗口（见 R3）？
8. **`0149` 索引在现网是否存在？** 若某环境是从 `schema.ts` 引导而非跑迁移，则不存在。

---

## 6. Not verified（未验证 / 待证）

- **未连接任何数据库。** 未探测 `127.0.0.1:5432`，未执行任何 SQL；本文所有结论均为文件静态分析。因此 `pg_class.relrowsecurity`、`pg_policy`、`pg_constraint` 的真实状态**未验证**。
- **未运行 `server npm test`**（需 Postgres；批次上下文记录全量约 2 小时）。RLS 泄漏测试、`fk-tenant-references.test.ts`、`schema-parity.test.ts` 的实际结果不在本文证据内。
- **未重跑 `npm run check-migrations`**（批次上下文已知 OK）。我独立复核了它的输入（150/150、编号连续、tip 快照存在）与它的断言逻辑，并指出三处它不检查的内容。
- **23 个"不在 schema.ts 的唯一索引名"中，只有 `journal_entries_opening_balance_uniq` 被证明是真缺失**；其余 22 个可能是 drizzle 以不同名称表达同一索引，需逐条比对（或跑 parity 扩展后）才能定性。
- **49 张循环覆盖表的实际策略条数未逐表核对**（循环内按 `p_tenant` / `r_branch` / `r_self` / `r_external` 模板生成，未展开为 49×N 行）。
- **`0137` 之后新增的 116 条非 composite 外键是否"故意"**：ADR-009 未逐一列举，代码里也没有注释说明，无法从文件区分"遗漏"与"决定"。
- **`0064` 动态改名的实际执行结果**（42 张是否全部命中）无法静态证明，取决于运行时的列存在性判断。

---

## 7. 建议的下一步（按性价比）

1. **修 R1 并加闸门**：把 `journal_entries_opening_balance_uniq` 写进 `schema.ts` → `npm run db:snapshot`；给 `schema-parity.test.ts` 增加索引比对（当前只比表/列，`schema-parity.test.ts:74-117`）。
2. **扩展 `check-migrations`**：加"每个 `prevId` 必须能解析"（可立刻暴露 `0090` 悬空）与"SQL 索引 ⊆ `schema.ts` 索引"两项。
3. **在生产跑 34 条约束的孤儿报告 + `VALIDATE CONSTRAINT`**（ADR-009 已写明流程），把"无孤儿"从假设变成证据。
4. **给 ADR-010 补四条/删一条**，并对 `message_deliveries`、`auth_challenges` 二选一：加平台策略或撤销应用角色授权。
5. **按 0141 模式给 `commission_lines` 等资金表补 composite 外键**（`NOT VALID` + 报告 + `VALIDATE`），并把这套模式写成新表检查项。
6. **给授权四表补 `*_bump_version`**（`rbac_matrix`、`org_access_policy`、`user_access_grants`、`admin_ip_allowlist`），或在 ADR 中说明为何不需要。
7. **索引 DDL 策略**：大表索引改 `CONCURRENTLY` 需要拆出事务（drizzle 的迁移模型不支持），至少要建立"索引迁移单独走、带维护窗口"的规程。

---

### 附：可复现命令

```powershell
# 账本三向计数
cd C:\Users\Salisco\SalisAuto-Fix-Integration\server\drizzle
(Get-ChildItem -Filter *.sql).Count                      # 150
((Get-Content .\meta\_journal.json -Raw | ConvertFrom-Json).entries).Count   # 150
(Get-ChildItem .\meta -Filter *_snapshot.json).Count      # 41

# 关键缺失（应为 0 命中）
Select-String -Path .\meta\0149_snapshot.json -Pattern "opening_balance"
Select-String -Path ..\src\db\schema.ts        -Pattern "opening_balance"

# RLS 口径
Select-String -Path *.sql -Pattern "ENABLE ROW LEVEL SECURITY" | Measure-Object   # 249（含循环内 6 处 format 串）
Select-String -Path .\0001_rls.sql -Pattern "tenant_tables text\[\] := ARRAY"     # :63，43 张
Select-String -Path .\0114_business_registration.sql -Pattern "FOREACH t IN ARRAY" # :433
Select-String -Path .\0128_brand_profiles.sql -Pattern "FOREACH t IN ARRAY"        # :183

# 外键与非 composite 统计、触发器/索引清单
# 由一份只读 Node 脚本完成：按文件顺序剥离注释（用空格替换以保持偏移），
# 再以带行号的全局正则提取 CREATE TABLE / ALTER TABLE … ENABLE|FORCE RLS /
# CREATE POLICY / CREATE [UNIQUE] INDEX / ADD CONSTRAINT … FOREIGN KEY /
# CREATE TRIGGER，并与 schema.ts 做名称比对。脚本位于本次审计的临时目录，已删除。
```

> 说明：上表 `ENABLE ROW LEVEL SECURITY` 的 grep 计数（249）包含 6 处循环内的 `EXECUTE format(...)` 模板与若干重复；按表去重后的静态值是 **239 张**（见 2.1）。两者差异全部可由循环与重复解释，无未解释余量。
