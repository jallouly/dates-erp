import { requireSession } from "@/lib/auth";
import { requireSuperOffice } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Shell, inputClass, buttonClass } from "../_components/Shell";
import { updateSettings } from "./actions";

const FIELDS = [
  { name: "overtimeRate", label: "Overtime rate (per hour)" },
  { name: "absenceDeduction", label: "Absence deduction (per day, monthly workers)" },
  { name: "defaultDailyRate", label: "Default daily rate" },
  { name: "packingWasteThresholdKg", label: "Packing waste threshold (kg, 0 = no flagging)" },
  { name: "expiryWarningDays", label: "Expiry warning window (days)" },
] as const;

export default async function SettingsPage() {
  const session = await requireSession();
  requireSuperOffice(session.role);

  const settings = await db.settings.findUniqueOrThrow({ where: { id: 1 } });

  return (
    <Shell title="Settings">
      <form action={updateSettings} className="space-y-4 max-w-md">
        {FIELDS.map((f) => (
          <div key={f.name}>
            <label className="block text-xs mb-1">{f.label}</label>
            <input
              name={f.name}
              type="number"
              min="0"
              step={f.name === "expiryWarningDays" ? "1" : "0.01"}
              defaultValue={settings[f.name]}
              required
              className={inputClass()}
            />
          </div>
        ))}
        <button type="submit" className={buttonClass()}>Save settings</button>
      </form>
    </Shell>
  );
}
