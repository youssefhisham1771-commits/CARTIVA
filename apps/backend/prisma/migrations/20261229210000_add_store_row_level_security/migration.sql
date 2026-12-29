-- Enforce tenant isolation for store-owned records.
-- The application must set app.current_store_id inside the same transaction
-- before accessing any of these tables (see StoreScopedPrismaService).

DO $$
DECLARE
  table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'subscriptions',
    'domains',
    'products',
    'product_variants'
  ]
  LOOP
    EXECUTE format(
      'ALTER TABLE %I ENABLE ROW LEVEL SECURITY',
      table_name
    );

    EXECUTE format(
      'ALTER TABLE %I FORCE ROW LEVEL SECURITY',
      table_name
    );

    EXECUTE format(
      'CREATE POLICY %I ON %I
       USING (
         store_id = NULLIF(current_setting(''app.current_store_id'', true), '''')::uuid
       )
       WITH CHECK (
         store_id = NULLIF(current_setting(''app.current_store_id'', true), '''')::uuid
       )',
      table_name || '_store_isolation',
      table_name
    );
  END LOOP;
END
$$;
