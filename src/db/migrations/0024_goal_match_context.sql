ALTER TABLE "goals"
  ADD COLUMN IF NOT EXISTS "matchday" smallint,
  ADD COLUMN IF NOT EXISTS "match_date" date,
  ADD COLUMN IF NOT EXISTS "team_venue" text;

ALTER TABLE "goals"
  DROP CONSTRAINT IF EXISTS "goals_matchday_check",
  ADD CONSTRAINT "goals_matchday_check" CHECK ("matchday" IS NULL OR "matchday" > 0);

ALTER TABLE "goals"
  DROP CONSTRAINT IF EXISTS "goals_team_venue_check",
  ADD CONSTRAINT "goals_team_venue_check" CHECK ("team_venue" IS NULL OR "team_venue" IN ('home', 'away'));

CREATE INDEX IF NOT EXISTS "idx_goals_match_context"
  ON "goals" ("team_id", "match_date", "matchday", "opponent_team_id");
