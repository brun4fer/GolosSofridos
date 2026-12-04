"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GoalWizard } from "./goal-wizard";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowDownUp, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type Team = { id: number; name: string; championshipId?: number | null };
type Season = { id: number; name: string };
type Championship = { id: number; name: string; seasonId: number };
type GoalEvent = {
  id: number;
  minute: number;
  scorerId: number;
  scorerName?: string | null;
  opponentName?: string | null;
  matchDate?: string | null;
  matchday?: number | null;
  teamVenue?: "home" | "away" | null;
  goalCoordinates?: { x: number; y: number } | null;
};

const PAGE_SIZE = 5;

const fetcher = async <T,>(url: string): Promise<T> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
};

export function GoalsPageClient() {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [seasonId, setSeasonId] = useState(() => searchParams.get("season") ?? "");
  const [championshipId, setChampionshipId] = useState(() => searchParams.get("competition") ?? "");
  const [teamId, setTeamId] = useState<number | undefined>(() => Number(searchParams.get("team")) || undefined);
  const [currentPage, setCurrentPage] = useState(() => Math.max(0, Number(searchParams.get("historyPage")) || 0));
  const [historySort, setHistorySort] = useState<"newest" | "oldest">(
    () => (searchParams.get("historySort") === "oldest" ? "oldest" : "newest")
  );
  const [pendingDeleteGoalId, setPendingDeleteGoalId] = useState<number | null>(null);
  const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);

  const lookupsQuery = useQuery({
    queryKey: ["lookups"],
    queryFn: () => fetcher<{ teams: Team[]; seasons: Season[]; championships: Championship[] }>(`/api/lookups`)
  });

  const seasons = lookupsQuery.data?.seasons ?? [];
  const championships = lookupsQuery.data?.championships ?? [];
  const teams = lookupsQuery.data?.teams ?? [];

  const filteredChampionships = useMemo(
    () => championships.filter((c) => (!seasonId ? true : c.seasonId === Number(seasonId))),
    [championships, seasonId]
  );
  const filteredTeams = useMemo(
    () => teams.filter((t) => (!championshipId ? true : t.championshipId === Number(championshipId))),
    [teams, championshipId]
  );

  useEffect(() => {
    if (filteredTeams.length > 0 && (!teamId || !filteredTeams.some((team) => team.id === teamId))) {
      setTeamId(filteredTeams[0].id);
    }
  }, [filteredTeams, teamId]);

  const goalsQuery = useQuery({
    queryKey: ["goals-page-history", teamId],
    enabled: Boolean(teamId),
    queryFn: () => fetcher<GoalEvent[]>(`/api/goals?teamId=${teamId}`)
  });

  const goals = useMemo(() => goalsQuery.data ?? [], [goalsQuery.data]);
  const sortedGoals = useMemo(
    () =>
      [...goals].sort((a, b) => {
        const aTime = a.matchDate ? Date.parse(a.matchDate) : 0;
        const bTime = b.matchDate ? Date.parse(b.matchDate) : 0;
        const comparison = aTime - bTime || a.id - b.id;
        return historySort === "newest" ? -comparison : comparison;
      }),
    [goals, historySort]
  );
  const totalPages = Math.ceil(sortedGoals.length / PAGE_SIZE);
  const paginatedGoals = sortedGoals.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const returnTo = useMemo(() => {
    const params = new URLSearchParams();
    if (seasonId) params.set("season", seasonId);
    if (championshipId) params.set("competition", championshipId);
    if (teamId) params.set("team", String(teamId));
    if (currentPage) params.set("historyPage", String(currentPage));
    if (historySort !== "newest") params.set("historySort", historySort);
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  }, [championshipId, currentPage, historySort, pathname, seasonId, teamId]);

  useEffect(() => {
    const current = searchParams.toString();
    const query = returnTo.includes("?") ? returnTo.slice(returnTo.indexOf("?") + 1) : "";
    if (current !== query) router.replace(returnTo, { scroll: false });
  }, [returnTo, router, searchParams]);

  const deleteGoalMutation = useMutation({
    mutationFn: async (goalId: number) => {
      const res = await fetch(`/api/goals/${goalId}`, { method: "DELETE" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Erro ao eliminar o golo.");
      return json;
    },
    onSuccess: () => {
      setDeleteFeedback("Golo eliminado com sucesso.");
      setPendingDeleteGoalId(null);
      queryClient.invalidateQueries({ queryKey: ["goals-page-history", teamId] });
    },
    onError: (error: any) => {
      setDeleteFeedback(error?.message ?? "Erro ao eliminar o golo.");
    }
  });

  useEffect(() => {
    if (currentPage >= totalPages && totalPages > 0) setCurrentPage(totalPages - 1);
  }, [currentPage, totalPages]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Registar Golo Sofrido</h1>
        <p className="text-sm text-muted-foreground">Fluxo guiado com jogadores envolvidos, zona da baliza e desenho tático em SVG.</p>
      </div>

      <GoalWizard />

      <Card>
        <CardHeader
          title="Histórico de Golos Sofridos"
          description="5 registos por página"
          action={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="border border-border/60"
              onClick={() => {
                setHistorySort((value) => (value === "newest" ? "oldest" : "newest"));
                setCurrentPage(0);
              }}
            >
              <ArrowDownUp className="mr-1 h-4 w-4" />
              {historySort === "newest" ? "Mais recentes" : "Mais antigos"}
            </Button>
          }
        />
        <CardContent className="space-y-3">
          {deleteFeedback && (
            <div className="rounded-md border border-border/60 bg-card/60 px-3 py-2 text-xs text-muted-foreground">
              {deleteFeedback}
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-3">
            <Select
              value={seasonId}
              onChange={(e) => {
                setSeasonId(e.target.value);
                setChampionshipId("");
                setTeamId(undefined);
                setCurrentPage(0);
              }}
            >
              <option value="">Selecionar época</option>
              {seasons.map((season) => (
                <option key={season.id} value={season.id} className="text-black">
                  {season.name}
                </option>
              ))}
            </Select>

            <Select
              value={championshipId}
              onChange={(e) => {
                setChampionshipId(e.target.value);
                setTeamId(undefined);
                setCurrentPage(0);
              }}
              disabled={!seasonId}
            >
              <option value="">Selecionar campeonato</option>
              {filteredChampionships.map((championship) => (
                <option key={championship.id} value={championship.id} className="text-black">
                  {championship.name}
                </option>
              ))}
            </Select>

            <Select
              value={teamId?.toString() ?? ""}
              onChange={(e) => {
                setTeamId(Number(e.target.value) || undefined);
                setCurrentPage(0);
              }}
              disabled={!championshipId}
            >
              <option value="">Selecionar equipa</option>
              {filteredTeams.map((team) => (
                <option key={team.id} value={team.id} className="text-black">
                  {team.name}
                </option>
              ))}
            </Select>
          </div>

          {!teamId && <div className="text-sm text-muted-foreground">Seleciona uma equipa para ver o histórico.</div>}

          {teamId && (goals.length > 0 ? (
            paginatedGoals.map((goal) => (
              <div key={goal.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-card px-3 py-2 text-sm">
                <div className="flex items-center gap-3">
                  <span className="text-muted-foreground">
                    {goal.minute}
                    &apos;
                  </span>
                  <span className="font-medium text-white">{goal.scorerName ?? `#${goal.scorerId}`}</span>
                  <Badge className="bg-emerald-500/10 text-emerald-100">Jogador referência</Badge>
                  <Badge className="bg-slate-700/60 text-slate-50">vs {goal.opponentName ?? "Adversário indefinido"}</Badge>
                  {goal.goalCoordinates && (
                    <Badge className="bg-emerald-500/10 text-emerald-100">
                      ({goal.goalCoordinates.x.toFixed(2)}, {goal.goalCoordinates.y.toFixed(2)})
                    </Badge>
                  )}
                </div>
                <Button variant="ghost" size="sm">
                  <Link href={`/stats/goal/${goal.id}?returnTo=${encodeURIComponent(returnTo)}`}>Ver</Link>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="border border-rose-400/40 text-rose-200 hover:bg-rose-500/15"
                  onClick={() => {
                    setDeleteFeedback(null);
                    setPendingDeleteGoalId(goal.id);
                  }}
                >
                  <Trash2 className="mr-1 h-4 w-4" /> Eliminar
                </Button>
              </div>
            ))
          ) : (
            <div className="text-sm text-muted-foreground">Ainda sem golos sofridos para este contexto.</div>
          ))}

          {teamId && totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
              <span>
                Página {currentPage + 1} de {totalPages}
              </span>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 0))} disabled={currentPage === 0}>
                  Anterior
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, Math.max(totalPages - 1, 0)))}
                  disabled={currentPage >= totalPages - 1}
                >
                  Seguinte
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      <ConfirmDialog
        open={pendingDeleteGoalId !== null}
        title="Eliminar Golo Sofrido"
        description="Tem a certeza de que pretende eliminar este golo sofrido?"
        cancelLabel="Cancelar"
        confirmLabel="Confirmar eliminação"
        loading={deleteGoalMutation.isPending}
        onCancel={() => {
          if (deleteGoalMutation.isPending) return;
          setPendingDeleteGoalId(null);
        }}
        onConfirm={() => {
          if (!pendingDeleteGoalId || deleteGoalMutation.isPending) return;
          deleteGoalMutation.mutate(pendingDeleteGoalId);
        }}
      />
    </div>
  );
}
