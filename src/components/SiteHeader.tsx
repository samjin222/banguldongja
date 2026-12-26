"use client";

import Link from "next/link";
import {
  LOCALE_FULL_LABEL,
  LOCALE_SHORT_LABEL,
  LOCALES,
  type Locale,
} from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/I18nProvider";

function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.nav.languageLabel}
      className="flex shrink-0 items-center gap-0.5 rounded-xl border border-slate-700/80 bg-slate-900/70 p-0.5 text-[11px] font-bold"
    >
      {LOCALES.map((code: Locale) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLocale(code)}
            aria-pressed={active}
            aria-label={LOCALE_FULL_LABEL[code]}
            title={LOCALE_FULL_LABEL[code]}
            className={`rounded-lg px-2 py-1 leading-none transition ${
              active
                ? "bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(232,193,104,0.35)]"
                : "text-slate-300 hover:bg-slate-800 hover:text-amber-200"
            }`}
          >
            {LOCALE_SHORT_LABEL[code]}
          </button>
        );
      })}
    </div>
  );
}

export default function SiteHeader() {
  const { t } = useI18n();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#060913]/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-2.5">
        <Link href="/" className="mr-auto flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/60 bg-amber-400/10 font-serif-ko text-lg font-black text-amber-200">
            命
          </span>
          <span className="leading-tight">
            <span className="block font-serif-ko text-base font-bold tracking-tight text-white">
              {t.header.name}
            </span>
            <span className="block text-[10px] text-slate-400">{t.header.tagline}</span>
          </span>
        </Link>

        <nav className="order-last flex w-full items-center gap-1 text-xs font-medium text-slate-300 sm:order-none sm:w-auto">
          <Link
            href="/#preview"
            className="rounded-lg px-2.5 py-2 transition hover:bg-slate-800 hover:text-amber-200"
          >
            {t.nav.preview}
          </Link>
          <Link
            href="/#products"
            className="rounded-lg px-2.5 py-2 transition hover:bg-slate-800 hover:text-amber-200"
          >
            {t.nav.products}
          </Link>
          <Link
            href="/lookup"
            className="rounded-lg bg-slate-800/80 px-2.5 py-2 text-amber-200 transition hover:bg-slate-700"
          >
            {t.nav.lookup}
          </Link>
        </nav>

        <LanguageSwitcher />
      </div>
    </header>
  );
}
