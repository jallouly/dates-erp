import Link from "next/link";

// Shared page frame for all operational modules. Light theme, warm palette:
// deep amber brand bar, content in a white card on a warm stone background.
export function Shell({
  title,
  backHref = "/",
  backLabel = "Dashboard",
  badge,
  wide = false,
  children,
}: {
  title: string;
  backHref?: string;
  backLabel?: string;
  badge?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-stone-100">
      <header className="bg-gradient-to-r from-amber-900 to-amber-800 text-amber-50 shadow-md">
        <div className="px-6 py-4 flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-2xl leading-none hover:scale-110 transition-transform"
              title="Dashboard"
            >
              🌴
            </Link>
            <div>
              <Link href={backHref} className="text-xs text-amber-200/90 hover:text-white hover:underline">
                ← {backLabel}
              </Link>
              <h1 className="font-semibold text-lg leading-tight">{title}</h1>
            </div>
          </div>
          {badge && (
            <span className="text-xs rounded-full bg-amber-950/40 border border-amber-700 text-amber-100 px-3 py-1">
              {badge}
            </span>
          )}
        </div>
      </header>
      <main className={`px-6 py-8 mx-auto ${wide ? "max-w-7xl" : "max-w-4xl"}`}>
        <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-6 sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

export function inputClass() {
  return "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500";
}

export function buttonClass() {
  return "rounded-lg bg-amber-700 text-white text-sm font-medium px-5 py-2.5 shadow-sm hover:bg-amber-800 transition-colors";
}

export function thClass() {
  return "py-2.5 px-3 font-semibold first:rounded-l-lg last:rounded-r-lg";
}

export const tableClass = "w-full text-sm border-separate border-spacing-0";
export const theadRowClass =
  "text-left text-[11px] uppercase tracking-wider text-stone-500 bg-stone-50";
export const rowClass =
  "border-b border-stone-100 hover:bg-amber-50/40 transition-colors [&>td]:border-b [&>td]:border-stone-100 [&>td]:px-3";

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-sm font-semibold text-stone-800 mb-3 flex items-center gap-2">
      <span className="inline-block w-1 h-4 rounded bg-amber-600" />
      {children}
    </h2>
  );
}

export function ErrorBanner({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-6 rounded-lg border border-red-300 bg-red-50 text-red-700 text-sm px-4 py-3">
      {message}
    </div>
  );
}

export function fmtDate(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toISOString().slice(0, 10);
}

export function fmtQty(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

export function fmtMoney(n: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
