"use client";

import Image from "next/image";
import { PlayerPhoto } from "@/components/player-photo";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { RankingModal, type RankingModalItem } from "@/components/ui/ranking-modal";
import { Select } from "@/components/ui/select";
import { SimplePie } from "@/components/ui/charts";
import { cn } from "@/lib/utils";

type TeamOption = {
  id: number;
  name: string;
  championshipId?: number | null;
  emblemPath?: string | null;
  coach?: string | null;
  stadium?: string | null;
  pitchDimensions?: string | null;
};

type ChampionshipOption = {
  id: number;
  name: string;
};

type MomentOption = {
  id: number;
  name: string;
};

type BpdCategory = "corners" | "free_kicks" | "direct_free_kicks" | "throw_ins";

const BPD_FILTER_OPTIONS: Array<{ value: BpdCategory; label: string }> = [
  { value: "corners", label: "Cantos" },
  { value: "free_kicks", label: "Livres" },
  { value: "direct_free_kicks", label: "Livres Diretos" },
  { value: "throw_ins", label: "Lançamentos Laterais" }
];

type PlayerRow = {
  id: number;
  name: string;
  photoPath?: string | null;
  goals?: number;
  assists?: number;
  involvement?: number;
  references?: number;
};

type MapPoint = {
  x?: number | null;
  y?: number | null;
  sector?: string | null;
  scorerName?: string | null;
  minute?: number | null;
};

type SubMomentActionBreakdown = {
  subMomentId: number;
  subMoment: string;
  totalGoals: number;
  actions: Array<{ action: string; goals: number; percent: number }>;
};

type LossSpaceBreakdown = {
  subMomentId: number;
  subMoment: string;
  totalGoals: number;
  zones: Array<{ zoneId: number; goals: number; percent: number }>;
};

type RadiographyResponse = {
  distribution: { category: string; goals: number }[];
  assistZones: MapPoint[];
  shotZones: MapPoint[];
  finishZones: MapPoint[];
  topScorers: PlayerRow[];
  topAssists: PlayerRow[];
  topParticipation: PlayerRow[];
  referencePlayers: PlayerRow[];
  goalkeeperOutlets: Array<{ outlet: string; goals: number }>;
  cornerProfiles: Array<{ profile: string; goals: number }>;
  freekickProfiles: Array<{ profile: string; goals: number }>;
  throwInProfiles: Array<{ profile: string; goals: number }>;
  subMomentActionBreakdown: SubMomentActionBreakdown[];
  lossSpaces: LossSpaceBreakdown[];
  momentGoals: number;
  teamGoals: number;
  team: TeamOption | null;
  filteredGoals: Array<{
    id: number; minute: number; opponentName: string | null; involvedPlayerName: string | null;
    momentName: string | null; subMomentName: string | null; hasVideo: boolean;
    videoPlaybackUrl: string | null; attackDirection: "left_to_right" | "right_to_left";
  }>;
};

const defaultImage = "/images/default.png";
const resolveImageSrc = (value?: string | null) => {
  const src = value?.trim();
  if (!src) return defaultImage;
  if (src.startsWith("/")) return src;
  try {
    const parsed = new URL(src);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return src;
  } catch {
    return defaultImage;
  }
  return defaultImage;
};

const LABEL_OVERRIDES: Record<string, string> = {
  organizacao: "Organização",
  curto_para_longo: "Curto para longo",
  bola_longa: "Bola longa",
  area: "Área",
  aberto: "Aberto",
  fechado: "Fechado",
  combinado: "Combinado",
  cruzamento: "Cruzamento",
  "canto aberto": "Canto Aberto",
  "canto fechado": "Canto Fechado"
};

const formatTechnicalLabel = (value?: string | null) => {
  const raw = value?.toString().trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower === "indefinido") return "";
  if (LABEL_OVERRIDES[lower]) return LABEL_OVERRIDES[lower];
  const words = raw.replace(/_/g, " ").split(" ");
  return words.map((word) => (word ? `${word[0].toUpperCase()}${word.slice(1).toLowerCase()}` : "")).join(" ").trim();
};

const cleanDataset = <T extends Record<string, any>>(data: T[], labelKey: keyof T, valueKey: keyof T): T[] => {
  return data
    .map((entry) => {
      const rawLabel = entry[labelKey];
      const formattedLabel = formatTechnicalLabel(rawLabel);
      const value = Number(entry[valueKey]);
      if (!formattedLabel || !Number.isFinite(value) || value <= 0) return null;
      return { ...entry, [labelKey]: formattedLabel };
    })
    .filter((entry): entry is T => entry !== null);
};

const EMPTY_GRAPH_MESSAGE = "Não há golos desta maneira";
const MAP_CARD_CONTENT_CLASS = "min-h-[300px] w-full px-0 py-0";
const MAP_WRAPPER_CLASS =
  "relative overflow-hidden rounded-2xl border border-border/70 bg-[#0c1322] p-4 shadow-[0_20px_80px_rgba(0,0,0,0.35)]";
const MAP_SVG_CLASS = "w-full aspect-[3/2]";
const ACTION_BAR_COLOR = "rgba(34,211,238,0.72)";
const ZERO_ACTION_BAR_BG_CLASS = "bg-muted/20";

type TransitionZoneVariant = "own" | "opponent";
type TacticalZone = { id: number; x: number; y: number; width: number; height: number };

const OWN_HALF_LOSS_ZONES: TacticalZone[] = [
  { id: 1, x: 8, y: 10, width: 26, height: 12 },
  { id: 2, x: 34, y: 10, width: 26, height: 12 },
  { id: 3, x: 8, y: 22, width: 26, height: 7 },
  { id: 4, x: 34, y: 22, width: 26, height: 7 },
  { id: 5, x: 8, y: 29, width: 26, height: 22 },
  { id: 6, x: 34, y: 29, width: 26, height: 22 },
  { id: 7, x: 8, y: 51, width: 26, height: 7 },
  { id: 8, x: 34, y: 51, width: 26, height: 7 },
  { id: 9, x: 8, y: 58, width: 26, height: 12 },
  { id: 10, x: 34, y: 58, width: 26, height: 12 }
];

