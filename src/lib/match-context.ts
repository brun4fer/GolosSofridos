export type TeamVenue = "home" | "away";

export type MatchContext = {
  teamName?: string | null;
  opponentName?: string | null;
  matchday?: number | null;
  matchDate?: string | null;
  teamVenue?: TeamVenue | null;
};

export function formatMatchDate(value?: string | null) {
  if (!value) return "";
  const [year, month, day] = value.slice(0, 10).split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

export function getFixtureLabel(context: MatchContext) {
  const team = context.teamName || "Equipa";
  const opponent = context.opponentName || "Adversário";
  return context.teamVenue === "away" ? `${opponent} vs ${team}` : `${team} vs ${opponent}`;
}

export function getGoalHeading(goalNumber?: number | null) {
  return goalNumber ? `Golo n.º ${goalNumber}` : "Golo";
}

export function getGoalContextLine(context: MatchContext & { minute?: number | null }) {
  const parts: string[] = [];
  if (context.matchday) parts.push(`Jornada ${context.matchday}`);
  if (context.matchDate) parts.push(formatMatchDate(context.matchDate));
  if (context.teamName || context.opponentName) parts.push(getFixtureLabel(context));
  if (context.minute !== null && context.minute !== undefined) parts.push(`${context.minute}'`);
  return parts.join(" · ");
}
