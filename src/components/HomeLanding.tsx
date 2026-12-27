"use client";

// v3.6 홈 첫 화면 — 여백 넉넉한 브랜드 랜딩(히어로 + 버튼 2개 + 신뢰 포인트 3개 + 이용 흐름 3단계).
// 생년월일 입력폼과 상품 카드는 각각 /preview · /products 페이지로 이동했다.
import Image from "next/image";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/I18nProvider";

export default function HomeLanding() {
  const { t } = useI18n();

  const trustPoints = [t.home.landing.trust1, t.home.landing.trust2, t.home.landing.trust3];
  const steps = [
    { n: "01", title: t.home.landing.step1Title, body: t.home.landing.step1Body },
    { n: "02", title: t.home.landing.step2Title, body: t.home.landing.step2Body },
    { n: "03", title: t.home.landing.step3Title, body: t.home.landing.step3Body },
  ];

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-14 sm:px-6">
      {/* ─────────────── 히어로 ─────────────── */}
      <section className="relative mt-6 overflow-hidden rounded-[2rem] border border-amber-500/25 bg-gradient-to-b from-[#121b33] via-[#0c1427] to-[#0a1020] px-5 pb-12 pt-12 text-center sm:mt-10 sm:px-12 sm:pb-16 sm:pt-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-amber-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-56 w-56 rounded-full bg-sky-500/10 blur-3xl"
        />

        <span className="relative inline-block rounded-full border border-amber-400/40 bg-amber-400/10 px-3.5 py-1 text-[11px] font-semibold tracking-wide text-amber-200">
          {t.home.hero.badge}
        </span>

        <div className="relative mx-auto mt-7 w-full max-w-[300px] sm:max-w-[400px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-5 rounded-[3rem] bg-amber-400/20 blur-3xl"
          />
          <div className="relative overflow-hidden rounded-[1.9rem] border border-amber-300/45 bg-slate-950/70 p-1.5 shadow-[0_0_52px_rgba(232,193,104,0.26)] ring-1 ring-amber-200/20">
            <Image
              src="/images/bangul-hero.png"
              alt={t.home.hero.imageAlt}
              width={1280}
              height={720}
              priority
              sizes="(max-width: 640px) 300px, 400px"
              className="aspect-video w-full rounded-[1.5rem] object-cover"
            />
          </div>
        </div>

        <h1 className="relative mx-auto mt-7 max-w-xl font-serif-ko text-[28px] font-black leading-[1.36] tracking-tight text-white sm:text-[42px]">
          {t.home.hero.titleBefore}
          <br />
          <span className="text-amber-300">{t.home.hero.titleAccent}</span>{" "}
          {t.home.hero.titleAfter}
          <br />
          {t.home.hero.titleLast}
        </h1>

        <p className="relative mx-auto mt-4 max-w-lg text-sm leading-7 text-slate-300 sm:text-base">
          {t.home.landing.subcopy}
        </p>

        <div className="relative mt-8 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center">
          <Link
            href="/preview"
            data-testid="home-cta-preview"
            className="rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 px-6 py-4 text-sm font-bold text-slate-950 shadow-[0_10px_28px_rgba(232,193,104,0.28)] transition active:scale-[0.98] sm:min-w-[210px]"
          >
            {t.home.landing.ctaPreview}
          </Link>
          <Link
            href="/products"
            data-testid="home-cta-products"
            className="rounded-2xl border border-slate-700 bg-slate-900/70 px-6 py-4 text-sm font-semibold text-slate-200 transition hover:border-amber-400/50 hover:text-amber-100 active:scale-[0.98] sm:min-w-[190px]"
          >
            {t.home.landing.ctaProducts}
          </Link>
        </div>

        {/* 신뢰 포인트 3개 */}
        <ul className="relative mx-auto mt-8 flex max-w-xl flex-col items-center justify-center gap-2 text-xs text-slate-300 sm:flex-row sm:gap-6">
          {trustPoints.map((point) => (
            <li key={point} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="text-amber-300">
                ✓
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* ─────────────── 이용 흐름 3단계 ─────────────── */}
      <section aria-labelledby="home-steps-heading" className="mt-10 sm:mt-14">
        <h2
          id="home-steps-heading"
          className="text-center font-serif-ko text-sm font-bold tracking-widest text-amber-200/90"
        >
          {t.home.landing.stepsHeading}
        </h2>
        <ol className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {steps.map((step) => (
            <li
              key={step.n}
              className="rounded-2xl border border-slate-800/90 bg-slate-900/50 px-5 py-5 text-left"
            >
              <span className="font-serif-ko text-xs font-bold tracking-widest text-amber-400/80">
                {step.n}
              </span>
              <p className="mt-1.5 text-sm font-bold text-white">{step.title}</p>
              <p className="mt-1.5 text-xs leading-5 text-slate-400">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <p className="mx-auto mt-8 max-w-xl text-center text-[11px] leading-5 text-slate-500">
        {t.home.landing.disclaimer}
      </p>
    </main>
  );
}
