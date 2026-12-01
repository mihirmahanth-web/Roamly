-- =============================================================================
-- Backward-compatible security & integrity migration for Roamly (PostgreSQL)
--
-- IMPORTANT:
--   1. Run precheck.sql (read-only) first and explicitly remediate any reported
--      invalid monetary values (NULL, NaN, Infinity, -Infinity, >= 10^10) or
--      unexpected enum values / orphaned votes.
--   2. Take a full database backup before applying.
--   3. Do NOT run against production without reviewing precheck.sql output.
-- =============================================================================

BEGIN;

-- 1. Create enums idempotently
DO $$ BEGIN
  CREATE TYPE "TripStatus" AS ENUM ('draft', 'generated', 'saved');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ActivityType" AS ENUM ('attraction', 'restaurant', 'hotel', 'transport', 'other');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "CostStatus" AS ENUM ('live', 'estimated', 'unavailable');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "CollaboratorRole" AS ENUM ('owner', 'collaborator', 'viewer');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Add guest-trip ownership hash & share revocation/expiry columns (nullable for backward compatibility)
ALTER TABLE "trips"
  ADD COLUMN IF NOT EXISTS "guestTokenHash" TEXT,
  ADD COLUMN IF NOT EXISTS "shareRevokedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "shareExpiresAt" TIMESTAMP(3);

-- 3. Archive unexpected/NULL legacy enum values before normalizing to defaults
CREATE TABLE IF NOT EXISTS "_legacy_enum_values_archive" (
  "table_name"       TEXT NOT NULL,
  "record_id"        TEXT NOT NULL,
  "column_name"      TEXT NOT NULL,
  "original_value"   TEXT,
  "normalized_value" TEXT NOT NULL,
  "archived_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("table_name", "record_id", "column_name")
);

ALTER TABLE "_legacy_enum_values_archive" ENABLE ROW LEVEL SECURITY;

INSERT INTO "_legacy_enum_values_archive" ("table_name", "record_id", "column_name", "original_value", "normalized_value")
SELECT 'trips', "id"::text, 'status', "status"::text, 'saved'
FROM "trips"
WHERE "status" IS NULL OR "status" NOT IN ('draft', 'generated', 'saved')
ON CONFLICT ("table_name", "record_id", "column_name") DO NOTHING;

INSERT INTO "_legacy_enum_values_archive" ("table_name", "record_id", "column_name", "original_value", "normalized_value")
SELECT 'activities', "id"::text, 'type', "type"::text, 'other'
FROM "activities"
WHERE "type" IS NULL OR "type" NOT IN ('attraction', 'restaurant', 'hotel', 'transport', 'other')
ON CONFLICT ("table_name", "record_id", "column_name") DO NOTHING;

INSERT INTO "_legacy_enum_values_archive" ("table_name", "record_id", "column_name", "original_value", "normalized_value")
SELECT 'activities', "id"::text, 'costStatus', "costStatus"::text, 'estimated'
FROM "activities"
WHERE "costStatus" IS NULL OR "costStatus" NOT IN ('live', 'estimated', 'unavailable')
ON CONFLICT ("table_name", "record_id", "column_name") DO NOTHING;

INSERT INTO "_legacy_enum_values_archive" ("table_name", "record_id", "column_name", "original_value", "normalized_value")
SELECT 'trip_collaborators', "id"::text, 'role', "role"::text, 'viewer'
FROM "trip_collaborators"
WHERE "role" IS NULL OR "role" NOT IN ('owner', 'collaborator', 'viewer')
ON CONFLICT ("table_name", "record_id", "column_name") DO NOTHING;

UPDATE "trips"
SET "status" = 'saved'
WHERE "status" IS NULL OR "status" NOT IN ('draft', 'generated', 'saved');

UPDATE "activities"
SET "type" = 'other'
WHERE "type" IS NULL OR "type" NOT IN ('attraction', 'restaurant', 'hotel', 'transport', 'other');

UPDATE "activities"
SET "costStatus" = 'estimated'
WHERE "costStatus" IS NULL OR "costStatus" NOT IN ('live', 'estimated', 'unavailable');

UPDATE "trip_collaborators"
SET "role" = 'viewer'
WHERE "role" IS NULL OR "role" NOT IN ('owner', 'collaborator', 'viewer');

-- 4. Cast enum columns and Float -> DECIMAL(12, 2) using explicit USING casts.
--    No silent zero/NULL coercion is performed on NaN, Infinity, -Infinity,
--    unexpected NULLs, or out-of-range values (>= 10^10); those will fail loudly
--    unless resolved via precheck.sql first.
ALTER TABLE "trips"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "TripStatus" USING ("status"::"TripStatus"),
  ALTER COLUMN "status" SET DEFAULT 'draft',
  ALTER COLUMN "budget" TYPE DECIMAL(12, 2) USING ROUND("budget"::numeric, 2);

