-- =============================================================================
-- Roamly Pre-Migration Read-Only Validation Script
-- Target migration: 20261201_security_remediation
--
-- READ-ONLY: Executes only SELECT queries. Makes zero modifications.
-- Run this against a database snapshot/branch BEFORE applying migration.sql.
-- Every row returned by Query 1, Query 3, Query 4, or Query 5 must be
-- explicitly reviewed and remediated before running migration.sql.
-- =============================================================================

-- 1. Monetary columns -> DECIMAL(12, 2) validation
--    Detects NULL (on non-null target columns), NaN, Infinity, -Infinity,
--    and values whose rounded numeric value exceeds DECIMAL(12, 2) bounds
--    (|ROUND(val::numeric, 2)| > 9999999999.99).
--    Uses CASE for guaranteed short-circuiting before ::numeric casts.
SELECT 'trips' AS table_name, "id" AS record_id, 'budget' AS column_name, "budget"::text AS raw_value,
  CASE
    WHEN "budget" IS NULL THEN 'UNEXPECTED_NULL'
    WHEN "budget" = 'NaN'::double precision THEN 'NAN'
    WHEN "budget" = 'Infinity'::double precision THEN 'POSITIVE_INFINITY'
    WHEN "budget" = '-Infinity'::double precision THEN 'NEGATIVE_INFINITY'
    WHEN ABS(ROUND("budget"::numeric, 2)) > 9999999999.99 THEN 'DECIMAL_12_2_OVERFLOW'
  END AS issue
FROM "trips"
WHERE CASE
  WHEN "budget" IS NULL THEN true
  WHEN "budget" IN ('NaN'::double precision, 'Infinity'::double precision, '-Infinity'::double precision) THEN true
  ELSE ABS(ROUND("budget"::numeric, 2)) > 9999999999.99
END

UNION ALL

SELECT 'activities', "id", 'cost', "cost"::text,
  CASE
    WHEN "cost" = 'NaN'::double precision THEN 'NAN'
    WHEN "cost" = 'Infinity'::double precision THEN 'POSITIVE_INFINITY'
    WHEN "cost" = '-Infinity'::double precision THEN 'NEGATIVE_INFINITY'
    WHEN ABS(ROUND("cost"::numeric, 2)) > 9999999999.99 THEN 'DECIMAL_12_2_OVERFLOW'
  END
FROM "activities"
WHERE CASE
  WHEN "cost" IS NULL THEN false
  WHEN "cost" IN ('NaN'::double precision, 'Infinity'::double precision, '-Infinity'::double precision) THEN true
  ELSE ABS(ROUND("cost"::numeric, 2)) > 9999999999.99
END

UNION ALL

SELECT 'activities', "id", 'actualCost', "actualCost"::text,
  CASE
    WHEN "actualCost" = 'NaN'::double precision THEN 'NAN'
    WHEN "actualCost" = 'Infinity'::double precision THEN 'POSITIVE_INFINITY'
    WHEN "actualCost" = '-Infinity'::double precision THEN 'NEGATIVE_INFINITY'
    WHEN ABS(ROUND("actualCost"::numeric, 2)) > 9999999999.99 THEN 'DECIMAL_12_2_OVERFLOW'
  END
FROM "activities"
WHERE CASE
  WHEN "actualCost" IS NULL THEN false
  WHEN "actualCost" IN ('NaN'::double precision, 'Infinity'::double precision, '-Infinity'::double precision) THEN true
  ELSE ABS(ROUND("actualCost"::numeric, 2)) > 9999999999.99
END

UNION ALL

SELECT 'cost_breakdowns', "id", col_name, col_val::text,
  CASE
    WHEN col_val IS NULL THEN 'UNEXPECTED_NULL'
    WHEN col_val = 'NaN'::double precision THEN 'NAN'
    WHEN col_val = 'Infinity'::double precision THEN 'POSITIVE_INFINITY'
    WHEN col_val = '-Infinity'::double precision THEN 'NEGATIVE_INFINITY'
    WHEN ABS(ROUND(col_val::numeric, 2)) > 9999999999.99 THEN 'DECIMAL_12_2_OVERFLOW'
  END
