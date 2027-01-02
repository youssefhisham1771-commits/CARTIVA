CREATE TABLE "store_invitations" (
  "id" UUID NOT NULL,
  "store_id" UUID NOT NULL,
  "merchant_id" UUID NOT NULL,
  "invited_by_user_id" UUID NOT NULL,
  "email" VARCHAR(320) NOT NULL,
  "role" VARCHAR(64) NOT NULL,
  "permissions" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "token_hash" CHAR(64) NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "accepted_at" TIMESTAMPTZ(6),
  "revoked_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "store_invitations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "store_invitations_store_id_fkey"
    FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "store_invitations_merchant_id_fkey"
    FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "store_invitations_invited_by_user_id_fkey"
    FOREIGN KEY ("invited_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "store_invitations_token_hash_key" ON "store_invitations"("token_hash");
CREATE INDEX "store_invitations_store_id_email_idx" ON "store_invitations"("store_id", "email");
CREATE INDEX "store_invitations_merchant_id_idx" ON "store_invitations"("merchant_id");
CREATE INDEX "store_invitations_expires_at_idx" ON "store_invitations"("expires_at");
CREATE UNIQUE INDEX "store_invitations_one_pending_per_store_email"
  ON "store_invitations"("store_id", LOWER("email"))
  WHERE "accepted_at" IS NULL AND "revoked_at" IS NULL;

ALTER TABLE "store_memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "store_memberships" FORCE ROW LEVEL SECURITY;
CREATE POLICY store_memberships_store_context
ON "store_memberships"
USING (
  "store_id" = NULLIF(current_setting('app.current_store_id', true), '')::uuid
)
WITH CHECK (
  "store_id" = NULLIF(current_setting('app.current_store_id', true), '')::uuid
);

ALTER TABLE "store_invitations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "store_invitations" FORCE ROW LEVEL SECURITY;
CREATE POLICY store_invitations_store_context
ON "store_invitations"
USING (
  "store_id" = NULLIF(current_setting('app.current_store_id', true), '')::uuid
  OR "token_hash" = NULLIF(current_setting('app.current_invitation_token_hash', true), '')
)
WITH CHECK (
  "store_id" = NULLIF(current_setting('app.current_store_id', true), '')::uuid
  OR "token_hash" = NULLIF(current_setting('app.current_invitation_token_hash', true), '')
);
