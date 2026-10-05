-- Retire the NS3-NS6 tables (0055-0058).
--
-- NS3-NS6 and BLK-013 wave 2 (0066-0066, from the #62 branch) built the same
-- finance, BI, procurement, portal and compliance screens two ways: NS as
-- hand-entered collection rows, wave 2 derived from the ledger and the
-- operational records. Wave 2 was kept, and nothing in the code reads an NS
-- table any more.
--
-- Every NS table is renamed to `<name>_ns_retired`, with its constraints and
-- indexes, rather than dropped: whatever rows were entered survive for anyone
-- who needs them, and the suffix says plainly that nothing serves them.
-- `tests/schema-parity.test.ts` skips the suffix for the same reason.
--
-- Three names are also wave 2's, with different columns:
--
--   budgets          (NS4: department/fiscal_year;  wave 2: account + period)
--   reorder_rules    (NS3: part_sku/order_qty;      wave 2: reorder_point/qty)
--   safety_incidents (NS6: incident_type/...;       wave 2: code/occurred_at)
--
-- Wave 2 creates its tables with `CREATE TABLE IF NOT EXISTS`, which would
-- silently keep the NS shape, so the rename has to come first; its constraint
-- and index names would collide with the new tables' too. Those three are
-- renamed only when a column only the NS shape has is present (the second
-- element below), so a database that never ran NS is untouched.

--> statement-breakpoint
DO $$
DECLARE
  spec text[];
  tbl text;
  marker text;
  retired text;
  c record;
  i record;
BEGIN
  FOREACH spec SLICE 1 IN ARRAY ARRAY[
    ARRAY['budgets', 'department'],
    ARRAY['reorder_rules', 'part_sku'],
    ARRAY['safety_incidents', 'incident_type'],
    ARRAY['shipments', ''],
    ARRAY['parts_network_quotes', ''],
    ARRAY['purchase_tasks', ''],
    ARRAY['capital_assets', ''],
    ARRAY['cash_flow_entries', ''],
    ARRAY['loss_entries', ''],
    ARRAY['profit_reports', ''],
    ARRAY['business_heatmap_cells', ''],
    ARRAY['bi_insights', ''],
    ARRAY['bi_dashboard_widgets', ''],
    ARRAY['kpi_snapshots', ''],
    ARRAY['portal_activities', ''],
    ARRAY['procurement_reports', ''],
    ARRAY['client_profiles', ''],
    ARRAY['client_reminders', ''],
    ARRAY['client_review_chat', ''],
    ARRAY['customer_ltv', ''],
    ARRAY['iso_quality', ''],
    ARRAY['quality_control', ''],
    ARRAY['technician_performance', ''],
    ARRAY['technician_docs', ''],
    ARRAY['technician_parts', ''],
    ARRAY['technician_software', ''],
    ARRAY['compliance_management', ''],
    ARRAY['environmental_compliance', ''],
    ARRAY['contract_management', ''],
    ARRAY['dynamic_pricing', ''],
    ARRAY['emerging_technologies', ''],
    ARRAY['equipment_calibration', ''],
    ARRAY['intelligent_price_optimizer', ''],
    ARRAY['next_gen_technologies', ''],
    ARRAY['partners_current_account', ''],
    ARRAY['parts_marketplace', ''],
    ARRAY['portal_communications', ''],
    ARRAY['workflow_builder', ''],
    ARRAY['parts_availability', '']
  ] LOOP
    tbl := spec[1];
    marker := spec[2];
    retired := tbl || '_ns_retired';
    IF to_regclass(format('public.%I', tbl)) IS NULL THEN
      CONTINUE;
    END IF;
    IF marker <> '' AND NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = tbl AND column_name = marker
    ) THEN
      CONTINUE;
    END IF;
    EXECUTE format('ALTER TABLE %I RENAME TO %I', tbl, retired);
    FOR c IN
      SELECT conname FROM pg_constraint
      WHERE conrelid = format('public.%I', retired)::regclass
    LOOP
      EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I',
        retired, c.conname, left(c.conname, 48) || '_ns_retired');
    END LOOP;
    FOR i IN
      SELECT indexname FROM pg_indexes
      WHERE schemaname = 'public' AND tablename = retired
        AND indexname NOT LIKE '%\_ns\_retired'
    LOOP
      EXECUTE format('ALTER INDEX %I RENAME TO %I',
        i.indexname, left(i.indexname, 48) || '_ns_retired');
    END LOOP;
  END LOOP;
END $$;
