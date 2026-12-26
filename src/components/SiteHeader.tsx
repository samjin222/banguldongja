import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#060913]/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/60 bg-amber-400/10 font-serif-ko text-lg font-black text-amber-200">
            命
          </span>
          <span className="leading-tight">
            <span className="block font-serif-ko text-base font-bold tracking-tight text-white">
              방울동자
            </span>
            <span className="block text-[10px] text-slate-400">
              2027 정미년 · 정통 명리 자동 풀이
            </span>
          </span>
        </Link>

        <nav className="flex items-center gap-1 text-xs font-medium text-slate-300">
          <Link
            href="/#preview"
            className="rounded-lg px-2.5 py-2 transition hover:bg-slate-800 hover:text-amber-200"
          >
            무료 맛보기
          </Link>
          <Link
            href="/#products"
            className="rounded-lg px-2.5 py-2 transition hover:bg-slate-800 hover:text-amber-200"
          >
            운세 상품
          </Link>
          <Link
            href="/lookup"
            className="rounded-lg bg-slate-800/80 px-2.5 py-2 text-amber-200 transition hover:bg-slate-700"
          >
            내 풀이
          </Link>
        </nav>
      </div>
    </header>
  );
}
