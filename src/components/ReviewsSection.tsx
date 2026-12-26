"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

export default function ReviewsSection() {
  const { t } = useI18n();

  return (
    <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-6 text-center">
      <h2 className="text-base font-bold text-white">{t.reviews.heading}</h2>
      <p className="mt-2 text-sm text-slate-300">{t.reviews.preparing}</p>
      <p className="mt-1 text-xs text-slate-400">{t.reviews.desc}</p>
    </section>
  );
}
