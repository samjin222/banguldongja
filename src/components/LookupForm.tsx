"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatPrice } from "@/lib/i18n/saju-terms";
import { getLocalizedProductTitle } from "@/lib/config/products";
import type { Locale } from "@/lib/i18n/config";

interface LookupSuccess {
  paymentId: string;
  productTitle: string;
  productCode: string;
  amount: number;
  paidAt: string | null;
  isPartialCancelled?: boolean;
  reportStatus: string;
  expiresAt: string | null;
  reportUrl: string;
}

const DATE_LOCALE: Record<Locale, string> = {
  ko: "ko-KR",
  en: "en-US",
  ja: "ja-JP",
};

function formatDate(iso: string | null, locale: Locale): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString(DATE_LOCALE[locale], {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function LookupForm() {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [paymentId, setPaymentId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<LookupSuccess | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);

    const trimmed = paymentId.trim();
    if (!trimmed) {
      setErrorMsg(t.lookup.errorEmpty);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/reports/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (locale === "ko") {
          setErrorMsg(data.error || data.message || t.lookup.errorNotFound);
        } else {
          setErrorMsg(res.status === 404 ? t.lookup.errorNotFound : t.lookup.errorLookup);
        }
        return;
      }
      setResult(data as LookupSuccess);
    } catch {
      setErrorMsg(t.lookup.errorNetwork);
    } finally {
      setIsLoading(false);
    }
  };

  const statusLabel = result
    ? t.lookup.statusLabels[result.reportStatus as keyof typeof t.lookup.statusLabels] ??
      result.reportStatus
    : "";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif-ko text-xl font-bold text-white">{t.lookup.heading}</h1>
        <p className="mt-1 text-xs text-slate-400">{t.lookup.subheading}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
      >
        <label htmlFor="paymentId" className="block text-sm font-semibold text-amber-200">
          {t.lookup.label}
        </label>
        <p className="text-xs leading-5 text-slate-400">
          {t.lookup.descBefore}
          <code className="text-amber-200">{t.lookup.descCode}</code>
          {t.lookup.descAfter}
        </p>
        <input
          id="paymentId"
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          placeholder={t.lookup.placeholder}
          value={paymentId}
          onChange={(e) => setPaymentId(e.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white placeholder:text-slate-600"
        />
        <button
          type="submit"
          disabled={isLoading}
          className="w-full rounded-2xl bg-amber-500 py-3.5 text-sm font-bold text-slate-950 disabled:opacity-50"
        >
          {isLoading ? t.lookup.submitting : t.lookup.submit}
        </button>
        {errorMsg && (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-center text-xs font-medium text-rose-300">
            {errorMsg}
          </p>
        )}
      </form>

      {result && (
        <section className="space-y-3 rounded-2xl border border-amber-500/30 bg-slate-900 p-5">
          <p className="text-xs font-semibold text-amber-300">{t.lookup.foundTitle}</p>
          <p className="text-base font-bold text-white">
            {getLocalizedProductTitle(result.productCode, locale, result.productTitle)}
          </p>
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-slate-950/70 p-2.5">
              <dt className="text-slate-400">{t.lookup.amount}</dt>
              <dd className="mt-0.5 font-semibold text-white">
                {formatPrice(result.amount, locale)}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-2.5">
              <dt className="text-slate-400">{t.lookup.paidAt}</dt>
              <dd className="mt-0.5 font-semibold text-white">
                {formatDate(result.paidAt, locale)}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-2.5">
              <dt className="text-slate-400">{t.lookup.status}</dt>
              <dd className="mt-0.5 font-semibold text-white">{statusLabel}</dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-2.5">
              <dt className="text-slate-400">{t.lookup.expiresAt}</dt>
              <dd className="mt-0.5 font-semibold text-white">
                {formatDate(result.expiresAt, locale)}
              </dd>
            </div>
          </dl>
          <p className="break-all text-[11px] text-slate-400">
            {t.lookup.orderNo} <span className="text-slate-200">{result.paymentId}</span>
          </p>
          <button
            type="button"
            onClick={() => router.push(result.reportUrl)}
            className="w-full rounded-2xl bg-amber-500 py-3.5 text-sm font-bold text-slate-950"
          >
            {t.lookup.open}
          </button>
        </section>
      )}

      <p className="text-center text-xs text-slate-400">
        {t.lookup.lost}{" "}
        <Link href="/" className="text-amber-200 underline underline-offset-2">
          {t.lookup.backHome}
        </Link>
      </p>
    </div>
  );
}
