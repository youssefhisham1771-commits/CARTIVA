ALTER TABLE "store_memberships"
ADD COLUMN "permissions" JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX "merchant_memberships_merchant_id_user_id_status_idx"
ON "merchant_memberships" ("merchant_id", "user_id", "status");
