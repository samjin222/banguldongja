"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { GLOSSARY } from "@/lib/glossary/glossaryData";

export default function GlossaryContent() {
  const { locale } = useI18n();
  const data = GLOSSARY[locale] ?? GLOSSARY.ko;

  return (
    <main className="mx-auto w-full max-w-2xl px-5 pb-10 pt-8">
      <p className="text-xs font-bold tracking-wide text-amber-300">{data.kicker}</p>
      <h1 className="font-serif-ko mt-1 text-2xl font-bold text-white">{data.title}</h1>
      <p className="mt-2 text-sm leading-6 text-slate-300">{data.intro}</p>

      <div className="mt-6 space-y-5">
        {data.sections.map((sec) => (
          <section
            key={sec.title}
            className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
          >
            <h2 className="text-sm font-bold text-amber-200">{sec.title}</h2>
            <dl className="mt-3 space-y-3">
              {sec.terms.map((term) => (
                <div key={term.term}>
                  <dt className="text-sm font-semibold text-white">
                    {term.term}
                    {term.hanja && (
                      <span className="ml-1.5 text-xs font-medium text-slate-400">
                        {term.hanja}
                      </span>
                    )}
                  </dt>
                  <dd className="mt-0.5 text-[13px] leading-6 text-slate-300">{term.desc}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <p className="mt-5 rounded-xl border border-amber-400/20 bg-slate-950/60 px-4 py-3 text-xs leading-5 text-amber-200/90">
        {data.note}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-2">
        <Link
          href="/preview"
          className="rounded-xl bg-amber-500 px-3 py-3 text-center text-xs font-bold text-slate-950 transition hover:bg-amber-400"
        >
          {data.ctaPreview}
        </Link>
        <Link
          href="/products"
          className="rounded-xl border border-amber-400/40 bg-slate-800/80 px-3 py-3 text-center text-xs font-bold text-amber-200 transition hover:bg-slate-700/80"
        >
          {data.ctaProducts}
        </Link>
      </div>
    </main>
  );
}
