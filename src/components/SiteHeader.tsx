"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
      className="flex shrink-0 items-center gap-0.5 rounded-xl border border-slate-700/80 bg-slate-900/70 p-0.5 text-[10px] font-bold sm:text-[11px]"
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
            className={`rounded-lg px-1.5 py-1 leading-none transition sm:px-2 ${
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
  const pathname = usePathname() ?? "/";

  const items = [
    { href: "/", label: t.nav.home, active: pathname === "/" },
    { href: "/preview", label: t.nav.preview, active: pathname.startsWith("/preview") },
    { href: "/products", label: t.nav.products, active: pathname.startsWith("/products") },
    { href: "/lookup", label: t.nav.lookup, active: pathname.startsWith("/lookup") },
  ];

  return (
    <header className="print:hidden sticky top-0 z-40 border-b border-slate-800/70 bg-[#060913]/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-1.5 px-3 py-2 sm:gap-3 sm:px-5 sm:py-2.5">
        <Link
          href="/"
          aria-label={t.common.homeButton}
          className="flex shrink-0 items-center gap-2"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-300/60 bg-amber-400/10 font-serif-ko text-base font-black text-amber-200 sm:h-9 sm:w-9 sm:rounded-xl sm:text-lg">
            命
          </span>
          <span className="hidden leading-tight md:block">
            <span className="block font-serif-ko text-base font-bold tracking-tight text-white">
              {t.header.name}
            </span>
            <span className="block text-[10px] text-slate-400">{t.header.tagline}</span>
          </span>
        </Link>

        <nav
          aria-label={t.header.name}
          className="flex min-w-0 flex-1 items-center justify-center gap-0.5 text-[10px] font-semibold sm:gap-1 sm:text-xs"
        >
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-1.5 py-1.5 leading-none transition sm:px-2.5 sm:py-2 ${
                item.active
                  ? "bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/30"
                  : "text-slate-300 hover:bg-slate-800 hover:text-amber-200"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <LanguageSwitcher />
      </div>
    </header>
  );
}
