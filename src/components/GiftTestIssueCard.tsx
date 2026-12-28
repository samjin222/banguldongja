"use client";

// src/components/GiftTestIssueCard.tsx — v3.20 /products 하단 접이식 "사주 선물하기 (준비 중 · 테스트 발급)" 영역
// 실결제(포트원) 연결 전이므로 가짜 결제 버튼 없이, ADMIN_TEST_BYPASS_KEY 로 테스트 선물권만 발급한다.
// 발급된 선물 링크·카톡 문구를 바로 복사할 수 있고, 키가 없으면 서버가 404 를 돌려 안내한다.
import { useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  CATALOG_PRODUCTS,
  getProductText,
  type CatalogProductCode,
} from "@/lib/config/products";
import { formatPrice } from "@/lib/i18n/saju-terms";
import {
  GIFT_MESSAGE_MAX_LENGTH,
  GIFT_SENDER_NAME_MAX_LENGTH,
  isValidGiftCode,
} from "@/lib/gift/giftCode";

interface IssueResult {
  code: string;
  productCode: string;
  productTitle: string;
  giftUrl: string;
  shareText: string;
  expiresAt: string;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 클립보드 API 실패 시 아래 대체 방식으로
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function GiftTestIssueCard() {
  const { locale, t } = useI18n();

  const [testKey, setTestKey] = useState("");
  const [productCode, setProductCode] = useState<CatalogProductCode>("NEW_YEAR_2027");
  const [senderName, setSenderName] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [issuing, setIssuing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<IssueResult | null>(null);
  const [copied, setCopied] = useState<"none" | "link" | "share" | "failed">("none");

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (issuing) return;
    setErrorMsg(null);
    setResult(null);
    setCopied("none");
    setIssuing(true);

    try {
      const res = await fetch("/api/gifts/test-issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testKey: testKey.trim(),
          productCode,
          senderName: senderName.trim() || null,
          giftMessage: giftMessage.trim() || null,
          locale,
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        if (res.status === 404) {
          setErrorMsg(t.gift.test.keyDisabled);
        } else if (res.status === 403) {
          setErrorMsg(t.gift.test.keyMismatch);
        } else if (locale === "ko" && data?.error) {
          setErrorMsg(data.error);
        } else {
          setErrorMsg(t.gift.test.issueFailed);
        }
        return;
      }

      if (
        data?.ok &&
        typeof data.code === "string" &&
        isValidGiftCode(data.code) &&
        typeof data.giftUrl === "string" &&
        typeof data.shareText === "string"
      ) {
        setResult({
          code: data.code,
          productCode: String(data.productCode ?? productCode),
          productTitle: String(data.productTitle ?? ""),
          giftUrl: data.giftUrl,
          shareText: data.shareText,
          expiresAt: String(data.expiresAt ?? ""),
        });
      } else {
        setErrorMsg(t.gift.test.issueFailed);
      }
    } catch {
      setErrorMsg(t.gift.errors.network);
    } finally {
      setIssuing(false);
    }
  };

  const handleCopy = async (kind: "link" | "share") => {
    if (!result) return;
    const ok = await copyToClipboard(kind === "link" ? result.giftUrl : result.shareText);
    setCopied(ok ? kind : "failed");
  };

  return (
    <section id="gift-test" className="mt-10 print:hidden" aria-label={t.gift.test.summary}>
      <details
        data-testid="gift-test-card"
        className="group rounded-2xl border border-amber-500/25 bg-slate-900/60 open:bg-slate-900/80"
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-4 text-sm font-bold text-amber-200 [&::-webkit-details-marker]:hidden">
          <span>{t.gift.test.summary}</span>
          <span
            aria-hidden="true"
            className="text-slate-400 transition group-open:rotate-180"
          >
            ▾
          </span>
        </summary>

        <div className="space-y-4 border-t border-slate-800 p-4">
          <p className="text-xs leading-6 text-slate-300">{t.gift.test.intro}</p>

          <form onSubmit={handleIssue} className="space-y-3">
            <label className="block space-y-1">
              <span className="block text-xs font-semibold text-slate-300">
                {t.gift.test.keyLabel}
              </span>
              <input
                type="password"
                autoComplete="off"
                data-testid="gift-test-key-input"
                value={testKey}
                onChange={(e) => setTestKey(e.target.value)}
                placeholder={t.gift.test.keyPlaceholder}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white placeholder:text-slate-500"
                required
              />
            </label>

            <label className="block space-y-1">
              <span className="block text-xs font-semibold text-slate-300">
                {t.gift.test.productLabel}
              </span>
              <select
                data-testid="gift-test-product-select"
                value={productCode}
                onChange={(e) => setProductCode(e.target.value as CatalogProductCode)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white"
              >
                {CATALOG_PRODUCTS.map((product) => (
                  <option key={product.code} value={product.code}>
                    {getProductText(product, locale).title} ·{" "}
                    {formatPrice(product.salePrice, locale)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="block text-xs font-semibold text-slate-300">
                {t.gift.test.senderLabel}
              </span>
              <input
                type="text"
                data-testid="gift-test-sender-input"
                value={senderName}
                maxLength={GIFT_SENDER_NAME_MAX_LENGTH}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={t.gift.test.senderPlaceholder}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white placeholder:text-slate-500"
              />
            </label>

            <label className="block space-y-1">
              <span className="block text-xs font-semibold text-slate-300">
                {t.gift.test.messageLabel}
              </span>
              <textarea
                data-testid="gift-test-message-input"
                value={giftMessage}
                maxLength={GIFT_MESSAGE_MAX_LENGTH}
                onChange={(e) => setGiftMessage(e.target.value)}
                placeholder={t.gift.test.messagePlaceholder}
                rows={3}
                className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm leading-6 text-white placeholder:text-slate-500"
              />
              <span className="block text-right text-[10px] text-slate-500">
                {giftMessage.length}/{GIFT_MESSAGE_MAX_LENGTH}
              </span>
            </label>

            <button
              type="submit"
              data-testid="gift-test-issue-button"
              disabled={issuing}
              className="w-full rounded-2xl bg-amber-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
            >
              {issuing ? t.gift.test.issuing : t.gift.test.issueButton}
            </button>
          </form>

          {errorMsg && (
            <p
              role="alert"
              data-testid="gift-test-error"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-3 text-xs leading-5 text-rose-200"
            >
              {errorMsg}
            </p>
          )}

          {result && (
            <div
              data-testid="gift-test-result"
              className="space-y-3 rounded-2xl border border-amber-500/30 bg-slate-950/70 p-4"
            >
              <p className="text-sm font-bold text-amber-200">
                {t.gift.test.resultTitle}
              </p>

              <div>
                <p className="text-[11px] text-slate-400">{t.gift.test.resultCode}</p>
                <p className="mt-0.5 font-mono text-lg font-bold tracking-wider text-white">
                  {result.code}
                </p>
              </div>

              <div>
                <p className="text-[11px] text-slate-400">{t.gift.test.resultLink}</p>
                <a
                  href={result.giftUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-0.5 block break-all text-xs font-medium text-amber-200 underline underline-offset-2"
                >
                  {result.giftUrl}
                </a>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  data-testid="gift-test-copy-link"
                  onClick={() => void handleCopy("link")}
                  className="flex-1 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
                >
                  {t.gift.test.copyLink}
                </button>
                <button
                  type="button"
                  data-testid="gift-test-copy-share"
                  onClick={() => void handleCopy("share")}
                  className="flex-1 rounded-xl bg-slate-800 px-3 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-slate-700"
                >
                  {t.gift.test.copyShare}
                </button>
                <a
                  href={result.giftUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 rounded-xl border border-amber-400/40 bg-slate-900 px-3 py-2.5 text-center text-xs font-semibold text-amber-200 transition hover:bg-slate-800"
                >
                  {t.gift.test.openLink}
                </a>
              </div>

              {copied !== "none" && (
                <p
                  role="status"
                  data-testid="gift-test-copy-status"
                  className="text-center text-[11px] font-medium text-amber-200"
                >
                  {copied === "link"
                    ? t.gift.test.copiedLink
                    : copied === "share"
                      ? t.gift.test.copiedShare
                      : t.gift.test.copyFailed}
                </p>
              )}

              <div>
                <p className="text-[11px] text-slate-400">{t.gift.test.resultShare}</p>
                <pre
                  data-testid="gift-test-share-text"
                  className="mt-1 whitespace-pre-wrap break-words rounded-xl border border-slate-800 bg-slate-900 p-3 font-sans text-xs leading-6 text-slate-200"
                >
                  {result.shareText}
                </pre>
              </div>
            </div>
          )}

          <p className="text-[11px] leading-5 text-slate-500">{t.gift.test.testNote}</p>
        </div>
      </details>
    </section>
  );
}