const OPPONENT_HALF_LOSS_ZONES: TacticalZone[] = [
  { id: 1, x: 60, y: 10, width: 26, height: 12 },
  { id: 2, x: 86, y: 10, width: 26, height: 12 },
  { id: 3, x: 60, y: 22, width: 26, height: 7 },
  { id: 4, x: 86, y: 22, width: 26, height: 7 },
  { id: 5, x: 60, y: 29, width: 26, height: 16 },
  { id: 6, x: 86, y: 29, width: 26, height: 16 },
  { id: 7, x: 60, y: 45, width: 26, height: 13 },
  { id: 8, x: 86, y: 45, width: 26, height: 13 },
  { id: 9, x: 60, y: 58, width: 26, height: 12 },
  { id: 10, x: 86, y: 58, width: 26, height: 12 }
];

const normalizeToken = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const normalizeActionLabelToken = (value: string) => normalizeToken(value).replace(/[_-]+/g, " ").replace(/\s+/g, " ");

const HIDDEN_ACTION_CHART_LABELS = new Set([
  "marcador",
  "marcador do canto",
  "marcador do lancamento",
  "marcador do penalti",
  "marcador da falta",
  "falta sobre",
  "momento anterior"
]);

const shouldHideActionFromChart = (actionName: string) =>
  HIDDEN_ACTION_CHART_LABELS.has(normalizeActionLabelToken(actionName));

const isTransitionDefensiveMoment = (momentName?: string) =>
  normalizeToken(momentName ?? "").includes("transicao defensiva");

const getLossVariant = (subMomentName: string): TransitionZoneVariant | null => {
  const normalized = normalizeToken(subMomentName);
  if (normalized.includes("meio campo proprio")) return "own";
  if (normalized.includes("meio campo adversario")) return "opponent";
  return null;
};

const getLossZones = (variant: TransitionZoneVariant) =>
  variant === "own" ? OWN_HALF_LOSS_ZONES : OPPONENT_HALF_LOSS_ZONES;

const formatPercent = (value: number) => {
  if (!Number.isFinite(value)) return "0%";
  if (Math.abs(value - Math.round(value)) < 0.05) return `${Math.round(value)}%`;
  return `${value.toFixed(1)}%`;
};

function EmptyGraphState() {
  return (
    <div className="flex min-h-[220px] w-full items-center justify-center text-sm text-muted-foreground">
      {EMPTY_GRAPH_MESSAGE}
    </div>
  );
}

