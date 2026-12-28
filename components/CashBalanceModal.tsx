"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/components/I18nProvider";
import { addCashBalance, updateCashBalance } from "@/lib/actions/cash";
import { formatNumber, parseDecimal } from "@/lib/format";
import { CASH_KINDS, type CashBalance, type CashKind } from "@/lib/schema";

type Props = {
  mode: "add" | "edit";
  balance?: CashBalance;
  onClose: () => void;
};

export function CashBalanceModal({ mode, balance, onClose }: Props) {
  const router = useRouter();
  const { t } = useI18n();
  const formId = useId();
  const labelId = `${formId}-label`;
  const kindId = `${formId}-kind`;
  const rateId = `${formId}-rate`;
  const amountId = `${formId}-amount`;

  const [label, setLabel] = useState(balance?.label ?? "");
  const [kind, setKind] = useState<CashKind | "">(balance?.kind ?? "");
  const [interestRate, setInterestRate] = useState(() =>
    balance?.interestRatePct != null
      ? formatNumber(Number.parseFloat(balance.interestRatePct), 2)
      : "",
  );
  const [amount, setAmount] = useState(() =>
    balance ? formatNumber(Number.parseFloat(balance.amountEur), 2) : "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  const canSave = label.trim() !== "" && amount.trim() !== "";

  function animateClose() {
    setClosing(true);
    window.setTimeout(onClose, 150);
  }

  function requestClose() {
    if (saving || closing) return;
    animateClose();
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        requestClose();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [saving, closing]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSave) return;

    setSaving(true);
    setError(null);

    try {
      const trimmedLabel = label.trim();
      const parsedAmount = parseDecimal(amount);
      const parsedRate =
        interestRate.trim() !== "" ? parseDecimal(interestRate) : null;
      const options = {
        kind: kind || null,
        interestRatePct: parsedRate,
      };

      if (mode === "add") {
        await addCashBalance(trimmedLabel, parsedAmount, options);
      } else if (balance) {
        await updateCashBalance(balance.id, trimmedLabel, parsedAmount, options);
      }

      router.refresh();
      setSaving(false);
      animateClose();
    } catch {
      setError(t.liquidity.errSave);
      setSaving(false);
    }
  }

  const backdropClass = closing ? "modal-backdrop-exit" : "modal-backdrop-enter";
  const panelClass = closing ? "modal-panel-exit" : "modal-panel-enter";
  const title =
    mode === "add" ? t.liquidity.modalAddTitle : t.liquidity.modalEditTitle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onClick={requestClose}
    >
      <div
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm ${backdropClass}`}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${formId}-title`}
        className={`relative w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-6 shadow-xl ${panelClass}`}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={`${formId}-title`} className="text-lg font-semibold text-zinc-100">
          {title}
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          {mode === "add"
            ? t.liquidity.modalAddSubtitle
            : t.liquidity.modalEditSubtitle}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor={labelId}
              className="mb-1.5 block text-sm font-medium text-zinc-400"
            >
              {t.liquidity.label}
            </label>
            <input
              id={labelId}
              value={label}
              disabled={saving}
              onChange={(event) => setLabel(event.target.value)}
              placeholder={t.liquidity.labelPlaceholder}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/50"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor={kindId}
                className="mb-1.5 block text-sm font-medium text-zinc-400"
              >
                {t.liquidity.kind}
              </label>
              <select
                id={kindId}
                value={kind}
                disabled={saving}
                onChange={(event) =>
                  setKind(event.target.value as CashKind | "")
                }
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/50"
              >
                <option value="">{t.cashKinds.none}</option>
                {CASH_KINDS.map((item) => (
                  <option key={item} value={item}>
                    {t.cashKinds[item]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={rateId}
                className="mb-1.5 block text-sm font-medium text-zinc-400"
              >
                {t.liquidity.interestRate}
              </label>
              <input
                id={rateId}
                type="text"
                inputMode="decimal"
                value={interestRate}
                disabled={saving}
                onChange={(event) => setInterestRate(event.target.value)}
                placeholder={t.liquidity.interestRatePlaceholder}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/50"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor={amountId}
              className="mb-1.5 block text-sm font-medium text-zinc-400"
            >
              {t.liquidity.amountEur}
            </label>
            <input
              id={amountId}
              type="text"
              inputMode="decimal"
              value={amount}
              disabled={saving}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0,00"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/50"
            />
          </div>

          {error && (
            <p className="text-sm text-rose-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={requestClose}
              className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !canSave}
              className="cursor-pointer rounded-lg bg-accent px-4 py-2 text-sm font-medium text-zinc-950 transition-[filter] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? t.common.saving
                : mode === "add"
                  ? t.common.add
                  : t.common.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
