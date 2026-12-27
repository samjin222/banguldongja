"use client";

// v3.6 유료 리포트 잠금 티저 — 블러 처리된 미리보기 + 자물쇠 + 열리는 4가지 + /products CTA
import Link from "next/link";
import { useI18n } from "@/lib/i18n/I18nProvider";

const BARS = [22, 34, 18, 42, 28, 46, 25, 38, 30, 44, 20, 35];
const MARKS = ["①", "②", "③", "④"];

export default function PaidTeaserCard() {
  const { t } = useI18n();
  const items = [
    t.home.preview.teaserItem1,
    t.home.preview.teaserItem2,
    t.home.preview.teaserItem3,
    t.home.preview.teaserItem4,
  ];

  return (
    <section
      data-testid="paid-teaser"
      className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-b from-slate-900 to-[#0a1020] p-5"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-amber-400/15 blur-3xl"
      />

      <div className="relative flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/10 text-lg"
        >
          🔒
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-amber-300">{t.home.preview.teaserBadge}</p>
          <h3 className="mt-0.5 font-serif-ko text-base font-bold leading-snug text-white">
            {t.home.preview.teaserTitle}
          </h3>
          <p className="mt-1 text-xs leading-5 text-slate-400">{t.home.preview.teaserSub}</p>
        </div>
      </div>

      {/* 블러 처리된 잠금 미리보기 (그래프 + 문단 모형) */}
      <div
        aria-hidden="true"
        data-testid="teaser-blur"
        className="relative mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70 p-4"
      >
        <div className="select-none space-y-2.5 opacity-70 blur-[3px]">
          <div className="h-2.5 w-1/3 rounded-full bg-amber-300/70" />
          <div className="h-2 w-full rounded-full bg-slate-600" />
          <div className="h-2 w-11/12 rounded-full bg-slate-600" />
          <div className="h-2 w-4/5 rounded-full bg-slate-600" />
          <div className="flex items-end gap-1.5 pt-2">
            {BARS.map((h, i) => (
              <span
                key={i}
                className="block flex-1 rounded-t bg-amber-400/70"
                style={{ height: `${h}px` }}
              />
            ))}
          </div>
        </div>
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-t from-[#0a1020] via-[#0a1020]/35 to-transparent">
          <span className="rounded-full border border-amber-400/50 bg-slate-950/90 px-3.5 py-1.5 text-[11px] font-bold text-amber-200 shadow-lg">
            🔒 {t.home.preview.teaserLock}
          </span>
        </div>
      </div>

      <ul className="relative mt-4 grid grid-cols-1 gap-2">
        {items.map((item, idx) => (
          <li
            key={item}
            className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs font-medium text-slate-200"
          >
            <span aria-hidden="true" className="text-sm text-amber-300">
              {MARKS[idx]}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <Link
        href="/products"
        data-testid="teaser-cta"
        className="relative mt-4 block w-full rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 py-3.5 text-center text-sm font-bold text-slate-950 shadow-[0_8px_24px_rgba(232,193,104,0.25)] transition active:scale-[0.98]"
      >
        {t.home.preview.teaserCta}
      </Link>
      <p className="relative mt-2 text-center text-[11px] text-slate-500">
        {t.home.preview.teaserNote}
      </p>
    </section>
  );
}
