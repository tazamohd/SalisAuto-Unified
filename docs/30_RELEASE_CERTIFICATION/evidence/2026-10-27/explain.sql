-- Query-plan evidence for the MVP-23 reassessment of DEF-012, read as the
-- application role (salis_app) under an org-scope context, on the drill-scale
-- database built from the release SHA's migrations.
\set ON_ERROR_STOP on
select set_config('app.org_id', '01JAAAAAAAAAAAAAAAAAAAAAA1', false);
select set_config('app.branch_id', '', false);
select set_config('app.user_id', '01JAAAAAAAAAAAAAAAAAAAAAA3', false);
select set_config('app.scope', 'org', false);
select set_config('app.customer_id', '', false);

\echo '=== A. /invoices/summary — the rollup read (unranged, the path the app uses) ==='
explain (analyze, buffers, timing off)
select status,
       sum(invoice_count)::int as count,
       sum(total_halalas)::bigint as invoiced,
       sum(total_halalas - paid_halalas - credit_applied_halalas)::bigint as outstanding
  from invoice_summary_rollup
 group by status
having sum(invoice_count) > 0
 order by status;

\echo '=== B. /invoices/summary — the live aggregate (the ranged path, for comparison) ==='
explain (analyze, buffers, timing off)
select status,
       count(*)::int as count,
       coalesce(sum(total_halalas), 0)::bigint as invoiced,
       coalesce(sum(total_halalas - paid_halalas - credit_applied_halalas), 0)::bigint as outstanding
  from invoices
 where deleted_at is null
 group by status
 order by status;

\echo '=== C. the customers list page (limit 50, registry default sort) ==='
explain (analyze, buffers, timing off)
select id, name, created_at from customers
 where deleted_at is null
 order by created_at asc
 limit 50;

\echo '=== D. the appointments list page (limit 50, default sort start_minute) ==='
explain (analyze, buffers, timing off)
select id, start_minute from appointments
 where deleted_at is null
 order by start_minute asc
 limit 50;

\echo '=== E. the capped list count (the count ceiling the envelope reports) ==='
explain (analyze, buffers, timing off)
select count(*) from (select id from appointments where deleted_at is null limit 5001) as capped;
