ALTER TABLE "store_memberships"
ADD COLUMN "permissions" JSONB NOT NULL DEFAULT '[]'::jsonb;
