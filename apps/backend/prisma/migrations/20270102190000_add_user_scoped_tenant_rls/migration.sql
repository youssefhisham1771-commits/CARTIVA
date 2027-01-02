-- Apply user-level isolation to merchant, store and membership records.
-- The API must set app.current_user_id transaction-locally from the verified JWT.

DO $$
DECLARE
  table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'merchants',
    'merchant_memberships',
    'stores',
    'store_memberships'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
  END LOOP;
END
$$;

CREATE POLICY merchant_memberships_user_isolation
ON merchant_memberships
USING (
  user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
)
WITH CHECK (
  user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
);

CREATE POLICY store_memberships_user_isolation
ON store_memberships
USING (
  user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
)
WITH CHECK (
  user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
);

CREATE POLICY merchants_user_isolation
ON merchants
USING (
  owner_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
  OR EXISTS (
    SELECT 1
    FROM merchant_memberships mm
    WHERE mm.merchant_id = merchants.id
      AND mm.user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
      AND mm.status = 'ACTIVE'
  )
)
WITH CHECK (
  owner_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
);

CREATE POLICY stores_user_isolation
ON stores
USING (
  EXISTS (
    SELECT 1
    FROM merchants m
    WHERE m.id = stores.merchant_id
      AND (
        m.owner_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        OR (
          EXISTS (
            SELECT 1
            FROM merchant_memberships mm
            WHERE mm.merchant_id = m.id
              AND mm.user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
              AND mm.status = 'ACTIVE'
          )
          AND EXISTS (
            SELECT 1
            FROM store_memberships sm
            WHERE sm.store_id = stores.id
              AND sm.user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
              AND sm.status = 'ACTIVE'
          )
        )
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM merchants m
    WHERE m.id = stores.merchant_id
      AND m.owner_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
  )
);
