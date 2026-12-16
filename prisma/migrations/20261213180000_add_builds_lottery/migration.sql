-- CreateEnum
CREATE TYPE "SavedBuildStatus" AS ENUM ('THEORYCRAFTING', 'PLAYING', 'COMPLETED', 'DROPPED');

-- CreateEnum
CREATE TYPE "BuildChallengeStatus" AS ENUM ('PENDING', 'ACCEPTED', 'COMPLETED', 'DECLINED');

-- CreateTable
CREATE TABLE "saved_builds" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "game_id" TEXT NOT NULL,
    "patch_version" TEXT NOT NULL,
    "season_label" TEXT NOT NULL,
    "system_model" TEXT NOT NULL,
    "roll_snapshot" JSONB NOT NULL,
    "is_chaos_mode" BOOLEAN NOT NULL DEFAULT false,
    "character_name" TEXT NOT NULL,
    "custom_title" TEXT NOT NULL,
    "notes" TEXT,
    "external_url" TEXT,
    "status" "SavedBuildStatus" NOT NULL DEFAULT 'THEORYCRAFTING',
    "share_code" TEXT NOT NULL,
    "source_challenge_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saved_builds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "build_challenges" (
    "id" TEXT NOT NULL,
    "challenger_id" TEXT NOT NULL,
    "recipient_id" TEXT NOT NULL,
    "guild_id" TEXT,
    "game_id" TEXT NOT NULL,
    "patch_version" TEXT NOT NULL,
    "season_label" TEXT NOT NULL,
    "system_model" TEXT NOT NULL,
    "roll_snapshot" JSONB NOT NULL,
    "is_chaos_mode" BOOLEAN NOT NULL DEFAULT false,
    "character_name" TEXT NOT NULL,
    "challenger_note" TEXT,
    "status" "BuildChallengeStatus" NOT NULL DEFAULT 'PENDING',
    "share_code" TEXT NOT NULL,
    "accepted_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "proof_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "build_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "saved_builds_share_code_key" ON "saved_builds"("share_code");

-- CreateIndex
CREATE INDEX "saved_builds_user_id_status_idx" ON "saved_builds"("user_id", "status");

-- CreateIndex
CREATE INDEX "saved_builds_user_id_game_id_idx" ON "saved_builds"("user_id", "game_id");

-- CreateIndex
CREATE INDEX "saved_builds_created_at_idx" ON "saved_builds"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "build_challenges_share_code_key" ON "build_challenges"("share_code");

-- CreateIndex
CREATE INDEX "build_challenges_recipient_id_status_idx" ON "build_challenges"("recipient_id", "status");

-- CreateIndex
CREATE INDEX "build_challenges_challenger_id_status_idx" ON "build_challenges"("challenger_id", "status");

-- CreateIndex
CREATE INDEX "build_challenges_guild_id_created_at_idx" ON "build_challenges"("guild_id", "created_at");

-- AddForeignKey
ALTER TABLE "saved_builds" ADD CONSTRAINT "saved_builds_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_builds" ADD CONSTRAINT "saved_builds_source_challenge_id_fkey" FOREIGN KEY ("source_challenge_id") REFERENCES "build_challenges"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "build_challenges" ADD CONSTRAINT "build_challenges_challenger_id_fkey" FOREIGN KEY ("challenger_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "build_challenges" ADD CONSTRAINT "build_challenges_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "build_challenges" ADD CONSTRAINT "build_challenges_guild_id_fkey" FOREIGN KEY ("guild_id") REFERENCES "guilds"("id") ON DELETE SET NULL ON UPDATE CASCADE;