ALTER TABLE "activities"
  ALTER COLUMN "type" DROP DEFAULT,
  ALTER COLUMN "type" TYPE "ActivityType" USING ("type"::"ActivityType"),
  ALTER COLUMN "type" SET DEFAULT 'attraction',
  ALTER COLUMN "costStatus" DROP DEFAULT,
  ALTER COLUMN "costStatus" TYPE "CostStatus" USING ("costStatus"::"CostStatus"),
  ALTER COLUMN "costStatus" SET DEFAULT 'estimated',
  ALTER COLUMN "cost" TYPE DECIMAL(12, 2) USING (
    CASE WHEN "cost" IS NULL THEN NULL ELSE ROUND("cost"::numeric, 2) END
  ),
  ALTER COLUMN "actualCost" TYPE DECIMAL(12, 2) USING (
    CASE WHEN "actualCost" IS NULL THEN NULL ELSE ROUND("actualCost"::numeric, 2) END
  );

ALTER TABLE "cost_breakdowns"
  ALTER COLUMN "transport" TYPE DECIMAL(12, 2) USING ROUND("transport"::numeric, 2),
  ALTER COLUMN "accommodation" TYPE DECIMAL(12, 2) USING ROUND("accommodation"::numeric, 2),
  ALTER COLUMN "localTravel" TYPE DECIMAL(12, 2) USING ROUND("localTravel"::numeric, 2),
  ALTER COLUMN "sightseeing" TYPE DECIMAL(12, 2) USING ROUND("sightseeing"::numeric, 2),
  ALTER COLUMN "food" TYPE DECIMAL(12, 2) USING ROUND("food"::numeric, 2),
  ALTER COLUMN "contingency" TYPE DECIMAL(12, 2) USING ROUND("contingency"::numeric, 2),
  ALTER COLUMN "total" TYPE DECIMAL(12, 2) USING ROUND("total"::numeric, 2);

ALTER TABLE "trip_collaborators"
  ALTER COLUMN "role" DROP DEFAULT,
  ALTER COLUMN "role" TYPE "CollaboratorRole" USING ("role"::"CollaboratorRole"),
  ALTER COLUMN "role" SET DEFAULT 'collaborator';

ALTER TABLE "trip_expenses"
  ALTER COLUMN "amount" TYPE DECIMAL(12, 2) USING ROUND("amount"::numeric, 2);

-- 5. Enforce composite trip ownership across Day -> Activity -> ActivityVote
DO $$ BEGIN
  ALTER TABLE "days"
    ADD CONSTRAINT "days_id_tripId_key" UNIQUE ("id", "tripId");
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "activities"
  ADD COLUMN IF NOT EXISTS "tripId" TEXT;

UPDATE "activities" a
SET "tripId" = d."tripId"
FROM "days" d
WHERE d."id" = a."dayId" AND a."tripId" IS NULL;

ALTER TABLE "activities"
  ALTER COLUMN "tripId" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "activities_tripId_idx" ON "activities"("tripId");

DO $$ BEGIN
  ALTER TABLE "activities"
    ADD CONSTRAINT "activities_id_tripId_key" UNIQUE ("id", "tripId");
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "activities" DROP CONSTRAINT IF EXISTS "activities_dayId_fkey";

DO $$ BEGIN
  ALTER TABLE "activities"
    ADD CONSTRAINT "activities_dayId_tripId_fkey"
    FOREIGN KEY ("dayId", "tripId") REFERENCES "days"("id", "tripId")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 6. Archive any orphaned or cross-trip votes before enforcing composite FK on ActivityVote
CREATE TABLE IF NOT EXISTS "_orphaned_activity_votes_backup" (LIKE "activity_votes" INCLUDING ALL);

ALTER TABLE "_orphaned_activity_votes_backup" ENABLE ROW LEVEL SECURITY;

INSERT INTO "_orphaned_activity_votes_backup"
SELECT av.*
FROM "activity_votes" av
WHERE NOT EXISTS (
  SELECT 1
  FROM "activities" a
  WHERE a."id" = av."activityId" AND a."tripId" = av."tripId"
)
ON CONFLICT DO NOTHING;

DELETE FROM "activity_votes" av
WHERE NOT EXISTS (
  SELECT 1
  FROM "activities" a
  WHERE a."id" = av."activityId" AND a."tripId" = av."tripId"
);

DROP INDEX IF EXISTS "activity_votes_activityId_idx";
CREATE INDEX IF NOT EXISTS "activity_votes_activityId_tripId_idx" ON "activity_votes"("activityId", "tripId");

ALTER TABLE "activity_votes"
  DROP CONSTRAINT IF EXISTS "activity_votes_activityId_fkey";

DO $$ BEGIN
  ALTER TABLE "activity_votes"
    ADD CONSTRAINT "activity_votes_activityId_tripId_fkey"
    FOREIGN KEY ("activityId", "tripId") REFERENCES "activities"("id", "tripId")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "trip_collaborators_email_idx" ON "trip_collaborators"("email");

COMMIT;

