"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/components/I18nProvider";
import {
  addPlanReviewEntry,
  deletePlanReviewEntry,
  togglePlanChecklistItem,
  togglePlanPacTranche,
} from "@/lib/actions/plan";
import type {
  EvaluatedInvestmentPlan,
  GoalProgressAnalysis,
  InvestmentPlanPageData,
} from "@/lib/investment-plan";
import type {
  PlanInstrumentRole,
  PlanReviewEntryType,
} from "@/lib/investment-plan-types";
import {
  formatDate,
  formatDateTime,
  formatEur,
  formatPct,
  formatPercentPoints,
} from "@/lib/format";

const ROLE_BADGE_CLASS: Record<PlanInstrumentRole, string> = {
  core: "border-accent/30 bg-accent/10 text-accent",
  build: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  trim: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  hold: "border-zinc-700 bg-zinc-800/80 text-zinc-400",
  satellite: "border-violet-500/30 bg-violet-500/10 text-violet-300",
};

/** Render simple markdown emphasis (**bold** and `code`) safely without HTML injection. */
function FormattedInlineText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={index} className="font-semibold text-zinc-100">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={index}
              className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-xs text-zinc-200"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={index}>{part}</span>;
      })}
    </>
  );
}

function EmptyPlanState({ localPlanExists }: { localPlanExists: boolean }) {
  const { t } = useI18n();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-100">
          {t.plan.emptyTitle}
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          {t.plan.emptySubtitle}
        </p>
      </div>

      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="text-base font-semibold text-zinc-100">
          {t.plan.howToActivate}
        </h2>
        <p className="mt-2 text-sm text-zinc-400">
          I file del piano vivono in locale nella cartella{" "}
          <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-xs text-zinc-200">
            investment-plan/
          </code>{" "}
          (esclusa da Git tramite{" "}
          <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-xs text-zinc-200">
            .gitignore
          </code>
          ) e vengono sincronizzati nel database privato di Thrust.
        </p>
        <div className="mt-4 rounded-lg border border-zinc-800 bg-zinc-950 p-4 font-mono text-xs text-zinc-200">
          npm run plan:sync
        </div>
        {localPlanExists && (
          <p className="mt-3 text-xs text-emerald-400">
            Cartella locale investment-plan/ rilevata: esegui il comando sopra
            per popolare la pagina.
          </p>
        )}
      </section>
    </div>
  );
}

function ManagedFuturesBandBar({
  actualPct,
  minPct,
  minSoftPct,
  targetPct,
  maxSoftPct,
  maxPct,
}: {
  actualPct: number;
  minPct: number;
  minSoftPct: number;
  targetPct: number;
  maxSoftPct: number;
  maxPct: number;
}) {
  const maxScale = Math.max(10, Math.ceil(Math.max(maxPct, actualPct) + 2));
  const pctPos = (v: number) => `${Math.min(100, Math.max(0, (v / maxScale) * 100))}%`;
  const widthPct = (a: number, b: number) =>
    `${Math.max(0, ((Math.min(b, maxScale) - Math.max(a, 0)) / maxScale) * 100)}%`;

  return (
    <div className="mt-4">
      <div className="relative h-3 w-full overflow-hidden rounded-full bg-zinc-800">
        {/* Soft low band */}
        <div
          className="absolute inset-y-0 bg-amber-500/25"
          style={{
            left: pctPos(minPct),
            width: widthPct(minPct, minSoftPct),
          }}
        />
        {/* Ideal green band */}
        <div
          className="absolute inset-y-0 bg-emerald-500/35"
          style={{
            left: pctPos(minSoftPct),
            width: widthPct(minSoftPct, maxSoftPct),
          }}
        />
        {/* Soft high band */}
        <div
          className="absolute inset-y-0 bg-amber-500/25"
          style={{
            left: pctPos(maxSoftPct),
            width: widthPct(maxSoftPct, maxPct),
          }}
        />
        {/* Target tick */}
        <div
          className="absolute inset-y-0 w-0.5 bg-zinc-100/80"
          style={{ left: pctPos(targetPct) }}
          title={`Target ${formatPercentPoints(targetPct)}`}
        />
        {/* Live weight marker */}
        <div
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-zinc-950 bg-accent shadow"
          style={{ left: pctPos(actualPct) }}
          title={`Attuale ${formatPercentPoints(actualPct)}`}
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-zinc-500">
        <span>0%</span>
        <span>
          Banda {formatPercentPoints(minPct)}–{formatPercentPoints(minSoftPct)}
        </span>
        <span className="text-zinc-300">
          Target {formatPercentPoints(targetPct)}
        </span>
        <span>
          {formatPercentPoints(maxSoftPct)}–{formatPercentPoints(maxPct)}
        </span>
        <span>{maxScale}%</span>
      </div>
    </div>
  );
}

function estimateMonthsToGoal(
  currentEur: number,
  targetEur: number,
  monthlyPacEur: number,
  annualRealReturnPct: number,
): number | null {
  if (currentEur >= targetEur) return 0;
  if (monthlyPacEur <= 0 && annualRealReturnPct <= 0) return null;

  const monthlyRate =
    annualRealReturnPct > 0
      ? Math.pow(1 + annualRealReturnPct / 100, 1 / 12) - 1
      : 0;

  let value = currentEur;
  for (let months = 1; months <= 720; months++) {
    value = value * (1 + monthlyRate) + monthlyPacEur;
    if (value >= targetEur) return months;
  }
  return null;
}

