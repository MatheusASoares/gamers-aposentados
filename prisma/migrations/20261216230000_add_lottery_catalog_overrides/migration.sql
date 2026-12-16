BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE "lottery_catalog_overrides" (
    "game_id" TEXT NOT NULL,
    "patch_version" TEXT,
    "season_label" TEXT,
    "updated_at_label" TEXT,
    "system_model" TEXT,
    "catalog_json" JSONB,
    "change_summary" TEXT,
    "grounding_sources" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "cooldown_until" TIMESTAMP(3),
    "retry_after" TIMESTAMP(3),
    "revision" INTEGER NOT NULL DEFAULT 0,
    "budget_day" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "lottery_catalog_overrides_pkey" PRIMARY KEY ("game_id")
);

ALTER TABLE "lottery_catalog_overrides"
    ADD CONSTRAINT "lottery_catalog_overrides_verified_by_id_fkey"
    FOREIGN KEY ("verified_by_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
