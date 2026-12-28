"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { RefreshIcon } from "@/components/icons/ActionIcons";
import { formatDateTime } from "@/lib/format";
import {
  AUTO_REFRESH_BACKOFF_MS,
  AUTO_REFRESH_INTERVAL_MS,
  QUOTE_STALE_AFTER_MS,
} from "@/lib/quote-refresh-policy";

type Props = {
  /** ISO timestamp of the newest cached quote when the page was rendered. */
  lastPriceUpdate?: string | null;
};

type QuotesPostResponse = {
  error?: string;
  rateLimited?: boolean;
  didFetch?: boolean;
  skippedDueToCooldown?: boolean;
};

export function RefreshPricesButton({ lastPriceUpdate = null }: Props) {
  const router = useRouter();
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(
    null,
  );
  const [autoStatus, setAutoStatus] = useState<{
    text: string;
    ok: boolean;
  } | null>(null);
  const lastSuccessAtRef = useRef<number | null>(
    lastPriceUpdate ? new Date(lastPriceUpdate).getTime() : null,
  );
  const backoffUntilRef = useRef(0);
  const inFlightRef = useRef(false);

  useEffect(() => {
    lastSuccessAtRef.current = lastPriceUpdate
      ? new Date(lastPriceUpdate).getTime()
      : lastSuccessAtRef.current;
  }, [lastPriceUpdate]);

  const runAutoRefresh = useEffectEvent(async () => {
    if (
      typeof document !== "undefined" &&
      document.visibilityState !== "visible"
    ) {
      return;
    }
    if (inFlightRef.current || loading) return;

    const now = Date.now();
    if (now < backoffUntilRef.current) return;

    const lastSuccess = lastSuccessAtRef.current;
    if (
      lastSuccess != null &&
      now - lastSuccess < QUOTE_STALE_AFTER_MS - 15_000
    ) {
      return;
    }

    inFlightRef.current = true;
    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "auto" }),
      });
      const data = (await response.json()) as QuotesPostResponse;

      if (response.status === 429 || data.rateLimited) {
        backoffUntilRef.current = Date.now() + AUTO_REFRESH_BACKOFF_MS;
        setAutoStatus({ text: t.refresh.autoPaused, ok: false });
        return;
      }

      if (!response.ok) {
        backoffUntilRef.current = Date.now() + AUTO_REFRESH_BACKOFF_MS;
        setAutoStatus({ text: data.error ?? t.refresh.autoFailed, ok: false });
        return;
      }

      if (data.skippedDueToCooldown || data.didFetch === false) {
        setAutoStatus(null);
        return;
      }

      lastSuccessAtRef.current = Date.now();
      setAutoStatus({ text: t.refresh.pricesUpdated, ok: true });
      router.refresh();
    } catch {
      backoffUntilRef.current = Date.now() + AUTO_REFRESH_BACKOFF_MS;
      setAutoStatus({ text: t.refresh.autoFailed, ok: false });
    } finally {
      inFlightRef.current = false;
    }
  });

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void runAutoRefresh();
    }, AUTO_REFRESH_INTERVAL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void runAutoRefresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    const startupId = window.setTimeout(() => {
      void runAutoRefresh();
    }, 8_000);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(startupId);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 4_000);
    return () => window.clearTimeout(id);
  }, [message]);

  useEffect(() => {
    if (!autoStatus || !autoStatus.ok) return;
    const id = window.setTimeout(() => setAutoStatus(null), 4_000);
    return () => window.clearTimeout(id);
  }, [autoStatus]);

  async function refresh() {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "manual" }),
      });
      const data = (await response.json()) as QuotesPostResponse;

      if (!response.ok) {
        if (data.rateLimited) {
          backoffUntilRef.current = Date.now() + AUTO_REFRESH_BACKOFF_MS;
        }
        setMessage({ text: data.error ?? t.refresh.refreshFailed, ok: false });
        return;
      }

      lastSuccessAtRef.current = Date.now();
      backoffUntilRef.current = 0;
      router.refresh();
      setMessage({ text: t.refresh.pricesUpdated, ok: true });
    } catch {
      setMessage({ text: t.refresh.refreshFailed, ok: false });
    } finally {
      setLoading(false);
    }
  }

  const statusMessage = message ?? autoStatus;
  const autoMinutes = Math.round(AUTO_REFRESH_INTERVAL_MS / 60_000);
  const lastUpdatedLabel = lastPriceUpdate
    ? t.refresh.updatedAt(formatDateTime(lastPriceUpdate))
    : "";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={refresh}
        disabled={loading}
        aria-label={t.refresh.refreshPrices}
        title={
          loading
            ? t.refresh.refreshing
            : `${t.refresh.refreshPrices}${lastUpdatedLabel}${t.refresh.autoEvery(autoMinutes)}`
        }
        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-700 bg-zinc-800/60 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        <RefreshIcon
          className={`h-4 w-4 ${loading ? "animate-spin text-accent" : ""}`}
        />
      </button>

      {statusMessage && (
        <p
          role="status"
          className={`absolute right-0 top-full z-50 mt-2 whitespace-nowrap rounded-lg border border-zinc-800 bg-zinc-900/95 px-3 py-1.5 text-xs shadow-xl backdrop-blur ${
            statusMessage.ok ? "text-emerald-400" : "text-amber-400"
          }`}
        >
          {statusMessage.text}
        </p>
      )}
    </div>
  );
}
