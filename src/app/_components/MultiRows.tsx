"use client";

import { useState } from "react";

export interface RowField {
  name: string;
  label: string;
  type: "select" | "number" | "text";
  // `group` (e.g. a DateVariety name) renders consecutive same-group
  // options under one <optgroup> — the item name with its grades under it.
  options?: { value: string; label: string; group?: string }[];
  step?: string;
  min?: string;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
}

const fieldClass =
  "w-full rounded-md border border-stone-300 bg-transparent px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500";

function renderOptions(options: { value: string; label: string; group?: string }[]) {
  const groups: { group: string | null; items: typeof options }[] = [];
  for (const o of options) {
    const last = groups[groups.length - 1];
    if (last && last.group === (o.group ?? null)) {
      last.items.push(o);
    } else {
      groups.push({ group: o.group ?? null, items: [o] });
    }
  }
  return groups.map((g, i) =>
    g.group ? (
      <optgroup key={i} label={g.group}>
        {g.items.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </optgroup>
    ) : (
      g.items.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
    )
  );
}

// Dynamic table of form rows. Inputs are named `${prefix}.${index}.${field}` —
// server actions rebuild the rows with parseRows() from src/lib/forms.ts.
export function MultiRows({
  prefix,
  fields,
  addLabel = "+ Add row",
  minRows = 1,
}: {
  prefix: string;
  fields: RowField[];
  addLabel?: string;
  minRows?: number;
}) {
  const [rowIds, setRowIds] = useState<number[]>(() =>
    Array.from({ length: minRows }, (_, i) => i)
  );
  const [nextId, setNextId] = useState(minRows);

  function addRow() {
    setRowIds((ids) => [...ids, nextId]);
    setNextId((n) => n + 1);
  }

  function removeRow(id: number) {
    setRowIds((ids) => (ids.length > minRows ? ids.filter((x) => x !== id) : ids));
  }

  return (
    <div className="space-y-2">
      <div
        className="grid gap-2 text-xs text-stone-500"
        style={{ gridTemplateColumns: `repeat(${fields.length}, minmax(0, 1fr)) 2rem` }}
      >
        {fields.map((f) => (
          <span key={f.name}>{f.label}</span>
        ))}
        <span />
      </div>
      {rowIds.map((id, idx) => (
        <div
          key={id}
          className="grid gap-2 items-center"
          style={{ gridTemplateColumns: `repeat(${fields.length}, minmax(0, 1fr)) 2rem` }}
        >
          {fields.map((f) =>
            f.type === "select" ? (
              <select
                key={f.name}
                name={`${prefix}.${idx}.${f.name}`}
                required={f.required}
                defaultValue={f.defaultValue ?? ""}
                className={fieldClass}
              >
                <option value="" disabled>
                  {f.placeholder ?? "Select…"}
                </option>
                {renderOptions(f.options ?? [])}
              </select>
            ) : (
              <input
                key={f.name}
                name={`${prefix}.${idx}.${f.name}`}
                type={f.type}
                step={f.step}
                min={f.min}
                required={f.required}
                placeholder={f.placeholder}
                defaultValue={f.defaultValue}
                className={fieldClass}
              />
            )
          )}
          <button
            type="button"
            onClick={() => removeRow(id)}
            className="text-stone-400 hover:text-red-600 text-sm"
            aria-label="Remove row"
          >
            ✕
          </button>
        </div>
      ))}
      <button type="button" onClick={addRow} className="text-xs text-amber-700 hover:underline">
        {addLabel}
      </button>
    </div>
  );
}
