"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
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
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [autoStatus, setAutoStatus] = useState<string | null>(null);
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
    if (typeof document !== "undefined" && document.visibilityState !== "visible") {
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
        setAutoStatus("Auto-refresh paused (provider limit). Retrying later.");
        return;
      }

      if (!response.ok) {
        backoffUntilRef.current = Date.now() + AUTO_REFRESH_BACKOFF_MS;
        setAutoStatus(data.error ?? "Auto-refresh failed. Retrying later.");
        return;
      }

      if (data.skippedDueToCooldown || data.didFetch === false) {
        setAutoStatus(null);
        return;
      }

      lastSuccessAtRef.current = Date.now();
      setAutoStatus("Prices updated automatically.");
      router.refresh();
    } catch {
      backoffUntilRef.current = Date.now() + AUTO_REFRESH_BACKOFF_MS;
      setAutoStatus("Auto-refresh failed. Retrying later.");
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
  }, [runAutoRefresh]);

  useEffect(() => {
    if (!autoStatus || !autoStatus.includes("updated")) return;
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
        setMessage(data.error ?? "Refresh failed. Try again in a few minutes.");
        return;
      }

      lastSuccessAtRef.current = Date.now();
      backoffUntilRef.current = 0;
      router.refresh();
      setMessage("Prices updated.");
    } catch {
      setMessage("Refresh failed. Try again in a few minutes.");
    } finally {
      setLoading(false);
    }
  }

  const statusMessage = message ?? autoStatus;

  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2">
      {statusMessage && (
        <p
          className={`max-w-[min(16rem,calc(100vw-3rem))] rounded-lg border border-zinc-800 bg-zinc-900/95 px-3 py-2 text-xs shadow-lg backdrop-blur ${
            statusMessage.includes("updated")
              ? "text-emerald-400"
              : "text-amber-400"
          }`}
          role="status"
        >
          {statusMessage}
        </p>
      )}
      <button
        type="button"
        onClick={refresh}
        disabled={loading}
        className="btn-primary rounded-lg px-4 py-2.5 text-sm shadow-[0_4px_24px_-4px_rgb(0_0_0/0.5),0_0_20px_-4px_rgb(223_255_0/0.35)]"
      >
        {loading ? "Refreshing…" : "Refresh prices"}
      </button>
      <p className="max-w-[12rem] text-right text-[10px] text-zinc-600">
        Auto every {Math.round(AUTO_REFRESH_INTERVAL_MS / 60_000)} min when tab
        is open
      </p>
    </div>
  );
}
