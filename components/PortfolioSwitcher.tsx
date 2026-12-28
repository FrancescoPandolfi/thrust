"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useI18n } from "@/components/I18nProvider";
import {
  CheckIcon,
  ChevronDownIcon,
  LayersIcon,
  PlusIcon,
} from "@/components/icons/ActionIcons";
import {
  createPortfolioAction,
  setAggregateViewAction,
  switchPortfolioAction,
} from "@/lib/actions/portfolios";
import type { PortfolioSummary, PortfolioViewContext } from "@/lib/portfolios";

type Props = {
  portfolios: PortfolioSummary[];
  context: PortfolioViewContext | null;
};

export function PortfolioSwitcher({ portfolios, context }: Props) {
  const router = useRouter();
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showCustomMix, setShowCustomMix] = useState(false);
  const [createName, setCreateName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [selectedAggregate, setSelectedAggregate] = useState<Set<string>>(
    () =>
      new Set(
        context?.viewMode === "aggregate"
          ? context.aggregatePortfolioIds
          : portfolios.map((p) => p.id),
      ),
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const isAggregate = context?.viewMode === "aggregate";
  const allPortfolioIds = portfolios.map((p) => p.id);
  const isAllCombined =
    isAggregate &&
    portfolios.length >= 2 &&
    allPortfolioIds.every((id) => context.aggregatePortfolioIds.includes(id));

  const isLoading = busy || pending;

  useEffect(() => {
    if (!open) return;

    function closeMenu() {
      setOpen(false);
      setShowCreate(false);
      setShowCustomMix(false);
      setError(null);
    }

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        closeMenu();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeMenu();
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const activeLabel = isAggregate
    ? isAllCombined
      ? t.switcher.allPortfolios
      : t.switcher.combinedCount(context.aggregatePortfolioIds.length)
    : (context?.name ?? t.nav.portfolio);

  function refresh() {
    startTransition(() => {
      router.refresh();
    });
  }

  function closeAndReset() {
    setOpen(false);
    setShowCreate(false);
    setShowCustomMix(false);
    setError(null);
  }

  async function handleSwitch(portfolioId: string) {
    if (!isAggregate && context?.id === portfolioId) {
      closeAndReset();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await switchPortfolioAction(portfolioId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      closeAndReset();
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCombineIds(ids: string[]) {
    if (ids.length < 2) return;
    setBusy(true);
    setError(null);
    try {
      const result = await setAggregateViewAction(ids);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSelectedAggregate(new Set(ids));
      closeAndReset();
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.set("name", createName);
      const result = await createPortfolioAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setCreateName("");
      closeAndReset();
      refresh();
    } finally {
      setBusy(false);
    }
  }

  function toggleAggregateId(id: string) {
    setSelectedAggregate((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (portfolios.length === 0) return null;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        disabled={isLoading}
        onClick={() => {
          if (!open) {
            setSelectedAggregate(
              new Set(
                isAggregate ? context.aggregatePortfolioIds : allPortfolioIds,
              ),
            );
          }
          setOpen((v) => !v);
        }}
        className={`flex h-8 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-sm transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
          isAggregate
            ? "border-accent/40 bg-accent/10 text-accent hover:bg-accent/15"
            : "border-zinc-700 bg-zinc-800/60 text-zinc-200 hover:bg-zinc-800"
        }`}
      >
        {isAggregate && <LayersIcon className="h-3.5 w-3.5 shrink-0" />}
        <span className="max-w-[140px] truncate font-medium sm:max-w-[180px]">
          {activeLabel}
        </span>
        {isLoading ? (
          <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent opacity-70" />
        ) : (
          <ChevronDownIcon
            className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 p-1.5 shadow-2xl"
        >
          {portfolios.length >= 2 && (
            <>
              <button
                type="button"
                role="menuitem"
                disabled={isLoading}
                onClick={() => {
                  if (isAllCombined) {
                    closeAndReset();
                    return;
                  }
                  void handleCombineIds(allPortfolioIds);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors disabled:opacity-60 ${
                  isAllCombined
                    ? "bg-zinc-800/80 font-medium text-accent"
                    : "text-zinc-200 hover:bg-zinc-800/60"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <LayersIcon
                    className={`h-4 w-4 shrink-0 ${
                      isAllCombined ? "text-accent" : "text-zinc-400"
                    }`}
                  />
                  <span className="truncate">{t.switcher.allPortfolios}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="font-mono text-[11px] text-zinc-500">
                    {portfolios.length}
                  </span>
                  {isAllCombined && <CheckIcon className="h-4 w-4" />}
                </span>
              </button>

              {portfolios.length >= 3 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomMix((v) => !v);
                    setShowCreate(false);
                  }}
                  className="mt-0.5 flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-400 transition-colors hover:bg-zinc-800/50 hover:text-zinc-200"
                >
                  <span>{t.switcher.customCombination}</span>
                  {isAggregate && !isAllCombined && (
                    <span className="font-mono text-[11px] text-accent">
                      {t.switcher.activeCount(context.aggregatePortfolioIds.length)}
                    </span>
                  )}
                </button>
              )}

              {showCustomMix && portfolios.length >= 3 && (
                <div className="mt-1 space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-2.5">
                  <div className="space-y-1.5">
                    {portfolios.map((portfolio) => (
                      <label
                        key={portfolio.id}
                        className="flex cursor-pointer items-center gap-2 text-xs text-zinc-200"
                      >
                        <input
                          type="checkbox"
                          checked={selectedAggregate.has(portfolio.id)}
                          onChange={() => toggleAggregateId(portfolio.id)}
                          className="h-3.5 w-3.5 rounded border-zinc-600 bg-zinc-900 accent-[#DFFF00]"
                        />
                        <span className="truncate">{portfolio.name}</span>
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={isLoading || selectedAggregate.size < 2}
                    onClick={() => void handleCombineIds([...selectedAggregate])}
                    className="btn-primary w-full rounded-md px-2.5 py-1.5 text-xs"
                  >
                    {t.switcher.combineCount(selectedAggregate.size)}
                  </button>
                </div>
              )}

              <div className="my-1.5 border-t border-zinc-800" />
            </>
          )}

          <div className="space-y-0.5">
            {portfolios.map((portfolio) => {
              const isActiveSingle = !isAggregate && context?.id === portfolio.id;
              const isInAggregate =
                isAggregate &&
                context.aggregatePortfolioIds.includes(portfolio.id);

              return (
                <button
                  key={portfolio.id}
                  type="button"
                  role="menuitem"
                  disabled={isLoading}
                  onClick={() => void handleSwitch(portfolio.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors disabled:opacity-60 ${
                    isActiveSingle
                      ? "bg-zinc-800/80 font-medium text-accent"
                      : "text-zinc-200 hover:bg-zinc-800/60"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isActiveSingle || isInAggregate
                          ? "bg-accent"
                          : "bg-zinc-700"
                      }`}
                    />
                    <span className="truncate">{portfolio.name}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {portfolio.role === "viewer" && (
                      <span className="text-[10px] uppercase tracking-wide text-zinc-500">
                        {t.roles.viewShort}
                      </span>
                    )}
                    {isActiveSingle && <CheckIcon className="h-4 w-4" />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="my-1.5 border-t border-zinc-800" />

          {!showCreate ? (
            <button
              type="button"
              onClick={() => {
                setShowCreate(true);
                setShowCustomMix(false);
                setError(null);
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-800/60 hover:text-zinc-200"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              {t.switcher.newPortfolio}
            </button>
          ) : (
            <form onSubmit={handleCreate} className="space-y-2 p-1.5">
              <input
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder={t.switcher.portfolioNamePlaceholder}
                autoFocus
                required
                className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
              />
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary flex-1 rounded-md px-2.5 py-1.5 text-xs"
                >
                  {t.common.create}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setCreateName("");
                    setError(null);
                  }}
                  className="cursor-pointer rounded-md border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                >
                  {t.common.cancel}
                </button>
              </div>
            </form>
          )}

          {error && (
            <p className="px-2.5 pb-1.5 pt-1 text-xs text-rose-400">{error}</p>
          )}
        </div>
      )}
    </div>
  );
}
