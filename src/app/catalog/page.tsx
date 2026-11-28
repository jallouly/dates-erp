import Link from "next/link";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { hasAccess } from "@/lib/permissions";

const SECTIONS = [
  { href: "/catalog/raw-types", label: "Raw Date Types", desc: "Name, code, carton weight, min stock" },
  { href: "/catalog/sorted-types", label: "Sorted Date Types", desc: "Varieties + grades, carton weight, sellable in bulk" },
  { href: "/catalog/product-models", label: "Product Models", desc: "Box sizes, items per size, BOM lines" },
  { href: "/catalog/materials", label: "Packaging Materials", desc: "Items with size/variety variants, plus simple materials" },
  { href: "/catalog/locations", label: "Locations", desc: "Headquarters, cold rooms, other" },
  { href: "/customers", label: "Customers", desc: "Created by Sales; edits need Super approval" },
  { href: "/purchasing/suppliers", label: "Suppliers", desc: "Created by Purchasing" },
];

export default async function CatalogIndex() {
  const session = await requireSession();
  const level = hasAccess(session.role, "catalog");
  if (!level) {
    redirect("/");
  }

  return (
    <div className="min-h-screen bg-stone-100">
      <header className="bg-gradient-to-r from-amber-900 to-amber-800 text-amber-50 shadow-md">
        <div className="px-6 py-4 flex items-center gap-4 max-w-7xl mx-auto">
          <Link href="/" className="text-2xl leading-none hover:scale-110 transition-transform" title="Dashboard">
            🌴
          </Link>
          <div>
            <Link href="/" className="text-xs text-amber-200/90 hover:text-white hover:underline">
              ← Dashboard
            </Link>
            <h1 className="font-semibold text-lg leading-tight">Catalog</h1>
          </div>
        </div>
      </header>
      <main className="px-6 py-8 mx-auto max-w-4xl">
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {SECTIONS.map((s) => (
            <li key={s.href}>
              <Link
                href={s.href}
                className="block rounded-xl border border-stone-200 bg-white px-5 py-4 hover:border-amber-400 hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <div className="text-sm font-semibold text-stone-800">{s.label}</div>
                <div className="text-xs text-stone-500 mt-0.5">{s.desc}</div>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
