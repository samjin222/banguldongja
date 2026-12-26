"use client";

// 약관·방침·환불 규정 상단에 표시하는 EN/JA 요약 안내 상자.
// 한국어(기본) 선택 시에는 아무것도 표시하지 않고, 법적 효력은 아래 한국어 원문을 기준으로 한다.
import { useI18n } from "@/lib/i18n/I18nProvider";

export type LegalDocKey = "terms" | "privacy" | "refund";

export default function LegalLanguageNotice({ doc }: { doc: LegalDocKey }) {
  const { locale, t } = useI18n();

  if (locale === "ko") return null;

  const text = t.legal[doc];

  return (
    <section
      lang={locale}
      className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-sm leading-6 text-amber-50"
    >
      <p className="text-xs font-semibold text-amber-200">{text.notice}</p>
      <h2 className="mt-2 font-serif-ko text-lg font-bold text-white">{text.title}</h2>
      <ul className="mt-2 space-y-1.5">
        {text.summary.map((line) => (
          <li key={line} className="flex gap-2 text-[13px] leading-6 text-slate-100">
            <span className="text-amber-300">·</span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] leading-4 text-amber-200/80">{t.legal[doc].notice}</p>
    </section>
  );
}
