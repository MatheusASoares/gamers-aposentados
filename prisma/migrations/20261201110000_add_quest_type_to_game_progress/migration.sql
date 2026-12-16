-- AlterTable: categoria da jornada por usuário (fallback para games.quest_type quando NULL)
ALTER TABLE "game_progress" ADD COLUMN "quest_type" "QuestType";

-- Backfill dos progressos históricos com a categoria atual do jogo
UPDATE "game_progress" gp
SET "quest_type" = g."quest_type"
FROM "games" g
WHERE gp."game_id" = g."id" AND gp."quest_type" IS NULL;

-- CreateIndex
CREATE INDEX "game_progress_user_id_status_quest_type_idx" ON "game_progress"("user_id", "status", "quest_type");

-- Rollback manual (se necessário):
-- DROP INDEX "game_progress_user_id_status_quest_type_idx";
-- ALTER TABLE "game_progress" DROP COLUMN "quest_type";