function TopPlayersCard({
  title,
  rows,
  valueKey,
  valueLabel,
  onClick
}: {
  title: string;
  rows: PlayerRow[];
  valueKey: "goals" | "assists" | "involvement";
  valueLabel: string;
  onClick?: () => void;
}) {
  return (
    <Card
      className={cn(
        "h-full bg-[#0c1220]/70",
        onClick && "cursor-pointer transition hover:border-emerald-400/50 hover:bg-[#0c1220]/90"
      )}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <CardHeader title={title} />
      <CardContent className="space-y-3">
        {rows.length === 0 ? (
          <div className="text-sm text-muted-foreground">Sem dados suficientes.</div>
        ) : (
          <div className="space-y-2">
            {rows.slice(0, 3).map((row, idx) => (
              <div
                key={`${row.id}-${idx}`}
                className="flex items-start justify-between gap-3 rounded-lg border border-border/50 bg-white/5 px-3 py-2"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="w-6 shrink-0 text-center text-xs text-muted-foreground">{idx + 1}º</span>
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-slate-800">
                    <PlayerPhoto src={row.photoPath} name={row.name} className="h-full w-full" />
                  </div>
                  <span className="line-clamp-2 min-w-0 text-sm font-medium leading-snug text-white break-words whitespace-normal">
                    {row.name}
                  </span>
                </div>
                <div className="min-w-[56px] shrink-0 pl-2 text-right text-sm font-semibold text-emerald-200">
                  <span>{row[valueKey] ?? 0}</span>
                  <span className="ml-1 text-[11px] font-normal text-muted-foreground">{valueLabel}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TopMetricCard({
  title,
  value,
  subtitle,
  photoPath,
  playerName,
  onClick
}: {
  title: string;
  value: string;
  subtitle: string;
  photoPath?: string | null;
  playerName?: string;
  onClick?: () => void;
}) {
  return (
    <Card
      className={cn(
        "bg-[#0c1420]/70 border border-border/60",
        onClick && "cursor-pointer transition hover:border-emerald-400/50 hover:bg-[#0c1420]/90"
      )}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <CardHeader title={title} />
      <CardContent className="space-y-1">
        {playerName && <PlayerPhoto src={photoPath} name={playerName} className="mb-2 h-10 w-10" />}
        <div className="text-xl font-semibold text-white">{value}</div>
        <div className="text-xs text-muted-foreground">{subtitle}</div>
      </CardContent>
    </Card>
  );
}

function ReferencePlayersCard({ rows }: { rows: PlayerRow[] }) {
  if (rows.length === 0) return null;

  return (
    <Card className="bg-[#0c1420]/70 border border-border/60">
      <CardHeader title="Jogadores Referência" />
      <CardContent className="space-y-3">
        <div className="space-y-2">
          {rows.slice(0, 3).map((row, idx) => (
            <div
              key={`${row.id}-${idx}`}
              className="flex items-start justify-between gap-3 rounded-lg border border-border/50 bg-white/5 px-3 py-2"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="w-6 shrink-0 text-center text-xs text-muted-foreground">{idx + 1}º</span>
                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-white/70 bg-white">
                  {row.photoPath ? (
                    <PlayerPhoto src={row.photoPath} name={row.name} className="h-full w-full" />
                  ) : (
                    <div className="h-full w-full rounded-full bg-white" />
                  )}
                </div>
                <span className="line-clamp-2 min-w-0 text-sm font-medium leading-snug text-white break-words whitespace-normal">
                  {row.name}
                </span>
              </div>
              <div className="min-w-[56px] shrink-0 pl-2 text-right text-sm font-semibold text-emerald-200">
                {row.references ?? 0} R
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function formatPointTooltip(point: MapPoint) {
  const playerName = point.scorerName?.trim() || "Jogador";
  const minuteValue = typeof point.minute === "number" ? point.minute : null;
  return minuteValue !== null ? `${playerName} - ${minuteValue}'` : `${playerName} - --'`;
}

function GoalEntryMap({ points }: { points: MapPoint[] }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);
  const pins = points.filter((point) => typeof point.x === "number" && typeof point.y === "number");

  if (!pins.length) return <EmptyGraphState />;

  return (
    <div className={MAP_WRAPPER_CLASS} onMouseLeave={() => setTooltip(null)}>
      <svg ref={svgRef} viewBox="0 0 120 80" className={MAP_SVG_CLASS} preserveAspectRatio="xMidYMid meet">
        <rect x="4" y="6" width="112" height="68" rx="6" fill="#0b1220" stroke="#1f2937" strokeWidth="1.4" />
        <rect x="8" y="10" width="104" height="60" rx="5" fill="url(#goalGrid)" stroke="#0ea5e9" strokeWidth="0.6" strokeDasharray="4 3" />
        <path d="M8 22h104M8 36h104M8 50h104M8 64h104" stroke="rgba(226,232,240,0.18)" strokeWidth="0.6" />
        <path d="M26 10v60M46 10v60M66 10v60M86 10v60" stroke="rgba(226,232,240,0.18)" strokeWidth="0.6" />
        {pins.map((pin, idx) => (
          <g
            key={`${pin.x}-${pin.y}-${idx}`}
            transform={`translate(${(pin.x ?? 0) * 120}, ${(pin.y ?? 0) * 80})`}
            onMouseEnter={(event) => {
              const rect = svgRef.current?.getBoundingClientRect();
              if (!rect) return;
              setTooltip({
                x: event.clientX - rect.left,
                y: event.clientY - rect.top,
                text: formatPointTooltip(pin)
              });
            }}
            onMouseLeave={() => setTooltip(null)}
          >
            <circle r="7.5" fill="transparent" />
            <circle r="4.2" fill="#f5f5f5" stroke="#0f172a" strokeWidth="0.6" />
            <circle r="2.2" fill="#0f172a" />
            <circle r="1.1" fill="#f97316" />
          </g>
        ))}
        <defs>
          <pattern id="goalGrid" width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M0 0h6M0 0v6" stroke="rgba(148,163,184,0.2)" strokeWidth="0.6" />
          </pattern>
        </defs>
      </svg>
      {tooltip && (
        <div
          className="pointer-events-none absolute z-20 rounded-md border border-slate-700 bg-slate-950/95 px-2 py-1 text-xs text-white shadow-lg"
          style={{ left: tooltip.x + 8, top: tooltip.y - 10 }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
}

function FieldPinMap({
  points,
  pinColor,
  attackDirection = "left_to_right"
}: {
  points: MapPoint[];
  pinColor: "#22c55e" | "#38bdf8";
  attackDirection?: "left_to_right" | "right_to_left" | "mixed";
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);
  const pins = points.filter((point) => typeof point.x === "number" && typeof point.y === "number");

  if (!pins.length) return <EmptyGraphState />;

  return (
    <div className={MAP_WRAPPER_CLASS} onMouseLeave={() => setTooltip(null)}>
      <svg ref={svgRef} viewBox="0 0 120 80" className={MAP_SVG_CLASS} preserveAspectRatio="xMidYMid meet">
        <rect x="4" y="6" width="112" height="68" rx="6" fill="#0b1220" stroke="rgba(148,163,184,0.4)" strokeWidth="1.2" />
        <line x1="60" y1="6" x2="60" y2="74" stroke="rgba(148,163,184,0.4)" strokeWidth="0.8" />
        <circle cx="60" cy="40" r="9" fill="none" stroke="rgba(148,163,184,0.4)" strokeWidth="0.8" />
        <circle cx="60" cy="40" r="0.9" fill="rgba(148,163,184,0.65)" />
        <rect x="4" y="22" width="16" height="36" fill="none" stroke="rgba(148,163,184,0.4)" strokeWidth="0.8" />
        <rect x="4" y="29" width="7" height="22" fill="none" stroke="rgba(148,163,184,0.4)" strokeWidth="0.8" />
        <circle cx="16" cy="40" r="0.8" fill="rgba(148,163,184,0.65)" />
        <rect x="100" y="22" width="16" height="36" fill="none" stroke="rgba(148,163,184,0.4)" strokeWidth="0.8" />
        <rect x="109" y="29" width="7" height="22" fill="none" stroke="rgba(148,163,184,0.4)" strokeWidth="0.8" />
        <circle cx="104" cy="40" r="0.8" fill="rgba(148,163,184,0.65)" />
        <path d="M20 33a9 9 0 0 0 0 14" fill="none" stroke="rgba(148,163,184,0.4)" strokeWidth="0.8" />
        <path d="M100 33a9 9 0 0 1 0 14" fill="none" stroke="rgba(148,163,184,0.4)" strokeWidth="0.8" />
        {attackDirection === "mixed" ? <text x="60" y="77" textAnchor="middle" fill="#67e8f9" fontSize="3.2" fontWeight="700">SENTIDOS MISTOS</text> : <>
          <line x1={attackDirection === "left_to_right" ? 45 : 75} y1="75" x2={attackDirection === "left_to_right" ? 70 : 50} y2="75" stroke="#22d3ee" strokeWidth="1.2" />
          <path d={attackDirection === "left_to_right" ? "M70 72.8L76 75L70 77.2Z" : "M50 72.8L44 75L50 77.2Z"} fill="#22d3ee" />
        </>}
        {pins.map((pin, idx) => (
          <g
            key={`${pin.x}-${pin.y}-${idx}`}
            transform={`translate(${(pin.x ?? 0) * 120}, ${(pin.y ?? 0) * 80})`}
            onMouseEnter={(event) => {
              const rect = svgRef.current?.getBoundingClientRect();
              if (!rect) return;
              setTooltip({
                x: event.clientX - rect.left,
                y: event.clientY - rect.top,
                text: formatPointTooltip(pin)
              });
            }}
            onMouseLeave={() => setTooltip(null)}
          >
            <circle r="3.7" fill="transparent" />
            <circle r="2.2" fill="#f8fafc" stroke="#0f172a" strokeWidth="0.5" />
            <circle r="1.1" fill={pinColor} />
          </g>
        ))}
      </svg>
      {tooltip && (
        <div
          className="pointer-events-none absolute z-20 rounded-md border border-slate-700 bg-slate-950/95 px-2 py-1 text-xs text-white shadow-lg"
          style={{ left: tooltip.x + 8, top: tooltip.y - 10 }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
}

function SubMomentActionCard({ row }: { row: SubMomentActionBreakdown }) {
  const hasActions = row.actions.length > 0;

  return (
    <Card className="bg-[#0c1420]/70 border border-border/60">
      <CardHeader
        title={row.subMoment}
        description={`${row.totalGoals.toLocaleString("en-GB")} goals in this sub-moment`}
      />
      <CardContent>
        {!hasActions ? (
          <div className="rounded-xl border border-border/60 bg-slate-900/40 px-3 py-4 text-xs text-muted-foreground">
            Sem ações registadas neste sub-momento.
          </div>
        ) : (
          <div className="space-y-3">
            {row.actions.map((entry) => {
              const width = Math.min(100, Math.max(0, entry.percent));
              const isEmptyAction = entry.goals <= 0;
              return (
                <div
                  key={`${row.subMomentId}-${entry.action}`}
                  className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:items-center sm:gap-3"
                >
                  <div className="text-xs leading-5 text-slate-100 break-words whitespace-normal">
                    {entry.action}
                  </div>
                  <div
                    className={cn(
                      "relative h-7 overflow-hidden rounded-md border border-slate-700/80",
                      isEmptyAction ? ZERO_ACTION_BAR_BG_CLASS : "bg-slate-900/75"
                    )}
                  >
                    <div
                      className="absolute inset-y-0 left-0 rounded-md"
                      style={{ width: `${width}%`, backgroundColor: ACTION_BAR_COLOR }}
                    />
                    <div className="absolute inset-0 flex items-center justify-between px-2 text-[11px] font-medium text-white">
                      <span>{entry.goals} golos</span>
                      <span>{formatPercent(entry.percent)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TransitionLossCard({ row }: { row: LossSpaceBreakdown }) {
  const variant = getLossVariant(row.subMoment);
  if (!variant) return null;
  const tacticalZones = getLossZones(variant);
  const zoneById = new Map(row.zones.map((zone) => [zone.zoneId, zone]));
  const maxZoneGoals = row.zones.reduce((max, zone) => Math.max(max, zone.goals), 0);
  const activeZones = row.zones
    .filter((zone) => zone.goals > 0)
    .sort((a, b) => (b.goals === a.goals ? a.zoneId - b.zoneId : b.goals - a.goals));
  const inertOverlay =
    variant === "own" ? (
      <rect x="60" y="10" width="52" height="60" fill="rgba(2,6,23,0.68)" />
    ) : (
      <rect x="8" y="10" width="52" height="60" fill="rgba(2,6,23,0.68)" />
    );

  return (
    <Card className="bg-[#0c1420]/70 border border-border/60">
      <CardHeader
        title={row.subMoment}
        description={`${row.totalGoals.toLocaleString("en-GB")} goals following a turnover`}
      />
      <CardContent className="space-y-3">
        <div className={MAP_WRAPPER_CLASS}>
          <svg viewBox="0 0 120 80" className={MAP_SVG_CLASS} preserveAspectRatio="xMidYMid meet">
            <rect x="4" y="6" width="112" height="68" rx="6" fill="#0b172a" stroke="#1e293b" strokeWidth="1.2" />
            <rect
              x="8"
              y="10"
              width="104"
              height="60"
              rx="4"
              fill="rgba(6,24,40,0.72)"
              stroke="rgba(34,211,238,0.25)"
              strokeWidth="0.8"
            />
            <line
              x1="60"
              y1="10"
              x2="60"
              y2="70"
              stroke="rgba(226,232,240,0.35)"
              strokeWidth="0.8"
              strokeDasharray="3 3"
            />
            <rect x="8" y="22" width="16" height="36" fill="none" stroke="rgba(226,232,240,0.4)" strokeWidth="0.8" />
            <rect x="8" y="29" width="7" height="22" fill="none" stroke="rgba(226,232,240,0.4)" strokeWidth="0.8" />
            <rect x="96" y="22" width="16" height="36" fill="none" stroke="rgba(226,232,240,0.4)" strokeWidth="0.8" />
            <rect x="105" y="29" width="7" height="22" fill="none" stroke="rgba(226,232,240,0.4)" strokeWidth="0.8" />
            {inertOverlay}
            {tacticalZones.map((zone) => {
              const zoneStats = zoneById.get(zone.id);
              const goalsInZone = zoneStats?.goals ?? 0;
              const intensity = maxZoneGoals > 0 ? goalsInZone / maxZoneGoals : 0;
              const fillAlpha = goalsInZone > 0 ? 0.16 + intensity * 0.5 : 0.03;
              const fillColor = `rgba(34,211,238,${fillAlpha.toFixed(2)})`;
              const strokeColor =
                goalsInZone > 0 ? "rgba(34,211,238,0.95)" : "rgba(226,232,240,0.45)";
              return (
                <g key={`${row.subMomentId}-${zone.id}`}>
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.width}
                    height={zone.height}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth={goalsInZone > 0 ? 1 : 0.7}
                  />
                  <text
                    x={zone.x + zone.width / 2}
                    y={zone.y + zone.height / 2 + 1.5}
                    textAnchor="middle"
                    className="fill-white text-[4px] font-semibold"
                  >
                    {zone.id}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        {activeZones.length > 0 ? (
          <div className="grid grid-cols-1 gap-1 text-[11px] text-slate-200 sm:grid-cols-2">
            {activeZones.map((zone) => (
              <div
                key={`${row.subMomentId}-legend-${zone.zoneId}`}
                className="rounded-md border border-border/60 bg-slate-900/50 px-2 py-1"
              >
                Zona {zone.zoneId}: {zone.goals} golos ({formatPercent(zone.percent)})
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-border/60 bg-slate-900/40 px-3 py-3 text-xs text-muted-foreground">
            Sem registos em zonas da perda.
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function RadiographyPanel({
  initialChampionshipId,
  initialTeamId
}: {
  initialChampionshipId?: number;
  initialTeamId?: number;
} = {}) {
  const [championshipOptions, setChampionshipOptions] = useState<ChampionshipOption[]>([]);
  const [teamOptions, setTeamOptions] = useState<TeamOption[]>([]);
  const [championshipId, setChampionshipId] = useState<number | undefined>(initialChampionshipId);
  const [teamId, setTeamId] = useState<number | undefined>(undefined);
  const [championshipsLoading, setChampionshipsLoading] = useState(false);
  const [championshipsError, setChampionshipsError] = useState<string | null>(null);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamsError, setTeamsError] = useState<string | null>(null);
  const hasAppliedInitialTeam = useRef(false);
  const [momentOptions, setMomentOptions] = useState<MomentOption[]>([]);
  const [momentId, setMomentId] = useState<number | undefined>(undefined);
  const [bpdCategory, setBpdCategory] = useState<BpdCategory | undefined>(undefined);
  const handleFilterChange = (value: string) => {
    const normalized = value.trim();
    if (!normalized) {
      setMomentId(undefined);
      setBpdCategory(undefined);
      return;
    }
    if (normalized.startsWith("moment:")) {
      const parsed = Number(normalized.slice("moment:".length));
      setMomentId(Number.isNaN(parsed) ? undefined : parsed);
      setBpdCategory(undefined);
      return;
    }
    if (normalized.startsWith("bpd:")) {
      const technical = normalized.slice("bpd:".length) as BpdCategory;
      if (BPD_FILTER_OPTIONS.some((item) => item.value === technical)) {
        setBpdCategory(technical);
        setMomentId(undefined);
      } else {
        setMomentId(undefined);
        setBpdCategory(undefined);
      }
      return;
    }
    setMomentId(undefined);
    setBpdCategory(undefined);
  };
  const [radiography, setRadiography] = useState<RadiographyResponse | null>(null);
  const [selectedVideoGoalId, setSelectedVideoGoalId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rankingModal, setRankingModal] = useState<{
    title: string;
    items: RankingModalItem[];
    singularLabel: string;
    pluralLabel: string;
  } | null>(null);

  useEffect(() => {
    let isCancelled = false;
    setChampionshipsLoading(true);
    setChampionshipsError(null);

    fetch("/api/championships", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const json = await res.json().catch(() => null);
          throw new Error(json?.error ?? "Falha ao carregar campeonatos");
        }
        return res.json() as Promise<ChampionshipOption[]>;
      })
      .then((payload) => {
        if (isCancelled) return;
        setChampionshipOptions(payload);
        if (initialChampionshipId && payload.some((championship) => championship.id === initialChampionshipId)) {
          setChampionshipId(initialChampionshipId);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          setChampionshipOptions([]);
          setChampionshipsError(err.message ?? "Erro ao carregar campeonatos");
        }
      })
      .finally(() => {
        if (!isCancelled) setChampionshipsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [initialChampionshipId]);

  useEffect(() => {
    let isCancelled = false;
    fetch("/api/lookups/moments", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("Falha ao carregar momentos");
        return res.json();
      })
      .then((payload) => {
        if (!isCancelled) {
          setMomentOptions(Array.isArray(payload) ? payload : []);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setMomentOptions([]);
        }
      });
    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    setTeamId(undefined);
    setRadiography(null);
    setError(null);
    setTeamsError(null);

    if (!championshipId) {
      setTeamOptions([]);
      return;
    }

    let isCancelled = false;
    setTeamsLoading(true);
    setTeamOptions([]);

    fetch(`/api/teams?championshipId=${championshipId}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const json = await res.json().catch(() => null);
          throw new Error(json?.error ?? "Falha ao carregar equipas");
        }
        return res.json() as Promise<TeamOption[]>;
      })
      .then((payload) => {
        if (isCancelled) return;
        setTeamOptions(payload);
        if (
          initialTeamId &&
          !hasAppliedInitialTeam.current &&
          payload.some((team) => team.id === initialTeamId)
        ) {
          setTeamId(initialTeamId);
          hasAppliedInitialTeam.current = true;
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          setTeamOptions([]);
          setTeamsError(err.message ?? "Erro ao carregar equipas");
        }
      })
      .finally(() => {
        if (!isCancelled) setTeamsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [championshipId, initialTeamId]);

  const selectedTeam = useMemo(
    () => teamOptions.find((team) => team.id === teamId),
    [teamOptions, teamId]
  );

  useEffect(() => {
    if (!championshipId || !teamId || !selectedTeam) {
      setRadiography(null);
      setLoading(false);
      return;
    }

    let isCancelled = false;
    setLoading(true);
    setError(null);
    setRadiography(null);

    const searchParams = new URLSearchParams();
    if (momentId) searchParams.set("momentId", String(momentId));
    if (bpdCategory) searchParams.set("bpdCategory", bpdCategory);
    const queryString = searchParams.toString();
    const endpoint = `/api/teams/${teamId}/radiography${queryString ? `?${queryString}` : ""}`;

    fetch(endpoint, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const json = await res.json().catch(() => null);
          const message = json?.error ?? "Falha ao carregar a radiografia";
          throw new Error(message);
        }
        return res.json() as Promise<RadiographyResponse>;
      })
      .then((payload) => {
        if (!isCancelled) setRadiography(payload);
      })
      .catch((err) => {
        if (!isCancelled) setError(err.message ?? "Erro ao carregar dados");
      })
      .finally(() => {
        if (!isCancelled) setLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [championshipId, teamId, selectedTeam, momentId, bpdCategory]);

  const distribution = useMemo(
    () => cleanDataset(radiography?.distribution ?? [], "category", "goals"),
    [radiography?.distribution]
  );
  const currentTeam = selectedTeam ?? radiography?.team;
  const isSpecificFilterActive = Boolean(momentId || bpdCategory);
  const isAllMomentsFilter = !momentId && !bpdCategory;
  const selectedMoment = momentId ? momentOptions.find((moment) => moment.id === momentId) : undefined;
  const selectedBpdFilter = bpdCategory ? BPD_FILTER_OPTIONS.find((option) => option.value === bpdCategory) : undefined;
  const isTransitionMomentFilter = Boolean(selectedMoment && isTransitionDefensiveMoment(selectedMoment.name));
  const shouldShowTopPlayerRankings = isAllMomentsFilter;
  const shouldShowReferenceRanking = isTransitionMomentFilter;
  const selectedFilterLabel = selectedMoment?.name ?? selectedBpdFilter?.label ?? "Filtro";
  const momentGoalsValue = radiography?.momentGoals ?? 0;
  const teamGoalsValue = radiography?.teamGoals ?? 0;
  const goalShare = teamGoalsValue > 0 ? (momentGoalsValue / teamGoalsValue) * 100 : 0;
  const formattedGoalShare = `${goalShare.toFixed(1)}%`;
  const bestScorer = radiography?.topScorers[0];
  const bestAssist = radiography?.topAssists[0];
  const bestParticipation = radiography?.topParticipation[0];
  const scorerRankingItems = useMemo<RankingModalItem[]>(
    () => (radiography?.topScorers ?? []).map((row) => ({ id: row.id, name: row.name, photoPath: row.photoPath, value: row.goals ?? 0 })),
    [radiography?.topScorers]
  );
  const assistRankingItems = useMemo<RankingModalItem[]>(
    () => (radiography?.topAssists ?? []).map((row) => ({ id: row.id, name: row.name, photoPath: row.photoPath, value: row.assists ?? 0 })),
    [radiography?.topAssists]
  );
  const participationRankingItems = useMemo<RankingModalItem[]>(
    () =>
      (radiography?.topParticipation ?? []).map((row) => ({ id: row.id, name: row.name, photoPath: row.photoPath, value: row.involvement ?? 0 })),
    [radiography?.topParticipation]
  );
  const openRankingModal = (
    title: string,
    items: RankingModalItem[],
    singularLabel: string,
    pluralLabel: string
  ) => {
    setRankingModal({ title, items, singularLabel, pluralLabel });
  };
  const assistZonePoints = useMemo(
    () => (radiography?.assistZones ?? []).filter((point) => typeof point.x === "number" && typeof point.y === "number"),
    [radiography?.assistZones]
  );
  const shotZonePoints = useMemo(
    () => (radiography?.shotZones ?? []).filter((point) => typeof point.x === "number" && typeof point.y === "number"),
    [radiography?.shotZones]
  );
  const goalEntryPoints = useMemo(
    () => (radiography?.finishZones ?? []).filter((point) => typeof point.x === "number" && typeof point.y === "number"),
    [radiography?.finishZones]
  );
  const subMomentActionBreakdown = useMemo(
    () =>
      (radiography?.subMomentActionBreakdown ?? []).map((entry) => ({
        ...entry,
        actions: entry.actions
          .filter((actionEntry) => !shouldHideActionFromChart(actionEntry.action))
          .map((actionEntry) => ({
            ...actionEntry,
            action: formatTechnicalLabel(actionEntry.action) || actionEntry.action
          }))
      })),
    [radiography?.subMomentActionBreakdown]
  );
  const transitionLossBreakdown = useMemo(
    () =>
      (radiography?.lossSpaces ?? []).filter((entry) => {
        return getLossVariant(entry.subMoment) !== null;
      }),
    [radiography?.lossSpaces]
  );
  const filteredGoals = radiography?.filteredGoals ?? [];
  const selectedVideoGoal = filteredGoals.find((goal) => goal.id === selectedVideoGoalId) ?? filteredGoals[0] ?? null;
  const attackDirections = new Set(filteredGoals.map((goal) => goal.attackDirection));
  const mapDirectionLabel = attackDirections.size > 1 ? "Sentidos mistos" : filteredGoals[0]?.attackDirection === "right_to_left" ? "Direita para esquerda" : "Esquerda para direita";
  const mapAttackDirection: "left_to_right" | "right_to_left" | "mixed" = attackDirections.size > 1 ? "mixed" : filteredGoals[0]?.attackDirection ?? "left_to_right";

  if (!championshipsLoading && championshipOptions.length === 0) {
    return <div className="text-sm text-muted-foreground">Sem campeonatos registados.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border/60 bg-[#0b1220] p-5 shadow-lg">
        {currentTeam?.emblemPath && (
          <div className="relative h-12 w-12 overflow-hidden rounded-full border border-border/60 bg-slate-900">
            <Image
              src={resolveImageSrc(currentTeam.emblemPath)}
              alt={currentTeam.name}
              fill
              sizes="48px"
              className="object-cover"
            />
          </div>
        )}
        <div className="flex-1 min-w-[220px]">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Momentos da Equipa</p>
          <h1 className="text-2xl font-semibold text-white">{currentTeam?.name ?? "Equipa"}</h1>
          <p className="text-xs text-muted-foreground">
            {currentTeam?.coach && `Treinador: ${currentTeam.coach}`}
            {currentTeam?.stadium && ` · Estádio: ${currentTeam.stadium}`}
            {currentTeam?.pitchDimensions && ` · Relvado: ${currentTeam.pitchDimensions}`}
          </p>
        </div>
        <div className="w-full max-w-xs">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Campeonato
          </label>
          <Select
            value={championshipId?.toString() ?? ""}
            onChange={(e) => setChampionshipId(e.target.value ? Number(e.target.value) : undefined)}
          >
            <option value="" className="text-black">
              Selecionar campeonato
            </option>
            {championshipOptions.map((championship) => (
              <option key={championship.id} value={championship.id} className="text-black">
                {championship.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-full max-w-xs">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Equipa
          </label>
          <Select
            value={teamId?.toString() ?? ""}
            onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : undefined)}
            disabled={!championshipId || teamsLoading}
          >
            <option value="" className="text-black">
              {!championshipId ? "Seleciona campeonato primeiro" : "Selecionar equipa"}
            </option>
            {teamOptions.map((team) => (
              <option key={team.id} value={team.id} className="text-black">
                {team.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-full max-w-xs">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Momento
          </label>
          <Select
            value={momentId ? `moment:${momentId}` : bpdCategory ? `bpd:${bpdCategory}` : ""}
            onChange={(e) => handleFilterChange(e.target.value)}
            disabled={!teamId || !selectedTeam}
          >
            <option value="" className="text-black">
              Todos os momentos
            </option>
            <optgroup label="Momentos Gerais">
              {momentOptions.map((moment) => (
                <option key={moment.id} value={`moment:${moment.id}`} className="text-black">
                  {moment.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Bolas Paradas Defensivas">
              {BPD_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={`bpd:${option.value}`} className="text-black">
                  {option.label}
                </option>
              ))}
            </optgroup>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        {championshipsLoading && <div className="text-sm text-muted-foreground">Carregando campeonatos...</div>}
        {championshipsError && <div className="text-sm text-destructive">{championshipsError}</div>}
        {teamsLoading && championshipId && <div className="text-sm text-muted-foreground">Carregando equipas...</div>}
        {teamsError && <div className="text-sm text-destructive">{teamsError}</div>}
        {loading && <div className="text-sm text-muted-foreground">Carregando radiografia...</div>}
        {error && <div className="text-sm text-destructive">{error}</div>}
        {championshipId && !teamsLoading && teamOptions.length === 0 && (
          <div className="text-sm text-muted-foreground">Sem equipas para o campeonato selecionado.</div>
        )}
        {!teamId && championshipId && !teamsLoading && teamOptions.length > 0 && (
          <div className="text-sm text-muted-foreground">Seleciona uma equipa para ver a radiografia.</div>
        )}
      </div>

      {radiography && (
        <div className="space-y-5">
          {isSpecificFilterActive ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              <TopMetricCard
                title="Percentagem de Golos Sofridos"
                value={formattedGoalShare}
                subtitle={`${momentGoalsValue.toLocaleString("en-GB")} of ${teamGoalsValue.toLocaleString("en-GB")} goals conceded`}
              />
              <TopMetricCard
                title="Jogador referência"
                photoPath={bestScorer?.photoPath} playerName={bestScorer?.name}
                value={bestScorer?.name ?? "—"}
                subtitle={`${bestScorer?.goals ?? 0} golos sofridos`}
                onClick={() => openRankingModal("Jogador referência", scorerRankingItems, "golo sofrido", "golos sofridos")}
              />
              <TopMetricCard
                title="Golos com baliza"
                value={goalEntryPoints.length.toLocaleString("en-GB")}
                subtitle="com ponto de entrada registado"
              />
              <TopMetricCard
                title="Mais envolvidos"
                photoPath={bestParticipation?.photoPath} playerName={bestParticipation?.name}
                value={bestParticipation?.name ?? "—"}
                subtitle={`${bestParticipation?.involvement ?? 0} envolvimentos`}
                onClick={() =>
                  openRankingModal("Mais envolvidos em golos sofridos", participationRankingItems, "envolvimento", "envolvimentos")
                }
              />
              <TopMetricCard
                title="Total de Golos Sofridos"
                value={momentGoalsValue.toLocaleString("en-GB")}
                subtitle={`Filtro: ${selectedFilterLabel}`}
              />
            </div>
          ) : (
            <div className="grid gap-4">
              <Card className="bg-[#0c1420]/70 border border-border/60">
                <CardHeader
                  title="Momentos de Jogo"
                  description="Organização, transição e bola parada"
                />
                <CardContent className="min-h-[300px]">
                  {distribution.length > 0 ? (
                    <SimplePie data={distribution} labelKey="category" valueKey="goals" />
                  ) : (
                    <EmptyGraphState />
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {isSpecificFilterActive ? (
            <>
              <div className="grid gap-4 lg:grid-cols-3">
                <Card className="bg-[#0c1420]/70 border border-border/60">
                  <CardHeader title="Mapa da Baliza" />
                  <CardContent className={MAP_CARD_CONTENT_CLASS}>
                    <GoalEntryMap points={goalEntryPoints} />
                  </CardContent>
                </Card>
                <Card className="bg-[#0c1420]/70 border border-border/60">
                  <CardHeader title="Mapa de remate" />
                  <CardContent className={MAP_CARD_CONTENT_CLASS}>
                    <FieldPinMap points={shotZonePoints} pinColor="#22c55e" attackDirection={mapAttackDirection} />
                  </CardContent>
                </Card>
                <Card className="bg-[#0c1420]/70 border border-border/60">
                  <CardHeader title="Zonas de referência" />
                  <CardContent className={MAP_CARD_CONTENT_CLASS}>
                    <FieldPinMap points={assistZonePoints} pinColor="#38bdf8" attackDirection={mapAttackDirection} />
                  </CardContent>
                </Card>
              </div>
              {isTransitionMomentFilter ? (
                <div className="space-y-3">
                  <div className="text-xs uppercase tracking-[0.2em] text-emerald-200/80">
                    Zonas da Perda
                  </div>
                  {transitionLossBreakdown.length > 0 ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {transitionLossBreakdown.map((entry) => (
                        <TransitionLossCard key={entry.subMomentId} row={entry} />
                      ))}
                    </div>
                  ) : (
                    <Card className="bg-[#0c1420]/70 border border-border/60">
                      <CardHeader title="Zonas da Perda" />
                      <CardContent>
                        <div className="rounded-xl border border-border/60 bg-slate-900/40 px-3 py-4 text-sm text-muted-foreground">
                          Sem dados da perda para este filtro.
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs uppercase tracking-[0.2em] text-emerald-200/80">
                    Ações por Sub-momento
                  </div>
                  {subMomentActionBreakdown.length > 0 ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {subMomentActionBreakdown.map((entry) => (
                        <SubMomentActionCard key={entry.subMomentId} row={entry} />
                      ))}
                    </div>
                  ) : (
                    <Card className="bg-[#0c1420]/70 border border-border/60">
                      <CardHeader title="Ações por Sub-momento" />
                      <CardContent>
                        <div className="rounded-xl border border-border/60 bg-slate-900/40 px-3 py-4 text-sm text-muted-foreground">
                          Sem dados de ações para este filtro.
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
              {shouldShowReferenceRanking && (
                <div className="flex justify-center">
                  <div className="w-full max-w-xl">
                    <ReferencePlayersCard rows={radiography.referencePlayers} />
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="grid gap-4 lg:grid-cols-3">
                <Card className="bg-[#0c1420]/70 border border-border/60">
                  <CardHeader title="Mapa da Baliza" />
                  <CardContent className={MAP_CARD_CONTENT_CLASS}>
                    <GoalEntryMap points={goalEntryPoints} />
                  </CardContent>
                </Card>
                <Card className="bg-[#0c1420]/70 border border-border/60">
                  <CardHeader title="Mapa de remate" />
                  <CardContent className={MAP_CARD_CONTENT_CLASS}>
                    <FieldPinMap points={shotZonePoints} pinColor="#22c55e" attackDirection={mapAttackDirection} />
                  </CardContent>
                </Card>
                <Card className="bg-[#0c1420]/70 border border-border/60">
                  <CardHeader title="Zonas de referência" />
                  <CardContent className={MAP_CARD_CONTENT_CLASS}>
                    <FieldPinMap points={assistZonePoints} pinColor="#38bdf8" attackDirection={mapAttackDirection} />
                  </CardContent>
                </Card>
              </div>

              {shouldShowTopPlayerRankings && (
                <div className="grid gap-4 lg:grid-cols-3">
                  <TopPlayersCard
                    title="Jogadores referência"
                    rows={radiography.topScorers}
                    valueKey="goals"
                    valueLabel="G"
                    onClick={() => openRankingModal("Jogadores referência", scorerRankingItems, "golo sofrido", "golos sofridos")}
                  />
                  <TopPlayersCard
                    title="Jogadores envolvidos"
                    rows={radiography.topParticipation}
                    valueKey="involvement"
                    valueLabel="Part."
                    onClick={() =>
                      openRankingModal("Jogadores envolvidos", participationRankingItems, "envolvimento", "envolvimentos")
                    }
                  />
                </div>
              )}
            </>
          )}

          {isSpecificFilterActive && (
            <Card className="border border-border/60 bg-[#0c1420]/70">
              <CardHeader title={`Golos sofridos do filtro (${filteredGoals.length})`} description={`Mapas: ${mapDirectionLabel}. Os golos sem vídeo permanecem na lista.`} />
              <CardContent className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                <div>
                  {selectedVideoGoal?.videoPlaybackUrl ? <video key={selectedVideoGoal.id} controls className="aspect-video w-full rounded-xl bg-black object-contain" src={selectedVideoGoal.videoPlaybackUrl} /> : <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-border/60 bg-black/40 text-sm text-muted-foreground">Sem vídeo</div>}
                </div>
                <div className="max-h-[520px] space-y-2 overflow-y-auto">
                  {filteredGoals.map((goal) => <div key={goal.id} className={cn("rounded-xl border p-3", goal.id === selectedVideoGoal?.id ? "border-emerald-300/60 bg-emerald-400/10" : "border-border/60")}>
                    <button type="button" onClick={() => setSelectedVideoGoalId(goal.id)} className="w-full text-left">
                      <div className="flex justify-between gap-2"><span className="font-semibold">vs {goal.opponentName ?? "Adversário"}</span><span>{goal.minute}&apos;</span></div>
                      <p className="text-xs text-muted-foreground">{goal.involvedPlayerName ?? "Sem jogador"} · {goal.momentName ?? "—"}{goal.subMomentName ? ` · ${goal.subMomentName}` : ""}</p>
                      <p className="mt-1 text-[11px] text-emerald-200">{goal.hasVideo ? "Com vídeo" : "Sem vídeo"} · {goal.attackDirection === "right_to_left" ? "← Direita para esquerda" : "Esquerda para direita →"}</p>
                    </button>
                    <a href={`/stats/goal/${goal.id}`} className="mt-2 inline-flex text-xs font-semibold text-emerald-300 hover:text-emerald-100">Ver detalhes</a>
                  </div>)}
                </div>
              </CardContent>
            </Card>
          )}

        </div>
      )}
      <RankingModal
        open={Boolean(rankingModal)}
        title={rankingModal?.title ?? "Ranking"}
        items={rankingModal?.items ?? []}
        singularLabel={rankingModal?.singularLabel ?? "valor"}
        pluralLabel={rankingModal?.pluralLabel ?? "valores"}
        onOpenChange={(open) => {
          if (!open) setRankingModal(null);
        }}
      />
    </div>
  );
}
