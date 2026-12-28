"use client";

import { useI18n } from "@/components/I18nProvider";
import type { Locale } from "@/lib/i18n";

const OPTIONS: { id: Locale; label: string }[] = [
  { id: "it", label: "IT" },
  { id: "en", label: "EN" },
];

export function LanguageSwitcher() {
  const { locale, setLocale, isPending, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.nav.language}
      className="inline-flex h-8 shrink-0 items-center rounded-md border border-zinc-700 bg-zinc-800/60 p-0.5 text-xs"
    >
      {OPTIONS.map((option) => {
        const active = locale === option.id;
        return (
          <button
            key={option.id}
            type="button"
            disabled={isPending}
            aria-pressed={active}
            onClick={() => setLocale(option.id)}
            className={`cursor-pointer rounded px-2 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-60 ${
              active
                ? "bg-zinc-700 text-accent"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