FROM "cost_breakdowns",
LATERAL (
  VALUES
    ('transport', "transport"),
    ('accommodation', "accommodation"),
    ('localTravel', "localTravel"),
    ('sightseeing', "sightseeing"),
    ('food', "food"),
    ('contingency', "contingency"),
    ('total', "total")
) AS v(col_name, col_val)
WHERE CASE
  WHEN col_val IS NULL THEN true
  WHEN col_val IN ('NaN'::double precision, 'Infinity'::double precision, '-Infinity'::double precision) THEN true
  ELSE ABS(ROUND(col_val::numeric, 2)) > 9999999999.99
END

UNION ALL

SELECT 'trip_expenses', "id", 'amount', "amount"::text,
  CASE
    WHEN "amount" IS NULL THEN 'UNEXPECTED_NULL'
    WHEN "amount" = 'NaN'::double precision THEN 'NAN'
    WHEN "amount" = 'Infinity'::double precision THEN 'POSITIVE_INFINITY'
    WHEN "amount" = '-Infinity'::double precision THEN 'NEGATIVE_INFINITY'
    WHEN ABS(ROUND("amount"::numeric, 2)) > 9999999999.99 THEN 'DECIMAL_12_2_OVERFLOW'
  END
FROM "trip_expenses"
WHERE CASE
  WHEN "amount" IS NULL THEN true
  WHEN "amount" IN ('NaN'::double precision, 'Infinity'::double precision, '-Infinity'::double precision) THEN true
  ELSE ABS(ROUND("amount"::numeric, 2)) > 9999999999.99
END;

-- 2. Precision-loss check (informative): every monetary column with >2 decimal
--    places that will be rounded by ROUND(val::numeric, 2).
SELECT 'trips' AS table_name, "id" AS record_id, 'budget' AS column_name,
       "budget"::text AS raw_value, ROUND("budget"::numeric, 2)::text AS rounded_value
FROM "trips"
WHERE CASE
  WHEN "budget" IS NULL THEN false
  WHEN "budget" IN ('NaN'::double precision, 'Infinity'::double precision, '-Infinity'::double precision) THEN false
  ELSE ABS(ROUND("budget"::numeric, 2)) <= 9999999999.99
   AND "budget"::numeric <> ROUND("budget"::numeric, 2)
END

UNION ALL

SELECT 'activities', "id", 'cost', "cost"::text, ROUND("cost"::numeric, 2)::text
FROM "activities"
WHERE CASE
  WHEN "cost" IS NULL THEN false
  WHEN "cost" IN ('NaN'::double precision, 'Infinity'::double precision, '-Infinity'::double precision) THEN false
  ELSE ABS(ROUND("cost"::numeric, 2)) <= 9999999999.99
   AND "cost"::numeric <> ROUND("cost"::numeric, 2)
END

UNION ALL

SELECT 'activities', "id", 'actualCost', "actualCost"::text, ROUND("actualCost"::numeric, 2)::text
FROM "activities"
WHERE CASE
  WHEN "actualCost" IS NULL THEN false
  WHEN "actualCost" IN ('NaN'::double precision, 'Infinity'::double precision, '-Infinity'::double precision) THEN false
  ELSE ABS(ROUND("actualCost"::numeric, 2)) <= 9999999999.99
   AND "actualCost"::numeric <> ROUND("actualCost"::numeric, 2)
END

UNION ALL

