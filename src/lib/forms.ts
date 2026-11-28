// Rebuilds MultiRows form data (`prefix.<index>.<field>`) into row objects.
// Indexes are contiguous as rendered; removed rows renumber on the client,
// but we tolerate gaps by keying on whatever indexes arrive.
export function parseRows(formData: FormData, prefix: string): Record<string, string>[] {
  const byIndex = new Map<number, Record<string, string>>();
  const re = new RegExp(`^${prefix}\\.(\\d+)\\.(.+)$`);
  for (const [key, value] of formData.entries()) {
    const m = key.match(re);
    if (!m || typeof value !== "string") continue;
    const idx = Number(m[1]);
    const row = byIndex.get(idx) ?? {};
    row[m[2]] = value;
    byIndex.set(idx, row);
  }
  return [...byIndex.entries()].sort((a, b) => a[0] - b[0]).map(([, row]) => row);
}

/** Redirect target helper: append ?error= message to a path. */
export function withError(path: string, message: string): string {
  return `${path}?error=${encodeURIComponent(message)}`;
}

/**
 * Turns a caught error into a user-facing message. Prisma unique-constraint
 * violations (code P2002) get `duplicateMessage` instead of the raw
 * "Invalid `prisma.x.create()` invocation..." text — the kind of error a
 * "pick existing or add new" form hits when someone types a name that
 * already exists instead of selecting it from the dropdown.
 */
export function friendlyError(err: unknown, duplicateMessage: string): string {
  if (err && typeof err === "object" && "code" in err && err.code === "P2002") {
    return duplicateMessage;
  }
  return err instanceof Error ? err.message : "Something went wrong.";
}
