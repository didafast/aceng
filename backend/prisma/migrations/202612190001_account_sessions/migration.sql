ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;

CREATE TABLE "sessions" (
  "token_hash" CHAR(64) PRIMARY KEY,
  "user_id" INTEGER NOT NULL REFERENCES "users"("user_id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  "expires_at" TIMESTAMPTZ NOT NULL
);

CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");