function formatDurationIt(months: number | null): string {
  if (months == null) return "—";
  if (months <= 0) return "Raggiunto";
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  if (years === 0) return `${remMonths} ${remMonths === 1 ? "mese" : "mesi"}`;
  if (remMonths === 0) return `${years} ${years === 1 ? "anno" : "anni"}`;
  return `${years}a ${remMonths}m`;
}

function estimatedYearFromMonths(months: number | null): number | null {
  if (months == null) return null;
  const now = new Date();
  return Math.floor((now.getFullYear() * 12 + now.getMonth() + months) / 12);
}

function formatCompactEur(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString("it-IT", { maximumFractionDigits: 2 })}M €`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}k €`;
  }
  return formatEur(value);
}

function GoalProgressSection({ goal }: { goal: GoalProgressAnalysis }) {
  const [simulatedPacEur, setSimulatedPacEur] = useState(goal.regimePacEur);

  const pacOptions = Array.from(
    new Set([1500, 2000, 3000, 4000, goal.regimePacEur].filter((v) => v > 0)),
  ).sort((a, b) => a - b);

  const baseReturnPct = goal.expectedRealReturnPct;
  const cautiousReturnPct = Math.max(0, baseReturnPct - 1.5);

  const baseMonths = estimateMonthsToGoal(
    goal.currentEur,
    goal.targetEur,
    simulatedPacEur,
    baseReturnPct,
  );
  const cautiousMonths = estimateMonthsToGoal(
    goal.currentEur,
    goal.targetEur,
    simulatedPacEur,
    cautiousReturnPct,
  );
  const zeroReturnMonths = estimateMonthsToGoal(
    goal.currentEur,
    goal.targetEur,
    simulatedPacEur,
    0,
  );

  const baseYear = estimatedYearFromMonths(baseMonths);
  const zeroReturnYear = estimatedYearFromMonths(zeroReturnMonths);

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
              Obiettivo Portafoglio
            </p>
            <span
              className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                goal.reached
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-accent/30 bg-accent/10 text-accent"
              }`}
            >
              {formatPercentPoints(goal.progressPct)} raggiunto
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-zinc-100">
            {formatEur(goal.currentEur)}
            <span className="ml-2 text-base font-normal text-zinc-500">
              / {formatEur(goal.targetEur)}
            </span>
          </p>
        </div>

        {/* Interactive PAC simulator pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-zinc-500">Simula PAC:</span>
          {pacOptions.map((amount) => {
            const active = simulatedPacEur === amount;
            return (
              <button
                key={amount}
                type="button"
                onClick={() => setSimulatedPacEur(amount)}
                className={`cursor-pointer rounded-md border px-2 py-1 font-mono text-xs tabular-nums transition-colors ${
                  active
                    ? "border-accent/50 bg-accent/15 text-accent"
                    : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                }`}
              >
                {amount.toLocaleString("it-IT")} €
              </button>
            );
          })}
        </div>
      </div>

      {/* Progress Bar with Milestones */}
      <div className="mt-4">
        <div className="relative h-3 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300"
            style={{ width: `${goal.progressPct}%` }}
          />
          {goal.milestones.map((milestone) => (
            <div
              key={milestone.label}
              className={`absolute inset-y-0 w-0.5 ${
                milestone.reached ? "bg-zinc-950/70" : "bg-zinc-400/80"
              }`}
              style={{ left: `${milestone.pctOfTarget}%` }}
              title={`${milestone.label}: ${formatEur(milestone.amountEur)}`}
            />
          ))}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
          <div className="flex flex-wrap items-center gap-3">
            {goal.milestones.map((milestone) => (
              <span
                key={milestone.label}
                className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                  milestone.reached ? "text-emerald-400" : "text-zinc-400"
                }`}
              >
                <span>{milestone.reached ? "✓" : "◦"}</span>
                <span>
                  {formatCompactEur(milestone.amountEur)} {milestone.label}
                </span>
              </span>
            ))}
          </div>
          {goal.nextMilestone && (
            <span className="font-mono tabular-nums text-zinc-300">
              Prossima tappa ({goal.nextMilestone.label}): mancano{" "}
              <strong className="text-accent">
                {formatEur(goal.nextMilestone.remainingEur)}
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* 4 Goal Metrics */}
      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-zinc-800 pt-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
          <p className="text-[11px] uppercase tracking-wide text-zinc-500">
            Mancano al target
          </p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-100">
            {goal.reached ? "0,00 €" : formatEur(goal.remainingEur)}
          </p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-400">
            {goal.reached
              ? `+${formatEur(goal.currentEur - goal.targetEur)} oltre il target`
              : `${formatPercentPoints(100 - goal.progressPct)} restante`}
          </p>
        </div>

        {goal.monthlyIncomeTargetEur != null &&
          goal.coveredMonthlyIncomeEur != null && (
            <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
              <p className="text-[11px] uppercase tracking-wide text-zinc-500">
                Rendita netta coperta
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
                {formatEur(goal.coveredMonthlyIncomeEur)}
                <span className="ml-1 text-xs font-normal text-zinc-500">
                  / mese
                </span>
              </p>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-400">
                Obiettivo {formatEur(goal.monthlyIncomeTargetEur)}/mese reali
              </p>
            </div>
          )}

        <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
          <p className="text-[11px] uppercase tracking-wide text-zinc-500">
            Stima (+{formatPercentPoints(baseReturnPct)} reale/a)
          </p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-accent">
            {formatDurationIt(baseMonths)}
            {baseYear != null && !goal.reached && (
              <span className="ml-1.5 text-xs font-normal text-zinc-400">
                (~{baseYear})
              </span>
            )}
          </p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-400">
            Prudente (+{formatPercentPoints(cautiousReturnPct)}):{" "}
            {formatDurationIt(cautiousMonths)}
          </p>
        </div>

        <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
          <p className="text-[11px] uppercase tracking-wide text-zinc-500">
            Solo versamenti (0% rend.)
          </p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-200">
            {formatDurationIt(zeroReturnMonths)}
            {zeroReturnYear != null && !goal.reached && (
              <span className="ml-1.5 text-xs font-normal text-zinc-500">
                (~{zeroReturnYear})
              </span>
            )}
          </p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-400">
            Con PAC {formatEur(simulatedPacEur)}/mese
          </p>
        </div>
      </div>
    </section>
  );
}