SELECT 'cost_breakdowns', "id", col_name, col_val::text, ROUND(col_val::numeric, 2)::text
FROM "cost_breakdowns",
LATERAL (
  VALUES
    ('transport', "transport"),
    ('accommodation', "accommodation"),
    ('localTravel', "localTravel"),
    ('sightseeing', "sightseeing"),
    ('food', "food"),
    ('contingency', "contingency"),
    ('total', "total")
) AS v(col_name, col_val)
WHERE CASE
  WHEN col_val IS NULL THEN false
  WHEN col_val IN ('NaN'::double precision, 'Infinity'::double precision, '-Infinity'::double precision) THEN false
  ELSE ABS(ROUND(col_val::numeric, 2)) <= 9999999999.99
   AND col_val::numeric <> ROUND(col_val::numeric, 2)
END

UNION ALL

SELECT 'trip_expenses', "id", 'amount', "amount"::text, ROUND("amount"::numeric, 2)::text
FROM "trip_expenses"
WHERE CASE
  WHEN "amount" IS NULL THEN false
  WHEN "amount" IN ('NaN'::double precision, 'Infinity'::double precision, '-Infinity'::double precision) THEN false
  ELSE ABS(ROUND("amount"::numeric, 2)) <= 9999999999.99
   AND "amount"::numeric <> ROUND("amount"::numeric, 2)
END;

-- 3. Unexpected legacy enum values that will be archived and normalized
SELECT 'trips' AS table_name, "id" AS record_id, 'status' AS column_name, COALESCE("status", '<NULL>') AS raw_value
FROM "trips"
WHERE "status" IS NULL OR "status" NOT IN ('draft', 'generated', 'saved')

UNION ALL

SELECT 'activities', "id", 'type', COALESCE("type", '<NULL>')
FROM "activities"
WHERE "type" IS NULL OR "type" NOT IN ('attraction', 'restaurant', 'hotel', 'transport', 'other')

UNION ALL

SELECT 'activities', "id", 'costStatus', COALESCE("costStatus", '<NULL>')
FROM "activities"
WHERE "costStatus" IS NULL OR "costStatus" NOT IN ('live', 'estimated', 'unavailable')

UNION ALL

SELECT 'trip_collaborators', "id", 'role', COALESCE("role", '<NULL>')
FROM "trip_collaborators"
WHERE "role" IS NULL OR "role" NOT IN ('owner', 'collaborator', 'viewer');

-- 4. Activity -> Day integrity checks
--    Checks:
--      a) Activities with NULL dayId
--      b) Activities referencing a nonexistent day
--      c) Activities whose existing tripId (if already present) conflicts with days.tripId
SELECT 'activities' AS table_name, a."id" AS record_id, a."dayId" AS day_id,
       (to_jsonb(a)->>'tripId') AS activity_trip_id, d."tripId" AS day_trip_id,
       CASE
         WHEN a."dayId" IS NULL THEN 'NULL_DAY_ID'
         WHEN d."id" IS NULL THEN 'NONEXISTENT_DAY'
         WHEN (to_jsonb(a)->>'tripId') IS NOT NULL
          AND (to_jsonb(a)->>'tripId') IS DISTINCT FROM d."tripId" THEN 'TRIP_ID_MISMATCH_WITH_DAY'
       END AS issue
FROM "activities" a
LEFT JOIN "days" d ON d."id" = a."dayId"
WHERE a."dayId" IS NULL
   OR d."id" IS NULL
   OR (
     (to_jsonb(a)->>'tripId') IS NOT NULL
     AND (to_jsonb(a)->>'tripId') IS DISTINCT FROM d."tripId"
   );

-- 5. Orphaned or cross-trip ActivityVote rows that violate composite FK (activityId, tripId)
SELECT av."id" AS vote_id, av."tripId" AS vote_trip_id, av."activityId" AS activity_id, d."tripId" AS actual_activity_trip_id
FROM "activity_votes" av
LEFT JOIN "activities" a ON a."id" = av."activityId"
LEFT JOIN "days" d ON d."id" = a."dayId"
WHERE a."id" IS NULL OR d."tripId" IS DISTINCT FROM av."tripId";
