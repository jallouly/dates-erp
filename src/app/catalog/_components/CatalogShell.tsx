import Link from "next/link";

// Catalog page frame — matches the operational Shell's branded look.
export function CatalogShell({
  title,
  backHref = "/catalog",
  canWrite,
  children,
}: {
  title: string;
  backHref?: string;
  canWrite: boolean;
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
                ← Catalog
              </Link>
              <h1 className="font-semibold text-lg leading-tight">{title}</h1>
            </div>
          </div>
          {!canWrite && (
            <span className="text-xs rounded-full bg-amber-950/40 border border-amber-700 text-amber-100 px-3 py-1">
              View only
            </span>
          )}
        </div>
      </header>
      <main className="px-6 py-8 mx-auto max-w-4xl">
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