function PlanContent({ data }: { data: EvaluatedInvestmentPlan }) {
  const { t } = useI18n();
  const [isPending, startTransition] = useTransition();
  const [checklist, setChecklist] = useState<Record<string, boolean>>(
    data.checklistState,
  );
  const [tranchesState, setTranchesState] = useState(data.pacTranchesState);
  const [reviewLog, setReviewLog] = useState(data.reviewLog);
  const [reviewType, setReviewType] = useState<PlanReviewEntryType>("pac");
  const [reviewNote, setReviewNote] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [showRawDocs, setShowRawDocs] = useState(false);

  const {
    document,
    totals,
    managedFutures,
    cryptoRule,
    pacSuggestion,
    drawdown,
    goalProgress,
  } = data;
  const params = document.parameters;

  const tranches = document.pacPlan.filter((entry) => entry.type === "tranche");
  const recurringEntries = document.pacPlan.filter(
    (entry) => entry.type === "ricorrente",
  );
  const cadenceEntries = document.pacPlan.filter(
    (entry) => entry.type === "cadenza",
  );

  const completedChecklistCount = document.checklist.filter(
    (item) => checklist[item.id],
  ).length;

  const currentMonth = new Date().getMonth() + 1; // 1-12
  const isSemiAnnualMonth = currentMonth === 6 || currentMonth === 12;
  const isAnnualMonth = currentMonth === 12;

  function handleChecklistToggle(itemId: string) {
    if (data.readOnly) return;
    const nextValue = !checklist[itemId];
    setChecklist((prev) => ({ ...prev, [itemId]: nextValue }));
    setActionError(null);
    startTransition(async () => {
      try {
        await togglePlanChecklistItem(itemId, nextValue);
      } catch (err) {
        setChecklist((prev) => ({ ...prev, [itemId]: !nextValue }));
        setActionError(
          err instanceof Error ? err.message : "Errore aggiornamento checklist",
        );
      }
    });
  }

  function handleTrancheToggle(trancheId: string) {
    if (data.readOnly) return;
    const prevEntry = tranchesState[trancheId];
    const nextCompleted = !prevEntry?.completed;
    const todayIso = new Date().toISOString().slice(0, 10);
    setTranchesState((prev) => ({
      ...prev,
      [trancheId]: nextCompleted
        ? { completed: true, completedAt: todayIso }
        : { completed: false },
    }));
    setActionError(null);
    startTransition(async () => {
      try {
        await togglePlanPacTranche(trancheId, nextCompleted);
      } catch (err) {
        setTranchesState((prev) => ({
          ...prev,
          [trancheId]: prevEntry ?? { completed: false },
        }));
        setActionError(
          err instanceof Error ? err.message : "Errore aggiornamento tranche",
        );
      }
    });
  }

  function handleAddReview(event: React.FormEvent) {
    event.preventDefault();
    if (data.readOnly || !reviewNote.trim()) return;
    const noteToSave = reviewNote.trim();
    const typeToSave = reviewType;
    setActionError(null);
    startTransition(async () => {
      try {
        const created = await addPlanReviewEntry(typeToSave, noteToSave);
        setReviewLog((prev) => [created, ...prev]);
        setReviewNote("");
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Errore salvataggio controllo",
        );
      }
    });
  }

  function handleDeleteReview(entryId: string) {
    if (data.readOnly) return;
    const previous = reviewLog;
    setReviewLog((prev) => prev.filter((item) => item.id !== entryId));
    setActionError(null);
    startTransition(async () => {
      try {
        await deletePlanReviewEntry(entryId);
      } catch (err) {
        setReviewLog(previous);
        setActionError(
          err instanceof Error ? err.message : "Errore eliminazione voce",
        );
      }
    });
  }

  const buildLabel =
    managedFutures.target?.instrument ?? "Pilastro Difensivo";
  const buildShortCode =
    managedFutures.target?.matchTickers[0] ?? "Difesa";

  const mfBadge =
    managedFutures.status === "in_band"
      ? {
          text: "In banda",
          cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
          advice: "Quota in equilibrio: prosegui con il 100% del PAC sul Core.",
        }
      : managedFutures.status === "building"
        ? {
            text: "In costruzione",
            cls: "border-accent/30 bg-accent/10 text-accent",
            advice: `Mancano ~${formatEur(managedFutures.eurToTargetWithInflow)} per raggiungere il target ${formatPercentPoints(managedFutures.targetPct)} (con nuovi flussi).`,
          }
        : managedFutures.status === "low_band"
          ? {
              text: "Banda bassa",
              cls: "border-amber-500/30 bg-amber-500/10 text-amber-300",
              advice: `Sotto il ${formatPercentPoints(managedFutures.bandMinSoftPct)}: valuta una tranche del PAC mensile o un acquisto semestrale su ${buildLabel}.`,
            }
          : {
              text: "Sopra banda",
              cls: "border-sky-500/30 bg-sky-500/10 text-sky-300",
              advice: `Ferma gli acquisti su ${buildLabel} e lascia crescere il Core Globale.`,
            };

  const cryptoBadge =
    cryptoRule.status === "on_target"
      ? {
          text: "Allineata",
          cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
          advice: `Esposizione crypto entro il target del ${formatPercentPoints(cryptoRule.targetPct)}.`,
        }
      : cryptoRule.status === "ready_to_trim"
        ? {
            text: "Riduzione attivabile",
            cls: "border-accent/30 bg-accent/10 text-accent",
            advice: `${cryptoRule.trimTargetLabel} è in positivo: puoi ridurre di ~${formatEur(cryptoRule.suggestedTrimEur)} e spostare su Core o ${buildLabel}.`,
          }
        : {
            text: "In attesa (P/L negativo)",
            cls: "border-amber-500/30 bg-amber-500/10 text-amber-300",
            advice:
              "Sopra target ma in perdita: non forzare vendite. Rivaluta al check annuale (trigger anti-stallo).",
          };

  const maxBarPct = Math.max(
    ...data.rows.map((r) => Math.max(r.actualWeightPct, r.target.targetPct)),
    ...data.unplannedPositions.map((p) => p.weightPct),
    10,
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold text-zinc-100">
              {params.title}
            </h1>
            <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent">
              {params.horizon}
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            Confronto live sul portafoglio complessivo
            {data.portfolioCount > 1
              ? ` (${data.portfolioCount} broker uniti: ${data.portfolioNames.join(", ")})`
              : ""}
            {" · "}Ultimo sync: {formatDateTime(data.syncedAt)}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono">
            Locale · fuori da Git · #{data.sourceHash.slice(0, 7)}
          </span>
        </div>
      </div>

      {/* Unsynced local changes notice */}
      {data.localUnsyncedChanges && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <strong>Modifiche locali rilevate</strong> in{" "}
          <code className="rounded bg-amber-950/60 px-1.5 py-0.5 font-mono text-xs">
            investment-plan/
          </code>
          : esegui{" "}
          <code className="rounded bg-amber-950/60 px-1.5 py-0.5 font-mono text-xs">
            npm run plan:sync
          </code>{" "}
          per riportarle nella pagina e sul database.
        </div>
      )}

      {actionError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {actionError}
        </div>
      )}

      {/* Hero KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            Portafoglio Investito
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-zinc-100">
            {formatEur(totals.investedEur)}
          </p>
          <p
            className={`mt-1 font-mono text-xs tabular-nums ${
              totals.plEur >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            P/L {totals.plEur >= 0 ? "+" : ""}
            {formatEur(totals.plEur)} ({totals.plPct >= 0 ? "+" : ""}
            {formatPct(totals.plPct)})
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            Liquidità Separata
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-zinc-100">
            {formatEur(drawdown.cashEur)}
          </p>
          <p
            className={`mt-1 font-mono text-xs tabular-nums ${
              drawdown.cashDeltaEur >= 0 ? "text-emerald-400" : "text-amber-400"
            }`}
          >
            Target {formatEur(drawdown.cashReserveTargetEur)} ·{" "}
            {drawdown.cashDeltaEur >= 0
              ? `+${formatEur(drawdown.cashDeltaEur)} sopra riserva`
              : `da integrare ${formatEur(Math.abs(drawdown.cashDeltaEur))}`}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            Pavimento Drawdown (-{drawdown.maxDrawdownPct}%)
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-zinc-100">
            {formatEur(drawdown.globalFloorEur)}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Su {formatEur(drawdown.liquidWealthEur)} liquidi · Portafoglio regge{" "}
            <span className="font-mono tabular-nums text-zinc-200">
              {formatPercentPoints(drawdown.sustainablePortfolioDrawdownPct)}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            PAC Mensile
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-accent">
            {formatEur(pacSuggestion.budgetEur)}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            {formatEur(params.monthlyPacEur * 12)}/anno ·{" "}
            <span className="text-zinc-200">
              {pacSuggestion.activePhase === "build"
                ? `Fase 1 (${pacSuggestion.completedTranchesCount}/${pacSuggestion.totalTranchesCount} tranche)`
                : "Regime ordinario"}
            </span>
          </p>
        </div>
      </div>

      {/* Portfolio Target Goal & Progress */}
      {goalProgress && <GoalProgressSection goal={goalProgress} />}

      {/* Live Operational Signals */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* 1. Managed Futures Band */}
        <section className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                  1 · Bande {buildLabel}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-zinc-100">
                  {formatPercentPoints(managedFutures.actualWeightPct)}
                  <span className="ml-2 text-sm font-normal text-zinc-500">
                    / {formatPercentPoints(managedFutures.targetPct)}
                  </span>
                </p>
              </div>
              <span
                className={`rounded-md border px-2 py-0.5 text-xs font-medium ${mfBadge.cls}`}
              >
                {mfBadge.text}
              </span>
            </div>

            <p className="mt-1 font-mono text-xs tabular-nums text-zinc-400">
              Valore attuale: {formatEur(managedFutures.actualValueEur)}
            </p>

            <ManagedFuturesBandBar
              actualPct={managedFutures.actualWeightPct}
              minPct={managedFutures.bandMinPct}
              minSoftPct={managedFutures.bandMinSoftPct}
              targetPct={managedFutures.targetPct}
              maxSoftPct={managedFutures.bandMaxSoftPct}
              maxPct={managedFutures.bandMaxPct}
            />
          </div>

          <p className="mt-4 border-t border-zinc-800 pt-3 text-xs leading-relaxed text-zinc-300">
            {mfBadge.advice}
          </p>
        </section>

        {/* 2. Crypto Rule */}
        <section className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                  2 · Regola Crypto
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-zinc-100">
                  {formatPercentPoints(cryptoRule.totalCryptoWeightPct)}
                  <span className="ml-2 text-sm font-normal text-zinc-500">
                    / {formatPercentPoints(cryptoRule.targetPct)}
                  </span>
                </p>
              </div>
              <span
                className={`rounded-md border px-2 py-0.5 text-xs font-medium ${cryptoBadge.cls}`}
              >
                {cryptoBadge.text}
              </span>
            </div>

            <div className="mt-3 space-y-1.5 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Esposizione totale crypto</span>
                <span className="font-mono tabular-nums text-zinc-200">
                  {formatEur(cryptoRule.totalCryptoValueEur)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">
                  P/L {cryptoRule.trimTargetLabel}
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    cryptoRule.trimTargetPlEur >= 0
                      ? "text-emerald-400"
                      : "text-rose-400"
                  }`}
                >
                  {cryptoRule.trimTargetPlEur >= 0 ? "+" : ""}
                  {formatEur(cryptoRule.trimTargetPlEur)}
                  {cryptoRule.trimTargetPlPct != null
                    ? ` (${cryptoRule.trimTargetPlPct >= 0 ? "+" : ""}${formatPct(cryptoRule.trimTargetPlPct)})`
                    : ""}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Eccedenza rispetto al target</span>
                <span className="font-mono tabular-nums text-zinc-200">
                  {cryptoRule.excessPp > 0 ? "+" : ""}
                  {formatPercentPoints(cryptoRule.excessPp)} (
                  {formatEur(cryptoRule.excessEur)})
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2 border-t border-zinc-800 pt-3">
            {cryptoRule.status !== "on_target" && (
              <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300">
                Stop nuovi acquisti crypto finché esposizione &gt;{" "}
                {formatPercentPoints(cryptoRule.targetPct, 0)}
              </div>
            )}
            <p className="text-xs leading-relaxed text-zinc-300">
              {cryptoBadge.advice}
            </p>
          </div>
        </section>

        {/* 3. Next PAC Suggestion */}
        <section className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                  3 · Prossimo PAC Consigliato
                </p>
                <p className="mt-1 text-sm font-semibold text-zinc-100">
                  {pacSuggestion.phaseLabel}
                </p>
              </div>
              <span className="rounded-md border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-accent">
                {formatEur(pacSuggestion.budgetEur)}
              </span>
            </div>

            <ul className="mt-3 space-y-2">
              {pacSuggestion.allocations.map((item) => (
                <li
                  key={item.label}
                  className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-100">
                      {item.label}
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-accent">
                      {formatEur(item.amountEur)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {item.reason}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-4 border-t border-zinc-800 pt-3 text-xs leading-relaxed text-zinc-400">
            Nasdaq 100 e S&amp;P 500 bloccati a 0 € nei nuovi versamenti per
            ridurre la sovrapposizione USA/Tech.
          </p>
        </section>
      </div>

      {/* Target vs Actual Allocation Table */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900">
        <div className="flex flex-col gap-1 border-b border-zinc-800 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              Allocazione Target vs Reale
            </h2>
            <p className="text-xs text-zinc-400">
              Pesi target da{" "}
              <code className="font-mono text-zinc-300">
                portafoglio_target.csv
              </code>{" "}
              confrontati in tempo reale con le posizioni aggregate di Thrust.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-accent" />
              Peso reale
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-0.5 bg-zinc-200" />
              Target
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-500">
                <th className="px-5 py-3 font-medium">Strumento</th>
                <th className="px-3 py-3 font-medium">Ruolo</th>
                <th className="px-3 py-3 text-right font-medium">Valore</th>
                <th className="px-3 py-3 text-right font-medium">Reale</th>
                <th className="px-3 py-3 text-right font-medium">Target</th>
                <th className="w-40 px-3 py-3 font-medium">Avanzamento</th>
                <th className="px-3 py-3 text-right font-medium">
                  Scostamento
                </th>
                <th className="px-5 py-3 text-right font-medium">P/L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {data.rows.map((row) => {
                const roleMeta = {
                  label: t.plan.roles[row.target.role],
                  badgeClass: ROLE_BADGE_CLASS[row.target.role],
                };
                const driftAbs = Math.abs(row.driftPp);
                const driftColor =
                  row.target.role === "hold"
                    ? row.driftPp <= 0.25
                      ? "text-emerald-400"
                      : "text-amber-300"
                    : driftAbs < 0.75
                      ? "text-emerald-400"
                      : row.driftPp < 0
                        ? "text-sky-300"
                        : "text-amber-300";

                const actualWidth = `${Math.min(100, (row.actualWeightPct / maxBarPct) * 100)}%`;
                const targetPos = `${Math.min(100, (row.target.targetPct / maxBarPct) * 100)}%`;

                return (
                  <tr
                    key={row.target.id}
                    className="transition-colors hover:bg-zinc-800/30"
                  >
                    <td className="px-5 py-3.5 align-top">
                      <div className="font-medium text-zinc-100">
                        {row.target.instrument}
                      </div>
                      <div className="mt-0.5 text-xs text-zinc-500">
                        {row.target.category}
                        {row.target.note ? ` · ${row.target.note}` : ""}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-top">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${roleMeta.badgeClass}`}
                      >
                        {roleMeta.label}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top font-mono tabular-nums text-zinc-200">
                      {formatEur(row.actualValueEur)}
                      <div className="mt-0.5 text-[11px] text-zinc-500">
                        Target {formatEur(row.targetValueEur)}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top font-mono font-semibold tabular-nums text-zinc-100">
                      {formatPercentPoints(row.actualWeightPct)}
                    </td>
                    <td className="px-3 py-3.5 text-right align-top font-mono tabular-nums text-zinc-400">
                      {formatPercentPoints(row.target.targetPct)}
                    </td>
                    <td className="px-3 py-3.5 align-middle">
                      <div className="relative h-2 w-full rounded-full bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-accent/85"
                          style={{ width: actualWidth }}
                        />
                        <div
                          className="absolute -top-0.5 h-3 w-0.5 bg-zinc-100"
                          style={{ left: targetPos }}
                          title={`Target ${formatPercentPoints(row.target.targetPct)}`}
                        />
                      </div>
                    </td>
                    <td
                      className={`px-3 py-3.5 text-right align-top font-mono tabular-nums ${driftColor}`}
                    >
                      <div>
                        {row.driftPp >= 0 ? "+" : ""}
                        {formatPercentPoints(row.driftPp)}
                      </div>
                      <div className="mt-0.5 text-[11px] opacity-80">
                        {row.driftEur >= 0 ? "+" : ""}
                        {formatEur(row.driftEur)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right align-top font-mono tabular-nums">
                      {row.actualLoadEur > 0 ? (
                        <div
                          className={
                            row.actualPlEur >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                          }
                        >
                          <div>
                            {row.actualPlEur >= 0 ? "+" : ""}
                            {formatEur(row.actualPlEur)}
                          </div>
                          {row.actualPlPct != null && (
                            <div className="mt-0.5 text-[11px] opacity-80">
                              {row.actualPlPct >= 0 ? "+" : ""}
                              {formatPct(row.actualPlPct)}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* Out-of-plan live positions */}
              {data.unplannedPositions.map((pos) => (
                <tr
                  key={`${pos.isin ?? pos.symbol ?? pos.title}`}
                  className="bg-zinc-950/30 transition-colors hover:bg-zinc-800/30"
                >
                  <td className="px-5 py-3 align-top">
                    <div className="font-medium text-zinc-300">{pos.title}</div>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {pos.isin ?? pos.symbol ?? "Posizione extra"} · Non inclusa
                      in portafoglio_target.csv
                    </div>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <span className="inline-flex rounded-md border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-xs font-medium text-zinc-400">
                      Fuori piano
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right align-top font-mono tabular-nums text-zinc-300">
                    {formatEur(pos.valueEur)}
                  </td>
                  <td className="px-3 py-3 text-right align-top font-mono tabular-nums text-zinc-300">
                    {formatPercentPoints(pos.weightPct)}
                  </td>
                  <td className="px-3 py-3 text-right align-top font-mono tabular-nums text-zinc-500">
                    0,0%
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <div className="relative h-2 w-full rounded-full bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-zinc-500"
                        style={{
                          width: `${Math.min(100, (pos.weightPct / maxBarPct) * 100)}%`,
                        }}
                      />
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right align-top font-mono tabular-nums text-zinc-400">
                    +{formatPercentPoints(pos.weightPct)}
                    <div className="mt-0.5 text-[11px] text-zinc-500">
                      +{formatEur(pos.valueEur)}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-right align-top font-mono tabular-nums">
                    <div
                      className={
                        pos.plEur >= 0 ? "text-emerald-400" : "text-rose-400"
                      }
                    >
                      <div>
                        {pos.plEur >= 0 ? "+" : ""}
                        {formatEur(pos.plEur)}
                      </div>
                      <div className="mt-0.5 text-[11px] opacity-80">
                        {pos.plPct >= 0 ? "+" : ""}
                        {formatPct(pos.plPct)}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-zinc-800 bg-zinc-950/50 font-mono text-xs font-semibold tabular-nums text-zinc-200">
                <td className="px-5 py-3 font-sans" colSpan={2}>
                  Totale portafoglio investito
                </td>
                <td className="px-3 py-3 text-right">
                  {formatEur(totals.investedEur)}
                </td>
                <td className="px-3 py-3 text-right">100,0%</td>
                <td className="px-3 py-3 text-right text-zinc-400">
                  {formatPercentPoints(totals.targetSumPct)}
                </td>
                <td className="px-3 py-3" />
                <td className="px-3 py-3 text-right text-zinc-500">—</td>
                <td
                  className={`px-5 py-3 text-right ${
                    totals.plEur >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {totals.plEur >= 0 ? "+" : ""}
                  {formatEur(totals.plEur)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* PAC Plan & Cadences + Review Log */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left: PAC Phases */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Piano PAC · {params.horizon}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Spunta le tranche completate per aggiornare automaticamente il
                prossimo PAC consigliato.
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-zinc-400">
              {pacSuggestion.completedTranchesCount}/{tranches.length} Fase 1
            </span>
          </div>

          {tranches.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                Fase 1 · Costruzione {buildLabel}
              </p>
              {tranches.map((tranche) => {
                const state = tranchesState[tranche.id];
                const done = Boolean(state?.completed);
                const isCurrent = pacSuggestion.activeTranche?.id === tranche.id;
                return (
                  <label
                    key={tranche.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                      done
                        ? "border-emerald-500/25 bg-emerald-500/5"
                        : isCurrent
                          ? "border-accent/40 bg-accent/5"
                          : "border-zinc-800 bg-zinc-950/50 hover:border-zinc-700"
                    } ${data.readOnly ? "cursor-default" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={done}
                      disabled={data.readOnly || isPending}
                      onChange={() => handleTrancheToggle(tranche.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#DFFF00]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-sm font-medium ${
                            done
                              ? "text-zinc-400 line-through"
                              : "text-zinc-100"
                          }`}
                        >
                          {tranche.note}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-zinc-300">
                          {tranche.managedFuturesEur > 0
                            ? `${buildShortCode} ${formatEur(tranche.managedFuturesEur)}`
                            : ""}
                          {tranche.managedFuturesEur > 0 &&
                          tranche.coreGlobalEur > 0
                            ? " + "
                            : ""}
                          {tranche.coreGlobalEur > 0
                            ? `Core ${formatEur(tranche.coreGlobalEur)}`
                            : ""}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {done && state?.completedAt
                          ? `Completata il ${formatDate(state.completedAt)}`
                          : isCurrent
                            ? "Prossima tranche attiva"
                            : tranche.condition}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          {recurringEntries.length > 0 && (
            <div className="mt-5 space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                Fase 2 · Regime Ordinario Ricorrente
              </p>
              {recurringEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-zinc-100">
                      {entry.phase}
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-accent">
                      {formatEur(entry.budgetEur)}/mese
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{entry.note}</p>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {entry.condition}
                  </p>
                </div>
              ))}
            </div>
          )}

          {params.pacOptionBNote && (
            <p className="mt-4 rounded-lg border border-zinc-800/80 bg-zinc-950/40 px-3 py-2 text-xs text-zinc-400">
              {params.pacOptionBNote}
            </p>
          )}
        </section>

        {/* Right: Cadences & Review Log */}
        <section className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              Cadenze di Controllo &amp; Registro
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Controlli periodici senza scadenza annuale per mantenere il piano
              allineato nel tempo.
            </p>

            {cadenceEntries.length > 0 && (
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {cadenceEntries.map((cadence) => {
                  const highlight =
                    (/semestr/i.test(cadence.phase) && isSemiAnnualMonth) ||
                    (/annual/i.test(cadence.phase) && isAnnualMonth);
                  return (
                    <div
                      key={cadence.id}
                      className={`rounded-lg border p-3 ${
                        highlight
                          ? "border-accent/40 bg-accent/5"
                          : "border-zinc-800 bg-zinc-950/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-100">
                          {cadence.phase}
                        </span>
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-300">
                          {cadence.condition}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                        {cadence.note}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Review Log Form */}
            {!data.readOnly && (
              <form
                onSubmit={handleAddReview}
                className="mt-5 space-y-2 border-t border-zinc-800 pt-4"
              >
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                  Registra un controllo o un versamento
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    value={reviewType}
                    onChange={(e) =>
                      setReviewType(e.target.value as PlanReviewEntryType)
                    }
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 focus:border-accent focus:outline-none"
                  >
                    <option value="pac">{t.plan.reviewTypes.pac}</option>
                    <option value="semestrale">
                      {t.plan.reviewTypes.semestrale}
                    </option>
                    <option value="annuale">{t.plan.reviewTypes.annuale}</option>
                    <option value="nota">{t.plan.reviewTypes.nota}</option>
                  </select>
                  <input
                    type="text"
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder={`Es. Eseguita tranche PAC su ${buildShortCode}...`}
                    className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isPending || !reviewNote.trim()}
                    className="btn-primary rounded-lg px-3.5 py-2 text-xs"
                  >
                    Salva
                  </button>
                </div>
              </form>
            )}

            {/* Review Log History */}
            <div className="mt-4 space-y-2">
              {reviewLog.length === 0 ? (
                <p className="rounded-lg border border-dashed border-zinc-800 py-4 text-center text-xs text-zinc-500">
                  Nessun controllo registrato finora.
                </p>
              ) : (
                <ul className="max-h-52 space-y-2 overflow-y-auto pr-1">
                  {reviewLog.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-zinc-400">
                            {formatDate(entry.date)}
                          </span>
                          <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                            {t.plan.reviewTypes[entry.type]}
                          </span>
                        </div>
                        <p className="mt-1 text-zinc-200">{entry.note}</p>
                      </div>
                      {!data.readOnly && (
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(entry.id)}
                          disabled={isPending}
                          className="shrink-0 cursor-pointer text-zinc-500 transition-colors hover:text-rose-400"
                          title="Elimina voce"
                        >
                          ✕
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Checklist + Rules & Objectives */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Interactive Pre-order Checklist */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-zinc-100">
              Checklist Pre-Ordine
            </h2>
            <span className="font-mono text-xs tabular-nums text-zinc-400">
              {completedChecklistCount}/{document.checklist.length}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            Verifiche operative prima di eseguire gli ordini del piano.
          </p>

          <ul className="mt-4 space-y-2.5">
            {document.checklist.map((item) => {
              const checked = Boolean(checklist[item.id]);
              return (
                <li key={item.id}>
                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                      checked
                        ? "border-emerald-500/25 bg-emerald-500/5 text-zinc-400"
                        : "border-zinc-800 bg-zinc-950/50 text-zinc-200 hover:border-zinc-700"
                    } ${data.readOnly ? "cursor-default" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={data.readOnly || isPending}
                      onChange={() => handleChecklistToggle(item.id)}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 cursor-pointer accent-[#DFFF00]"
                    />
                    <span className={checked ? "line-through" : ""}>
                      <FormattedInlineText text={item.label} />
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          {document.objectives.length > 0 && (
            <div className="mt-6 border-t border-zinc-800 pt-4">
              <h3 className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                Obiettivi del Piano
              </h3>
              <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-300">
                {document.objectives.map((objective, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="font-mono text-accent">{idx + 1}.</span>
                    <span>
                      <FormattedInlineText text={objective} />
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>

        {/* Rules from regole_gestione.md */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Regole di Gestione
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Sincronizzate da{" "}
                <code className="font-mono text-zinc-300">
                  investment-plan/regole_gestione.md
                </code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRawDocs((prev) => !prev)}
              className="cursor-pointer rounded-md border border-zinc-700 bg-zinc-800/70 px-2.5 py-1 text-xs text-zinc-300 transition-colors hover:bg-zinc-800"
            >
              {showRawDocs ? "Nascondi sorgente" : "Vedi sorgente"}
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {document.ruleSections.map((section) => (
              <div
                key={section.id}
                className="rounded-lg border border-zinc-800/90 bg-zinc-950/60 p-4"
              >
                <h3 className="text-sm font-semibold text-zinc-100">
                  {section.title}
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-zinc-300">
                  {section.items.map((item, index) => (
                    <li key={index} className="flex gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                      <span>
                        <FormattedInlineText text={item} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {showRawDocs && (
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-zinc-800 pt-4 md:grid-cols-2">
              <div>
                <p className="mb-1.5 font-mono text-xs text-zinc-400">
                  README.md
                </p>
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
                  {document.readmeMarkdown}
                </pre>
              </div>
              <div>
                <p className="mb-1.5 font-mono text-xs text-zinc-400">
                  regole_gestione.md
                </p>
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
                  {document.rulesMarkdown}
                </pre>
              </div>
            </div>
          )}

          {/* Update Workflow Reminder */}
          <div className="mt-5 flex flex-col gap-2 rounded-lg border border-zinc-800 bg-zinc-950/50 px-4 py-3 text-xs text-zinc-400 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-medium text-zinc-200">
                Flusso di modifica del piano:
              </span>{" "}
              aggiorna prima i file locali in{" "}
              <code className="font-mono text-zinc-300">investment-plan/</code>{" "}
              (mai pushati su GitHub), poi sincronizza su Thrust.
            </div>
            <code className="shrink-0 rounded bg-zinc-900 px-2 py-1 font-mono text-accent">
              npm run plan:sync
            </code>
          </div>
        </section>
      </div>
    </div>
  );
}

export function InvestmentPlanView({ data }: { data: InvestmentPlanPageData }) {
  if (!data.hasPlan) {
    return <EmptyPlanState localPlanExists={data.localPlanExists} />;
  }
  return <PlanContent data={data} />;
}