-- =============================================================================
-- ROLLBACK NOTE (manual, if reverting to pre-remediation schema)
--
-- Reversible steps:
--   1. Drop composite FKs/indexes/uniques and restore original single-column FKs & indexes:
--        ALTER TABLE "activity_votes" DROP CONSTRAINT IF EXISTS "activity_votes_activityId_tripId_fkey";
--        DROP INDEX IF EXISTS "activity_votes_activityId_tripId_idx";
--        CREATE INDEX IF NOT EXISTS "activity_votes_activityId_idx" ON "activity_votes"("activityId");
--        DO $$ BEGIN
--          ALTER TABLE "activity_votes" ADD CONSTRAINT "activity_votes_activityId_fkey"
--            FOREIGN KEY ("activityId") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
--        EXCEPTION WHEN duplicate_object THEN NULL;
--        END $$;
--        ALTER TABLE "activities" DROP CONSTRAINT IF EXISTS "activities_dayId_tripId_fkey";
--        DO $$ BEGIN
--          ALTER TABLE "activities" ADD CONSTRAINT "activities_dayId_fkey"
--            FOREIGN KEY ("dayId") REFERENCES "days"("id") ON DELETE CASCADE ON UPDATE CASCADE;
--        EXCEPTION WHEN duplicate_object THEN NULL;
--        END $$;
--        ALTER TABLE "activities" DROP CONSTRAINT IF EXISTS "activities_id_tripId_key";
--        DROP INDEX IF EXISTS "activities_tripId_idx";
--        ALTER TABLE "days" DROP CONSTRAINT IF EXISTS "days_id_tripId_key";
--        ALTER TABLE "activities" DROP COLUMN IF EXISTS "tripId";
--        DROP INDEX IF EXISTS "trip_collaborators_email_idx";
--   2. Restore archived orphaned votes (if desired; note activity_votes_activityId_fkey
--      above requires matching activities.id if restored after re-adding FK):
--        INSERT INTO "activity_votes" SELECT * FROM "_orphaned_activity_votes_backup" ON CONFLICT DO NOTHING;
--   3. Revert DECIMAL(12, 2) columns back to DOUBLE PRECISION:
--        ALTER TABLE "trip_expenses" ALTER COLUMN "amount" TYPE DOUBLE PRECISION USING "amount"::double precision;
--        ALTER TABLE "cost_breakdowns"
--          ALTER COLUMN "transport" TYPE DOUBLE PRECISION USING "transport"::double precision,
--          ALTER COLUMN "accommodation" TYPE DOUBLE PRECISION USING "accommodation"::double precision,
--          ALTER COLUMN "localTravel" TYPE DOUBLE PRECISION USING "localTravel"::double precision,
--          ALTER COLUMN "sightseeing" TYPE DOUBLE PRECISION USING "sightseeing"::double precision,
--          ALTER COLUMN "food" TYPE DOUBLE PRECISION USING "food"::double precision,
--          ALTER COLUMN "contingency" TYPE DOUBLE PRECISION USING "contingency"::double precision,
--          ALTER COLUMN "total" TYPE DOUBLE PRECISION USING "total"::double precision;
--        ALTER TABLE "activities"
--          ALTER COLUMN "cost" TYPE DOUBLE PRECISION USING "cost"::double precision,
--          ALTER COLUMN "actualCost" TYPE DOUBLE PRECISION USING "actualCost"::double precision;
--        ALTER TABLE "trips" ALTER COLUMN "budget" TYPE DOUBLE PRECISION USING "budget"::double precision;
--   4. Revert enum columns back to TEXT, then restore original legacy strings from "_legacy_enum_values_archive":
--        ALTER TABLE "trip_collaborators" ALTER COLUMN "role" DROP DEFAULT, ALTER COLUMN "role" TYPE TEXT USING "role"::text, ALTER COLUMN "role" SET DEFAULT 'collaborator';
--        ALTER TABLE "activities" ALTER COLUMN "type" DROP DEFAULT, ALTER COLUMN "type" TYPE TEXT USING "type"::text, ALTER COLUMN "type" SET DEFAULT 'attraction';
--        ALTER TABLE "activities" ALTER COLUMN "costStatus" DROP DEFAULT, ALTER COLUMN "costStatus" TYPE TEXT USING "costStatus"::text, ALTER COLUMN "costStatus" SET DEFAULT 'estimated';
--        ALTER TABLE "trips" ALTER COLUMN "status" DROP DEFAULT, ALTER COLUMN "status" TYPE TEXT USING "status"::text, ALTER COLUMN "status" SET DEFAULT 'draft';
--        DROP TYPE IF EXISTS "CollaboratorRole", "CostStatus", "ActivityType", "TripStatus";
--        -- Then restore from "_legacy_enum_values_archive" per table/column if needed.
--
-- Changes that CANNOT be perfectly reversed:
--   * Monetary precision beyond 2 decimal places: ROUND(..., 2) truncates sub-cent digits irreversibly.
--   * Guest/share metadata written after migration: dropping "guestTokenHash", "shareRevokedAt", or
--     "shareExpiresAt" permanently deletes guest-ownership hashes and revocation/expiry timestamps
--     (recommended: leave those nullable columns in place during an app-only rollback).
--   * Rows written after migration that relied on new constraints cannot automatically recreate
--     deleted/archived orphans if "_orphaned_activity_votes_backup" or "_legacy_enum_values_archive"
--     are dropped.
-- =============================================================================
