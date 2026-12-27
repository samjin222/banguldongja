"use client";

import Link from "next/link";
import { actualOrUndefined, BIZ_INFO } from "@/lib/config/bizInfo";
import { useI18n } from "@/lib/i18n/I18nProvider";

export default function SiteFooter() {
  const { t, format } = useI18n();
  const mailOrderRegNo = actualOrUndefined(BIZ_INFO.mailOrderRegNo);
  const landlinePhone = actualOrUndefined(BIZ_INFO.landlinePhone);
  const supportEmail = actualOrUndefined(BIZ_INFO.supportEmail);

  const mailOrderText = `${t.footer.mailOrderLabel}: ${mailOrderRegNo ?? t.footer.mailOrderPending}`;

  return (
    <footer className="mt-12 border-t border-slate-800/80 bg-[#060913] px-4 pb-12 pt-8">
      <div className="mx-auto w-full max-w-2xl space-y-3 text-[11px] leading-5 text-slate-400">
        <p className="font-semibold text-slate-300">
          {BIZ_INFO.serviceName}{" "}
          <span className="font-normal text-slate-400">
            {format(t.footer.operator, { company: BIZ_INFO.companyName })}
          </span>
          {" | "}
          {format(t.footer.ceo, { name: BIZ_INFO.ceoName })}
        </p>
        <p>
          {format(t.footer.businessNo, { no: BIZ_INFO.businessRegNo })}
          {" | "}
          {mailOrderText}
          <br />
          {format(t.footer.address, { address: BIZ_INFO.address })}
          <br />
          {format(t.footer.support, { phone: landlinePhone ?? t.footer.pending })}
          {" | "}
          {format(t.footer.email, { email: supportEmail ?? t.footer.pending })}
        </p>

        <nav className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs">
          <Link href="/preview" className="text-slate-300 underline-offset-2 hover:underline">
            {t.nav.preview}
          </Link>
          <Link href="/products" className="text-slate-300 underline-offset-2 hover:underline">
            {t.nav.products}
          </Link>
          <Link href="/terms" className="text-slate-300 underline-offset-2 hover:underline">
            {t.footer.terms}
          </Link>
          <Link
            href="/privacy"
            className="font-bold text-amber-200 underline-offset-2 hover:underline"
          >
            {t.footer.privacy}
          </Link>
          <Link href="/refund" className="text-slate-300 underline-offset-2 hover:underline">
            {t.footer.refund}
          </Link>
          <Link href="/glossary" className="text-slate-300 underline-offset-2 hover:underline">
            {t.footer.glossary}
          </Link>
          <Link href="/lookup" className="text-slate-300 underline-offset-2 hover:underline">
            {t.footer.lookup}
          </Link>
        </nav>

        <p className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5 text-slate-300">
          {format(t.footer.disclaimer, { aiNotice: t.common.aiNotice })}
        </p>
        <p className="text-slate-500">
          © {new Date().getFullYear()} {BIZ_INFO.companyName}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
