/** Shared quote freshness / rate-limit policy (server + client). */

/** Quotes older than this are stale and eligible for a provider fetch. */
export const QUOTE_STALE_AFTER_MS = 5 * 60 * 1000;

/** Minimum gap between successful Yahoo/CoinGecko pulls (warm instance). */
export const MIN_FETCH_INTERVAL_MS = 5 * 60 * 1000;

/** Client auto-refresh cadence while the dashboard tab is visible. */
export const AUTO_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

/** After a provider 429, wait this long before the next auto attempt. */
export const AUTO_REFRESH_BACKOFF_MS = 20 * 60 * 1000;
